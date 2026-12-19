package com.googleauth

import android.app.Activity
import android.content.Intent
import android.os.Bundle

/**
 * Receives the address Google redirects to at the end of a browser sign-in.
 *
 * The app declares the intent filter for its own redirect scheme on this
 * activity (the Expo config plugin writes it). The activity hands the address
 * to the module, brings the app back in front of the browser tab, and closes.
 */
class BrowserRedirectActivity : Activity() {

  override fun onCreate(savedInstanceState: Bundle?) {
    super.onCreate(savedInstanceState)
    handle(intent)
  }

  override fun onNewIntent(intent: Intent) {
    super.onNewIntent(intent)
    handle(intent)
  }

  private fun handle(intent: Intent?) {
    val redirect = intent?.dataString
    if (redirect != null) {
      BrowserRedirect.deliver(redirect)

      // The browser tab sits on top of the app. Starting the app's own activity
      // again, without creating a second copy of it, closes the tab.
      packageManager.getLaunchIntentForPackage(packageName)?.let { launch ->
        launch.addFlags(Intent.FLAG_ACTIVITY_CLEAR_TOP or Intent.FLAG_ACTIVITY_SINGLE_TOP)
        startActivity(launch)
      }
    }
    finish()
  }
}

/** Passes the redirect from [BrowserRedirectActivity] to the module. */
internal object BrowserRedirect {
  private val lock = Any()
  private var listener: ((String) -> Boolean)? = null
  private var undelivered: String? = null

  /** Called on the main thread with the address Google redirected to. */
  fun deliver(redirect: String) {
    val current = synchronized(lock) { listener }
    val taken = try {
      current?.invoke(redirect) ?: false
    } catch (e: Exception) {
      // An address this activity is sent by another app must not stop the app
      true
    }
    // With no module listening, or one that is not configured yet, the app's
    // process was restarted while the browser was open. The address is kept
    // for the module to pick up.
    if (!taken) synchronized(lock) { undelivered = redirect }
  }

  /** The listener returns false for an address it cannot handle yet. */
  fun setListener(newListener: ((String) -> Boolean)?) {
    synchronized(lock) { listener = newListener }
  }

  /** The redirect that arrived while nobody could handle it, once. */
  fun takeUndelivered(): String? {
    synchronized(lock) {
      val redirect = undelivered
      undelivered = null
      return redirect
    }
  }
}
