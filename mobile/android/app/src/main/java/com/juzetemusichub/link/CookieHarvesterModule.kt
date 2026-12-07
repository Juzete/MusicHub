package com.juzetemusichub.link

import android.net.Uri
import android.webkit.CookieManager
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.juzetemusichub.AppConstants
import java.io.File

/**
 * Collects cookies from the in-app browser instead of asking the user to export a file on a desktop.
 *
 * The page is loaded by the same Chromium that ships with Android, so the cookies are the ones a real
 * browser would produce — including the ones TikTok sets from JavaScript, which a plain HTTP request
 * never receives.
 */
class CookieHarvesterModule(reactContext: ReactApplicationContext) :
  ReactContextBaseJavaModule(reactContext) {

  override fun getName(): String = "CookieHarvester"

  @ReactMethod
  fun harvest(url: String, promise: Promise) {
    try {
      val manager = CookieManager.getInstance()
      manager.flush()
      val header = manager.getCookie(url)
      if (header.isNullOrBlank()) {
        promise.reject("NO_COOKIES", "Страница не оставила cookies — она ещё не загрузилась?")
        return
      }

      val host = Uri.parse(url).host ?: "tiktok.com"
      val labels = host.split('.')
      val base = if (labels.size >= 2) labels.takeLast(2).joinToString(".") else host
      val domain = ".$base"

      val lines = header.split(';').mapNotNull { pair ->
        val separator = pair.indexOf('=')
        if (separator <= 0) {
          return@mapNotNull null
        }
        val name = pair.substring(0, separator).trim()
        val value = pair.substring(separator + 1).trim()
        if (name.isEmpty()) return@mapNotNull null
        // Netscape: domain, includeSubdomains, path, secure, expiry, name, value
        listOf(domain, "TRUE", "/", "TRUE", "0", name, value).joinToString("\t")
      }
      if (lines.isEmpty()) {
        promise.reject("NO_COOKIES", "Cookies найдены, но не разобраны")
        return
      }

      val file = File(reactApplicationContext.filesDir, AppConstants.COOKIES_FILE)
      file.writeText("# Netscape HTTP Cookie File\n" + lines.joinToString("\n") + "\n")

      // An anonymous visit sets enough cookies to get past the "unexpected response" wall, but some
      // content still needs a signed-in session. Telling the two apart saves a useless retry.
      val hasSession = header.contains("sessionid", ignoreCase = true) ||
        header.contains("sid_tt", ignoreCase = true)

      promise.resolve(
        Arguments.createMap().apply {
          putInt("cookies", lines.size)
          putString("domain", domain)
          putBoolean("hasSession", hasSession)
        },
      )
    } catch (error: Throwable) {
      promise.reject("HARVEST_FAILED", error.message ?: error.javaClass.simpleName, error)
    }
  }

  /** Wipes the browser session as well, so "remove cookies" really logs out. */
  @ReactMethod
  fun clearWebCookies(promise: Promise) {
    try {
      val manager = CookieManager.getInstance()
      manager.removeAllCookies(null)
      manager.flush()
      promise.resolve(null)
    } catch (error: Throwable) {
      promise.reject("CLEAR_FAILED", error.message ?: error.javaClass.simpleName, error)
    }
  }
}
