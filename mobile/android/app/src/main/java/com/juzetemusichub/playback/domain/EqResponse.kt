package com.juzetemusichub.playback.domain

/**
 * Four logical EQ bands interpolated onto whatever hardware bands the device exposes.
 * Linear in log10(frequency), flat outside the control range; the same law is used by the JS graph.
 */
object EqResponse {
  private val bandFrequencies = doubleArrayOf(60.0, 250.0, 1000.0, 8000.0)

  fun gainAt(settings: EqSettings, frequencyHz: Double): Double {
    val gains = doubleArrayOf(
      settings.low.toDouble(),
      settings.lowMid.toDouble(),
      settings.mid.toDouble(),
      settings.high.toDouble(),
    )
    if (frequencyHz <= bandFrequencies.first()) return gains.first()
    if (frequencyHz >= bandFrequencies.last()) return gains.last()
    val target = kotlin.math.ln(frequencyHz)
    for (index in 0 until bandFrequencies.size - 1) {
      val left = bandFrequencies[index]
      val right = bandFrequencies[index + 1]
      if (frequencyHz <= right) {
        val span = kotlin.math.ln(right) - kotlin.math.ln(left)
        val t = if (span > 0.0) (target - kotlin.math.ln(left)) / span else 0.0
        return gains[index] + (gains[index + 1] - gains[index]) * t
      }
    }
    return gains.last()
  }
}
