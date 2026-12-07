package com.juzetemusichub.playback.domain

/**
 * Tone settings of a single track. Presets are convenience values for the same three numbers, so
 * there is exactly one code path that touches the equalizer.
 */
data class EqSettings(
  val preset: String = "flat",
  val low: Int = 0,
  val mid: Int = 0,
  val high: Int = 0,
) {
  companion object {
    const val MIN_DB = -12
    const val MAX_DB = 12

    val DEFAULT = EqSettings()

    /** Named starting points. Values are dB for the low, mid and high group of bands. */
    fun preset(name: String): EqSettings = when (name) {
      "bass" -> EqSettings("bass", 9, 0, 1)
      "vocal" -> EqSettings("vocal", -2, 7, 2)
      "treble" -> EqSettings("treble", -1, 1, 8)
      else -> EqSettings("flat", 0, 0, 0)
    }

    /** Manual edit: omitted bands keep their value, every band is clamped to ±12 dB. */
    fun custom(base: EqSettings, low: Int?, mid: Int?, high: Int?): EqSettings = EqSettings(
      preset = "custom",
      low = (low ?: base.low).coerceIn(MIN_DB, MAX_DB),
      mid = (mid ?: base.mid).coerceIn(MIN_DB, MAX_DB),
      high = (high ?: base.high).coerceIn(MIN_DB, MAX_DB),
    )
  }
}
