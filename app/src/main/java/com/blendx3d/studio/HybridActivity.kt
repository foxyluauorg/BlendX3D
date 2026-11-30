package com.blendx3d.studio

import android.app.Activity
import android.os.Bundle
import android.content.Intent
import android.net.Uri
import android.webkit.*
import android.widget.*
import android.view.ViewGroup
import android.view.Gravity
import android.view.View
import com.blendx3d.studio.filament.FilamentPreview
import com.blendx3d.studio.filament.GpuBackend

class HybridActivity : Activity() {
    private val meshMirror = MeshMirror()
    private val sceneMirror = SceneMirror()
    private val textureMirror = TextureMirror()
    /** Filament (Vulkan/GLES) viewport; [fallbackPreview] is the Milestone 7-9 GLES3 viewer, used only if Filament cannot start. */
    private var preview: FilamentPreview? = null
    private var fallbackPreview: NativePreview? = null
    private var previewControls: View? = null
    private lateinit var stack: FrameLayout
    private lateinit var statusView: TextView
    private lateinit var web: WebView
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
                    startActivityForResult(intent, 102)
                } catch (e: Exception) { takeExport(); Toast.makeText(this@HybridActivity, "Cannot open save picker", Toast.LENGTH_LONG).show() }
            }
            return true
        }
    }
    private var chooser: ValueCallback<Array<Uri>>? = null
    override fun onCreate(state: Bundle?) {
        super.onCreate(state)
        val root = LinearLayout(this).apply { orientation = LinearLayout.VERTICAL }
        val native = Button(this).apply { text = "Open native Studio editor"; setOnClickListener { startActivity(Intent(this@HybridActivity, MainActivity::class.java)) } }
        root.addView(native, ViewGroup.LayoutParams(-1,-2))
        web = WebView(this)
        web.addJavascriptInterface(meshMirror, "BXMeshMirror")
        web.addJavascriptInterface(sceneMirror, "BXSceneMirror")
        web.addJavascriptInterface(GeometryBridge(), "BXGeometry")
        web.addJavascriptInterface(ExportBridge(), "BXExport")
        web.addJavascriptInterface(textureMirror, "BXTextureMirror")
        stack = FrameLayout(this)
        stack.addView(web, FrameLayout.LayoutParams(-1,-1))
        root.addView(stack, LinearLayout.LayoutParams(-1,0,1f))
        val toggle = Button(this).apply { text = "Toggle native GPU preview"; setOnClickListener { togglePreview() } }
        root.addView(toggle, 1)
        setContentView(root)
        web.settings.apply {
            javaScriptEnabled = true
            domStorageEnabled = true
            allowFileAccess = false
            allowContentAccess = false
            mixedContentMode = WebSettings.MIXED_CONTENT_NEVER_ALLOW
        }
        web.webViewClient = object : WebViewClient() {
            override fun shouldOverrideUrlLoading(view: WebView, request: WebResourceRequest): Boolean = true
            override fun shouldInterceptRequest(view: WebView, request: WebResourceRequest): WebResourceResponse? {
                val u = request.url
                if (u.toString() == "https://appassets.androidplatform.net/index.html") return WebResourceResponse("text/html", "UTF-8", assets.open("index.html"))
                if (u.toString() == "https://appassets.androidplatform.net/bx-mesh-sync.js") return WebResourceResponse("application/javascript", "UTF-8", assets.open("bx-mesh-sync.js"))
                if (u.toString() == "https://appassets.androidplatform.net/bx-scene-sync.js") return WebResourceResponse("application/javascript", "UTF-8", assets.open("bx-scene-sync.js"))
                if (u.toString() == "https://appassets.androidplatform.net/bx-texture-sync.js") return WebResourceResponse("application/javascript", "UTF-8", assets.open("bx-texture-sync.js"))
                if (u.toString() == "https://appassets.androidplatform.net/bx-export.js") return WebResourceResponse("application/javascript", "UTF-8", assets.open("bx-export.js"))
                if (u.toString() == "https://appassets.androidplatform.net/bx-geometry.js") return WebResourceResponse("application/javascript", "UTF-8", assets.open("bx-geometry.js"))
                if (u.toString() == "https://appassets.androidplatform.net/three.min.js") {
                    return try { WebResourceResponse("application/javascript", "UTF-8", assets.open("three.min.js")) } catch (e: java.io.IOException) { WebResourceResponse("text/plain", "UTF-8", 404, "Not Found", emptyMap(), null) }
                }
                return WebResourceResponse("text/plain", "UTF-8", 403, "Blocked", emptyMap(), null)
            }
        }
        web.webChromeClient = object : WebChromeClient() {
            override fun onShowFileChooser(v: WebView, cb: ValueCallback<Array<Uri>>, params: FileChooserParams): Boolean {
                chooser?.onReceiveValue(null); chooser = cb
                return try { startActivityForResult(params.createIntent(), 101); true } catch (e: Exception) { chooser = null; cb.onReceiveValue(null); true }
            }
        }
        web.loadUrl("https://appassets.androidplatform.net/index.html")
    }

    private fun togglePreview() {
        if (preview != null || fallbackPreview != null) { closePreview(); return }
        // The WebView stays VISIBLE underneath: hiding it would make document.hidden true and stop the scene sync timers.
        val view = try { FilamentPreview(this, meshMirror, textureMirror, sceneMirror,
            onSelect = { id -> web.evaluateJavascript("window.BXSelectById&&window.BXSelectById(" + org.json.JSONObject.quote(id) + ")", null) },
            onStatus = { msg -> if (::statusView.isInitialized) statusView.text = msg }) } catch (t: Throwable) { null }
        if (view != null) {
            preview = view
            stack.addView(view, FrameLayout.LayoutParams(-1,-1))
            val bar = buildPreviewControls(view); previewControls = bar
            stack.addView(bar, FrameLayout.LayoutParams(-2,-2, Gravity.TOP or Gravity.END))
            view.onResumeView()
        } else {
            val old = NativePreview(this, meshMirror, sceneMirror); fallbackPreview = old
            stack.addView(old, FrameLayout.LayoutParams(-1,-1))
            Toast.makeText(this, "Filament unavailable - using OpenGL ES 3 preview", Toast.LENGTH_LONG).show()
        }
    }
    private fun closePreview() {
        preview?.let { it.onPauseView(); stack.removeView(it); it.destroy() }; preview = null
        fallbackPreview?.let { it.onPause(); stack.removeView(it) }; fallbackPreview = null
        previewControls?.let { stack.removeView(it) }; previewControls = null
    }
    private fun buildPreviewControls(p: FilamentPreview): View {
        val col = LinearLayout(this).apply { orientation = LinearLayout.VERTICAL; setPadding(8, 8, 8, 8) }
        statusView = TextView(this).apply { textSize = 11f; setTextColor(0xFFE0E0E0.toInt()); setBackgroundColor(0x88000000.toInt()); setPadding(10, 4, 10, 4) }
        statusView.text = "Filament · " + p.backendLabel
        fun btn(label: String, action: () -> Unit) = Button(this).apply { text = label; textSize = 11f; isAllCaps = false; setOnClickListener { action() } }
        var bg = false
        col.addView(statusView)
        col.addView(btn("Load HDRI") { startActivityForResult(Intent(Intent.ACTION_OPEN_DOCUMENT).apply { addCategory(Intent.CATEGORY_OPENABLE); type = "*/*" }, 103) })
        col.addView(btn("HDRI background") { bg = !bg; p.setHdriBackground(bg) })
        col.addView(btn("Clear HDRI") { p.clearHdri() })
        col.addView(btn("Reset camera") { p.resetCamera() })
        col.addView(btn("Backend: " + p.backendLabel) {
            // switching backend requires a new Engine: persist the choice and rebuild the preview
            GpuBackend.forceGles(this, GpuBackend.label == "Vulkan"); closePreview(); togglePreview()
        })
        return col
    }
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
                else preview?.loadHdri(bytes) ?: Toast.makeText(this, "Open the native GPU preview first", Toast.LENGTH_SHORT).show()
            }
        }.start()
    }
    override fun onTrimMemory(level: Int) {
        super.onTrimMemory(level)
        preview?.trimMemory(level >= android.content.ComponentCallbacks2.TRIM_MEMORY_RUNNING_CRITICAL)
    }
    override fun onActivityResult(request: Int, result: Int, data: Intent?) {
        super.onActivityResult(request,result,data)
        if (request == 102) {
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
        if (request == 103 && result == RESULT_OK) data?.data?.let { readHdr(it) }
        if (request == 101) { chooser?.onReceiveValue(WebChromeClient.FileChooserParams.parseResult(result,data)); chooser = null }
    }
    override fun onPause() { preview?.onPauseView(); fallbackPreview?.onPause(); web.onPause(); super.onPause() }
    override fun onResume() { super.onResume(); web.onResume(); preview?.onResumeView(); fallbackPreview?.onResume() }
    override fun onDestroy() { closePreview(); chooser?.onReceiveValue(null); takeExport(); web.removeJavascriptInterface("BXExport"); web.removeJavascriptInterface("BXGeometry"); web.removeJavascriptInterface("BXTextureMirror"); web.removeJavascriptInterface("BXSceneMirror"); web.removeJavascriptInterface("BXMeshMirror"); web.destroy(); super.onDestroy() }
}
