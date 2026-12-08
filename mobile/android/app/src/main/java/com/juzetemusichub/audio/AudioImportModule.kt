package com.juzetemusichub.audio

import android.graphics.Bitmap
import android.graphics.Color
import android.media.MediaCodec
import android.media.MediaExtractor
import android.media.MediaFormat
import android.media.MediaMetadataRetriever
import android.media.MediaMuxer
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.juzetemusichub.AppConstants
import java.io.File
import java.io.FileOutputStream
import java.nio.ByteBuffer

/**
 * Pulls the audio track out of a video file and writes it as a standalone audio file.
 *
 * Uses only the platform demuxer/muxer: no transcoding, no third-party binaries. The audio stream is
 * copied sample-for-sample, so the result is the original audio at its original quality.
 *
 * For video sources it also grabs one frame as the cover and computes a dominant color from it
 * (ADR-0010); audio-only files simply have no cover. Input is read from the app's external files
 * directory (writable over adb, readable by the app without any storage permission); output goes to
 * the app's internal files directory.
 */
class AudioImportModule(reactContext: ReactApplicationContext) :
  ReactContextBaseJavaModule(reactContext) {

  override fun getName(): String = "AudioImport"

  @ReactMethod
  fun extractAudio(inputName: String, promise: Promise) {
    val inputDir = reactApplicationContext.getExternalFilesDir(null)
    val input = File(inputDir, inputName)
    if (!input.isFile) {
      promise.reject("NO_INPUT", "Input video not found: ${input.absolutePath}")
      return
    }

    val outputDir = File(reactApplicationContext.filesDir, AppConstants.AUDIO_DIRECTORY).apply {
      mkdirs()
    }
    val output = File(outputDir, input.nameWithoutExtension + ".m4a")

    var extractor: MediaExtractor? = null
    var muxer: MediaMuxer? = null
    try {
      if (output.exists() && !output.delete()) {
        promise.reject("OUTPUT_LOCKED", "Cannot replace ${output.absolutePath}")
        return
      }

      extractor = MediaExtractor().apply { setDataSource(input.absolutePath) }

      var audioTrack = -1
      var format: MediaFormat? = null
      var hasVideo = false
      for (i in 0 until extractor.trackCount) {
        val candidate = extractor.getTrackFormat(i)
        val mime = candidate.getString(MediaFormat.KEY_MIME) ?: continue
        if (mime.startsWith("video/")) hasVideo = true
        if (audioTrack < 0 && mime.startsWith("audio/")) {
          audioTrack = i
          format = candidate
        }
      }
      val audioFormat = format
      if (audioTrack < 0 || audioFormat == null) {
        promise.reject("NO_AUDIO_TRACK", "No audio track in ${input.name}")
        return
      }
      extractor.selectTrack(audioTrack)

      muxer = MediaMuxer(output.absolutePath, MediaMuxer.OutputFormat.MUXER_OUTPUT_MPEG_4)
      val outTrack = muxer.addTrack(audioFormat)
      muxer.start()

      val maxInputSize =
        if (audioFormat.containsKey(MediaFormat.KEY_MAX_INPUT_SIZE)) {
          audioFormat.getInteger(MediaFormat.KEY_MAX_INPUT_SIZE)
        } else {
          256 * 1024
        }
      val buffer = ByteBuffer.allocate(maxInputSize)
      val info = MediaCodec.BufferInfo()
      var samples = 0L

      while (true) {
        val size = extractor.readSampleData(buffer, 0)
        if (size < 0) break
        info.offset = 0
        info.size = size
        info.presentationTimeUs = extractor.sampleTime
        info.flags = extractor.sampleFlags
        muxer.writeSampleData(outTrack, buffer, info)
        samples += 1
        if (!extractor.advance()) break
      }

      muxer.stop()
      muxer.release()
      muxer = null
      extractor.release()
      extractor = null

      val sourceDurationUs =
        if (audioFormat.containsKey(MediaFormat.KEY_DURATION)) {
          audioFormat.getLong(MediaFormat.KEY_DURATION)
        } else {
          -1L
        }

      // Measure the written file independently, so duration parity is evidence and not an echo of
      // the source metadata we already had in hand. Released explicitly: MediaMetadataRetriever only
      // became AutoCloseable in API 29, and our minSdk is 24.
      val retriever = MediaMetadataRetriever()
      val outputDurationMs = try {
        retriever.setDataSource(output.absolutePath)
        retriever.extractMetadata(MediaMetadataRetriever.METADATA_KEY_DURATION)?.toLongOrNull() ?: -1L
      } finally {
        retriever.release()
      }

      val source = if (hasVideo) "video" else "audio-file"
      val cover = extractCover(input, input.nameWithoutExtension)

      val result = Arguments.createMap().apply {
        putString("outputPath", output.absolutePath)
        putString("mime", audioFormat.getString(MediaFormat.KEY_MIME))
        putDouble("sourceDurationMs", sourceDurationUs / 1000.0)
        putDouble("outputDurationMs", outputDurationMs.toDouble())
        putDouble("bytes", output.length().toDouble())
        putDouble("samples", samples.toDouble())
        putString("coverPath", cover?.first)
        putString("coverColor", cover?.second)
        putString("source", source)
      }
      promise.resolve(result)
    } catch (error: Throwable) {
      promise.reject("EXTRACT_FAILED", error.message ?: error.javaClass.simpleName, error)
    } finally {
      try {
        muxer?.release()
      } catch (_: Throwable) {
      }
      try {
        extractor?.release()
      } catch (_: Throwable) {
      }
    }
  }

  /** Grabs a frame near 1 s (or the first frame) and writes it as a JPEG cover. */
  private fun extractCover(input: File, name: String): Pair<String, String>? {
    val retriever = MediaMetadataRetriever()
    return try {
      retriever.setDataSource(input.absolutePath)
      val frame =
        retriever.getFrameAtTime(1_000_000, MediaMetadataRetriever.OPTION_CLOSEST_SYNC)
          ?: retriever.getFrameAtTime(0, MediaMetadataRetriever.OPTION_CLOSEST_SYNC)
          ?: return null
      val coversDir = File(reactApplicationContext.filesDir, AppConstants.COVERS_DIRECTORY).apply {
        mkdirs()
      }
      val coverFile = File(coversDir, "$name.jpg")
      FileOutputStream(coverFile).use { out ->
        frame.compress(Bitmap.CompressFormat.JPEG, 90, out)
      }
      val color = dominantColor(frame)
      frame.recycle()
      coverFile.absolutePath to color
    } catch (_: Throwable) {
      null
    } finally {
      retriever.release()
    }
  }

  /** Average color of a downsampled frame as `#RRGGBB`; deterministic and dependency-free. */
  private fun dominantColor(bitmap: Bitmap): String {
    val scaled = Bitmap.createScaledBitmap(bitmap, 16, 16, true)
    var red = 0L
    var green = 0L
    var blue = 0L
    var count = 0
    for (y in 0 until scaled.height) {
      for (x in 0 until scaled.width) {
        val pixel = scaled.getPixel(x, y)
        red += Color.red(pixel)
        green += Color.green(pixel)
        blue += Color.blue(pixel)
        count += 1
      }
    }
    if (scaled !== bitmap) {
      scaled.recycle()
    }
    if (count == 0) {
      return "#1B1B1F"
    }
    return String.format(
      "#%02X%02X%02X",
      (red / count).toInt(),
      (green / count).toInt(),
      (blue / count).toInt(),
    )
  }
}
