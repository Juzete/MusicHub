package com.juzetemusichub

/**
 * Значения, которые должны совпадать в нескольких нативных модулях.
 * Один источник на приложение: иначе `cookies.txt` или user-agent расходятся молча.
 */
object AppConstants {
  const val BROWSER_USER_AGENT =
    "Mozilla/5.0 (Linux; Android 14; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) " +
      "Chrome/131.0.0.0 Mobile Safari/537.36"

  const val AUDIO_DIRECTORY = "audio"
  const val COVERS_DIRECTORY = "covers"
  const val COOKIES_FILE = "cookies.txt"
}
