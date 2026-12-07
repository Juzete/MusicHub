package com.juzetemusichub.share

import android.app.Activity
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.os.Bundle
import com.juzetemusichub.MainActivity

/**
 * Invisible receiver for the system share sheet: "Share to Juzete MusicHub" from TikTok, a gallery
 * or a file manager lands here, the payload is remembered, and the real app comes to the front.
 *
 * No work happens on this thread beyond capturing the intent: copying the file and extracting audio
 * belong to the JS-triggered module, so a large video cannot block the activity that Android is
 * waiting to finish.
 */
class ShareActivity : Activity() {

  override fun onCreate(savedInstanceState: Bundle?) {
    super.onCreate(savedInstanceState)
    capture(intent)
    ShareBridge.notifyPending()
    startActivity(
      Intent(this, MainActivity::class.java)
        .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP),
    )
    finish()
  }

  private fun capture(intent: Intent?) {
    if (intent?.action != Intent.ACTION_SEND) return
    val stream: Uri? = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
      intent.getParcelableExtra(Intent.EXTRA_STREAM, Uri::class.java)
    } else {
      @Suppress("DEPRECATION")
      intent.getParcelableExtra(Intent.EXTRA_STREAM)
    }
    ShareBridge.pendingUri = stream
    ShareBridge.pendingText = intent.getStringExtra(Intent.EXTRA_TEXT)
    ShareBridge.pendingTitle = intent.getStringExtra(Intent.EXTRA_TITLE)
  }
}
