package br.com.mimiliz.calculadora

import android.annotation.SuppressLint
import android.content.ContentValues
import android.net.Uri
import android.os.Bundle
import android.provider.MediaStore
import android.util.Base64
import android.view.WindowManager
import android.webkit.JavascriptInterface
import android.webkit.ValueCallback
import android.webkit.WebChromeClient
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebView
import android.webkit.WebViewClient
import androidx.activity.OnBackPressedCallback
import androidx.activity.result.contract.ActivityResultContracts
import androidx.appcompat.app.AppCompatActivity
import androidx.webkit.WebViewAssetLoader

class MainActivity : AppCompatActivity() {

    private lateinit var web: WebView
    private var arquivoCallback: ValueCallback<Array<Uri>>? = null
    @Volatile private var escolhendoArquivo = false

    private val escolher = registerForActivityResult(ActivityResultContracts.StartActivityForResult()) { r ->
        arquivoCallback?.onReceiveValue(WebChromeClient.FileChooserParams.parseResult(r.resultCode, r.data))
        arquivoCallback = null
        escolhendoArquivo = false
    }

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        // impede print de tela e esconde o conteúdo na lista de apps recentes
        window.setFlags(WindowManager.LayoutParams.FLAG_SECURE, WindowManager.LayoutParams.FLAG_SECURE)

        val loader = WebViewAssetLoader.Builder()
            .addPathHandler("/assets/", WebViewAssetLoader.AssetsPathHandler(this))
            .build()

        web = WebView(this)
        setContentView(web)
        web.settings.apply {
            javaScriptEnabled = true
            domStorageEnabled = true
            mediaPlaybackRequiresUserGesture = false
            allowFileAccess = false
            allowContentAccess = true
            setSupportZoom(false)
        }
        web.webViewClient = object : WebViewClient() {
            override fun shouldInterceptRequest(view: WebView, request: WebResourceRequest): WebResourceResponse? =
                loader.shouldInterceptRequest(request.url)
            override fun shouldOverrideUrlLoading(view: WebView, request: WebResourceRequest): Boolean =
                request.url.host != "appassets.androidplatform.net"
        }
        web.webChromeClient = object : WebChromeClient() {
            override fun onShowFileChooser(
                view: WebView, callback: ValueCallback<Array<Uri>>, params: FileChooserParams
            ): Boolean {
                arquivoCallback?.onReceiveValue(null)
                arquivoCallback = callback
                escolhendoArquivo = true
                return try {
                    escolher.launch(params.createIntent())
                    true
                } catch (e: Exception) {
                    arquivoCallback = null
                    escolhendoArquivo = false
                    false
                }
            }
        }
        instancia = this
        web.addJavascriptInterface(Ponte(), "Android")
        web.loadUrl("https://appassets.androidplatform.net/assets/index.html")

        onBackPressedDispatcher.addCallback(this, object : OnBackPressedCallback(true) {
            override fun handleOnBackPressed() {
                web.evaluateJavascript("window.voltar ? window.voltar() : 'fim'") { r ->
                    when (r) {
                        "\"ok\"" -> {}
                        "\"min\"" -> moveTaskToBack(true)   // conversa aberta: só minimiza
                        else -> finish()
                    }
                }
            }
        })
    }

    // Minimizou: a conversa continua conectada, mas fica escondida atrás da calculadora.
    override fun onStop() {
        super.onStop()
        if (!escolhendoArquivo) web.evaluateJavascript("window.esconder && window.esconder()", null)
    }

    // Fechou de vez: sai da sala e apaga tudo nos dois aparelhos.
    fun encerrar() {
        runOnUiThread { web.evaluateJavascript("window.sairPorFora && window.sairPorFora()", null) }
    }

    override fun onDestroy() {
        if (instancia === this) instancia = null
        web.evaluateJavascript("window.sairPorFora && window.sairPorFora()", null)
        ServicoConexao.parar(this)
        web.clearCache(true)
        web.destroy()
        super.onDestroy()
    }

    companion object {
        @Volatile var instancia: MainActivity? = null
    }

    inner class Ponte {
        @JavascriptInterface
        fun escolhendo() { escolhendoArquivo = true }

        // mantém a conexão viva enquanto há uma sala aberta
        @JavascriptInterface
        fun conectado(ligado: Boolean) {
            if (ligado) ServicoConexao.iniciar(this@MainActivity) else ServicoConexao.parar(this@MainActivity)
        }

        @JavascriptInterface
        fun salvar(nome: String, tipo: String, base64: String): Boolean = try {
            val bytes = Base64.decode(base64, Base64.DEFAULT)
            val valores = ContentValues().apply {
                put(MediaStore.Downloads.DISPLAY_NAME, nome.replace(Regex("[\\\\/:*?\"<>|]"), "_").take(120))
                put(MediaStore.Downloads.MIME_TYPE, tipo.ifBlank { "application/octet-stream" })
            }
            val uri = contentResolver.insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, valores)
            if (uri == null) false else {
                contentResolver.openOutputStream(uri)?.use { it.write(bytes) }
                true
            }
        } catch (e: Exception) { false }
    }
}
