package com.juzetemusichub.playback.domain

/** One entry of the album, with its own tone settings and trim points. */
data class TrackItem(
  val path: String,
  val title: String,
  val durationMs: Long = 0L,
  val eq: EqSettings = EqSettings.DEFAULT,
  /** Where playback starts. Non-destructive: the file itself is never rewritten. */
  val trimStartMs: Int = 0,
  /** Where playback stops; 0 means "to the end of the file". */
  val trimEndMs: Int = 0,
)
