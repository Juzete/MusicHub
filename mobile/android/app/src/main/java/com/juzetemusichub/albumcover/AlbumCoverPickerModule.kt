package com.juzetemusichub.albumcover

import android.app.Activity
import android.content.Intent
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.net.Uri
import android.webkit.MimeTypeMap
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.BaseActivityEventListener
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.juzetemusichub.AppConstants
import java.io.File

/**
 * Opens the system image picker and copies the chosen picture into the app's covers directory.
 *
 * ACTION_OPEN_DOCUMENT needs no storage permission and gives a temporary read grant for exactly the
 * chosen image. The copy is ours: it survives the grant, stays inside the app sandbox, and can be
 * removed together with the album.
 */
class AlbumCoverPickerModule(reactContext: ReactApplicationContext) :
  ReactContextBaseJavaModule(reactContext) {

  private var pending: Promise? = null
  private var pendingAlbumId: String? = null

  private val listener = object : BaseActivityEventListener() {
    override fun onActivityResult(
      activity: Activity,
      requestCode: Int,
      resultCode: Int,
      data: Intent?,
    ) {
      if (requestCode != REQUEST_CODE) {
        return
      }
      val promise = pending ?: return
      pending = null
      val albumId = pendingAlbumId
      pendingAlbumId = null
      if (resultCode != Activity.RESULT_OK) {
        promise.resolve(null)
        return
      }
      val uri = data?.data
      if (uri == null) {
        promise.resolve(null)
        return
      }
      Thread {
        try {
          val path = copyToCovers(uri, albumId ?: "album")
          val color = averageColor(path)
          promise.resolve(
            Arguments.createMap().apply {
              putString("path", path)
              if (color != null) {
                putString("color", color)
              }
            },
          )
        } catch (error: Throwable) {
          promise.reject(
            "COVER_PICK_FAILED",
            error.message ?: error.javaClass.simpleName,
            error,
          )
        }
      }.start()
    }
  }

  init {
    reactContext.addActivityEventListener(listener)
  }

  override fun getName(): String = "AlbumCoverPicker"

  @ReactMethod
  fun pickImage(albumId: String, promise: Promise) {
    if (pending != null) {
      promise.reject("PICK_BUSY", "Выбор обложки уже открыт")
      return
    }
    if (reactApplicationContext.currentActivity == null) {
      promise.reject("NO_ACTIVITY", "Нет активного экрана")
      return
    }
    val intent = Intent(Intent.ACTION_OPEN_DOCUMENT).apply {
      addCategory(Intent.CATEGORY_OPENABLE)
      type = "image/*"
      addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
    }
    pending = promise
    pendingAlbumId = albumId
    try {
      val started = reactApplicationContext.startActivityForResult(intent, REQUEST_CODE, null)
      if (!started) {
        pending = null
        pendingAlbumId = null
        promise.reject("NO_ACTIVITY", "Нет активного экрана")
      }
    } catch (error: Throwable) {
      pending = null
      pendingAlbumId = null
      promise.reject("COVER_PICK_FAILED", error.message ?: error.javaClass.simpleName, error)
    }
  }

  private fun copyToCovers(uri: Uri, albumId: String): String {
    val resolver = reactApplicationContext.contentResolver
    val mime = resolver.getType(uri)
    val extension = MimeTypeMap.getSingleton()
      .getExtensionFromMimeType(mime)
      ?.lowercase()
      ?.takeIf { it.matches(Regex("[a-z0-9]{1,5}")) }
      ?: "jpg"
    val covers = File(reactApplicationContext.filesDir, AppConstants.COVERS_DIRECTORY).apply {
      mkdirs()
    }
    val safeId = albumId.replace(Regex("[^A-Za-z0-9_-]"), "_")
    val target = File(covers, "album-cover-$safeId-${System.currentTimeMillis()}.$extension")
    try {
      val input = resolver.openInputStream(uri)
        ?: throw IllegalStateException("Не удалось открыть изображение")
      input.use { source ->
        target.outputStream().use { output -> source.copyTo(output) }
      }
      if (target.length() == 0L) {
        throw IllegalStateException("Выбранный файл пуст")
      }
      return target.absolutePath
    } catch (error: Throwable) {
      target.delete()
      throw error
    }
  }

  /** Average colour on a 16×16 downsample; enough for the album tint and cheap to compute. */
  private fun averageColor(path: String): String? {
    val bounds = BitmapFactory.Options().apply { inJustDecodeBounds = true }
    BitmapFactory.decodeFile(path, bounds)
    if (bounds.outWidth <= 0 || bounds.outHeight <= 0) {
      return null
    }
    var sample = 1
    while (bounds.outWidth / sample > 256 || bounds.outHeight / sample > 256) {
      sample *= 2
    }
    val decoded = BitmapFactory.decodeFile(
      path,
      BitmapFactory.Options().apply { inSampleSize = sample },
    ) ?: return null
    return try {
      val scaled = Bitmap.createScaledBitmap(decoded, 16, 16, true)
      var red = 0L
      var green = 0L
      var blue = 0L
      for (y in 0 until scaled.height) {
        for (x in 0 until scaled.width) {
          val pixel = scaled.getPixel(x, y)
          red += android.graphics.Color.red(pixel)
          green += android.graphics.Color.green(pixel)
          blue += android.graphics.Color.blue(pixel)
        }
      }
      if (scaled !== decoded) {
        scaled.recycle()
      }
      val count = 16 * 16
      String.format("#%02X%02X%02X", (red / count).toInt(), (green / count).toInt(), (blue / count).toInt())
    } finally {
      decoded.recycle()
    }
  }

  private companion object {
    const val REQUEST_CODE = 4712
  }
}
