package com.juzetemusichub.audio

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
import java.nio.ByteBuffer

/**
 * Pulls the audio track out of a video file and writes it as a standalone audio file.
 *
 * Uses only the platform demuxer/muxer: no transcoding, no third-party binaries. The audio stream is
 * copied sample-for-sample, so the result is the original audio at its original quality.
 *
 * Input is read from the app's external files directory (writable over adb, readable by the app
 * without any storage permission). Output goes to the app's internal files directory.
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
      for (i in 0 until extractor.trackCount) {
        val candidate = extractor.getTrackFormat(i)
        val mime = candidate.getString(MediaFormat.KEY_MIME) ?: continue
        if (mime.startsWith("audio/")) {
          audioTrack = i
          format = candidate
          break
        }
      }
      if (audioTrack < 0 || format == null) {
        promise.reject("NO_AUDIO_TRACK", "No audio track in ${input.name}")
        return
      }
      extractor.selectTrack(audioTrack)

      muxer = MediaMuxer(output.absolutePath, MediaMuxer.OutputFormat.MUXER_OUTPUT_MPEG_4)
      val outTrack = muxer.addTrack(format)
      muxer.start()

      val maxInputSize =
        if (format.containsKey(MediaFormat.KEY_MAX_INPUT_SIZE)) {
          format.getInteger(MediaFormat.KEY_MAX_INPUT_SIZE)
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
        if (format.containsKey(MediaFormat.KEY_DURATION)) format.getLong(MediaFormat.KEY_DURATION) else -1L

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

      val result = Arguments.createMap().apply {
        putString("outputPath", output.absolutePath)
        putString("mime", format.getString(MediaFormat.KEY_MIME))
        putDouble("sourceDurationMs", sourceDurationUs / 1000.0)
        putDouble("outputDurationMs", outputDurationMs.toDouble())
        putDouble("bytes", output.length().toDouble())
        putDouble("samples", samples.toDouble())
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
}
