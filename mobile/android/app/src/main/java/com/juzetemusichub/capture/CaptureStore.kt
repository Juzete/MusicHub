package com.juzetemusichub.capture

/**
 * Carries the first media URL the page requested from the WebView to the module that waits for it.
 * The activity and the module have different lifetimes, and exactly one of them wins the race.
 */
object CaptureStore {
  var onFound: ((String) -> Unit)? = null
  var onCancelled: (() -> Unit)? = null

  /** Set by [CaptureActivity]; lets the module close the page on timeout. */
  var finishActivity: (() -> Unit)? = null

  fun report(url: String) {
    val listener = onFound ?: return
    onFound = null
    listener(url)
  }

  fun cancelled() {
    val listener = onCancelled ?: return
    onCancelled = null
    listener()
  }

  fun reset() {
    onFound = null
    onCancelled = null
  }

  /**
   * TikTok serves progressive MP4 from the same `tiktok.com` domain as the page itself, so the host
   * check must not be limited to CDN names. What marks media is the path, not the domain.
   */
  fun looksLikeMedia(url: String): Boolean {
    val lower = url.lowercase()
    if (lower.startsWith("data:") || lower.startsWith("blob:")) return false
    if (lower.contains(".m4s") || lower.contains(".ts") || lower.contains(".mp4a")) return false
    val mediaPath = lower.contains("video/tos") ||
      lower.contains(".mp4") ||
      lower.contains("mime_type=video") ||
      lower.contains("/aweme/v1/play")
    if (!mediaPath) return false
    return lower.contains("tiktok") || lower.contains("byteoversea") || lower.contains("tiktokcdn")
  }
}
