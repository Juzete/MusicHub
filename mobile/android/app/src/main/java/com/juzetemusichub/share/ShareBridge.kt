package com.juzetemusichub.share

import android.net.Uri

/**
 * Hands the incoming share from the receiving activity to the module, because the two do not share
 * a lifetime: the activity finishes immediately, the JS side asks for the payload later.
 *
 * [onPending] exists for the case the app is already in the foreground: launching the UI again does
 * not change its state, so nothing would ask for the payload without this signal.
 */
object ShareBridge {
  var pendingUri: Uri? = null
  var pendingText: String? = null
  var pendingTitle: String? = null
  var onPending: (() -> Unit)? = null

  fun clear() {
    pendingUri = null
    pendingText = null
    pendingTitle = null
  }

  fun notifyPending() {
    onPending?.invoke()
  }
}
