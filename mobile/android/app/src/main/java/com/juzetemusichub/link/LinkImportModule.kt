package com.juzetemusichub.link

import android.media.MediaMetadataRetriever
import com.chaquo.python.Python
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.facebook.react.bridge.WritableMap
import com.juzetemusichub.AppConstants
import com.juzetemusichub.importing.ImportControl
import com.juzetemusichub.importing.ImportEvents
import dev.ffmpegkit_maintained.ytdlp.DownloadProgressCallback
import dev.ffmpegkit_maintained.ytdlp.LogCallback
import dev.ffmpegkit_maintained.ytdlp.YtDlp
import dev.ffmpegkit_maintained.ytdlp.YtDlpRequest
import java.io.File

/**
 * Turns a supported site link into a local audio file.
 *
 * The resolution is delegated to yt-dlp, bundled with its own Python runtime: writing our own
 * extractor would mean re-implementing a service's private API and maintaining it forever, which
 * ADR-0002 rules out. The price is honesty about fragility — a link fails when the site changes,
 * and the user sees that failure instead of a silent no-op.
 *
 * The AAR we depend on froze yt-dlp at build time (2.0.2 ships 2026.6.9 while upstream was already
 * at 2026.11.23). Extractor bugs live precisely in that gap, so a newer pure-Python yt-dlp is shipped
 * as an asset and put first on `sys.path` before the first import.
 */
class LinkImportModule(reactContext: ReactApplicationContext) :
  ReactContextBaseJavaModule(reactContext) {

  override fun getName(): String = "LinkImport"

  /**
   * Accepts a Netscape-format cookies file shared from a browser and keeps it for yt-dlp.
   *
   * This is the cheap alternative to TLS impersonation: the server sees a request that carries a
   * real session, which is what most "unexpected response" refusals actually check for.
   */
  @ReactMethod
  fun setCookies(fileName: String, promise: Promise) {
    try {
      val source = File(reactApplicationContext.getExternalFilesDir(null), fileName)
      if (!source.isFile) {
        promise.reject("NO_INPUT", "Файл cookies не найден: $fileName")
        return
      }
      val text = source.readText()
      val cookieLines = text.lines().count { line ->
        !line.startsWith("#") && line.split('\t').size >= 7
      }
      if (cookieLines == 0) {
        promise.reject(
          "BAD_COOKIES",
          "Это не cookies.txt в формате Netscape: нет ни одной строки из 7 полей через табуляцию",
        )
        return
      }
      val target = File(reactApplicationContext.filesDir, AppConstants.COOKIES_FILE)
      source.copyTo(target, overwrite = true)
      promise.resolve(cookieStatusMap(text = text, cookieLines = cookieLines))
    } catch (error: Throwable) {
      promise.reject("COOKIE_IMPORT_FAILED", error.message ?: error.javaClass.simpleName, error)
    }
  }

  @ReactMethod
  fun getCookieStatus(promise: Promise) {
    val file = File(reactApplicationContext.filesDir, AppConstants.COOKIES_FILE)
    if (!file.isFile) {
      promise.resolve(
        Arguments.createMap().apply {
          putBoolean("present", false)
          putInt("cookies", 0)
          putBoolean("hasTiktok", false)
        },
      )
      return
    }
    val text = file.readText()
    val cookieLines = text.lines().count { line -> !line.startsWith("#") && line.split('\t').size >= 7 }
    promise.resolve(cookieStatusMap(text, cookieLines))
  }

  @ReactMethod
  fun clearCookies(promise: Promise) {
    File(reactApplicationContext.filesDir, AppConstants.COOKIES_FILE).delete()
    promise.resolve(null)
  }

  private fun cookieStatusMap(text: String, cookieLines: Int): WritableMap =
    Arguments.createMap().apply {
      putBoolean("present", true)
      putInt("cookies", cookieLines)
      putBoolean("hasTiktok", text.contains("tiktok", ignoreCase = true))
    }

  private fun cookiesFile(): File? =
    File(reactApplicationContext.filesDir, AppConstants.COOKIES_FILE).takeIf { it.isFile }

  @ReactMethod
  fun resolve(url: String, promise: Promise) {
    val trimmed = url.trim()
    if (!trimmed.startsWith("http://") && !trimmed.startsWith("https://")) {
      promise.reject("BAD_URL", "Ожидалась ссылка http(s), получено: ${trimmed.take(40)}")
      return
    }

    // yt-dlp blocks its own thread for the whole download: run it off the JS queue.
    Thread {
      var activeVersion = "?"
      try {
        ImportControl.reset()
        YtDlp.init(reactApplicationContext)
        activeVersion = overrideBundledYtDlp()
        val patchedVersion = activeVersion

        val directory = File(reactApplicationContext.filesDir, AppConstants.AUDIO_DIRECTORY).apply { mkdirs() }
        val before = directory.listFiles()?.map { it.name }?.toSet() ?: emptySet()

        val request = YtDlpRequest(trimmed)
          // The timestamp prefix keeps every import a distinct file: re-importing the same link must
          // not be mistaken for "nothing was downloaded".
          .setOutputTemplate(File(directory, "link-${System.currentTimeMillis()}-%(id)s.%(ext)s").absolutePath)
          // Audio only: no re-encoding, so nothing depends on a bundled ffmpeg binary.
          .addOption("-f", "bestaudio[ext=m4a]/bestaudio/best")
          .addOption("--no-playlist")
          .addOption("--restrict-filenames")
          .addOption("--no-warnings")
          .addOption("--user-agent", AppConstants.BROWSER_USER_AGENT)

        cookiesFile()?.let { cookies -> request.addOption("--cookies", cookies.absolutePath) }

        val log = StringBuilder()
        val future = YtDlp.executeDebug(
          request,
          LogCallback { line, _ -> synchronized(log) { log.append(line).append('\n') } },
          DownloadProgressCallback { progress, bytes, _ ->
            ImportEvents.progress(
              reactApplicationContext,
              "download",
              progress.toDouble(),
              bytes,
            )
          },
        )
        ImportControl.watch(future)
        val response = future.get()

        if (ImportControl.isCancelled) {
          promise.reject("CANCELLED", "Импорт отменён")
          return@Thread
        }

        if (response.exitCode != 0) {
          val detail = synchronized(log) { log.toString() }.trim().takeLast(400)
          promise.reject(
            "LINK_FAILED",
            "yt-dlp $patchedVersion завершился с кодом ${response.exitCode}: $detail",
          )
          return@Thread
        }

        val created = directory.listFiles()
          ?.filter { it.isFile && it.name !in before }
          ?.maxByOrNull { it.lastModified() }
        if (created == null) {
          promise.reject("NO_FILE", "yt-dlp не создал файл — вероятно, ссылка не поддерживается")
          return@Thread
        }

        promise.resolve(
          Arguments.createMap().apply {
            putString("path", created.absolutePath)
            putString("fileName", created.name)
            putString("title", created.nameWithoutExtension.replace(Regex("^link-\\d+-"), ""))
            putDouble("bytes", created.length().toDouble())
            putDouble("durationMs", durationMs(created).toDouble())
            putString("ytdlpVersion", patchedVersion)
          },
        )
      } catch (error: ImportControl.CancelledException) {
        promise.reject("CANCELLED", "Импорт отменён")
      } catch (error: java.util.concurrent.CancellationException) {
        promise.reject("CANCELLED", "Импорт отменён")
      } catch (error: Throwable) {
        promise.reject(
          "LINK_FAILED",
          "yt-dlp $activeVersion: ${error.message ?: error.javaClass.simpleName}",
          error,
        )
      }
    }.start()
  }

  /**
   * Copies the shipped yt-dlp zip out of assets and puts it first on `sys.path`, so the runner's
   * `import yt_dlp` picks the new extractors instead of the ones frozen inside the AAR.
   * Returns the version that will actually be used.
   */
  private fun overrideBundledYtDlp(): String {
    val target = File(reactApplicationContext.filesDir, "ytdlp/$YT_DLP_ASSET")
    if (!target.isFile || target.length() == 0L) {
      target.parentFile?.mkdirs()
      reactApplicationContext.assets.open("ytdlp/$YT_DLP_ASSET").use { input ->
        target.outputStream().use { output -> input.copyTo(output) }
      }
    }
    val python = Python.getInstance()
    val sys = python.getModule("sys")
    val path = sys.get("path") ?: throw IllegalStateException("Python sys.path is unavailable")
    // Idempotent: inserting twice would be harmless, but keeping the list clean helps debugging.
    val alreadyThere = path.callAttr("__contains__", target.absolutePath).toJava(Boolean::class.java)
    if (alreadyThere != true) {
      path.callAttr("insert", 0, target.absolutePath)
    }
    return python.getModule("yt_dlp.version").get("__version__").toString()
  }

  private fun durationMs(file: File): Long {
    val retriever = MediaMetadataRetriever()
    return try {
      retriever.setDataSource(file.absolutePath)
      retriever.extractMetadata(MediaMetadataRetriever.METADATA_KEY_DURATION)?.toLongOrNull() ?: 0L
    } catch (_: Throwable) {
      0L
    } finally {
      retriever.release()
    }
  }

  private companion object {
    const val YT_DLP_ASSET = "yt_dlp_patch.zip"
  }
}
