package com.blendx3d.studio

import android.annotation.SuppressLint
import android.app.ActivityManager
import android.content.ComponentCallbacks2
import android.content.Intent
import android.content.pm.ApplicationInfo
import android.graphics.Color
import android.net.Uri
import android.os.Bundle
import android.util.Log
import android.view.ViewGroup
import android.webkit.RenderProcessGoneDetail
import android.webkit.ConsoleMessage
import android.webkit.ValueCallback
import android.webkit.WebChromeClient
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.FrameLayout
import android.widget.Toast
import androidx.activity.ComponentActivity
import androidx.activity.OnBackPressedCallback
import androidx.activity.result.contract.ActivityResultContracts
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat
import androidx.core.view.WindowInsetsControllerCompat
import androidx.webkit.WebViewAssetLoader
import com.blendx3d.studio.bridge.NativeBridge
import com.blendx3d.studio.nativecore.NativeGeometry
import com.blendx3d.studio.render.FilamentViewport
import java.io.ByteArrayInputStream

/**
 * Hybrid shell: the existing HTML UI (assets/index.html) in a transparent WebView, layered over a native Filament
 * SurfaceView. The HTML UI talks to the native engine only through [NativeBridge].
 */
class HybridActivity : ComponentActivity(), NativeBridge.Actions {
    private var viewport: FilamentViewport? = null
    private lateinit var web: WebView
    private var bridge: NativeBridge? = null
    private var pendingFileCallback: ValueCallback<Array<Uri>>? = null
    private var pendingSave: ByteArray? = null
    private var lastBack = 0L
    private var rendererGone = false

    private val chooser = registerForActivityResult(ActivityResultContracts.StartActivityForResult()) { r ->
        pendingFileCallback?.onReceiveValue(WebChromeClient.FileChooserParams.parseResult(r.resultCode, r.data))
        pendingFileCallback = null
    }
    private val saver = registerForActivityResult(ActivityResultContracts.CreateDocument("*/*")) { uri ->
        val bytes = pendingSave; pendingSave = null
        if (uri == null || bytes == null) return@registerForActivityResult
        try {
            val stream = contentResolver.openOutputStream(uri, "wt") ?: error("Cannot open output file")
            stream.use { it.write(bytes) }
            Toast.makeText(this, "Saved (${bytes.size / 1024} KB)", Toast.LENGTH_SHORT).show()
        } catch (t: Throwable) { Toast.makeText(this, "Save failed: ${t.message}", Toast.LENGTH_LONG).show() }
    }

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        // Debug-only, inexpensive check of the actual Rust-backed JNI path.
        if (applicationInfo.flags and ApplicationInfo.FLAG_DEBUGGABLE != 0) {
            try {
                if (NativeGeometry.hasRust) {
                    val result = NativeGeometry.nativeAnalyze(floatArrayOf(0f,0f,0f,1f,0f,0f,0f,1f,0f),
                        intArrayOf(0,3), intArrayOf(0,1,2))
                    check(result?.contentEquals(intArrayOf(3,3,1,1,0,0,3,0,1,1,0,1)) == true)
                    val tri = floatArrayOf(0f,0f,0f,1f,0f,0f,0f,1f,0f)
                    val moved = checkNotNull(NativeGeometry.nativeEdit(0, tri, null, null, floatArrayOf(0.5f)))
                    check(moved.size == 9 && moved[2] == 0.5f)
                    val glb = checkNotNull(NativeGeometry.nativeBuildGlbTriangles(0L, 0L, moved, null,
                        40f, 0f, floatArrayOf(1f,1f,1f,1f,0f,0.5f), true))
                    check(glb.size > 28 && String(glb, 0, 4, Charsets.US_ASCII) == "glTF")
                    Log.i("BXRust", "Rust geometry self-test: PASS")
                } else Log.i("BXRust", "C++ compatibility geometry")
            } catch (error: Throwable) {
                Log.e("BXRust", "Rust geometry self-test: FAIL", error)
            }
        }
        WindowCompat.setDecorFitsSystemWindows(window, false)
        WindowInsetsControllerCompat(window, window.decorView).apply {
            hide(WindowInsetsCompat.Type.systemBars()); systemBarsBehavior = WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE
        }
        val root = FrameLayout(this)
        root.setBackgroundColor(Color.rgb(61, 61, 61))
        val am = getSystemService(ActivityManager::class.java)
        val info = ActivityManager.MemoryInfo().also { am.getMemoryInfo(it) }
        val lowMemoryDevice = am.isLowRamDevice || info.totalMem <= 3L * 1024 * 1024 * 1024
        Log.i(TAG, "Low-memory viewport: $lowMemoryDevice")
        // Try OpenGL first on physical devices; a persistent guard prevents native crash loops.
        val gpuPrefs = getSharedPreferences("bx_render", MODE_PRIVATE)
        val emulator = android.os.Build.FINGERPRINT.contains("generic") || android.os.Build.HARDWARE.contains("ranchu") || android.os.Build.HARDWARE.contains("goldfish")
        if (!lowMemoryDevice && !emulator && !gpuPrefs.getBoolean("native_pending_v2", false)) {
            gpuPrefs.edit().putBoolean("native_pending_v2", true).putBoolean("force_gl", true).commit()
            try {
                Log.i(TAG, "Attempting native OpenGL initialization (guard v2)")
                viewport = FilamentViewport(this)
                root.addView(viewport!!, FrameLayout.LayoutParams(-1, -1))
            } catch (t: Throwable) {
                Log.e(TAG, "Native GPU initialization failed; using Three.js", t)
                viewport = null
            }
        } else {
            Log.w(TAG, "Native GPU skipped: low-memory device, emulator or interrupted startup")
        }

        if (applicationInfo.flags and android.content.pm.ApplicationInfo.FLAG_DEBUGGABLE != 0) WebView.setWebContentsDebuggingEnabled(true)
        web = WebView(this).apply {
            setBackgroundColor(Color.TRANSPARENT)  // lets the native viewport show through #view
            with(settings) {
                userAgentString = userAgentString + if (lowMemoryDevice) " BXMemory/low" else " BXMemory/normal"
                javaScriptEnabled = true
                domStorageEnabled = true            // localStorage autosave used by the UI
                allowFileAccess = false
                allowContentAccess = false
                mixedContentMode = WebSettings.MIXED_CONTENT_COMPATIBILITY_MODE
                cacheMode = WebSettings.LOAD_NO_CACHE
                setSupportMultipleWindows(false)
            }
            isLongClickable = false
            overScrollMode = android.view.View.OVER_SCROLL_NEVER
        }
        if (applicationInfo.flags and ApplicationInfo.FLAG_DEBUGGABLE != 0) WebView.setWebContentsDebuggingEnabled(true)
        val assets = WebViewAssetLoader.Builder().setDomain(NativeBridge.HOST)
            .addPathHandler("/assets/", WebViewAssetLoader.AssetsPathHandler(this)).build()
        web.webViewClient = object : WebViewClient() {
        override fun onRenderProcessGone(view: WebView, detail: RenderProcessGoneDetail): Boolean {
            if (rendererGone) return true
            rendererGone = true
            Log.e(TAG, "WebView renderer terminated; crashed=${detail.didCrash()}")
            pendingFileCallback = null
            (view.parent as? ViewGroup)?.removeView(view)
            view.destroy()
            Toast.makeText(this@HybridActivity, "Editor closed. Reopen to restore saved work.", Toast.LENGTH_LONG).show()
            finish()
            return true
        }

            override fun shouldInterceptRequest(v: WebView, r: WebResourceRequest): WebResourceResponse? {
                val u = r.url
                val bridgePath = u.path in listOf("/health", "/bridge/poll", "/bridge/result", "/")
                val local = u.scheme == "http" && u.host in listOf("127.0.0.1", "localhost") && u.port == 3333
                val tunnel = u.scheme == "https" && u.host?.endsWith(".trycloudflare.com") == true && u.port in listOf(-1, 443)
                if (!r.isForMainFrame && bridgePath && (local || tunnel)) return null
                if (r.url.host != NativeBridge.HOST)
                    return WebResourceResponse("text/plain", "utf-8", 403, "Blocked", emptyMap(), ByteArrayInputStream(ByteArray(0)))
                return assets.shouldInterceptRequest(r.url)
            }
            override fun shouldOverrideUrlLoading(v: WebView, r: WebResourceRequest) = r.url.host != NativeBridge.HOST
        }
        web.webChromeClient = object : WebChromeClient() {
            override fun onConsoleMessage(m: ConsoleMessage): Boolean { Log.d("BXWeb", "${m.message()} (${m.sourceId()}:${m.lineNumber()})"); return true }
            override fun onShowFileChooser(w: WebView, cb: ValueCallback<Array<Uri>>, p: WebChromeClient.FileChooserParams): Boolean {
                pendingFileCallback?.onReceiveValue(null)
                pendingFileCallback = cb
                return try { chooser.launch(p.createIntent()); true } catch (_: Throwable) { pendingFileCallback = null; false }
            }
        }
        root.addView(web, ViewGroup.LayoutParams(-1, -1))
        setContentView(root)

        bridge = NativeBridge(this, viewport, this).also { it.install(web) }
        onBackPressedDispatcher.addCallback(this, object : OnBackPressedCallback(true) {
            override fun handleOnBackPressed() {
                val now = System.currentTimeMillis()
                if (now - lastBack < 2000) finish()
                else { lastBack = now; Toast.makeText(this@HybridActivity, "Press back again to exit", Toast.LENGTH_SHORT).show() }
            }
        })
        web.loadUrl("${NativeBridge.ORIGIN}/assets/index.html")
    }

    override fun openClassicEditor() { startActivity(Intent(this, MainActivity::class.java)) }
    override fun saveFile(name: String, bytes: ByteArray) {
        if (pendingSave != null) { Toast.makeText(this, "Finish the current export first", Toast.LENGTH_SHORT).show(); return }
        pendingSave = bytes
        try { saver.launch(name) } catch (e: Exception) { pendingSave = null; Toast.makeText(this, "Export failed: ${e.message}", Toast.LENGTH_LONG).show() }
    }

    override fun onResume() { super.onResume(); if (!rendererGone) web.onResume(); viewport?.resume() }
    override fun onPause() { viewport?.pause(); if (!rendererGone) web.onPause(); super.onPause() }
    override fun onTrimMemory(level: Int) {
        super.onTrimMemory(level)
        if (level >= ComponentCallbacks2.TRIM_MEMORY_RUNNING_LOW) bridge?.trimMemory()
    }
    override fun onDestroy() {
        bridge?.destroy()
        if (!rendererGone) web.destroy()
        viewport?.destroy()
        super.onDestroy()
    }

    companion object { private const val TAG = "BXHybrid" }
}
