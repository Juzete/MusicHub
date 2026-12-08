package com.juzetemusichub.capture

import android.content.Intent
import android.os.Handler
import android.os.Looper
import android.webkit.CookieManager
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.juzetemusichub.AppConstants
import com.juzetemusichub.importing.ImportControl
import com.juzetemusichub.importing.ImportEvents
import java.io.File
import java.io.FileOutputStream
import java.net.HttpURLConnection
import java.net.URL

/**
 * Two steps that replace the broken extraction path on Android: let the site's own player fetch the
 * video, then download exactly that URL with the same cookies and User-Agent.
 */
class WebCaptureModule(reactContext: ReactApplicationContext) :
  ReactContextBaseJavaModule(reactContext) {

  private val handler = Handler(Looper.getMainLooper())

  override fun getName(): String = "WebCapture"

  /** Opens the page and resolves with the first media URL the player asks for. */
  @ReactMethod
  fun capture(url: String, promise: Promise) {
    var settled = false
    val timeout = Runnable {
      if (!settled) {
        settled = true
        CaptureStore.reset()
        CaptureStore.finishActivity?.invoke()
        promise.reject(
          "CAPTURE_TIMEOUT",
          "Страница не запросила видео за $TIMEOUT_MS мс — возможно, оно не автовоспроизводится",
        )
      }
    }

    CaptureStore.onFound = { found ->
      if (!settled) {
        settled = true
        handler.removeCallbacks(timeout)
        promise.resolve(found)
      }
    }
    CaptureStore.onCancelled = {
      if (!settled) {
        settled = true
        handler.removeCallbacks(timeout)
        promise.reject("CAPTURE_CANCELLED", "Захват отменён")
      }
    }

    try {
      reactApplicationContext.startActivity(
        Intent(reactApplicationContext, CaptureActivity::class.java)
          .putExtra(CaptureActivity.EXTRA_URL, url)
          .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK),
      )
      handler.postDelayed(timeout, TIMEOUT_MS)
    } catch (error: Throwable) {
      settled = true
      CaptureStore.reset()
      promise.reject("CAPTURE_FAILED", error.message ?: error.javaClass.simpleName, error)
    }
  }

  /** Downloads the captured URL into the shared folder the audio importer already reads. */
  @ReactMethod
  fun download(url: String, fileName: String, promise: Promise) {
    Thread {
      try {
        ImportControl.reset()
        val directory = reactApplicationContext.getExternalFilesDir(null)
          ?: throw IllegalStateException("External files directory is unavailable")
        directory.mkdirs()
        val target = File(directory, fileName)

        val connection = (URL(url).openConnection() as HttpURLConnection).apply {
          connectTimeout = 15_000
          readTimeout = 30_000
          instanceFollowRedirects = true
          setRequestProperty("User-Agent", AppConstants.BROWSER_USER_AGENT)
          setRequestProperty("Referer", "https://www.tiktok.com/")
          CookieManager.getInstance().getCookie("https://www.tiktok.com")
            ?.takeIf { it.isNotBlank() }
            ?.let { setRequestProperty("Cookie", it) }
          connect()
        }

        val code = connection.responseCode
        if (code !in 200..299) {
          promise.reject("DOWNLOAD_HTTP_$code", "Сервер ответил $code на захваченный адрес")
          return@Thread
        }

        val total = connection.contentLengthLong
        var copied = 0L
        val buffer = ByteArray(64 * 1024)
        connection.inputStream.use { input ->
          FileOutputStream(target).use { output ->
            var read: Int
            while (input.read(buffer).also { read = it } > 0) {
              ImportControl.check()
              output.write(buffer, 0, read)
              copied += read
              if (total > 0 && (copied / buffer.size) % 8 == 0L) {
                ImportEvents.progress(
                  reactApplicationContext,
                  "download",
                  copied.toDouble() / total,
                  copied,
                )
              }
            }
          }
        }
        connection.disconnect()

        if (target.length() < MIN_BYTES) {
          promise.reject("TOO_SMALL", "Файл слишком мал (${target.length()} Б) — вероятно, это не видео")
          return@Thread
        }

        promise.resolve(
          Arguments.createMap().apply {
            putString("fileName", target.name)
            putDouble("bytes", target.length().toDouble())
            putString("sourceUrl", url.take(120))
          },
        )
      } catch (error: ImportControl.CancelledException) {
        reactApplicationContext.getExternalFilesDir(null)?.let { File(it, fileName).delete() }
        promise.reject("CANCELLED", "Загрузка отменена")
      } catch (error: Throwable) {
        promise.reject("DOWNLOAD_FAILED", error.message ?: error.javaClass.simpleName, error)
      }
    }.start()
  }

  private companion object {
    const val TIMEOUT_MS = 25_000L
    const val MIN_BYTES = 50_000L
  }
}
