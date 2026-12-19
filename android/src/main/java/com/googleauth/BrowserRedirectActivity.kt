package com.googleauth

import android.app.Activity
import android.content.Context
import android.content.Intent
import android.os.Bundle

/**
 * Receives the address Google redirects to at the end of a browser sign-in.
 *
 * The app declares the intent filter for its own redirect scheme on this
 * activity (the Expo config plugin writes it). The activity hands the address
 * to the module, brings the app back in front of the browser tab, and closes.
 *
 * The activity is exported, so any app can start it. It does nothing unless
 * the address is the redirect of the browser flow that is open.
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
    if (redirect != null && BrowserRedirect.expects(applicationContext, redirect)) {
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
  private const val PREFS = "com.googleauth.browser_redirect"
  private const val KEY_REDIRECT_URI = "redirect_uri"
  private const val KEY_STATE = "state"

  private val lock = Any()
  private var listener: ((String) -> Unit)? = null
  private var ready = false
  private var undelivered: String? = null

  // The activity can run before the module exists, after Android restarted
  // the app. What it needs to recognise the redirect is kept in plain
  // preferences of the app: the address and the state, which are no secrets
  // of the flow. The code verifier stays in the encrypted storage.

  /** Remember the flow whose redirect is let in. */
  fun expect(context: Context, flow: BrowserSignIn.PendingFlow) {
    try {
      context.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit()
        .putString(KEY_REDIRECT_URI, flow.redirectUri)
        .putString(KEY_STATE, flow.state)
        .commit()
    } catch (e: Exception) {
      // Without it, the redirect of this flow is ignored and the flow is cancelled
    }
  }

  /** No redirect is expected any more. */
  fun forget(context: Context) {
    try {
      context.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit().clear().commit()
    } catch (e: Exception) {
      // The entry only lets a redirect in, and the module checks it again
    }
  }

  /** Whether the address is the redirect of the flow that is open. */
  fun expects(context: Context, redirect: String): Boolean {
    return try {
      val prefs = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
      val redirectUri = prefs.getString(KEY_REDIRECT_URI, null) ?: return false
      val state = prefs.getString(KEY_STATE, null) ?: return false
      BrowserSignIn.isRedirectOf(redirect, redirectUri, state)
    } catch (e: Exception) {
      false
    }
  }

  /**
   * Called on the main thread with a redirect that [expects] let in. It goes
   * to the module once configure() has run there, and waits for that otherwise.
   */
  fun deliver(redirect: String) {
    val current = synchronized(lock) {
      if (listener == null || !ready) undelivered = redirect
      listener.takeIf { ready }
    }
    try {
      current?.invoke(redirect)
    } catch (e: Exception) {
      // The redirect comes from outside the app, and must not stop it
    }
  }

  /** A new module listens. It gets nothing until [takeUndeliveredAndMarkReady]. */
  fun setListener(newListener: ((String) -> Unit)?) {
    synchronized(lock) {
      listener = newListener
      ready = false
    }
  }

  /**
   * Called by configure(): returns the redirect that was waiting, once, and
   * lets later ones through to the listener. Both happen under one lock, so
   * that a redirect is either returned here or delivered, never neither.
   */
  fun takeUndeliveredAndMarkReady(): String? {
    synchronized(lock) {
      ready = true
      val redirect = undelivered
      undelivered = null
      return redirect
    }
  }
}
