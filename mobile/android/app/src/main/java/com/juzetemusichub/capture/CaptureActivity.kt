package com.juzetemusichub.capture

import android.annotation.SuppressLint
import android.app.Activity
import android.graphics.Color
import android.graphics.drawable.GradientDrawable
import android.net.Uri
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.view.Gravity
import android.view.View
import android.view.ViewGroup
import android.webkit.CookieManager
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.Button
import android.widget.FrameLayout
import android.widget.LinearLayout
import android.widget.ProgressBar
import android.widget.TextView
import androidx.core.content.ContextCompat
import com.juzetemusichub.AppConstants
import com.juzetemusichub.R

/**
 * Loads the page in a real browser engine so the site's own player performs the media request, and
 * hands that request's URL back.
 *
 * This deliberately avoids rebuilding TikTok's signed API calls: the page is already allowed to play
 * the video, so the URL it fetched is allowed too. We just take it before the player consumes it.
 *
 * The browser stays hidden behind an opaque loading screen: the page keeps running and playing, but
 * the user sees progress instead of TikTok's interface. If nothing is captured — some videos wait for
 * a tap — the screen offers to reveal the page so the user can start playback by hand.
 */
class CaptureActivity : Activity() {

  private var webView: WebView? = null
  private var overlay: View? = null
  private val handler = Handler(Looper.getMainLooper())
  private var revealed = false
  private var reported = false

  @SuppressLint("SetJavaScriptEnabled")
  override fun onCreate(savedInstanceState: Bundle?) {
    super.onCreate(savedInstanceState)
    val target = intent.getStringExtra(EXTRA_URL)
    if (target.isNullOrBlank()) {
      finish()
      return
    }
    CaptureStore.finishActivity = { finish() }

    val web = WebView(this).apply {
      layoutParams = FrameLayout.LayoutParams(
        ViewGroup.LayoutParams.MATCH_PARENT,
        ViewGroup.LayoutParams.MATCH_PARENT,
      )
      setBackgroundColor(Color.BLACK)
      settings.javaScriptEnabled = true
      settings.domStorageEnabled = true
      settings.mediaPlaybackRequiresUserGesture = false
      settings.userAgentString = AppConstants.BROWSER_USER_AGENT
    }
    CookieManager.getInstance().apply {
      setAcceptCookie(true)
      setAcceptThirdPartyCookies(web, true)
    }

    web.webViewClient = object : WebViewClient() {
      /**
       * TikTok regularly redirects a video page to `snssdk1233://aweme/...` to hand it to the native
       * app. Left alone, that kills the web page (and with it the media request we are waiting for),
       * so every non-http scheme is swallowed here.
       */
      override fun shouldOverrideUrlLoading(view: WebView, request: WebResourceRequest): Boolean {
        val scheme = request.url?.scheme?.lowercase()
        return scheme != null && scheme != "http" && scheme != "https"
      }

      @Deprecated("Kept for older WebView versions")
      override fun shouldOverrideUrlLoading(view: WebView, url: String): Boolean {
        val scheme = Uri.parse(url).scheme?.lowercase()
        return scheme != null && scheme != "http" && scheme != "https"
      }

      override fun shouldInterceptRequest(
        view: WebView,
        request: WebResourceRequest,
      ): WebResourceResponse? {
        val url = request.url?.toString()
        if (url != null && CaptureStore.looksLikeMedia(url)) {
          reported = true
          CaptureStore.report(url)
          handler.post { finish() }
        }
        // Never block: the page must keep working while we watch it.
        return super.shouldInterceptRequest(view, request)
      }

      /**
       * Some players only build the media request after the first frame or after a click. If the
       * network watcher has not seen anything, ask the page itself what it is playing.
       */
      override fun onPageFinished(view: WebView, url: String?) {
        super.onPageFinished(view, url)
        // Playback is what triggers the media request, but the user should not hear the video while
        // the loading screen is up. Muting the elements does not stop the download.
        view.evaluateJavascript(
          "(function(){function m(){document.querySelectorAll('video').forEach(function(v){v.muted=true;});}" +
            "m();setInterval(m,500);})()",
          null,
        )
        view.postDelayed({
          view.evaluateJavascript(
            "(function(){var v=document.querySelector('video');return v&&v.currentSrc?v.currentSrc:'';})()",
          ) { raw ->
            val src = raw?.trim('"')?.replace("\\/", "/") ?: return@evaluateJavascript
            if (src.startsWith("http") && CaptureStore.looksLikeMedia(src)) {
              reported = true
              CaptureStore.report(src)
              finish()
            }
          }
        }, SELF_CHECK_DELAY_MS)
      }
    }

    val root = FrameLayout(this)
    root.addView(web)
    val loading = buildOverlay()
    root.addView(loading)
    overlay = loading

    webView = web
    setContentView(root)
    web.loadUrl(target)

    // Если за это время ничего не поймали, скорее всего видео ждёт нажатия — показываем страницу.
    handler.postDelayed({
      if (!isFinishing && !revealed) {
        revealPage()
      }
    }, REVEAL_DELAY_MS)
  }

  private fun buildOverlay(): View {
    val container = LinearLayout(this).apply {
      orientation = LinearLayout.VERTICAL
      gravity = Gravity.CENTER
      setBackgroundColor(ContextCompat.getColor(this@CaptureActivity, R.color.capture_background))
      layoutParams = FrameLayout.LayoutParams(
        ViewGroup.LayoutParams.MATCH_PARENT,
        ViewGroup.LayoutParams.MATCH_PARENT,
      )
      setPadding(48, 48, 48, 48)
    }

    container.addView(
      ProgressBar(this).apply {
        isIndeterminate = true
        layoutParams = LinearLayout.LayoutParams(160, 160)
      },
    )

    container.addView(
      TextView(this).apply {
        text = "Готовим трек…"
        setTextColor(ContextCompat.getColor(this@CaptureActivity, R.color.capture_text))
        textSize = 20f
        gravity = Gravity.CENTER
        setPadding(0, 32, 0, 8)
      },
    )

    container.addView(
      TextView(this).apply {
        text = "Видео загружается в фоне, обычно это пара секунд"
        setTextColor(ContextCompat.getColor(this@CaptureActivity, R.color.capture_muted))
        textSize = 13f
        gravity = Gravity.CENTER
      },
    )

    container.addView(
      Button(this).apply {
        text = "Показать страницу"
        setTextColor(ContextCompat.getColor(this@CaptureActivity, R.color.capture_text))
        background = GradientDrawable().apply {
          cornerRadius = 28f
          setColor(ContextCompat.getColor(this@CaptureActivity, R.color.capture_control))
        }
        setPadding(48, 16, 48, 16)
        val params = LinearLayout.LayoutParams(
          ViewGroup.LayoutParams.WRAP_CONTENT,
          ViewGroup.LayoutParams.WRAP_CONTENT,
        )
        params.topMargin = 48
        layoutParams = params
        setOnClickListener { revealPage() }
      },
    )

    return container
  }

  /** Falls back to the visible page, so a video that waits for a tap is still reachable. */
  private fun revealPage() {
    revealed = true
    overlay?.visibility = View.GONE
  }

  override fun onDestroy() {
    handler.removeCallbacksAndMessages(null)
    webView?.stopLoading()
    webView?.destroy()
    webView = null
    CaptureStore.finishActivity = null
    // Back press or the module's timeout: unblock the waiting promise instead of leaving it hanging.
    if (!reported) {
      CaptureStore.cancelled()
    }
    super.onDestroy()
  }

  companion object {
    const val EXTRA_URL = "capture_url"
    private const val SELF_CHECK_DELAY_MS = 4000L
    private const val REVEAL_DELAY_MS = 12_000L
  }
}
