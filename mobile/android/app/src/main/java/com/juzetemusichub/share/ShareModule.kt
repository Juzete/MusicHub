package com.juzetemusichub.share

import android.net.Uri
import android.provider.OpenableColumns
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import java.io.File
import java.io.IOException

/**
 * Turns whatever was shared into a local file the importer already understands.
 *
 * The share sheet hands us a content:// URI that belongs to another app; we copy the bytes into our
 * own external files directory once, so later extraction and playback never depend on a permission
 * that can be revoked when the sending app goes away.
 */
class ShareModule(reactContext: ReactApplicationContext) :
  ReactContextBaseJavaModule(reactContext) {

  init {
    // Lets a running app react to a share instead of waiting for a restart.
    ShareBridge.onPending = {
      reactApplicationContext.emitDeviceEvent("sharePending")
    }
  }

  override fun getName(): String = "ShareImport"

  /**
   * Reads the clipboard for the "Copy link → paste here" flow. Android only allows this while our
   * own activity is focused, which is exactly when the button is pressed.
   */
  @ReactMethod
  fun readClipboard(promise: Promise) {
    try {
      val clipboard = reactApplicationContext.getSystemService(android.content.Context.CLIPBOARD_SERVICE)
        as? android.content.ClipboardManager
      val text = clipboard?.primaryClip
        ?.takeIf { it.itemCount > 0 }
        ?.getItemAt(0)
        ?.coerceToText(reactApplicationContext)
        ?.toString()
      promise.resolve(text)
    } catch (error: Throwable) {
      promise.reject("CLIPBOARD_FAILED", error.message ?: error.javaClass.simpleName, error)
    }
  }

  @ReactMethod
  fun consume(promise: Promise) {
    val uri = ShareBridge.pendingUri
    if (uri == null) {
      val text = ShareBridge.pendingText
      ShareBridge.clear()
      if (text.isNullOrBlank()) {
        promise.resolve(null)
        return
      }
      // A link instead of a file: reported as such, resolved later by the link importer.
      promise.resolve(
        Arguments.createMap().apply {
          putString("kind", "link")
          putString("value", text)
        },
      )
      return
    }

    try {
      val directory = reactApplicationContext.getExternalFilesDir(null)
        ?: throw IOException("External files directory is unavailable")
      directory.mkdirs()
      val displayName = resolveDisplayName(uri)
      val target = File(directory, displayName)
      reactApplicationContext.contentResolver.openInputStream(uri)?.use { input ->
        target.outputStream().use { output -> input.copyTo(output) }
      } ?: throw IOException("Cannot open the shared payload")

      ShareBridge.clear()
      promise.resolve(
        Arguments.createMap().apply {
          putString("kind", "file")
          putString("fileName", target.name)
          // The local prefix is ours, not the sender's: it should not leak into the album title.
          putString("title", target.nameWithoutExtension.removePrefix("shared-"))
          putDouble("bytes", target.length().toDouble())
        },
      )
    } catch (error: Throwable) {
      ShareBridge.clear()
      promise.reject("SHARE_COPY_FAILED", error.message ?: error.javaClass.simpleName, error)
    }
  }

  /** Prefers the sender's own display name; falls back to the URI tail plus an extension for its type. */
  private fun resolveDisplayName(uri: Uri): String {
    var name: String? = null
    try {
      reactApplicationContext.contentResolver.query(uri, null, null, null, null)?.use { cursor ->
        val index = cursor.getColumnIndex(OpenableColumns.DISPLAY_NAME)
        if (index >= 0 && cursor.moveToFirst()) {
          name = cursor.getString(index)
        }
      }
    } catch (_: Throwable) {
    }
    val base = (name ?: uri.lastPathSegment ?: "shared-${System.currentTimeMillis()}")
      .substringAfterLast('/')
      .replace(Regex("[^A-Za-z0-9._-]"), "_")
    val hasExtension = base.substringAfterLast('.', "").length in 2..5
    if (hasExtension) return "shared-$base"
    val extension = when (reactApplicationContext.contentResolver.getType(uri)?.substringBefore('/')) {
      "video" -> "mp4"
      "audio" -> "m4a"
      else -> "bin"
    }
    return "shared-$base.$extension"
  }
}
