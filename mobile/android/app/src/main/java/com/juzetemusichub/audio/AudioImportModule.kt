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
import com.facebook.react.bridge.ReadableArray
import com.juzetemusichub.AppConstants
import com.juzetemusichub.importing.ImportControl
import com.juzetemusichub.importing.ImportEvents
import java.io.File
import java.io.FileOutputStream
import java.nio.ByteBuffer
import java.nio.ByteOrder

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
    ImportControl.reset()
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
      val sourceDurationUs =
        if (audioFormat.containsKey(MediaFormat.KEY_DURATION)) {
          audioFormat.getLong(MediaFormat.KEY_DURATION)
        } else {
          -1L
        }
      var samples = 0L

      while (true) {
        ImportControl.check()
        val size = extractor.readSampleData(buffer, 0)
        if (size < 0) break
        info.offset = 0
        info.size = size
        info.presentationTimeUs = extractor.sampleTime
        info.flags = extractor.sampleFlags
        muxer.writeSampleData(outTrack, buffer, info)
        samples += 1
        if (samples % 64L == 0L) {
          val ratio =
            if (sourceDurationUs > 0) {
              info.presentationTimeUs.toDouble() / sourceDurationUs
            } else {
              0.0
            }
          ImportEvents.progress(reactApplicationContext, "extract", ratio, output.length())
        }
        if (!extractor.advance()) break
      }

      muxer.stop()
      muxer.release()
      muxer = null
      extractor.release()
      extractor = null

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
    } catch (error: ImportControl.CancelledException) {
      output.delete()
      promise.reject("CANCELLED", "Извлечение отменено")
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

  /** Stops the current import; the running loop rejects with `CANCELLED`. */
  @ReactMethod
  fun cancelImport(promise: Promise) {
    ImportControl.cancel()
    promise.resolve(null)
  }

  /**
   * Offline waveform for the trim editor: decodes the audio file to PCM and returns `buckets`
   * normalized peak values. Decoding runs off the bridge thread; the editor can still trim the
   * track even if this returns an error.
   */
  @ReactMethod
  fun waveform(path: String, buckets: Int, promise: Promise) {
    if (buckets <= 0) {
      promise.reject("BAD_BUCKETS", "Количество столбцов waveform должно быть положительным")
      return
    }
    val input = File(path)
    if (!input.isFile) {
      promise.reject("NO_INPUT", "Файл трека не найден: $path")
      return
    }
    Thread {
      try {
        val peaks = computeWaveform(input, buckets)
        val result = Arguments.createArray()
        peaks.forEach { result.pushDouble(it.toDouble()) }
        promise.resolve(result)
      } catch (error: Throwable) {
        promise.reject("WAVEFORM_FAILED", error.message ?: error.javaClass.simpleName, error)
      }
    }.start()
  }

  private fun computeWaveform(input: File, buckets: Int): FloatArray {
    val extractor = MediaExtractor()
    var codec: MediaCodec? = null
    try {
      extractor.setDataSource(input.absolutePath)
      var audioTrack = -1
      var format: MediaFormat? = null
      for (index in 0 until extractor.trackCount) {
        val candidate = extractor.getTrackFormat(index)
        val mime = candidate.getString(MediaFormat.KEY_MIME) ?: continue
        if (mime.startsWith("audio/")) {
          audioTrack = index
          format = candidate
          break
        }
      }
      if (audioTrack < 0 || format == null) {
        throw IllegalStateException("В файле нет аудиодорожки")
      }
      extractor.selectTrack(audioTrack)
      val mime = format.getString(MediaFormat.KEY_MIME)
        ?: throw IllegalStateException("Неизвестный формат аудио")
      var sampleRate = formatInt(format, MediaFormat.KEY_SAMPLE_RATE, 0)
      var channels = formatInt(format, MediaFormat.KEY_CHANNEL_COUNT, 1).coerceAtLeast(1)
      var durationMs = when {
        format.containsKey(MediaFormat.KEY_DURATION) ->
          format.getLong(MediaFormat.KEY_DURATION) / 1000
        else -> 0
      }
      if (durationMs <= 0) {
        durationMs = readDurationMs(input)
      }
      if (durationMs <= 0) {
        throw IllegalStateException("Не удалось определить длительность аудио")
      }

      val decoder = MediaCodec.createDecoderByType(mime)
      codec = decoder
      decoder.configure(format, null, null, 0)
      decoder.start()
      val info = MediaCodec.BufferInfo()
      val peaks = FloatArray(buckets)
      var inputDone = false
      var outputDone = false
      var decodedFrames = 0L
      var totalFrames = 0L

      fun recomputeTotal() {
        if (sampleRate > 0 && durationMs > 0) {
          totalFrames = sampleRate.toLong() * durationMs / 1000L
        }
      }
      recomputeTotal()

      while (!outputDone) {
        if (!inputDone) {
          val inIndex = decoder.dequeueInputBuffer(10_000)
          if (inIndex >= 0) {
            val inputBuffer = decoder.getInputBuffer(inIndex)
            if (inputBuffer == null) {
              inputDone = true
            } else {
              val sampleSize = extractor.readSampleData(inputBuffer, 0)
              if (sampleSize < 0) {
                decoder.queueInputBuffer(
                  inIndex,
                  0,
                  0,
                  0,
                  MediaCodec.BUFFER_FLAG_END_OF_STREAM,
                )
                inputDone = true
              } else {
                decoder.queueInputBuffer(inIndex, 0, sampleSize, extractor.sampleTime, 0)
                extractor.advance()
              }
            }
          }
        }
        val outIndex = decoder.dequeueOutputBuffer(info, 10_000)
        when {
          outIndex == MediaCodec.INFO_OUTPUT_FORMAT_CHANGED -> {
            val outFormat = decoder.outputFormat
            val nextRate = formatInt(outFormat, MediaFormat.KEY_SAMPLE_RATE, sampleRate)
            val nextChannels = formatInt(outFormat, MediaFormat.KEY_CHANNEL_COUNT, channels)
            if (nextRate > 0) sampleRate = nextRate
            if (nextChannels > 0) channels = nextChannels
            recomputeTotal()
          }
          outIndex >= 0 -> {
            if (info.size > 0) {
              val outputBuffer = decoder.getOutputBuffer(outIndex)
              if (outputBuffer != null) {
                outputBuffer.order(ByteOrder.LITTLE_ENDIAN)
                outputBuffer.position(info.offset)
                outputBuffer.limit(info.offset + info.size)
                val frameBytes = 2 * channels
                val frames = info.size / frameBytes
                for (frame in 0 until frames) {
                  var peak = 0
                  for (channel in 0 until channels) {
                    val sample = outputBuffer.getShort().toInt()
                    val amplitude = if (sample == Short.MIN_VALUE.toInt()) 32768 else kotlin.math.abs(sample)
                    if (amplitude > peak) peak = amplitude
                  }
                  val frameIndex = decodedFrames + frame
                  val bucket = WaveformMath.bucketFor(frameIndex, totalFrames, buckets)
                  val normalized = WaveformMath.normalize(peak)
                  if (normalized > peaks[bucket]) peaks[bucket] = normalized
                }
                decodedFrames += frames
              }
            }
            decoder.releaseOutputBuffer(outIndex, false)
            if ((info.flags and MediaCodec.BUFFER_FLAG_END_OF_STREAM) != 0) {
              outputDone = true
            }
          }
        }
      }
      return peaks
    } finally {
      runCatching { codec?.stop() }
      runCatching { codec?.release() }
      extractor.release()
    }
  }

  private fun formatInt(format: MediaFormat, key: String, fallback: Int): Int =
    if (format.containsKey(key)) format.getInteger(key) else fallback

  private fun readDurationMs(input: File): Long {
    val retriever = MediaMetadataRetriever()
    return try {
      retriever.setDataSource(input.absolutePath)
      retriever.extractMetadata(MediaMetadataRetriever.METADATA_KEY_DURATION)?.toLongOrNull() ?: 0L
    } catch (_: Throwable) {
      0L
    } finally {
      retriever.release()
    }
  }

  /**
   * Deletes the given track files (audio, cover) and the external source copy the share/download
   * flow may have left. Only paths inside the app's own directories are touched: anything else is
   * ignored, so a malformed JS call cannot delete arbitrary files.
   */
  @ReactMethod
  fun deleteFiles(paths: ReadableArray, promise: Promise) {
    val roots = listOfNotNull(
      reactApplicationContext.filesDir,
      reactApplicationContext.cacheDir,
      reactApplicationContext.getExternalFilesDir(null),
    ).map { it.canonicalFile }
    val external = reactApplicationContext.getExternalFilesDir(null)?.canonicalFile
    val deleted = Arguments.createArray()
    try {
      for (index in 0 until paths.size()) {
        val raw = paths.getString(index) ?: continue
        val file = File(raw).canonicalFile
        val insideApp = roots.any { root ->
          file.path == root.path || file.path.startsWith(root.path + File.separator)
        }
        if (insideApp && file.isFile && file.delete()) {
          deleted.pushString(file.absolutePath)
        }
        // The share/download flow also leaves a copy in the external files dir: remove it when the
        // track's basename maps back to it (`.m4a` audio next to its `.mp4` source).
        if (external != null) {
          val name = file.name
          val candidates = listOf(
            File(external, name),
            File(external, name.removeSuffix(".m4a") + ".mp4"),
          )
          for (candidate in candidates) {
            val source = candidate.canonicalFile
            if (source.parentFile == external && source.isFile && source.delete()) {
              deleted.pushString(source.absolutePath)
            }
          }
        }
      }
      promise.resolve(deleted)
    } catch (error: Throwable) {
      promise.reject("DELETE_FAILED", error.message ?: error.javaClass.simpleName, error)
    }
  }

  /** Grabs a frame near 1 s (or the first frame) and writes it as a JPEG cover. */  private fun extractCover(input: File, name: String): Pair<String, String>? {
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
