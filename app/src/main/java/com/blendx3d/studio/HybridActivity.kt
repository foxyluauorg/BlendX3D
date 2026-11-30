package com.blendx3d.studio

import android.app.Activity
import android.content.ComponentCallbacks2
import android.content.Intent
import android.graphics.Color
import android.graphics.drawable.ColorDrawable
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.view.View
import android.view.WindowManager
import android.webkit.*
import android.widget.FrameLayout
import android.widget.Toast
import com.blendx3d.studio.filament.FilamentPreview
import com.blendx3d.studio.filament.GpuBackend
import org.json.JSONObject

/**
 * The one application screen: a full-screen HTML interface (WebView) with the native Filament viewport embedded directly
 * underneath it, at the rectangle of the HTML 3D viewport. There is no second editor and no preview toggle.
 * The HTML scene is the single authoritative scene; native receives it through [NativeBridge].
 */
internal class HybridActivity : Activity(), NativeHost {
    private val meshMirror = MeshMirror()
    private val sceneMirror = SceneMirror()
    private val textureMirror = TextureMirror()
    private var preview: FilamentPreview? = null
    private var previewStatus = ""
    private lateinit var stack: FrameLayout
    private lateinit var web: WebView
    private var webRendererGone = false
    @Volatile private var lastRect = intArrayOf(-1, -1, -1, -1)
    private var pendingExport: ByteArray? = null
    @Synchronized private fun reserveExport(bytes: ByteArray): Boolean {
        if (pendingExport != null) return false
        pendingExport = bytes
        return true
    }
    @Synchronized private fun takeExport(): ByteArray? = pendingExport.also { pendingExport = null }
    inner class ExportBridge {
        @JavascriptInterface fun save(name: String, mime: String, encoded: String): Boolean {
            if (encoded.length > 22369624 || name.length > 200 || name.isBlank()) return false
            val bytes = try { android.util.Base64.decode(encoded, android.util.Base64.DEFAULT) } catch (e: IllegalArgumentException) { return false }
            if (bytes.size > 16 * 1024 * 1024 || !reserveExport(bytes)) return false
            runOnUiThread {
                try {
                    val intent = Intent(Intent.ACTION_CREATE_DOCUMENT).apply {
                        addCategory(Intent.CATEGORY_OPENABLE)
                        type = if (mime.matches(Regex("[a-zA-Z0-9.+-]+/[a-zA-Z0-9.+-]+"))) mime else "application/octet-stream"
                        putExtra(Intent.EXTRA_TITLE, name.replace('/', '_').replace('\\', '_'))
                    }
                    startActivityForResult(intent, REQ_EXPORT)
                } catch (e: Exception) { takeExport(); Toast.makeText(this@HybridActivity, "Cannot open save picker", Toast.LENGTH_LONG).show() }
            }
            return true
        }
    }
    private var chooser: ValueCallback<Array<Uri>>? = null

    // ------------------------------------------------------------------ NativeHost (called from the WebView thread)
    override val viewportAvailable: Boolean get() = preview != null
    override val backendLabel: String get() = if (preview == null) "WebGL" else GpuBackend.label
    override fun layoutViewport(x: Int, y: Int, w: Int, h: Int, windowW: Int, windowH: Int): Boolean {
        val p = preview ?: return false
        val webW = web.width; val webH = web.height
        if (webW <= 0 || webH <= 0) return false          // not laid out yet: JS retries
        val sx = webW.toFloat() / windowW; val sy = webH.toFloat() / windowH
        val px = (x * sx).toInt().coerceAtLeast(0); val py = (y * sy).toInt().coerceAtLeast(0)
        val pw = (w * sx).toInt().coerceIn(1, webW - px); val ph = (h * sy).toInt().coerceIn(1, webH - py)
        val r = intArrayOf(px, py, pw, ph)
        if (r.contentEquals(lastRect)) return true
        lastRect = r
        runOnUiThread {
            val lp = FrameLayout.LayoutParams(pw, ph).apply { leftMargin = px; topMargin = py }
            p.layoutParams = lp
        }
        return true
    }
    override fun applyFrame(frame: ViewportFrame) { preview?.setFrame(frame) }
    override fun pickHdri(): Boolean {
        runOnUiThread {
            try { startActivityForResult(Intent(Intent.ACTION_OPEN_DOCUMENT).apply { addCategory(Intent.CATEGORY_OPENABLE); type = "*/*" }, REQ_HDRI) }
            catch (e: Exception) { Toast.makeText(this, "Cannot open file picker", Toast.LENGTH_LONG).show() }
        }
        return true
    }
    override fun clearHdri(): Boolean { runOnUiThread { preview?.clearHdri() }; return true }
    override fun stats(): JSONObject = JSONObject().put("backend", backendLabel).put("tier", MemoryBudget.tier.name)
        .put("status", previewStatus).put("meshVersion", meshMirror.version)

    override fun onCreate(state: Bundle?) {
        super.onCreate(state)
        window.setBackgroundDrawable(ColorDrawable(0xFF0E0E10.toInt()))
        window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
        if (Build.VERSION.SDK_INT >= 28) window.attributes = window.attributes.apply { layoutInDisplayCutoutMode = WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES }
        hideSystemBars()
        stack = FrameLayout(this)
        web = WebView(this)
        web.setBackgroundColor(Color.TRANSPARENT)             // the native viewport shows through where the HTML leaves holes
        web.addJavascriptInterface(meshMirror, "BXMeshMirror")
        web.addJavascriptInterface(sceneMirror, "BXSceneMirror")
        // Native geometry bridge disabled in compatibility startup.
        web.addJavascriptInterface(ExportBridge(), "BXExport")
        web.addJavascriptInterface(textureMirror, "BXTextureMirror")
        // Compatibility startup: do not initialize Filament automatically.
        MemoryBudget.init(this)
        previewStatus = "Compatibility mode: WebGL viewport"
        android.util.Log.i("BlendX3D", previewStatus)
        // Native command bridge disabled to prevent capability probes loading JNI.
        stack.addView(web, FrameLayout.LayoutParams(-1, -1))
        setContentView(stack)
        web.settings.apply {
            javaScriptEnabled = true
            domStorageEnabled = true
            allowFileAccess = false
            allowContentAccess = false
            mixedContentMode = WebSettings.MIXED_CONTENT_NEVER_ALLOW
        }
        web.webViewClient = object : WebViewClient() {
            override fun onRenderProcessGone(view: WebView, detail: RenderProcessGoneDetail): Boolean {
                android.util.Log.e("BlendX3D", "WebView renderer exited; crashed=${detail.didCrash()}")
                stack.removeView(view)
                view.destroy()
                webRendererGone = true
                val message = android.widget.TextView(this@HybridActivity).apply {
                    text = "3D renderer stopped. Tap to restart BlendX3D."
                    setTextColor(Color.WHITE)
                    gravity = android.view.Gravity.CENTER
                    setOnClickListener { recreate() }
                }
                stack.addView(message, FrameLayout.LayoutParams(-1, -1))
                return true
            }
            override fun shouldOverrideUrlLoading(view: WebView, request: WebResourceRequest): Boolean = true
            override fun shouldInterceptRequest(view: WebView, request: WebResourceRequest): WebResourceResponse? {
                val u = request.url
                if (u.scheme == "https" && u.host == ASSET_HOST) {
                    val name = u.path?.removePrefix("/") ?: ""
                    if (name in ASSETS) return try {
                        WebResourceResponse(if (name.endsWith(".html")) "text/html" else "application/javascript", "UTF-8", assets.open(name))
                    } catch (e: java.io.IOException) { WebResourceResponse("text/plain", "UTF-8", 404, "Not Found", emptyMap(), null) }
                }
                return WebResourceResponse("text/plain", "UTF-8", 403, "Blocked", emptyMap(), null)   // offline: no external requests
            }
        }
        web.webChromeClient = object : WebChromeClient() {
            override fun onShowFileChooser(v: WebView, cb: ValueCallback<Array<Uri>>, params: FileChooserParams): Boolean {
                chooser?.onReceiveValue(null); chooser = cb
                return try { startActivityForResult(params.createIntent(), REQ_FILE); true } catch (e: Exception) { chooser = null; cb.onReceiveValue(null); true }
            }
        }
        web.loadUrl("https://$ASSET_HOST/index.html")
    }

    @Suppress("DEPRECATION")
    private fun hideSystemBars() {
        if (Build.VERSION.SDK_INT >= 30) {
            window.setDecorFitsSystemWindows(false)
            window.insetsController?.let {
                it.hide(android.view.WindowInsets.Type.systemBars())
                it.systemBarsBehavior = android.view.WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE
            }
        } else {
            window.decorView.systemUiVisibility = View.SYSTEM_UI_FLAG_LAYOUT_STABLE or View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION or
                View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN or View.SYSTEM_UI_FLAG_HIDE_NAVIGATION or View.SYSTEM_UI_FLAG_FULLSCREEN or View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY
        }
    }
    override fun onWindowFocusChanged(hasFocus: Boolean) { super.onWindowFocusChanged(hasFocus); if (hasFocus) hideSystemBars() }

    private fun readHdr(uri: Uri) {
        Thread {
            val bytes = try {
                contentResolver.openInputStream(uri)?.use { input ->
                    val out = java.io.ByteArrayOutputStream(); val buf = ByteArray(65536); var total = 0
                    while (true) { val n = input.read(buf); if (n < 0) break; total += n; if (total > 64 * 1024 * 1024) return@use null; out.write(buf, 0, n) }
                    out.toByteArray()
                }
            } catch (e: Exception) { null }
            runOnUiThread {
                if (bytes == null) Toast.makeText(this, "Cannot read HDRI (max 64 MiB)", Toast.LENGTH_LONG).show()
                else preview?.loadHdri(bytes) ?: Toast.makeText(this, "Native viewport unavailable", Toast.LENGTH_SHORT).show()
            }
        }.start()
    }
    override fun onTrimMemory(level: Int) {
        super.onTrimMemory(level)
        preview?.trimMemory(level >= ComponentCallbacks2.TRIM_MEMORY_RUNNING_CRITICAL)
    }
    override fun onActivityResult(request: Int, result: Int, data: Intent?) {
        super.onActivityResult(request, result, data)
        if (request == REQ_EXPORT) {
            val bytes = takeExport()
            val uri = data?.data
            if (result == RESULT_OK && bytes != null && uri != null) {
                Thread {
                    val message = try {
                        contentResolver.openOutputStream(uri, "w")?.use { it.write(bytes) } ?: error("No output stream")
                        "Export saved"
                    } catch (e: Exception) { "Export failed: " + e.message }
                    runOnUiThread { Toast.makeText(this, message, Toast.LENGTH_LONG).show() }
                }.start()
            }
        }
        if (request == REQ_HDRI && result == RESULT_OK) data?.data?.let { readHdr(it) }
        if (request == REQ_FILE) { chooser?.onReceiveValue(WebChromeClient.FileChooserParams.parseResult(result, data)); chooser = null }
    }
    override fun onPause() { preview?.onPauseView(); if (::web.isInitialized && !webRendererGone) web.onPause(); super.onPause() }
    override fun onResume() { super.onResume(); if (::web.isInitialized && !webRendererGone) web.onResume(); preview?.onResumeView() }
    override fun onDestroy() {
        preview?.let { it.onPauseView(); stack.removeView(it); it.destroy() }; preview = null
        chooser?.onReceiveValue(null); takeExport()
        if (::web.isInitialized && !webRendererGone) {
        for (n in listOf("BXExport", "BXGeometry", "BXTextureMirror", "BXSceneMirror", "BXMeshMirror", "BXNativeBridge")) web.removeJavascriptInterface(n)
        web.destroy()
        }
        super.onDestroy()
    }

    private companion object {
        const val ASSET_HOST = "appassets.androidplatform.net"
        const val REQ_FILE = 101; const val REQ_EXPORT = 102; const val REQ_HDRI = 103
        val ASSETS = setOf("index.html", "three.min.js", "bx-export.js", "bx-geometry.js", "bx-mesh-sync.js", "bx-scene-sync.js", "bx-texture-sync.js", "bx-native.js")
    }
}
