package org.studenttrail.preview

import android.annotation.SuppressLint
import android.app.Activity
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Handler
import android.os.Looper
import android.util.Base64
import android.webkit.JavascriptInterface
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebView
import android.webkit.WebViewClient
import expo.modules.kotlin.activityresult.AppContextActivityResultContract
import expo.modules.kotlin.activityresult.AppContextActivityResultLauncher
import expo.modules.kotlin.functions.Coroutine
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import java.io.ByteArrayInputStream
import java.io.ByteArrayOutputStream
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.suspendCancellableCoroutine
import kotlinx.coroutines.withContext
import org.json.JSONObject
import kotlin.coroutines.resume

private const val LIMIT = 16 * 1024 * 1024
private const val FAIL = """{"type":"error","reason":"read"}"""
private const val CANCEL = """{"type":"cancel"}"""

// Request only a transient grant for one file, without taking persistent SAF access.
private class SelectPdf : AppContextActivityResultContract<String, Uri?> {
  override fun createIntent(context: Context, input: String) =
    Intent(Intent.ACTION_OPEN_DOCUMENT).apply {
      addCategory(Intent.CATEGORY_OPENABLE)
      type = "application/pdf"
      addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
      putExtra(Intent.EXTRA_LOCAL_ONLY, true)
    }
  override fun parseResult(input: String, resultCode: Int, intent: Intent?): Uri? =
    intent?.data?.takeIf { resultCode == Activity.RESULT_OK && it.scheme == "content" }
}

// The interface has no methods for navigation, file access, or executing JS.
// Both inputs are single-use and the selected PDF never becomes a browsing context.
private class LocalBridge(
  private var program: String,
  private var document: String,
  private val respond: (String) -> Unit
) {
  @JavascriptInterface fun engine(): String = program.also { program = "" }
  @JavascriptInterface fun input(): String = document.also { document = "" }
  @JavascriptInterface fun report(json: String) = respond(json)
}

class PolicyReaderModule : Module() {
  private var end: ((String) -> Unit)? = null
  private val main = Handler(Looper.getMainLooper())
  @Volatile private var progress = ""
  @Volatile private var current = ""
  override fun definition() = ModuleDefinition {
    Name("PolicyReader")
    lateinit var picker: AppContextActivityResultLauncher<String, Uri?>
    RegisterActivityContracts { picker = registerForActivityResult(SelectPdf()) }
    Function("progress") { progress }
    Function("cancel") { token: String ->
      main.post { if (current == token) { current = ""; end?.invoke(CANCEL) } }
      Unit
    }
    OnDestroy { main.post { current = ""; end?.invoke(CANCEL) } }
    AsyncFunction("pick") Coroutine { token: String ->
      if (current.isNotEmpty()) return@Coroutine FAIL
      current = token
      progress = ""
      try {
        val uri = picker.launch(token) ?: return@Coroutine CANCEL
        val ctx = requireNotNull(appContext.reactContext)
        val pdf = withContext(Dispatchers.IO) {
          ctx.contentResolver.openInputStream(uri)?.use { stream ->
            val out = ByteArrayOutputStream()
            val block = ByteArray(32768)
            while (true) {
              val n = stream.read(block)
              if (n <= 0) break
              if (out.size() + n > LIMIT) return@use null
              out.write(block, 0, n)
            }
            Base64.encodeToString(out.toByteArray(), Base64.NO_WRAP)
          }
        } ?: return@Coroutine """{"type":"error","reason":"size"}"""
        val engine = withContext(Dispatchers.IO) {
          ctx.assets.open("dut-reader.js").bufferedReader().use { it.readText() }
        }
        withContext(Dispatchers.Main) {
          if (current != token) CANCEL else runWorker(ctx, engine, pdf)
        }
      } finally {
        if (current == token) current = ""
      }
    }
  }

  @SuppressLint("SetJavaScriptEnabled")
  private suspend fun runWorker(ctx: Context, engine: String, pdf: String): String =
    suspendCancellableCoroutine { continuation ->
      val web = WebView(ctx)
      val timeout = Runnable { end?.invoke("""{"type":"error","reason":"timeout"}""") }
      var finished = false
      fun finish(value: String) {
        if (finished) return
        finished = true
        end = null
        main.removeCallbacks(timeout)
        web.removeJavascriptInterface("Reader")
        web.stopLoading()
        web.destroy()
        if (continuation.isActive) continuation.resume(value)
      }
      end = ::finish
      continuation.invokeOnCancellation { main.post { finish(CANCEL) } }
      main.postDelayed(timeout, 300000L)
      try {
        web.settings.apply {
          blockNetworkLoads = true
          allowFileAccess = false
          allowContentAccess = false
          domStorageEnabled = false
          javaScriptCanOpenWindowsAutomatically = false
          javaScriptEnabled = true
        }
        web.webViewClient = object : WebViewClient() {
          override fun shouldOverrideUrlLoading(view: WebView, request: WebResourceRequest) = true
          override fun shouldInterceptRequest(view: WebView, request: WebResourceRequest) =
            WebResourceResponse("text/plain", "utf-8", ByteArrayInputStream(ByteArray(0)))
          override fun onRenderProcessGone(view: WebView, detail: android.webkit.RenderProcessGoneDetail): Boolean {
            main.post { finish(FAIL) }
            return true
          }
        }
        web.addJavascriptInterface(LocalBridge(engine,pdf) { raw ->
          main.post {
            if (!finished) {
              val type = if (raw.length <= 3000000) runCatching { JSONObject(raw).optString("type") }.getOrNull() else null
              when (type) {
                "progress" -> progress = raw
                "result", "error" -> finish(raw)
                else -> finish(FAIL)
              }
            }
          }
        }, "Reader")
        web.loadDataWithBaseURL("https://reader.invalid/", """
          <!doctype html><meta charset="utf-8">
          <meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline' 'wasm-unsafe-eval'; worker-src blob:; connect-src 'none'; object-src 'none'">
          <script>
          function fail(){Reader.report('{"type":"error","reason":"read"}')}
          try {
            const w=new Worker(URL.createObjectURL(new Blob([Reader.engine()],{type:'text/javascript'})));
            w.onmessage=e=>Reader.report(JSON.stringify(e.data));
            w.onerror=fail;
            w.postMessage(Reader.input());
          }catch(e){ fail() }
          </script>
        """.trimIndent(), "text/html", "UTF-8", null)
      } catch (_: Exception) { finish(FAIL) }
    }
}
