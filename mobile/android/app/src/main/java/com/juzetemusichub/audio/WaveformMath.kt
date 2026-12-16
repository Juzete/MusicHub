package com.juzetemusichub.audio

/** Pure math of waveform bucketing, separate from MediaCodec so it can be JVM-tested. */
object WaveformMath {
  fun bucketFor(frameIndex: Long, totalFrames: Long, buckets: Int): Int {
    if (buckets <= 0 || totalFrames <= 0) return 0
    return ((frameIndex * buckets) / totalFrames).toInt().coerceIn(0, buckets - 1)
  }

  fun normalize(peak: Int): Float = peak.coerceIn(0, 32768) / 32768f
}
