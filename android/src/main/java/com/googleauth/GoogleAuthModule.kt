package com.googleauth

import android.accounts.Account
import android.app.Activity
import android.net.Uri
import android.os.Handler
import android.os.Looper
import androidx.browser.customtabs.CustomTabsClient
import androidx.browser.customtabs.CustomTabsIntent
import android.content.Intent
import android.content.pm.ApplicationInfo
import android.util.Log
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.LifecycleObserver
import androidx.lifecycle.OnLifecycleEvent
import androidx.lifecycle.ProcessLifecycleOwner
import androidx.credentials.CredentialManager
import androidx.credentials.GetCredentialRequest
import androidx.credentials.GetCredentialResponse
import androidx.credentials.ClearCredentialStateRequest
import androidx.credentials.exceptions.GetCredentialException
import androidx.credentials.exceptions.GetCredentialCancellationException
import androidx.credentials.exceptions.GetCredentialCustomException
import androidx.credentials.exceptions.NoCredentialException
import com.facebook.react.bridge.*
import com.facebook.react.module.annotations.ReactModule
import com.facebook.react.util.RNLog
import com.google.android.libraries.identity.googleid.GetSignInWithGoogleOption
import com.google.android.libraries.identity.googleid.GoogleIdTokenCredential
import com.google.android.libraries.identity.googleid.GoogleIdTokenParsingException
import com.google.android.gms.auth.api.identity.AuthorizationRequest
import com.google.android.gms.auth.api.identity.AuthorizationResult
import com.google.android.gms.auth.api.identity.ClearTokenRequest
import com.google.android.gms.auth.api.identity.Identity
import com.google.android.gms.auth.api.identity.RevokeAccessRequest
import com.google.android.gms.common.ConnectionResult
import com.google.android.gms.common.api.ApiException
import com.google.android.gms.common.api.CommonStatusCodes
import com.google.android.gms.common.api.Scope
import com.google.android.gms.common.GoogleApiAvailability
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import org.json.JSONObject
import android.util.Base64

@ReactModule(name = GoogleAuthModule.NAME)
class GoogleAuthModule(reactContext: ReactApplicationContext) :
  NativeGoogleAuthSpec(reactContext), LifecycleObserver, LifecycleEventListener {

  private var credentialManager: CredentialManager? = null
  private var webClientId: String? = null
  private var androidClientId: String? = null
  private var hostedDomain: String? = null
  private var configuredScopes: List<String>? = null
  private var credentialManagerMode: String = "auto" // 'silent', 'interactive', or 'auto'
  private var isConfigured = false
  private val coroutineScope = CoroutineScope(Dispatchers.Main)
  
  // The saved session, encrypted
  private val securePrefs by lazy { SecureStorage.get(reactApplicationContext) }
  
  // In-memory token caching for performance with thread safety
  private val credentialLock = Any()
  private var cachedIdToken: String? = null
  private var cachedAccessToken: String? = null
  private var cachedUserInfo: WritableMap? = null
  private var tokenExpiresAt: Long? = null
  
  // Sign-in calls in flight, and whether a revoke is pending
  private val sessionOperationLock = Any()
  private var activeSignIns = 0
  private var isRevokingAccess = false

  // Browser sign-in, for devices without Google Play services. It is off until
  // the app gives a client ID for it.
  private var browserClientId: String? = null
  private var browserRedirectUri: String? = null
  private var browserMode: String = BROWSER_MODE_FALLBACK
  private val browserLock = Any()
  private var pendingBrowser: PendingBrowser? = null
  private val mainHandler = Handler(Looper.getMainLooper())
  private var browserCancellation: Runnable? = null
  // The warning about the audience of a browser ID token shows once
  private val warnedAboutBrowserAudience = java.util.concurrent.atomic.AtomicBoolean(false)
  // So does the warning about clients of two Google Cloud projects
  private val warnedAboutTwoProjects = java.util.concurrent.atomic.AtomicBoolean(false)
  // Counts the sessions of this process, under credentialLock. Work that
  // started for one session must not save its result over another.
  private var sessionGeneration = 0L
  // Counts the times the app signed out or revoked access, under
  // credentialLock. A sign-in that started before one must not undo it.
  private var signOutCount = 0L

  // True once React Native has torn this instance down, for example on a
  // reload. The session then belongs to the instance that replaced it, and
  // this one must not save or remove it any more: not from an app lifecycle
  // event, and not from a request that was still running. Set and checked
  // under credentialLock, which every change of the session takes.
  @Volatile
  private var isInvalidated = false

  // Authorization: the promise waiting for the consent screen to come back
  private val authorizationLock = Any()
  private var pendingAuthorizationPromise: Promise? = null

  private val authorizationResultListener = object : BaseActivityEventListener() {
    override fun onActivityResult(activity: Activity, requestCode: Int, resultCode: Int, data: Intent?) {
      if (requestCode == REQUEST_CODE_AUTHORIZE) {
        handleAuthorizationActivityResult(resultCode, data)
      }
    }
  }

  init {
    // Register lifecycle observer to handle app state changes on main thread
    reactApplicationContext.runOnUiQueueThread {
      ProcessLifecycleOwner.get().lifecycle.addObserver(this)
    }
    reactApplicationContext.addActivityEventListener(authorizationResultListener)
    reactApplicationContext.addLifecycleEventListener(this)
    BrowserRedirect.setListener { redirect -> onBrowserRedirect(redirect) }
    // Decrypt the saved session early, away from the main thread. This also
    // removes what versions before 2.0.3 saved.
    coroutineScope.launch(Dispatchers.IO) { hasSavedSession() }
  }
  
  // TurboModule teardown calls invalidate(); the legacy bridge calls
  // onCatalystInstanceDestroy(). Both end up in the same idempotent cleanup.
  override fun invalidate() {
    cleanUp()
    super.invalidate()
  }

  private fun cleanUp() {
    // A change of the session that holds the lock finishes first. Every
    // later one sees the flag.
    synchronized(credentialLock) { isInvalidated = true }
    stopObservingAppLifecycle()
    reactApplicationContext.removeActivityEventListener(authorizationResultListener)
    reactApplicationContext.removeLifecycleEventListener(this)
    BrowserRedirect.setListener(null)
    cancelBrowserCancellation()
    takePendingBrowser()?.let { pending ->
      // The request is rejected, so neither a redirect that comes later nor a
      // code exchange that is still running may sign anybody in
      pending.abandoned = true
      clearPendingFlow()
      endSignIn()
      pending.promise.reject(pending.errorCode, "The app was reloaded before the browser sign-in finished")
    }
    takePendingAuthorizationPromise()?.reject(
      "AUTHORIZATION_ERROR",
      "The app was reloaded before the authorization finished"
    )
  }

  override fun onCatalystInstanceDestroy() {
    super.onCatalystInstanceDestroy()
    cleanUp()
  }

  /**
   * Stop following the app when it goes to the background. Without this, an
   * instance that a reload replaced stays registered, and saves its old
   * session over what the new instance did, such as a sign-out.
   *
   * The registry only takes calls on the main thread. The observer was added
   * from a task on that thread too, so this task can't run before that one.
   */
  private fun stopObservingAppLifecycle() {
    UiThreadUtil.runOnUiThread {
      try {
        ProcessLifecycleOwner.get().lifecycle.removeObserver(this)
      } catch (e: Exception) {
        Log.w(NAME, "Failed to remove lifecycle observer: " + (e.localizedMessage ?: "Unknown error"))
      }
    }
  }
  
  override fun getName(): String {
    return NAME
  }
  
  @OnLifecycleEvent(Lifecycle.Event.ON_START)
  fun onAppForegrounded() {
    if (isInvalidated) return
    Log.d("GoogleAuth", "App foregrounded - checking credential state")
    // Optionally refresh credentials when app comes to foreground
  }
  
  @OnLifecycleEvent(Lifecycle.Event.ON_STOP)
  fun onAppBackgrounded() {
    // An event can still arrive between the teardown and the removal above
    if (isInvalidated) return
    Log.d("GoogleAuth", "App backgrounded - saving credential state")
    // Ensure credentials are saved when app goes to background
    synchronized(credentialLock) {
      if (!isInvalidated && cachedIdToken != null) {
        saveCredentialsSecurely(cachedIdToken, cachedAccessToken, cachedUserInfo, tokenExpiresAt)
      }
    }
  }

  // MARK: - Configuration

  override fun configure(params: ReadableMap, promise: Promise) {
    try {
      // Extract configuration parameters
      webClientId = params.getString("webClientId")
      androidClientId = params.getString("androidClientId")
      hostedDomain = params.getString("hostedDomain")

      // Extract credential manager mode (default to "auto" if not specified)
      credentialManagerMode = params.getString("credentialManagerMode") ?: "auto"

      // Validate credential manager mode
      if (credentialManagerMode !in listOf("silent", "interactive", "auto")) {
        promise.reject("INVALID_CONFIG", "credentialManagerMode must be 'silent', 'interactive', or 'auto'")
        return
      }

      // Extract and validate scopes
      val scopesArray = params.getArray("scopes")
      configuredScopes = scopesArray?.let { array ->
        val scopesList = mutableListOf<String>()
        for (index in 0 until array.size()) {
          val value = array.getDynamic(index)
          if (value != null && value.type == com.facebook.react.bridge.ReadableType.String) {
            val scopeString = value.asString()
            if (scopeString != null) {
              scopesList.add(scopeString)
            } else {
              android.util.Log.w(
                "GoogleAuthModule",
                "Null scope string at index $index"
              )
            }
          } else {
            android.util.Log.w(
              "GoogleAuthModule",
              "Invalid scope value at index $index: ${value?.toString() ?: "null"} (expected String)"
            )
          }
        }
        scopesList
      }
      
      // Validate configuration
      validateConfiguration()
      
      // Get client ID with automatic detection
      val clientId = getClientId()
      if (clientId == null) {
        promise.reject("INVALID_CONFIG", "Client ID is required. Please provide webClientId in configure(), or configure it with the Expo config plugin / google-services.json.")
        return
      }
      
      // Validate and store scopes
      validateAndStoreScopes()

      // Browser sign-in: off unless the app gives a client ID for it
      val requestedBrowserMode = params.getString("androidBrowserMode") ?: BROWSER_MODE_FALLBACK
      if (requestedBrowserMode != BROWSER_MODE_FALLBACK && requestedBrowserMode != BROWSER_MODE_ALWAYS) {
        promise.reject("INVALID_CONFIG", "androidBrowserMode must be 'fallback' or 'always'")
        return
      }
      val requestedBrowserClientId = (params.getString("androidBrowserClientId")
        ?: getClientIdFromStringResource("google_auth_browser_client_id"))?.takeIf { it.isNotBlank() }
      if (requestedBrowserClientId != null && !isValidClientIdFormat(requestedBrowserClientId)) {
        promise.reject("INVALID_CONFIG", "Invalid androidBrowserClientId format: ${maskClientId(requestedBrowserClientId)}")
        return
      }
      browserMode = requestedBrowserMode
      browserClientId = requestedBrowserClientId
      browserRedirectUri = params.getString("androidBrowserRedirectUri")?.takeIf { it.isNotBlank() }
        ?: requestedBrowserClientId?.let { BrowserSignIn.defaultRedirectUri(it) }
      warnAboutTwoProjects(clientId)

      credentialManager = CredentialManager.create(reactApplicationContext)
      isConfigured = true

      Log.d(NAME, "Google Auth configured successfully with client ID: ${maskClientId(clientId)}")

      // A browser sign-in may have finished while the app's process was
      // restarted. Its session is saved before configure() resolves, so that
      // a silent sign-in right after finds it.
      val interrupted = BrowserRedirect.takeUndeliveredAndMarkReady()
      if (interrupted == null) {
        promise.resolve(null)
      } else {
        coroutineScope.launch {
          completeInterruptedBrowserSignIn(interrupted)
          promise.resolve(null)
        }
      }
    } catch (e: Exception) {
      Log.e(NAME, "Configuration failed: ${e.localizedMessage ?: "Unknown error"}")
      promise.reject("CONFIG_ERROR", "Failed to configure Google Auth: ${e.localizedMessage ?: "Unknown error"}", e)
    }
  }

  // MARK: - Sign-in Methods

  override fun signIn(options: ReadableMap, promise: Promise) {
    val nonce = nonceFrom(options)
    if (usesBrowserSignIn()) {
      val step = when (credentialManagerMode) {
        "silent" -> BrowserStep.SILENT
        "interactive" -> BrowserStep.INTERACTIVE
        else -> BrowserStep.AUTO
      }
      browserSignIn(promise, nonce, step, loginHintFrom(options))
      return
    }
    launchSignIn(promise) { activity ->
      when (credentialManagerMode) {
        // Silent mode only - no fallback to interactive
        "silent" -> silentSignInResult(activity, autoSelect = false, nonce = nonce)
        // Interactive mode only - always show account picker
        "interactive" -> performInteractiveSignIn(activity, nonce)
        else -> {
          // Auto mode (default) - try silent first, fallback to interactive
          try {
            performSilentSignIn(activity, nonce = nonce)
          } catch (e: HostedDomainMismatchException) {
            // The user picked an account of another domain: that is the
            // answer, not a reason to show a second dialog.
            throw e
          } catch (e: Exception) {
            // After a reload, nobody waits for this sign-in any more
            if (isInvalidated) throw e
            Log.d("GoogleAuth", "Silent sign-in failed, trying interactive: " + (e.localizedMessage ?: "Unknown error"))
            performInteractiveSignIn(activity, nonce)
          }
        }
      }
    }
  }

  /** Sign in an account that already authorized this app, without the account picker. */
  override fun signInSilently(options: ReadableMap, promise: Promise) {
    val nonce = nonceFrom(options)
    if (usesBrowserSignIn()) {
      browserSignIn(promise, nonce, BrowserStep.SILENT, loginHintFrom(options))
      return
    }
    launchSignIn(promise) { activity -> silentSignInResult(activity, autoSelect = true, nonce = nonce) }
  }

  /** Offer every Google account on the device in the bottom sheet, for a first sign-in. */
  override fun createAccount(options: ReadableMap, promise: Promise) {
    val nonce = nonceFrom(options)
    if (usesBrowserSignIn()) {
      browserSignIn(promise, nonce, BrowserStep.INTERACTIVE, loginHintFrom(options))
      return
    }
    launchSignIn(promise) { activity -> performCreateAccount(activity, nonce) }
  }

  /** Show the Sign in with Google dialog, for a button tap. */
  override fun presentSignIn(options: ReadableMap, promise: Promise) {
    val nonce = nonceFrom(options)
    if (usesBrowserSignIn()) {
      browserSignIn(promise, nonce, BrowserStep.INTERACTIVE, loginHintFrom(options))
      return
    }
    launchSignIn(promise) { activity -> performInteractiveSignIn(activity, nonce) }
  }

  /**
   * The account to suggest, or null when none was given. Only the browser
   * sign-in can use it: Credential Manager's account sheet takes no hint.
   */
  private fun loginHintFrom(options: ReadableMap): String? {
    if (!options.hasKey("loginHint") || options.getType("loginHint") != ReadableType.String) {
      return null
    }
    return options.getString("loginHint")?.takeIf { it.isNotEmpty() }
  }

  /** The nonce of a sign-in call, or null when none was given. */
  private fun nonceFrom(options: ReadableMap): String? {
    if (!options.hasKey("nonce") || options.getType("nonce") != ReadableType.String) {
      return null
    }
    return options.getString("nonce")?.takeIf { it.isNotEmpty() }
  }

  /** App Check of GoogleSignIn exists on iOS only: nothing to set up here. */
  override fun enableAppCheck(params: ReadableMap, promise: Promise) {
    promise.resolve(null)
  }

  override fun hasPreviousSignIn(promise: Promise) {
    promise.resolve(hasSavedSession())
  }

  private fun hasSavedSession(): Boolean {
    return try {
      securePrefs.getBoolean(PREF_IS_SIGNED_IN, false)
    } catch (e: Exception) {
      // No readable storage means no saved session
      Log.w(NAME, "Failed to read the saved session: " + (e.localizedMessage ?: "Unknown error"))
      false
    }
  }

  /**
   * Run a sign-in flow and settle [promise] with its result. Every sign-in
   * method shares the same preconditions and the same error mapping.
   */
  private fun launchSignIn(promise: Promise, flow: suspend (Activity) -> WritableMap) {
    if (!isConfigured) {
      promise.reject("NOT_CONFIGURED", "GoogleAuth must be configured before signing in")
      return
    }

    if (!tryBeginSignIn()) {
      promise.reject("IN_PROGRESS", "Access is being revoked. Sign in again once revokeAccess() has settled")
      return
    }

    coroutineScope.launch {
      try {
        val activity = getValidActivity()
        if (activity == null) {
          promise.reject("NO_ACTIVITY", "No valid activity available. Please ensure the app is in the foreground.")
          return@launch
        }
        val result = flow(activity)
        withContext(Dispatchers.Main) {
          promise.resolve(result)
        }
      } catch (e: DeveloperConfigurationException) {
        Log.e("GoogleAuth", "Sign in failed, configuration error: " + (e.localizedMessage ?: "Unknown error"))
        withContext(Dispatchers.Main) {
          // No throwable: it would put this internal exception's class name in
          // front of the message on the JS side.
          promise.reject("DEVELOPER_ERROR", e.localizedMessage ?: DEVELOPER_SETUP_MESSAGE)
        }
      } catch (e: HostedDomainMismatchException) {
        Log.w("GoogleAuth", "Sign in refused: " + e.message)
        withContext(Dispatchers.Main) {
          promise.reject("HOSTED_DOMAIN_MISMATCH", e.message ?: "The account is not in the configured hosted domain")
        }
      } catch (e: Exception) {
        Log.e("GoogleAuth", "Sign in failed: " + (e.localizedMessage ?: "Unknown error"))
        withContext(Dispatchers.Main) {
          promise.reject("SIGN_IN_ERROR", "Sign in failed: " + (e.localizedMessage ?: "Unknown error"), e)
        }
      }
    }.invokeOnCompletion { endSignIn() }
  }

  /**
   * A silent sign-in as a result: "nobody has signed in yet" and "the user
   * dismissed the sheet" are outcomes, not errors.
   */
  private suspend fun silentSignInResult(activity: Activity, autoSelect: Boolean, nonce: String?): WritableMap {
    return try {
      performSilentSignIn(activity, autoSelect, nonce)
    } catch (e: NoSavedCredentialException) {
      Log.d("GoogleAuth", "Silent sign-in found no saved credential")
      noSavedCredentialFoundMap()
    } catch (e: GetCredentialCancellationException) {
      // The user dismissed the sheet listing their authorized account
      Log.d("GoogleAuth", "Silent sign-in was cancelled by the user")
      cancelledSignInMap()
    }
  }

  private fun noSavedCredentialFoundMap(): WritableMap {
    return Arguments.createMap().apply {
      putString("type", "noSavedCredentialFound")
      putNull("data")
    }
  }

  private fun cancelledSignInMap(): WritableMap {
    return Arguments.createMap().apply {
      putString("type", "cancelled")
      putNull("data")
    }
  }

  // MARK: - Authorization

  override fun requestAuthorization(params: ReadableMap, promise: Promise) {
    val scopes = mutableListOf<Scope>()
    params.getArray("scopes")?.let { array ->
      for (index in 0 until array.size()) {
        if (array.getType(index) == ReadableType.String) {
          array.getString(index)?.takeIf { it.isNotBlank() }?.let { scopes.add(Scope(it)) }
        }
      }
    }
    if (scopes.isEmpty()) {
      promise.reject("INVALID_SCOPES_TYPE", "requestAuthorization needs a non-empty array of scope strings")
      return
    }

    val offlineAccess = params.hasKey("offlineAccess") && params.getBoolean("offlineAccess")
    val forceConsent = params.hasKey("forceConsent") && params.getBoolean("forceConsent")

    if (usesBrowserSignIn()) {
      browserRequestAuthorization(scopes.map { it.scopeUri }, offlineAccess, promise)
      return
    }

    val activity = getValidActivity()
    if (activity == null) {
      promise.reject("NO_ACTIVITY", "No valid activity available. Please ensure the app is in the foreground.")
      return
    }

    val requestBuilder = AuthorizationRequest.builder().setRequestedScopes(scopes)

    if (offlineAccess) {
      val serverClientId = getClientId()
      if (serverClientId == null) {
        promise.reject("INVALID_CONFIG", "offlineAccess needs a web client ID. Provide webClientId in configure() or configure it natively.")
        return
      }
      requestBuilder.requestOfflineAccess(serverClientId, forceConsent)
    }

    hostedDomain?.takeIf { it.isNotBlank() }?.let { requestBuilder.filterByHostedDomain(it) }

    // Ask for the signed-in account, so the access token belongs to the same
    // user as the ID token. Without a session, Google lets the user pick.
    signedInEmail()?.let { requestBuilder.setAccount(Account(it, GOOGLE_ACCOUNT_TYPE)) }

    synchronized(authorizationLock) {
      if (pendingAuthorizationPromise != null) {
        promise.reject("IN_PROGRESS", "Another authorization request is already in progress")
        return
      }
      pendingAuthorizationPromise = promise
    }

    try {
      Identity.getAuthorizationClient(activity)
        .authorize(requestBuilder.build())
        .addOnSuccessListener { result ->
          // This listener outlives the module. If the request is no longer the
          // pending one (module destroyed, or already settled), do nothing:
          // showing the consent screen now would discard the user's answer.
          if (!isPendingAuthorization(promise)) {
            return@addOnSuccessListener
          }
          val pendingIntent = result.pendingIntent
          if (result.hasResolution() && pendingIntent != null) {
            // The user has to grant access: show Google's consent screen.
            try {
              activity.startIntentSenderForResult(
                pendingIntent.intentSender, REQUEST_CODE_AUTHORIZE, null, 0, 0, 0, null
              )
            } catch (e: Exception) {
              Log.e(NAME, "Failed to show the authorization screen: " + (e.localizedMessage ?: "Unknown error"))
              takePendingAuthorizationPromise()?.reject(
                "AUTHORIZATION_ERROR",
                "Failed to show the authorization screen: " + (e.localizedMessage ?: "Unknown error")
              )
            }
          } else {
            // Access was granted before: no UI needed.
            takePendingAuthorizationPromise()?.resolve(authorizationResultToMap(result))
          }
        }
        .addOnFailureListener { e -> rejectAuthorization(e) }
    } catch (e: Exception) {
      rejectAuthorization(e)
    }
  }

  private fun handleAuthorizationActivityResult(resultCode: Int, data: Intent?) {
    val promise = takePendingAuthorizationPromise() ?: return

    if (resultCode != Activity.RESULT_OK || data == null) {
      promise.resolve(cancelledAuthorizationMap())
      return
    }

    try {
      val result = Identity.getAuthorizationClient(reactApplicationContext)
        .getAuthorizationResultFromIntent(data)
      promise.resolve(authorizationResultToMap(result))
    } catch (e: ApiException) {
      if (e.statusCode == CommonStatusCodes.CANCELED) {
        promise.resolve(cancelledAuthorizationMap())
      } else {
        promise.reject(
          "AUTHORIZATION_ERROR",
          "Authorization failed (status " + e.statusCode + "): " + (e.localizedMessage ?: "Unknown error")
        )
      }
    } catch (e: Exception) {
      promise.reject("AUTHORIZATION_ERROR", "Authorization failed: " + (e.localizedMessage ?: "Unknown error"))
    }
  }

  private fun rejectAuthorization(e: Exception) {
    Log.e(NAME, "Authorization failed: " + (e.localizedMessage ?: "Unknown error"))
    val promise = takePendingAuthorizationPromise() ?: return
    if (e is ApiException && e.statusCode == CommonStatusCodes.CANCELED) {
      promise.resolve(cancelledAuthorizationMap())
    } else {
      promise.reject("AUTHORIZATION_ERROR", "Authorization failed: " + (e.localizedMessage ?: "Unknown error"))
    }
  }

  private fun isPendingAuthorization(promise: Promise): Boolean {
    synchronized(authorizationLock) {
      return pendingAuthorizationPromise === promise
    }
  }

  private fun takePendingAuthorizationPromise(): Promise? {
    synchronized(authorizationLock) {
      val promise = pendingAuthorizationPromise
      pendingAuthorizationPromise = null
      return promise
    }
  }

  private fun authorizationResultToMap(result: AuthorizationResult): WritableMap {
    val grantedScopes = Arguments.createArray().apply {
      result.grantedScopes.forEach { pushString(it) }
    }
    val data = Arguments.createMap().apply {
      putString("accessToken", result.accessToken)
      putArray("grantedScopes", grantedScopes)
      putString("serverAuthCode", result.serverAuthCode)
    }
    return Arguments.createMap().apply {
      putString("type", "success")
      putMap("data", data)
    }
  }

  private fun cancelledAuthorizationMap(): WritableMap {
    return Arguments.createMap().apply {
      putString("type", "cancelled")
      putNull("data")
    }
  }

  /** Email of the signed-in user, from memory or from the saved session. */
  private fun signedInEmail(): String? {
    synchronized(credentialLock) {
      if (cachedUserInfo == null) {
        loadCredentialsSecurely()
      }
      return cachedUserInfo?.getString("email")?.takeIf { it.isNotBlank() }
    }
  }

  // MARK: - Browser sign-in (devices without Google Play services)

  private enum class BrowserStep { SILENT, AUTO, INTERACTIVE }

  /** A browser flow that is waiting for Google to redirect back. */
  private class PendingBrowser(
    val flow: BrowserSignIn.PendingFlow,
    val promise: Promise,
    /** The session an authorization was started for. A sign-in starts a new one, and has none. */
    val generation: Long?,
    /** How often the app had signed out when the flow started. */
    val signOuts: Long
  ) {
    /** The page is in a tab on top of the app, so the app only comes back when the tab closes. */
    var closesWithTab = false
    /** The app went behind the browser. */
    var leftApp = false
    /** Google redirected back, and the code is being exchanged. */
    var redirected = false
    /** The browser was opened a second time, to ask for the refresh token. */
    var askedForConsent = false
    /** The request was settled without its result. What is still running for it saves nothing. */
    @Volatile var abandoned = false

    val isSignIn: Boolean
      get() = flow.purpose == BrowserSignIn.Purpose.SIGN_IN

    val errorCode: String
      get() = if (isSignIn) "SIGN_IN_ERROR" else "AUTHORIZATION_ERROR"

    fun cancelledMap(module: GoogleAuthModule): WritableMap =
      if (isSignIn) module.cancelledSignInMap() else module.cancelledAuthorizationMap()
  }

  /** The session as one save or one read of it, so that a result never mixes two sessions. */
  private class BrowserGrant(
    val idToken: String,
    val accessToken: String?,
    val user: Map<String, String?>,
    /** The granted scopes, separated by spaces. */
    val grantedScopes: String?,
    val expiresAt: Long?,
    /** Whether these tokens have expired, or are about to. Read together with them. */
    val needsRenewal: Boolean = false
  ) {
    private fun userMap(): WritableMap = Arguments.createMap().apply {
      USER_FIELDS.forEach { putString(it, user[it]) }
    }

    fun signInMap(): WritableMap = Arguments.createMap().apply {
      putString("type", "success")
      putMap("data", Arguments.createMap().apply {
        putString("idToken", idToken)
        putString("accessToken", accessToken)
        putMap("user", userMap())
      })
    }

    fun authorizationMap(): WritableMap = Arguments.createMap().apply {
      putString("type", "success")
      putMap("data", Arguments.createMap().apply {
        putString("accessToken", accessToken)
        putArray("grantedScopes", Arguments.createArray().apply {
          grantedScopes.orEmpty().split(' ').filter { it.isNotBlank() }.forEach { pushString(it) }
        })
        putNull("serverAuthCode")
      })
    }

    fun tokensMap(): WritableMap = Arguments.createMap().apply {
      putString("idToken", idToken)
      putString("accessToken", accessToken)
      putMap("user", userMap())
      expiresAt?.let { putDouble("expiresAt", it.toDouble()) }
    }
  }

  private fun isPlayServicesAvailable(): Boolean {
    return try {
      GoogleApiAvailability.getInstance()
        .isGooglePlayServicesAvailable(reactApplicationContext) == ConnectionResult.SUCCESS
    } catch (e: Exception) {
      false
    }
  }

  /**
   * Whether sign-in goes through the browser: the app turned it on with a
   * client ID, and either the device has no Google Play services or the app
   * asked for the browser on every device.
   */
  private fun usesBrowserSignIn(): Boolean {
    return browserClientId != null && (browserMode == BROWSER_MODE_ALWAYS || !isPlayServicesAvailable())
  }

  /** Whether the saved session was signed in through the browser. */
  private fun isBrowserSession(): Boolean {
    return try {
      securePrefs.getString(PREF_SESSION_SOURCE, null) == SESSION_SOURCE_BROWSER
    } catch (e: Exception) {
      false
    }
  }

  private fun currentSignOutCount(): Long = synchronized(credentialLock) { signOutCount }

  /**
   * The session a browser flow belongs to. An authorization adds to the
   * session that is signed in, and is void once that session is gone. A
   * sign-in replaces whatever session there is, so dropping a session Google
   * no longer accepts while its tab is open does not concern it. A sign-out
   * does: see [signOutCount].
   */
  private fun generationFor(purpose: BrowserSignIn.Purpose): Long? {
    if (purpose == BrowserSignIn.Purpose.SIGN_IN) return null
    return synchronized(credentialLock) { sessionGeneration }
  }

  private fun browserSignIn(promise: Promise, nonce: String?, step: BrowserStep, loginHint: String?) {
    if (!isConfigured) {
      promise.reject("NOT_CONFIGURED", "GoogleAuth must be configured before signing in")
      return
    }
    if (!tryBeginSignIn()) {
      promise.reject("IN_PROGRESS", "Access is being revoked. Sign in again once revokeAccess() has settled")
      return
    }

    coroutineScope.launch {
      // Once the browser is open, the sign-in ends when the redirect is handled
      var waitingForBrowser = false
      try {
        // A restored session returns an ID token Google issued earlier, which
        // cannot contain a new nonce. With a nonce there is nothing to restore.
        if (step != BrowserStep.INTERACTIVE && nonce == null) {
          val restored = withContext(Dispatchers.IO) { restoreBrowserSession() }
          if (restored != null) {
            promise.resolve(restored.signInMap())
            return@launch
          }
        }
        if (step == BrowserStep.SILENT) {
          promise.resolve(noSavedCredentialFoundMap())
          return@launch
        }

        val activity = getValidActivity()
        if (activity == null) {
          promise.reject("NO_ACTIVITY", "No valid activity available. Please ensure the app is in the foreground.")
          return@launch
        }
        waitingForBrowser = openBrowser(
          activity = activity,
          promise = promise,
          purpose = BrowserSignIn.Purpose.SIGN_IN,
          expectedUserId = null,
          scopes = BrowserSignIn.SIGN_IN_SCOPES + configuredScopes.orEmpty(),
          nonce = nonce,
          prompt = if (step == BrowserStep.INTERACTIVE) BrowserSignIn.PROMPT_SELECT_ACCOUNT else null,
          loginHint = loginHint
        )
      } catch (e: HostedDomainMismatchException) {
        promise.reject("HOSTED_DOMAIN_MISMATCH", e.message ?: "The account is not in the configured hosted domain")
      } catch (e: Exception) {
        Log.e(NAME, "Browser sign-in failed: " + (e.localizedMessage ?: "Unknown error"))
        promise.reject("SIGN_IN_ERROR", "Sign in failed: " + (e.localizedMessage ?: "Unknown error"))
      } finally {
        if (!waitingForBrowser) endSignIn()
      }
    }
  }

  /**
   * Start a browser flow and open Google's page for it. Returns whether the
   * page was opened. When it was not, [promise] is already rejected.
   *
   * A flow that is still waiting in the browser is replaced: its call
   * resolves `cancelled`.
   */
  private fun openBrowser(
    activity: Activity,
    promise: Promise,
    purpose: BrowserSignIn.Purpose,
    expectedUserId: String?,
    scopes: List<String>,
    nonce: String?,
    prompt: String?,
    loginHint: String?
  ): Boolean {
    val redirectUri = browserRedirectUri
    if (browserClientId == null || redirectUri == null) {
      promise.reject("INVALID_CONFIG", "Signing in through the browser needs androidBrowserClientId in configure().")
      return false
    }

    val flow = BrowserSignIn.newFlow(redirectUri, nonce, scopes.distinct(), purpose, expectedUserId, browserAudience())
    val pending = PendingBrowser(flow, promise, generationFor(purpose), currentSignOutCount())
    val replaced: PendingBrowser?
    synchronized(browserLock) {
      val current = pendingBrowser
      if (current != null && current.redirected) {
        promise.reject("IN_PROGRESS", "Another sign-in or authorization request is finishing")
        return false
      }
      replaced = current
      pendingBrowser = pending
    }
    replaced?.let { old ->
      old.abandoned = true
      cancelBrowserCancellation()
      endSignIn()
      old.promise.resolve(old.cancelledMap(this))
    }
    return launchBrowser(activity, pending, prompt, loginHint)
  }

  /**
   * Open Google's page for a flow that is already the pending one: in a
   * Custom Tab, or in the default browser when no browser on the device has
   * Custom Tabs. Returns false when no browser could open it: the flow is
   * then dropped and its promise rejected, and the caller releases the
   * sign-in slot.
   */
  private fun launchBrowser(activity: Activity, pending: PendingBrowser, prompt: String?, loginHint: String?): Boolean {
    savePendingFlow(pending.flow)
    return try {
      val clientId = browserClientId ?: throw IllegalStateException("No client ID for the browser sign-in")
      val url = BrowserSignIn.authorizationUrl(clientId, pending.flow, hostedDomain, loginHint, prompt)
      val tabs = CustomTabsIntent.Builder().build()
      val tabProvider = try {
        CustomTabsClient.getPackageName(activity, emptyList<String>())
      } catch (e: Exception) {
        null
      }
      // A Custom Tab opens on top of the app, in the app's own task. A browser
      // without Custom Tabs opens the page in its own task.
      tabProvider?.let { tabs.intent.setPackage(it) }
      pending.closesWithTab = tabProvider != null
      tabs.launchUrl(activity, Uri.parse(url))
      true
    } catch (e: Exception) {
      val dropped = synchronized(browserLock) {
        (pendingBrowser === pending).also { if (it) pendingBrowser = null }
      }
      if (dropped) {
        clearPendingFlow()
        pending.promise.reject(
          "NO_BROWSER",
          "No browser could open the sign-in page: " + (e.localizedMessage ?: "Unknown error")
        )
      }
      false
    }
  }

  /** Called on the main thread with the address Google redirected to, once configure() has run. */
  private fun onBrowserRedirect(redirect: String) {
    val pending = synchronized(browserLock) { pendingBrowser }
    if (pending == null) {
      // The module was created again while the browser was open
      coroutineScope.launch { completeInterruptedBrowserSignIn(redirect) }
      return
    }

    when (val result = BrowserSignIn.readRedirect(redirect, pending.flow)) {
      is BrowserSignIn.RedirectResult.NotOurs -> Unit
      is BrowserSignIn.RedirectResult.Denied -> finishBrowser(pending) { it.resolve(pending.cancelledMap(this)) }
      is BrowserSignIn.RedirectResult.Failed -> finishBrowser(pending) {
        it.reject(pending.errorCode, "Google refused the request: " + result.message)
      }
      is BrowserSignIn.RedirectResult.Code -> {
        // Only the first redirect of a flow exchanges its code
        synchronized(browserLock) {
          if (pending.redirected || pendingBrowser !== pending) return
          pending.redirected = true
        }
        cancelBrowserCancellation()
        val clientId = browserClientId
        coroutineScope.launch {
          try {
            if (clientId == null) throw IllegalStateException("No client ID for the browser sign-in")
            val grant = withContext(Dispatchers.IO) {
              saveBrowserTokens(
                tokens = BrowserTokenClient.exchangeCode(clientId, result.code, pending.flow),
                expectedNonce = pending.flow.nonce,
                expectedUserId = pending.flow.expectedUserId,
                generation = pending.generation,
                signOuts = pending.signOuts,
                isStale = { pending.abandoned },
                isNewGrant = true,
                // Asked for once. A second answer without one is taken as it is.
                needsRefreshToken = !pending.askedForConsent
              )
            }
            // The result is the grant that was just saved, not a later read
            finishBrowser(pending) {
              it.resolve(if (pending.isSignIn) grant.signInMap() else grant.authorizationMap())
            }
          } catch (e: MissingRefreshTokenException) {
            askForConsent(pending, e.email)
          } catch (e: HostedDomainMismatchException) {
            finishBrowser(pending) {
              it.reject("HOSTED_DOMAIN_MISMATCH", e.message ?: "The account is not in the configured hosted domain")
            }
          } catch (e: OAuthException) {
            Log.e(NAME, "Browser sign-in failed: " + (e.localizedMessage ?: "Unknown error"))
            finishBrowser(pending) {
              if (e.error == BrowserSignIn.ERROR_INVALID_AUDIENCE) {
                // The setup is wrong, and no second request can save this sign-in
                it.reject("INVALID_CONFIG", BrowserSignIn.refusedAudienceMessage(e.description))
              } else {
                it.reject(pending.errorCode, "Sign in failed: " + (e.localizedMessage ?: "Unknown error"))
              }
            }
          } catch (e: Exception) {
            Log.e(NAME, "Browser sign-in failed: " + (e.localizedMessage ?: "Unknown error"))
            finishBrowser(pending) {
              it.reject(pending.errorCode, "Sign in failed: " + (e.localizedMessage ?: "Unknown error"))
            }
          }
        }
      }
    }
  }

  /**
   * Google gives a refresh token the first time an account grants access, and
   * can leave it out later, for example after the app was installed again.
   * Without one the session could not be renewed, so the browser is opened
   * once more on the consent screen, which always returns one.
   */
  private fun askForConsent(pending: PendingBrowser, email: String?) {
    val activity = getValidActivity()
    if (activity == null) {
      finishBrowser(pending) {
        it.reject(pending.errorCode, "Google returned no refresh token, and the app left the foreground before it could ask again")
      }
      return
    }
    val old = pending.flow
    val flow = BrowserSignIn.newFlow(old.redirectUri, old.nonce, old.scopes, old.purpose, old.expectedUserId, old.audience)
    val next = PendingBrowser(flow, pending.promise, pending.generation, pending.signOuts)
    next.askedForConsent = true
    synchronized(browserLock) {
      // Settled in the meantime, by a sign-out or by a reload
      if (pendingBrowser !== pending) return
      pendingBrowser = next
    }
    if (!launchBrowser(activity, next, BrowserSignIn.PROMPT_CONSENT, email)) endSignIn()
  }

  /** Settle a browser flow once. A flow that was already settled is left alone. */
  private fun finishBrowser(pending: PendingBrowser, settle: (Promise) -> Unit) {
    synchronized(browserLock) {
      if (pendingBrowser !== pending) return
      pendingBrowser = null
    }
    cancelBrowserCancellation()
    clearPendingFlow()
    endSignIn()
    settle(pending.promise)
  }

  private fun takePendingBrowser(): PendingBrowser? {
    synchronized(browserLock) {
      val pending = pendingBrowser
      pendingBrowser = null
      return pending
    }
  }

  /**
   * A sign-out or a revoke ends the browser flow that is still open: its call
   * resolves `cancelled`, its redirect is no longer expected, and whatever is
   * still running for it saves nothing.
   */
  private fun endBrowserFlowForSignOut() {
    clearPendingFlow()
    val pending = takePendingBrowser() ?: return
    pending.abandoned = true
    cancelBrowserCancellation()
    endSignIn()
    pending.promise.resolve(pending.cancelledMap(this))
  }

  private fun cancelBrowserCancellation() {
    synchronized(browserLock) {
      browserCancellation?.let { mainHandler.removeCallbacks(it) }
      browserCancellation = null
    }
  }

  // The user can close a Custom Tab without finishing. No redirect arrives
  // then. The tab sits on top of the app, so the app comes back in front only
  // when the tab is closed: with no redirect by then, the flow is cancelled.
  //
  // A browser without Custom Tabs shows the page in its own task, and the app
  // can come back in front while the page is still open. Nothing tells the
  // two cases apart there, so that flow stays open until its redirect, or
  // until the app starts another flow or signs out.
  override fun onHostPause() {
    // Back behind the browser: the flow goes on
    cancelBrowserCancellation()
    synchronized(browserLock) { pendingBrowser }?.leftApp = true
  }

  override fun onHostResume() {
    val pending = synchronized(browserLock) { pendingBrowser } ?: return
    if (!pending.closesWithTab || !pending.leftApp || pending.redirected) return
    val cancellation = Runnable {
      if (!pending.redirected) {
        finishBrowser(pending) { it.resolve(pending.cancelledMap(this)) }
      }
    }
    synchronized(browserLock) {
      browserCancellation?.let { mainHandler.removeCallbacks(it) }
      browserCancellation = cancellation
    }
    mainHandler.postDelayed(cancellation, BROWSER_CANCEL_DELAY_MS)
  }

  override fun onHostDestroy() {
    // Nothing to release: the pending flow is settled by invalidate()
  }

  /**
   * Save the tokens of a browser sign-in as the session, and return what was
   * saved. Throws, and saves nothing, when the ID token is not the one that
   * was asked for, when the session changed since [generation] was read, when
   * the app signed out since [signOuts] was read, or when [isStale] says that
   * nobody waits for the result any more. Without a generation, the tokens
   * replace whatever session there is.
   *
   * [isNewGrant] is true for the tokens of a sign-in or an authorization, and
   * false for the renewed tokens of the saved session. With
   * [needsRefreshToken], an answer without a refresh token is only accepted
   * for an account whose refresh token is already saved.
   */
  private fun saveBrowserTokens(
    tokens: BrowserTokens,
    expectedNonce: String?,
    expectedUserId: String?,
    generation: Long?,
    signOuts: Long? = null,
    isStale: () -> Boolean = { false },
    isNewGrant: Boolean,
    needsRefreshToken: Boolean = false
  ): BrowserGrant {
    val idToken = tokens.idToken
      ?: (if (isNewGrant) null else synchronized(credentialLock) { cachedIdToken })
      ?: throw IllegalStateException("Google returned no ID token")
    val claims = decodeIdTokenPayload(idToken) ?: throw IllegalStateException("The ID token could not be read")

    if (expectedNonce != null && claims.optNonEmptyString("nonce") != expectedNonce) {
      throw IllegalStateException("The ID token does not contain the nonce of this sign-in")
    }
    if (!SignInRequests.isAllowedByHostedDomain(hostedDomain, claims.optNonEmptyString("hd"))) {
      throw HostedDomainMismatchException(hostedDomain ?: "")
    }
    val userId = claims.optNonEmptyString("sub") ?: throw IllegalStateException("The ID token names no account")
    if (expectedUserId != null && userId != expectedUserId) {
      throw IllegalStateException("Another account was chosen in the browser than the one that is signed in")
    }
    val email = claims.optNonEmptyString("email")
    val user = mapOf(
      "id" to userId,
      "name" to claims.optNonEmptyString("name"),
      "email" to (email ?: ""),
      "photo" to claims.optNonEmptyString("picture"),
      "familyName" to claims.optNonEmptyString("family_name"),
      "givenName" to claims.optNonEmptyString("given_name")
    )

    val grant = synchronized(credentialLock) {
      throwIfInvalidated()
      // A sign-out or another sign-in since this request started wins
      if (isStale()) throw SessionChangedException()
      if (generation != null && sessionGeneration != generation) throw SessionChangedException()
      if (signOuts != null && signOutCount != signOuts) throw SessionChangedException()

      // What Google left out of the answer is kept only for the same grant:
      // the same account, signed in through the browser
      if (cachedUserInfo == null) loadCredentialsSecurely()
      val sameGrant = isBrowserSession() && cachedUserInfo?.getString("id") == userId
      val refreshToken = tokens.refreshToken ?: if (sameGrant) securePrefs.getString(PREF_REFRESH_TOKEN, null) else null
      if (needsRefreshToken && refreshToken == null) {
        throw MissingRefreshTokenException(email)
      }
      val grantedScopes = tokens.scope ?: if (sameGrant) securePrefs.getString(PREF_GRANTED_SCOPES, null) else null
      val accessToken = tokens.accessToken ?: cachedAccessToken.takeIf { sameGrant }
      val accessExpiresAt = when {
        tokens.accessToken != null -> System.currentTimeMillis() + tokens.expiresInSeconds * 1000
        sameGrant -> securePrefs.getLong(PREF_ACCESS_EXPIRES_AT, 0)
        else -> 0
      }
      val userInfo = Arguments.createMap().apply { USER_FIELDS.forEach { putString(it, user[it]) } }
      val expiresAt = expirationOf(idToken) ?: tokenExpiresAt

      // The account and its grant are saved together, before they are used:
      // when saving fails, the session before this one stays as it was
      replaceSession(isSignIn = isNewGrant) {
        putCredentials(idToken, accessToken, userInfo, expiresAt)
        putString(PREF_SESSION_SOURCE, SESSION_SOURCE_BROWSER)
        if (refreshToken != null) putString(PREF_REFRESH_TOKEN, refreshToken)
        if (grantedScopes != null) putString(PREF_GRANTED_SCOPES, grantedScopes)
        if (accessExpiresAt > 0) putLong(PREF_ACCESS_EXPIRES_AT, accessExpiresAt)
      }
      cachedIdToken = idToken
      cachedAccessToken = accessToken
      cachedUserInfo = userInfo
      tokenExpiresAt = expiresAt
      // Requests that started for the session before this one are now stale
      if (isNewGrant) sessionGeneration++

      BrowserGrant(idToken, cachedAccessToken, user, grantedScopes, tokenExpiresAt)
    }
    if (isNewGrant) warnAboutBrowserAudience(claims.optNonEmptyString("aud"))
    return grant
  }

  /**
   * In a debug build, tell the developer once that the ID token of a browser
   * sign-in has another audience than the web client ID. A backend that
   * accepts only the web client ID refuses the token, and only on the devices
   * that sign in through the browser, so it is easy to miss before a release.
   */
  private fun warnAboutBrowserAudience(audience: String?) {
    if (!isDebuggableApp()) return
    val message = BrowserSignIn.audienceWarning(audience, getClientId()) ?: return
    if (!warnedAboutBrowserAudience.compareAndSet(false, true)) return
    warnDeveloper(message)
  }

  /**
   * Tell the developer once that the web client and the client of the browser
   * sign-in are in two Google Cloud projects, so that the ID tokens of the
   * browser sign-in don't get the web client ID as their audience. It is said
   * at configure(), which every device runs: a sign-in through the browser
   * only happens on a few of them.
   */
  private fun warnAboutTwoProjects(webClientId: String?) {
    val message = BrowserSignIn.twoProjectsWarning(webClientId, browserClientId) ?: return
    if (!warnedAboutTwoProjects.compareAndSet(false, true)) return
    warnDeveloper(message)
  }

  private fun isDebuggableApp(): Boolean =
    (reactApplicationContext.applicationInfo.flags and ApplicationInfo.FLAG_DEBUGGABLE) != 0

  /** A warning in logcat, and in a debug build also in the JavaScript console, where LogBox shows it. */
  private fun warnDeveloper(message: String) {
    if (isDebuggableApp()) {
      try {
        // Logs to both
        RNLog.w(reactApplicationContext, message)
        return
      } catch (e: Exception) {
        // Logged below
      }
    }
    Log.w(NAME, message)
  }

  /** The saved browser session, read in one go. Null when there is none. */
  private fun savedBrowserGrant(): BrowserGrant? = synchronized(credentialLock) {
    if (!isBrowserSession()) return null
    if (cachedIdToken == null) loadCredentialsSecurely()
    val idToken = cachedIdToken ?: return null
    val saved = cachedUserInfo ?: return null
    BrowserGrant(
      idToken,
      cachedAccessToken,
      USER_FIELDS.associateWith { saved.getString(it) },
      securePrefs.getString(PREF_GRANTED_SCOPES, null),
      tokenExpiresAt,
      browserTokensNeedRenewal()
    )
  }

  /**
   * Get new tokens for the saved browser session. Returns the renewed
   * session, or null when there is no session or Google no longer accepts it.
   * Blocks.
   */
  private fun restoreBrowserSession(): BrowserGrant? {
    val clientId = browserClientId ?: return null
    val generation: Long
    val refreshToken: String
    val userId: String?
    val audience: String?
    synchronized(credentialLock) {
      if (!isBrowserSession()) return null
      if (cachedUserInfo == null) loadCredentialsSecurely()
      generation = sessionGeneration
      refreshToken = securePrefs.getString(PREF_REFRESH_TOKEN, null) ?: return null
      userId = cachedUserInfo?.getString("id")
      // A session keeps the audience it was created with. One from before
      // the library asked for an audience has none, until the next sign-in.
      audience = BrowserSignIn.audienceToRenew(
        cachedIdToken?.let { decodeIdTokenPayload(it) }?.optNonEmptyString("aud"),
        clientId
      )
    }

    return try {
      saveBrowserTokens(
        tokens = BrowserTokenClient.refresh(clientId, refreshToken, audience),
        expectedNonce = null,
        expectedUserId = userId,
        generation = generation,
        isNewGrant = false
      )
    } catch (e: OAuthException) {
      // Any other answer, such as a server error, says nothing about the session
      if (e.error != "invalid_grant" && e.error != BrowserSignIn.ERROR_INVALID_AUDIENCE) throw e
      // The user removed the app's access, or the token expired. Or the
      // client that the session's ID tokens are for is gone: the session
      // can't be renewed for it, and the next sign-in asks for the client of
      // the current setup. A session that was saved since is another one,
      // and stays.
      synchronized(credentialLock) {
        if (sessionGeneration != generation) return null
        Log.d(NAME, "The saved browser session is no longer valid")
        (clearCredentialsSecurely(askedByApp = false) as? Exception)?.let { throw it }
      }
      null
    }
  }

  /** The audience to ask for in the ID token of a browser sign-in, if any. See [BrowserSignIn.audienceFor]. */
  private fun browserAudience(): String? = BrowserSignIn.audienceFor(getClientId(), browserClientId)

  /** Whether the tokens of the browser session have expired, or are about to. */
  private fun browserTokensNeedRenewal(): Boolean {
    return try {
      val soon = System.currentTimeMillis() + 60_000
      securePrefs.getLong(PREF_ACCESS_EXPIRES_AT, 0) < soon || securePrefs.getLong(PREF_TOKEN_EXPIRES_AT, 0) < soon
    } catch (e: Exception) {
      true
    }
  }

  private fun signedInUserId(): String? = synchronized(credentialLock) {
    if (cachedUserInfo == null) loadCredentialsSecurely()
    cachedUserInfo?.getString("id")
  }

  /** The access token of the saved session, read from storage when the app just started. */
  private fun savedAccessToken(): String? = synchronized(credentialLock) {
    if (cachedIdToken == null) loadCredentialsSecurely()
    cachedAccessToken
  }

  /** The tokens of a saved session that did not come from the browser, or null. */
  private fun otherSessionTokensMap(): WritableMap? = synchronized(credentialLock) {
    if (isBrowserSession()) return null
    if (cachedIdToken == null) loadCredentialsSecurely()
    val idToken = cachedIdToken ?: return null
    val saved = cachedUserInfo ?: return null
    Arguments.createMap().apply {
      putString("idToken", idToken)
      putString("accessToken", cachedAccessToken)
      putMap("user", Arguments.createMap().apply { USER_FIELDS.forEach { putString(it, saved.getString(it)) } })
      tokenExpiresAt?.let { putDouble("expiresAt", it.toDouble()) }
    }
  }

  private fun browserRefreshTokens(promise: Promise) {
    coroutineScope.launch {
      try {
        val restored = withContext(Dispatchers.IO) { restoreBrowserSession() }
        if (restored != null) {
          promise.resolve(restored.tokensMap())
          return@launch
        }
        // A Credential Manager sign-in can replace the browser session while
        // this call is on its way. Its tokens are the session then.
        val replacement = otherSessionTokensMap()
        if (replacement != null) {
          promise.resolve(replacement)
        } else {
          promise.reject("SIGN_IN_REQUIRED", "No valid session is saved. Sign in again.")
        }
      } catch (e: Exception) {
        Log.e(NAME, "Failed to refresh tokens: " + (e.localizedMessage ?: "Unknown error"))
        promise.reject("REFRESH_ERROR", "Failed to refresh tokens: " + (e.localizedMessage ?: "Unknown error"))
      }
    }
  }

  private fun browserRequestAuthorization(scopes: List<String>, offlineAccess: Boolean, promise: Promise) {
    if (offlineAccess) {
      promise.reject(
        "INVALID_CONFIG",
        "offlineAccess is not available when signing in through the browser: the app uses the authorization code itself."
      )
      return
    }
    // An authorization saves a session, so it never runs together with a revoke
    if (!tryBeginSignIn()) {
      promise.reject("IN_PROGRESS", "Access is being revoked. Ask again once revokeAccess() has settled")
      return
    }

    coroutineScope.launch {
      var waitingForBrowser = false
      try {
        // Nothing to ask for: return an access token without opening the
        // browser. The scopes and the token come from one read of the session.
        var grant = savedBrowserGrant()
        if (grant != null && BrowserSignIn.coversScopes(grant.grantedScopes, scopes)) {
          if (grant.accessToken == null || grant.needsRenewal) {
            grant = withContext(Dispatchers.IO) { restoreBrowserSession() }
          }
          if (grant?.accessToken != null && BrowserSignIn.coversScopes(grant.grantedScopes, scopes)) {
            promise.resolve(grant.authorizationMap())
            return@launch
          }
        }

        val activity = getValidActivity()
        if (activity == null) {
          promise.reject("NO_ACTIVITY", "No valid activity available. Please ensure the app is in the foreground.")
          return@launch
        }
        waitingForBrowser = openBrowser(
          activity = activity,
          promise = promise,
          purpose = BrowserSignIn.Purpose.AUTHORIZATION,
          // The authorization is for the account that is signed in now
          expectedUserId = signedInUserId(),
          // The sign-in scopes keep the session's ID token and profile
          scopes = BrowserSignIn.SIGN_IN_SCOPES + scopes,
          nonce = null,
          prompt = null,
          loginHint = signedInEmail()
        )
      } catch (e: Exception) {
        Log.e(NAME, "Authorization failed: " + (e.localizedMessage ?: "Unknown error"))
        promise.reject("AUTHORIZATION_ERROR", "Authorization failed: " + (e.localizedMessage ?: "Unknown error"))
      } finally {
        if (!waitingForBrowser) endSignIn()
      }
    }
  }

  private fun browserRevokeAccess(promise: Promise) {
    if (!tryBeginRevoke()) {
      promise.reject("IN_PROGRESS", "Another sign-in or revoke request is already in progress")
      return
    }

    coroutineScope.launch {
      try {
        val token = securePrefs.getString(PREF_REFRESH_TOKEN, null) ?: savedAccessToken()
        if (token == null) {
          promise.reject("NOT_SIGNED_IN", "Sign in before revoking access")
          return@launch
        }
        withContext(Dispatchers.IO) { BrowserTokenClient.revoke(token) }
        clearLocalSession()
        promise.resolve(null)
      } catch (e: Exception) {
        Log.e(NAME, "Failed to revoke access: " + (e.localizedMessage ?: "Unknown error"))
        promise.reject("REVOKE_ACCESS_ERROR", "Failed to revoke access: " + (e.localizedMessage ?: "Unknown error"))
      } finally {
        endRevoke()
      }
    }
  }

  // The flow is saved while the browser is open, because Android can stop the
  // app's process in the meantime. The redirect is then handled without a
  // promise: the session is saved, and the next silent sign-in finds it.
  private fun savePendingFlow(flow: BrowserSignIn.PendingFlow) {
    try {
      val json = JSONObject().apply {
        put("state", flow.state)
        put("codeVerifier", flow.codeVerifier)
        put("redirectUri", flow.redirectUri)
        put("nonce", flow.nonce ?: JSONObject.NULL)
        put("scopes", flow.scopes.joinToString(" "))
        put("purpose", flow.purpose.name)
        put("expectedUserId", flow.expectedUserId ?: JSONObject.NULL)
        put("audience", flow.audience ?: JSONObject.NULL)
      }
      securePrefs.edit().putString(PREF_PENDING_BROWSER_FLOW, json.toString()).apply()
    } catch (e: Exception) {
      Log.w(NAME, "Failed to save the browser sign-in in progress: " + (e.localizedMessage ?: "Unknown error"))
    }
    // The redirect activity only lets the redirect of this flow in
    BrowserRedirect.expect(reactApplicationContext, flow)
  }

  private fun loadPendingFlow(): BrowserSignIn.PendingFlow? {
    return try {
      val json = JSONObject(securePrefs.getString(PREF_PENDING_BROWSER_FLOW, null) ?: return null)
      BrowserSignIn.PendingFlow(
        state = json.getString("state"),
        codeVerifier = json.getString("codeVerifier"),
        redirectUri = json.getString("redirectUri"),
        nonce = json.optNonEmptyString("nonce"),
        scopes = json.optString("scopes", "").split(' ').filter { it.isNotBlank() },
        purpose = BrowserSignIn.Purpose.valueOf(json.getString("purpose")),
        expectedUserId = json.optNonEmptyString("expectedUserId"),
        audience = json.optNonEmptyString("audience")
      )
    } catch (e: Exception) {
      null
    }
  }

  private fun clearPendingFlow() {
    BrowserRedirect.forget(reactApplicationContext)
    try {
      securePrefs.edit().remove(PREF_PENDING_BROWSER_FLOW).apply()
    } catch (e: Exception) {
      Log.w(NAME, "Failed to clear the browser sign-in in progress: " + (e.localizedMessage ?: "Unknown error"))
    }
  }

  /**
   * Finish a browser flow whose redirect arrived after the app's process was
   * restarted. Nobody waits for the result: the session is saved, or not.
   */
  private suspend fun completeInterruptedBrowserSignIn(redirect: String) {
    try {
      val clientId = browserClientId ?: return
      val flow: BrowserSignIn.PendingFlow
      val result: BrowserSignIn.RedirectResult
      val signOuts: Long
      val generation: Long?
      // The flow is claimed under the lock a sign-out removes it under. A
      // sign-out before this point leaves nothing to claim, and one after it
      // changes the count that the save checks.
      synchronized(credentialLock) {
        flow = loadPendingFlow() ?: return
        result = BrowserSignIn.readRedirect(redirect, flow)
        if (result is BrowserSignIn.RedirectResult.NotOurs) return
        signOuts = signOutCount
        generation = if (flow.purpose == BrowserSignIn.Purpose.SIGN_IN) null else sessionGeneration
        clearPendingFlow()
      }
      if (result !is BrowserSignIn.RedirectResult.Code) return
      // An authorization was for one account. Without that account, it is void.
      if (flow.purpose == BrowserSignIn.Purpose.AUTHORIZATION && flow.expectedUserId != signedInUserId()) return

      withContext(Dispatchers.IO) {
        saveBrowserTokens(
          tokens = BrowserTokenClient.exchangeCode(clientId, result.code, flow),
          expectedNonce = flow.nonce,
          expectedUserId = flow.expectedUserId,
          generation = generation,
          signOuts = signOuts,
          isNewGrant = true,
          // Nobody is there to ask for consent again. A session that could
          // not be renewed is not saved: the user signs in again.
          needsRefreshToken = true
        )
      }
      Log.d(NAME, "Finished a browser sign-in that the app was restarted during")
    } catch (e: Exception) {
      Log.w(NAME, "Could not finish the interrupted browser sign-in: " + (e.localizedMessage ?: "Unknown error"))
    }
  }

  // MARK: - Sign-out

  override fun signOut(promise: Promise) {
    coroutineScope.launch {
      try {
        clearLocalSession()
        promise.resolve(null)
      } catch (e: Exception) {
        Log.e("GoogleAuth", "Sign out failed: " + (e.localizedMessage ?: "Unknown error"))
        promise.reject("SIGN_OUT_ERROR", "Sign out failed: " + (e.localizedMessage ?: "Unknown error"), e)
      }
    }
  }

  /**
   * Forget the session on this device: cached tokens, saved profile and
   * Credential Manager state. The in-memory session is always dropped; throws
   * when the saved copy could not be removed, since it would come back on the
   * next launch.
   */
  private suspend fun clearLocalSession(onlyForEmail: String? = null) {
    val result = withContext(Dispatchers.IO) { clearCredentialsSecurely(onlyForEmail) }
    if (result === SessionKept) {
      // Another account signed in meanwhile: its session and its Credential
      // Manager state stay.
      return
    }
    val savedSessionError = result as? Exception
    endBrowserFlowForSignOut()

    // Clear credential state from Credential Manager, so the next sign-in
    // does not pick the same account automatically.
    val manager = credentialManager ?: CredentialManager.create(reactApplicationContext)
    withContext(Dispatchers.IO) {
      try {
        manager.clearCredentialState(ClearCredentialStateRequest())
        Log.d("GoogleAuth", "Credential state cleared successfully")
      } catch (e: Exception) {
        // The local session is gone either way
        Log.w("GoogleAuth", "Failed to clear credential state: " + (e.localizedMessage ?: "Unknown error"))
      }
    }

    savedSessionError?.let { throw it }
  }

  // MARK: - Revoke access

  override fun revokeAccess(promise: Promise) {
    if (isBrowserSession()) {
      browserRevokeAccess(promise)
      return
    }

    val email = signedInEmail()
    if (email == null) {
      promise.reject("NOT_SIGNED_IN", "Sign in before revoking access")
      return
    }

    // A sign-in that overlaps a revoke would be signed out when Google answers,
    // even for the same account, so the two never run together.
    if (!tryBeginRevoke()) {
      promise.reject("IN_PROGRESS", "Another sign-in or revoke request is already in progress")
      return
    }

    // Play services revokes every scope granted to the app, whichever scopes
    // are named here, and drops its cached tokens for the account.
    val request = RevokeAccessRequest.builder()
      .setAccount(Account(email, GOOGLE_ACCOUNT_TYPE))
      .setScopes(REVOKE_SCOPES.map { Scope(it) })
      .build()

    try {
      Identity.getAuthorizationClient(reactApplicationContext)
        .revokeAccess(request)
        .addOnSuccessListener {
          coroutineScope.launch {
            try {
              // Another account may have signed in while Google was revoking
              // this one: only the revoked account's session is removed.
              clearLocalSession(onlyForEmail = email)
              promise.resolve(null)
            } catch (e: Exception) {
              promise.reject(
                "REVOKE_ACCESS_ERROR",
                "Access was revoked, but the local session could not be cleared: " + (e.localizedMessage ?: "Unknown error")
              )
            } finally {
              endRevoke()
            }
          }
        }
        .addOnFailureListener { e ->
          endRevoke()
          Log.e(NAME, "Failed to revoke access: " + (e.localizedMessage ?: "Unknown error"))
          promise.reject("REVOKE_ACCESS_ERROR", "Failed to revoke access: " + (e.localizedMessage ?: "Unknown error"))
        }
    } catch (e: Exception) {
      endRevoke()
      promise.reject("REVOKE_ACCESS_ERROR", "Failed to revoke access: " + (e.localizedMessage ?: "Unknown error"))
    }
  }

  // Sign-in and revoke exclude each other: any number of sign-in calls may
  // run, but none while a revoke is pending, and a revoke waits for none.
  private fun tryBeginSignIn(): Boolean {
    synchronized(sessionOperationLock) {
      if (isRevokingAccess) return false
      activeSignIns++
      return true
    }
  }

  private fun endSignIn() {
    synchronized(sessionOperationLock) {
      if (activeSignIns > 0) activeSignIns--
    }
  }

  private fun tryBeginRevoke(): Boolean {
    synchronized(sessionOperationLock) {
      if (isRevokingAccess || activeSignIns > 0) return false
      isRevokingAccess = true
      return true
    }
  }

  private fun endRevoke() {
    synchronized(sessionOperationLock) {
      isRevokingAccess = false
    }
  }

  override fun clearCachedAccessToken(token: String, promise: Promise) {
    if (token.isBlank()) {
      promise.reject("INVALID_TOKEN", "clearCachedAccessToken needs the access token to remove")
      return
    }

    if (isBrowserSession() || usesBrowserSignIn()) {
      // Google Play services cache nothing here. The token is dropped, and the
      // next request for tokens gets a new one.
      try {
        // Under the lock that saves tokens, so that a token renewed in the
        // meantime is not the one removed
        synchronized(credentialLock) {
          throwIfInvalidated()
          if (cachedAccessToken == token) cachedAccessToken = null
          if (securePrefs.getString(PREF_ACCESS_TOKEN, null) == token) {
            securePrefs.edit().remove(PREF_ACCESS_TOKEN).putLong(PREF_ACCESS_EXPIRES_AT, 0).apply()
          }
        }
        promise.resolve(null)
      } catch (e: Exception) {
        promise.reject("TOKEN_ERROR", "Failed to clear the cached access token: " + (e.localizedMessage ?: "Unknown error"))
      }
      return
    }

    try {
      Identity.getAuthorizationClient(reactApplicationContext)
        .clearToken(ClearTokenRequest.builder().setToken(token).build())
        .addOnSuccessListener { promise.resolve(null) }
        .addOnFailureListener { e ->
          Log.e(NAME, "Failed to clear the cached token: " + (e.localizedMessage ?: "Unknown error"))
          promise.reject("TOKEN_ERROR", "Failed to clear the cached access token: " + (e.localizedMessage ?: "Unknown error"))
        }
    } catch (e: Exception) {
      promise.reject("TOKEN_ERROR", "Failed to clear the cached access token: " + (e.localizedMessage ?: "Unknown error"))
    }
  }

  // MARK: - Token Management

  override fun getTokens(promise: Promise) {
    if (!isConfigured) {
      promise.reject("NOT_CONFIGURED", "GoogleAuth must be configured before getting tokens")
      return
    }

    // The tokens of a browser session last about an hour, and are renewed here
    if (isBrowserSession() && browserTokensNeedRenewal()) {
      browserRefreshTokens(promise)
      return
    }

    synchronized(credentialLock) {
      // Try to load from cache first, then from secure storage
      if (cachedIdToken == null) {
        loadCredentialsSecurely()
      }

      // Return cached tokens if available
      if (cachedIdToken != null && cachedUserInfo != null) {
        // Create a fresh copy of user info to avoid "map already consumed" error
        val freshUserInfo = Arguments.createMap().apply {
          cachedUserInfo?.let { cached ->
            putString("id", cached.getString("id"))
            putString("name", cached.getString("name"))
            putString("email", cached.getString("email"))
            putString("photo", cached.getString("photo"))
            putString("familyName", cached.getString("familyName"))
            putString("givenName", cached.getString("givenName"))
          }
        }
        
        val response = Arguments.createMap().apply {
          putString("idToken", cachedIdToken)
          putString("accessToken", cachedAccessToken) // Will be null for Credential Manager
          putMap("user", freshUserInfo)
        }
        promise.resolve(response)
        return
      }
    }

    if (usesBrowserSignIn()) {
      promise.reject("SIGN_IN_REQUIRED", "No session is saved. Sign in first.")
      return
    }

    // No cached tokens, try silent sign-in
    val activity = reactApplicationContext.currentActivity
    if (activity == null) {
      promise.reject("NO_ACTIVITY", "No current activity available")
      return
    }

    coroutineScope.launch {
      try {
        val result = performSilentSignIn(activity)
        if (result.getString("type") == "success") {
          // Use cached tokens since performSilentSignIn would have updated them
          // Create a fresh copy of user info to avoid "map already consumed" error
          val freshUserInfo = Arguments.createMap().apply {
            cachedUserInfo?.let { cached ->
              putString("id", cached.getString("id"))
              putString("name", cached.getString("name"))
              putString("email", cached.getString("email"))
              putString("photo", cached.getString("photo"))
              putString("familyName", cached.getString("familyName"))
              putString("givenName", cached.getString("givenName"))
            }
          }
          
          val response = Arguments.createMap().apply {
            putString("idToken", cachedIdToken)
            putString("accessToken", cachedAccessToken)
            putMap("user", freshUserInfo)
          }
          promise.resolve(response)
        } else {
          promise.reject("SIGN_IN_REQUIRED", "getTokens requires re-authentication with Credential Manager")
        }
      } catch (e: Exception) {
        Log.e(NAME, "Failed to get tokens: " + (e.localizedMessage ?: "Unknown error"), e)
        promise.reject("GET_TOKENS_ERROR", "Failed to get tokens: " + (e.localizedMessage ?: "Unknown error"))
      }
    }
  }

  // MARK: - Utility Methods

  override fun refreshTokens(promise: Promise) {
    if (!isConfigured) {
      promise.reject("NOT_CONFIGURED", "GoogleAuth must be configured before refreshing tokens")
      return
    }

    if (isBrowserSession() || usesBrowserSignIn()) {
      browserRefreshTokens(promise)
      return
    }

    val activity = reactApplicationContext.currentActivity
    if (activity == null) {
      promise.reject("NO_ACTIVITY", "No current activity available")
      return
    }

    coroutineScope.launch {
      try {
        val result = performSilentSignIn(activity)
        if (result.getString("type") == "success") {
          // Create a fresh copy of user info to avoid "map already consumed" error
          val freshUserInfo = Arguments.createMap().apply {
            cachedUserInfo?.let { cached ->
              putString("id", cached.getString("id"))
              putString("name", cached.getString("name"))
              putString("email", cached.getString("email"))
              putString("photo", cached.getString("photo"))
              putString("familyName", cached.getString("familyName"))
              putString("givenName", cached.getString("givenName"))
            }
          }
          
          val response = Arguments.createMap().apply {
            putString("idToken", cachedIdToken)
            putString("accessToken", cachedAccessToken)
            putMap("user", freshUserInfo)
            tokenExpiresAt?.let { putDouble("expiresAt", it.toDouble()) }
          }
          promise.resolve(response)
        } else {
          promise.reject("REFRESH_FAILED", "Failed to refresh tokens")
        }
      } catch (e: Exception) {
        Log.e(NAME, "Failed to refresh tokens: " + (e.localizedMessage ?: "Unknown error"), e)
        promise.reject("REFRESH_ERROR", "Failed to refresh tokens: " + (e.localizedMessage ?: "Unknown error"))
      }
    }
  }

  override fun isTokenExpired(promise: Promise) {
    synchronized(credentialLock) {
      val expiresAt = tokenExpiresAt
      if (expiresAt == null) {
        promise.resolve(true) // No expiration info, consider expired
        return
      }
      
      val currentTime = System.currentTimeMillis()
      val isExpired = currentTime >= expiresAt
      promise.resolve(isExpired)
    }
  }

  override fun getCurrentUser(promise: Promise) {
    synchronized(credentialLock) {
      // Try to load from cache first, then from secure storage
      if (cachedUserInfo == null) {
        loadCredentialsSecurely()
      }
      
      if (cachedUserInfo != null) {
        // Create a fresh copy of user info
        val freshUserInfo = Arguments.createMap().apply {
          cachedUserInfo?.let { cached ->
            putString("id", cached.getString("id"))
            putString("name", cached.getString("name"))
            putString("email", cached.getString("email"))
            putString("photo", cached.getString("photo"))
            putString("familyName", cached.getString("familyName"))
            putString("givenName", cached.getString("givenName"))
          }
        }
        promise.resolve(freshUserInfo)
      } else {
        promise.resolve(null)
      }
    }
  }

  override fun checkPlayServices(showErrorDialog: Boolean?, promise: Promise) {
    try {
      val googleApiAvailability = GoogleApiAvailability.getInstance()
      val resultCode = googleApiAvailability.isGooglePlayServicesAvailable(reactApplicationContext)
      
      val isAvailable = resultCode == ConnectionResult.SUCCESS
      val response = Arguments.createMap().apply {
        putBoolean("isAvailable", isAvailable)
        putInt("status", resultCode)
      }
      
      if (!isAvailable && showErrorDialog == true) {
        reactApplicationContext.currentActivity?.let { activity ->
          if (googleApiAvailability.isUserResolvableError(resultCode)) {
            googleApiAvailability.getErrorDialog(activity, resultCode, 9000)?.show()
          }
        }
      }
      
      promise.resolve(response)
    } catch (e: Exception) {
      promise.reject("PLAY_SERVICES_ERROR", "Failed to check Play Services: " + (e.localizedMessage ?: "Unknown error"), e)
    }
  }

  // MARK: - Helper Methods
  
  private fun getValidActivity(): Activity? {
    val activity = reactApplicationContext.currentActivity
    return if (activity != null && !activity.isFinishing && !activity.isDestroyed) {
      activity
    } else {
      Log.w("GoogleAuth", "Current activity is null, finishing, or destroyed")
      null
    }
  }
  
  // MARK: - Configuration Helper Methods
  
  private fun validateConfiguration() {
    // Validate hosted domain format if provided
    hostedDomain?.let { domain ->
      if (!isValidDomainFormat(domain)) {
        throw IllegalArgumentException("Invalid hosted domain format: $domain. Must be a valid domain name.")
      }
    }
    
    // Validate client IDs format if provided
    androidClientId?.let { clientId ->
      if (!isValidClientIdFormat(clientId)) {
        throw IllegalArgumentException("Invalid Android client ID format: ${maskClientId(clientId)}")
      }
    }
    
    webClientId?.let { clientId ->
      if (!isValidClientIdFormat(clientId)) {
        throw IllegalArgumentException("Invalid web client ID format: ${maskClientId(clientId)}")
      }
    }
  }
  
  /**
   * Resolve the server client ID passed to Credential Manager.
   *
   * Credential Manager expects the **web** OAuth client ID. Values passed to
   * configure() keep their original order, so existing apps are unaffected.
   * Priority:
   * 1. `androidClientId` passed to configure() (must hold the web client ID)
   * 2. `webClientId` passed to configure()
   * 3. `google_auth_web_client_id` string resource (written by the Expo config plugin)
   * 4. `default_web_client_id` string resource (generated by the Google Services Gradle plugin)
   * 5. a google-services.json bundled as the raw resource `google_services_json`
   */
  private fun getClientId(): String? {
    return androidClientId?.takeIf { it.isNotBlank() }
      ?: webClientId?.takeIf { it.isNotBlank() }
      ?: getClientIdFromStringResource("google_auth_web_client_id")
      ?: getClientIdFromStringResource("default_web_client_id")
      ?: getClientIdFromGoogleServices()
  }

  private fun getClientIdFromStringResource(name: String): String? {
    return try {
      val resourceId = reactApplicationContext.resources.getIdentifier(
        name, "string", reactApplicationContext.packageName
      )
      if (resourceId == 0) {
        null
      } else {
        reactApplicationContext.getString(resourceId).trim().takeIf { it.isNotEmpty() }
      }
    } catch (e: Exception) {
      Log.w(NAME, "Failed to read string resource $name: ${e.localizedMessage}")
      null
    }
  }

  private fun getClientIdFromGoogleServices(): String? {
    return try {
      val resourceId = reactApplicationContext.resources.getIdentifier(
        "google_services_json", "raw", reactApplicationContext.packageName
      )

      if (resourceId == 0) {
        // google-services.json not bundled as a raw resource
        return null
      }

      val inputStream = reactApplicationContext.resources.openRawResource(resourceId)
      val jsonString = inputStream.bufferedReader().use { it.readText() }
      val clientId = findWebClientId(JSONObject(jsonString), reactApplicationContext.packageName)
      if (clientId == null) {
        Log.w(NAME, "No web client ID (client_type 3) found in google-services.json")
      } else {
        Log.d(NAME, "Found client ID in google-services.json: ${maskClientId(clientId)}")
      }
      clientId
    } catch (e: Exception) {
      Log.w(NAME, "Failed to read client ID from google-services.json: ${e.localizedMessage}")
      null
    }
  }

  /**
   * Find the web OAuth client ID in a parsed google-services.json.
   * `oauth_client` is an array; `client_type` 3 is a web client, 1 is an Android client.
   * The app entry matching [packageName] is preferred.
   */
  private fun findWebClientId(json: JSONObject, packageName: String): String? {
    val clients = json.optJSONArray("client") ?: return null
    val ordered = mutableListOf<JSONObject>()
    val others = mutableListOf<JSONObject>()
    for (i in 0 until clients.length()) {
      val client = clients.optJSONObject(i) ?: continue
      val clientPackage = client.optJSONObject("client_info")
        ?.optJSONObject("android_client_info")
        ?.optString("package_name")
      if (clientPackage == packageName) ordered.add(client) else others.add(client)
    }
    ordered.addAll(others)

    for (client in ordered) {
      val candidates = listOfNotNull(
        client.optJSONArray("oauth_client"),
        client.optJSONObject("services")
          ?.optJSONObject("appinvite_service")
          ?.optJSONArray("other_platform_oauth_client")
      )
      for (oauthClients in candidates) {
        for (j in 0 until oauthClients.length()) {
          val oauthClient = oauthClients.optJSONObject(j) ?: continue
          if (oauthClient.optInt("client_type", -1) == 3) {
            val clientId = oauthClient.optString("client_id")
            if (clientId.isNotEmpty()) {
              return clientId
            }
          }
        }
      }
    }
    return null
  }
  
  private fun validateAndStoreScopes() {
    configuredScopes?.forEach { scope ->
      if (!isValidScopeFormat(scope)) {
        throw IllegalArgumentException("Invalid OAuth scope format: $scope")
      }
    }
  }
  
  private fun isValidClientIdFormat(clientId: String): Boolean {
    // Google OAuth client IDs typically end with .googleusercontent.com
    return clientId.matches(Regex("^[0-9]+-[a-zA-Z0-9_]+\\.apps\\.googleusercontent\\.com$"))
  }
  
  private fun isValidDomainFormat(domain: String): Boolean {
    // Basic domain validation
    return domain.matches(Regex("^[a-zA-Z0-9][a-zA-Z0-9-]{0,61}[a-zA-Z0-9]?\\.[a-zA-Z]{2,}$"))
  }
  
  private fun isValidScopeFormat(scope: String): Boolean {
    // Validate OAuth scope format
    return scope.matches(Regex("^https://www\\.googleapis\\.com/auth/[a-zA-Z0-9._-]+$")) ||
           scope in listOf("openid", "email", "profile")
  }
  
  private fun maskClientId(clientId: String): String {
    return if (clientId.length > 10) {
      "${clientId.take(6)}...${clientId.takeLast(4)}"
    } else {
      "***"
    }
  }
  
  private fun getDetailedErrorMessage(exception: GetCredentialCustomException): String {
    return when (exception.type) {
      "android.credentials.GetCredentialException.TYPE_USER_CANCELED" -> 
        "Sign-in was canceled by the user. Please try again."
      "android.credentials.GetCredentialException.TYPE_NO_CREDENTIAL" -> 
        "No Google account found on this device. Please add a Google account in device settings."
      "android.credentials.GetCredentialException.TYPE_INTERRUPTED" -> 
        "Sign-in was interrupted. Please try again."
      "android.credentials.GetCredentialException.TYPE_UNKNOWN" -> 
        "An unknown error occurred during sign-in. Please check your network connection and try again."
      else -> {
        val message = exception.localizedMessage ?: "Unknown error"
        when {
          message.contains("DEVELOPER_ERROR", ignoreCase = true) -> 
            "Developer console configuration error. Please verify your OAuth 2.0 Client ID configuration in Google Cloud Console and ensure the SHA-1 fingerprint is correctly added."
          message.contains("NETWORK_ERROR", ignoreCase = true) -> 
            "Network error occurred. Please check your internet connection and try again."
          message.contains("INTERNAL_ERROR", ignoreCase = true) -> 
            "Internal Google services error. Please try again later."
          message.contains("INVALID_ACCOUNT", ignoreCase = true) -> 
            "Invalid Google account. Please try with a different account."
          else -> 
            "Sign-in failed: $message. Please check your configuration and try again."
        }
      }
    }
  }
  
  private fun isRetryableError(exception: Exception): Boolean {
    // Its message carries the configured domain, which may contain "network"
    if (exception is HostedDomainMismatchException) return false
    val message = exception.message?.lowercase() ?: ""
    return message.contains("network") ||
           message.contains("timeout") ||
           message.contains("connection") ||
           message.contains("unavailable") ||
           message.contains("service temporarily unavailable")
  }
  
  private fun isNonRetryableConfigurationError(exception: Exception): Boolean {
    val message = exception.message?.lowercase() ?: ""
    return exception is HostedDomainMismatchException ||
           message.contains("configuration") ||
           message.contains("invalid client") ||
           message.contains("client id") ||
           message.contains("oauth") ||
           message.contains("developer console") ||
           message.contains("api key") ||
           message.contains("sha") ||
           message.contains("fingerprint") ||
           exception is IllegalStateException ||
           exception is IllegalArgumentException
  }

  private suspend fun <T> executeWithRetry(
    maxRetries: Int,
    operationName: String,
    operation: suspend () -> T
  ): T {
    var retryCount = 0
    
    while (retryCount <= maxRetries) {
      try {
        return operation()
      } catch (e: GetCredentialCustomException) {
        Log.e(NAME, "GetCredentialCustomException in $operationName - Developer console setup error")
        Log.e(NAME, "Error code: " + e.type + ", Message: " + (e.localizedMessage ?: "Unknown error"))
        
        // Immediately fail for configuration errors
        if (isNonRetryableConfigurationError(e)) {
          Log.e(NAME, "Non-retryable configuration error detected, failing immediately")
          throw e
        }
        
        // Only retry for network-related custom exceptions
        if (retryCount < maxRetries && e.localizedMessage?.contains("network", ignoreCase = true) == true) {
          retryCount++
          Log.d(NAME, "Retrying $operationName (attempt $retryCount/$maxRetries)")
          delay(1000L * retryCount) // Exponential backoff
          continue
        }
        throw e
      } catch (e: Exception) {
        Log.e(NAME, "$operationName failed: " + (e.localizedMessage ?: "Unknown error"))
        
        // Immediately fail for configuration errors
        if (isNonRetryableConfigurationError(e)) {
          Log.e(NAME, "Non-retryable configuration error detected, failing immediately")
          throw e
        }
        
        // Only retry for retryable errors
        if (retryCount < maxRetries && isRetryableError(e)) {
          retryCount++
          Log.d(NAME, "Retrying $operationName (attempt $retryCount/$maxRetries)")
          delay(1000L * retryCount) // Exponential backoff
          continue
        }
        throw e
      }
    }
    
    // This should never be reached, but just in case
    throw Exception("$operationName failed after $maxRetries retries")
  }

  private suspend fun performSilentSignIn(
    activity: Activity,
    autoSelect: Boolean = false,
    nonce: String? = null
  ): WritableMap {
    return withContext(Dispatchers.IO) {
      try {
        executeWithRetry(maxRetries = 2, operationName = "silent sign-in") {
          val clientId = getClientId() ?: throw IllegalStateException("No client ID available")
          val googleIdOption = SignInRequests.authorizedAccountsOption(clientId, autoSelect, nonce)

          val request = GetCredentialRequest.Builder()
            .addCredentialOption(googleIdOption)
            .build()

          val result = credentialManager!!.getCredential(
            request = request,
            context = activity
          )
          Log.d(NAME, "Credential retrieved successfully, processing response")
          handleCredentialResponse(result)
        }
      } catch (e: GetCredentialCustomException) {
        throw DeveloperConfigurationException(DEVELOPER_SETUP_MESSAGE, e)
      } catch (e: NoCredentialException) {
        // Play services also reports a wrong OAuth client or SHA-1 as "no
        // credential". Tell that apart before treating it as "nobody has signed in".
        if (SignInRequests.isDeveloperSetupFailure(e)) {
          throw DeveloperConfigurationException(DEVELOPER_SETUP_MESSAGE, e)
        }
        throw NoSavedCredentialException()
      }
    }
  }

  /**
   * Bottom sheet listing every Google account on the device, including the
   * ones that never signed in to this app.
   */
  private suspend fun performCreateAccount(activity: Activity, nonce: String?): WritableMap {
    return withContext(Dispatchers.IO) {
      try {
        executeWithRetry(maxRetries = 1, operationName = "create account") {
          val clientId = getClientId() ?: throw IllegalStateException("No client ID available")
          val googleIdOption = SignInRequests.allAccountsOption(clientId, nonce)

          val request = GetCredentialRequest.Builder()
            .addCredentialOption(googleIdOption)
            .build()

          val result = credentialManager!!.getCredential(
            request = request,
            context = activity
          )
          handleCredentialResponse(result)
        }
      } catch (e: GetCredentialCustomException) {
        throw DeveloperConfigurationException(
          if (SignInRequests.isDeveloperSetupFailure(e)) DEVELOPER_SETUP_MESSAGE else getDetailedErrorMessage(e),
          e
        )
      } catch (e: GetCredentialCancellationException) {
        cancelledSignInMap()
      } catch (e: NoCredentialException) {
        if (SignInRequests.isDeveloperSetupFailure(e)) {
          throw DeveloperConfigurationException(DEVELOPER_SETUP_MESSAGE, e)
        }
        // The device has no Google account to offer, or Google is not showing
        // the sheet for now because the user dismissed it several times.
        Log.d(NAME, "Create account found no credential: " + (e.localizedMessage ?: "Unknown error"))
        noSavedCredentialFoundMap()
      }
    }
  }

  private suspend fun performInteractiveSignIn(activity: Activity, nonce: String?): WritableMap {
    return withContext(Dispatchers.IO) {
      try {
        executeWithRetry(maxRetries = 1, operationName = "interactive sign-in") {
          val clientId = getClientId() ?: throw IllegalStateException("No client ID available")
          
          val signInWithGoogleOptionBuilder = GetSignInWithGoogleOption.Builder(clientId)
          
          // Add hosted domain if configured
          hostedDomain?.let { domain ->
            signInWithGoogleOptionBuilder.setHostedDomainFilter(domain)
          }

          nonce?.let { signInWithGoogleOptionBuilder.setNonce(it) }
          
          // Note: GetSignInWithGoogleOption.Builder does not support setting scopes directly
          // Scopes are handled through the Google ID token and OAuth flow
          // The configured scopes are validated but not used in the Credential Manager API
          
          val signInWithGoogleOption = signInWithGoogleOptionBuilder.build()

          val request = GetCredentialRequest.Builder()
            .addCredentialOption(signInWithGoogleOption)
            .build()

          val result = credentialManager!!.getCredential(
            request = request,
            context = activity
          )
          Log.d(NAME, "Credential retrieved successfully, processing response")
          handleCredentialResponse(result)
        }
      } catch (e: GetCredentialCustomException) {
        Log.e(NAME, "GetCredentialCustomException caught - Developer console setup error")
        Log.e(NAME, "Error code: " + e.type + ", Message: " + (e.localizedMessage ?: "Unknown error"))
        
        // A response with an undeclared type would slip past callers that only
        // handle the documented ones, so this is a rejection.
        throw DeveloperConfigurationException(
          if (SignInRequests.isDeveloperSetupFailure(e)) DEVELOPER_SETUP_MESSAGE else getDetailedErrorMessage(e),
          e
        )
      } catch (e: GetCredentialCancellationException) {
        Log.d(NAME, "GetCredentialCancellationException caught - This may be a known issue with Credential Manager API")
        Log.d(NAME, "Exception message: " + (e.localizedMessage ?: "Unknown error"))
        
        // Known issue: GetCredentialCancellationException is sometimes thrown even when user completes consent
        // This is a workaround for the Credential Manager API issue
        // Reference: https://stackoverflow.com/questions/78345532/credential-manager-always-returns-getcredentialcancellationexception-activity
        return@withContext Arguments.createMap().apply {
          putString("type", "cancelled")
          putNull("data")
          putString("message", "Sign-in was cancelled. This might be due to a known Credential Manager API issue. Please try recreating OAuth 2.0 Client IDs in Google Cloud Console if this persists.")
        }
      } catch (e: GetCredentialException) {
        Log.d(NAME, "GetCredentialException caught - Type: " + e.type + ", Message: " + (e.localizedMessage ?: "Unknown error"))
        Log.e(NAME, "Interactive sign-in failed - Type: " + e.type + ", Message: " + (e.localizedMessage ?: "Unknown error"), e)
        if (SignInRequests.isDeveloperSetupFailure(e)) {
          throw DeveloperConfigurationException(DEVELOPER_SETUP_MESSAGE, e)
        }
        throw e
      }
    }
  }

  private fun handleCredentialResponse(result: GetCredentialResponse): WritableMap {
    val credential = result.credential
    Log.d(NAME, "Processing credential response - Type: " + credential.type)
    
    when (credential.type) {
      GoogleIdTokenCredential.TYPE_GOOGLE_ID_TOKEN_CREDENTIAL -> {
        try {
          val googleIdTokenCredential = GoogleIdTokenCredential.createFrom(credential.data)

          // Only the dialog can filter accounts by hosted domain. The bottom
          // sheet and the silent paths offer any account, so the domain is
          // checked here, before the session is cached.
          val hostedDomainClaim = decodeIdTokenPayload(googleIdTokenCredential.idToken)?.optNonEmptyString("hd")
          if (!SignInRequests.isAllowedByHostedDomain(hostedDomain, hostedDomainClaim)) {
            throw HostedDomainMismatchException(hostedDomain ?: "")
          }

          // Cache the ID token and parse expiration with thread safety
          synchronized(credentialLock) {
            throwIfInvalidated()
            // A WritableMap can only be consumed once, so the cached copy and
            // the response copy are built separately.
            val cachedUser = buildUserMap(googleIdTokenCredential)
            val expiresAt = expirationOf(googleIdTokenCredential.idToken) ?: tokenExpiresAt

            saveNewCredentials(googleIdTokenCredential.idToken, cachedUser, expiresAt)
            cachedIdToken = googleIdTokenCredential.idToken
            cachedAccessToken = null // Credential Manager doesn't provide access tokens directly
            cachedUserInfo = cachedUser
            tokenExpiresAt = expiresAt
            sessionGeneration++
          }
          
          val responseUser = buildUserMap(googleIdTokenCredential)
          
          val data = Arguments.createMap().apply {
            putString("idToken", googleIdTokenCredential.idToken)
            putNull("accessToken") // Credential Manager doesn't provide access tokens directly
            putMap("user", responseUser)
          }
          
          return Arguments.createMap().apply {
            putString("type", "success")
            putMap("data", data)
          }
        } catch (e: GoogleIdTokenParsingException) {
          throw Exception("Failed to parse Google ID token: " + (e.localizedMessage ?: "Unknown error"))
        }
      }
      else -> {
        throw Exception("Unexpected credential type: " + credential.type)
      }
    }
  }

  /**
   * Build the user object returned to JS.
   *
   * `id` is the ID token's `sub` claim: Google's stable, unique account
   * identifier. `GoogleIdTokenCredential.id` is the email address (and is
   * deprecated for that reason), so it is only a last resort.
   */
  private fun buildUserMap(credential: GoogleIdTokenCredential): WritableMap {
    val claims = decodeIdTokenPayload(credential.idToken)
    return Arguments.createMap().apply {
      putString("id", claims?.optNonEmptyString("sub") ?: credential.id)
      putString("name", credential.displayName)
      putString("email", claims?.optNonEmptyString("email") ?: credential.id)
      putString("photo", credential.profilePictureUri?.toString())
      putString("familyName", credential.familyName)
      putString("givenName", credential.givenName)
    }
  }

  /**
   * Restore the user object of a saved session.
   *
   * The saved profile is kept, because sign-in fills it from fields the ID
   * token does not always carry. Two things come from the stored ID token:
   * `id` is always its `sub` claim, so sessions saved by older versions (which
   * stored the email as `id`) get the stable identifier, and claims fill any
   * field the saved profile lacks or that could not be read.
   */
  private fun restoreUserMap(storedProfileJson: String?, idToken: String?): WritableMap? {
    val stored = storedProfileJson?.let {
      try {
        JSONObject(it)
      } catch (e: Exception) {
        Log.w("GoogleAuth", "Failed to parse cached user info: " + (e.localizedMessage ?: "Unknown error"))
        null
      }
    }
    val claims = idToken?.let { decodeIdTokenPayload(it) }
    if (stored == null && claims == null) {
      return null
    }

    fun field(key: String, claim: String): String? =
      stored?.optNonEmptyString(key) ?: claims?.optNonEmptyString(claim)

    val id = claims?.optNonEmptyString("sub") ?: stored?.optNonEmptyString("id") ?: return null
    return Arguments.createMap().apply {
      putString("id", id)
      putString("name", field("name", "name"))
      putString("email", field("email", "email"))
      putString("photo", field("photo", "picture"))
      putString("familyName", field("familyName", "family_name"))
      putString("givenName", field("givenName", "given_name"))
    }
  }

  private fun JSONObject.optNonEmptyString(name: String): String? {
    if (isNull(name)) return null
    return optString(name, "").takeIf { it.isNotEmpty() }
  }

  /**
   * Decode the payload (claims) of a JWT without verifying it. The token comes
   * straight from Google Play services; this is only used to read claims.
   */
  private fun decodeIdTokenPayload(idToken: String): JSONObject? {
    return try {
      val parts = idToken.split(".")
      if (parts.size < 2) {
        null
      } else {
        val payload = String(
          Base64.decode(parts[1], Base64.URL_SAFE or Base64.NO_PADDING or Base64.NO_WRAP),
          Charsets.UTF_8
        )
        JSONObject(payload)
      }
    } catch (e: Exception) {
      Log.w(NAME, "Failed to decode ID token payload: " + (e.localizedMessage ?: "Unknown error"))
      null
    }
  }

  /** When the ID token expires, in milliseconds. */
  private fun expirationOf(idToken: String): Long? {
    val exp = decodeIdTokenPayload(idToken)?.optLong("exp", 0) ?: 0
    return if (exp > 0) exp * 1000 else null
  }

  private fun userMapToJson(userInfo: ReadableMap): String {
    return JSONObject().apply {
      for (key in USER_FIELDS) {
        put(key, userInfo.getString(key) ?: JSONObject.NULL)
      }
    }.toString()
  }

  // MARK: - Secure Credential Storage
  
  private fun saveCredentialsSecurely(idToken: String?, accessToken: String?, userInfo: WritableMap?, expiresAt: Long?) {
    try {
      securePrefs.edit().apply {
        putCredentials(idToken, accessToken, userInfo, expiresAt)
        apply()
      }
      Log.d("GoogleAuth", "Credentials saved securely")
    } catch (e: Exception) {
      Log.e("GoogleAuth", "Failed to save credentials securely: " + (e.localizedMessage ?: "Unknown error"))
    }
  }
  
  /**
   * Call under credentialLock before the session is saved or removed. An
   * instance that React Native tore down leaves the session to the instance
   * that replaced it, also for a request that was still running.
   */
  private fun throwIfInvalidated() {
    if (isInvalidated) throw InvalidatedException()
  }

  /**
   * Save a Credential Manager sign-in in place of the session before it. When
   * that fails, the old session is removed: it belongs to another sign-in, and
   * must not mix with this one or come back on the next launch. Throws when it
   * can't be removed either.
   */
  private fun saveNewCredentials(idToken: String, userInfo: WritableMap, expiresAt: Long?) {
    try {
      replaceSession(isSignIn = true) { putCredentials(idToken, null, userInfo, expiresAt) }
    } catch (e: Exception) {
      Log.e("GoogleAuth", "Failed to save credentials securely: " + (e.localizedMessage ?: "Unknown error"))
      if (!securePrefs.edit().clear().commit()) throw e
    }
  }

  /**
   * Save a session in place of the saved one, and keep a browser flow that is
   * still open. Throws when it is not on the disk: the saved session then
   * stays as it was.
   *
   * With [isSignIn], a saved session that can't be read is removed first, with
   * its key. Otherwise a key that never works again would block every sign-in.
   */
  private fun replaceSession(isSignIn: Boolean, changes: SecureStorage.Editor.() -> Unit) {
    if (isSignIn) {
      try {
        securePrefs.getBoolean(PREF_IS_SIGNED_IN, false)
      } catch (e: Exception) {
        Log.w("GoogleAuth", "Replacing a saved session that can't be read: " + e.javaClass.simpleName)
        securePrefs.edit().clear().commit()
      }
    }
    val editor = securePrefs.edit().clear(keep = PREF_PENDING_BROWSER_FLOW)
    editor.changes()
    if (!editor.commit()) throw IllegalStateException("The session could not be written to secure storage")
  }

  private fun SecureStorage.Editor.putCredentials(
    idToken: String?,
    accessToken: String?,
    userInfo: WritableMap?,
    expiresAt: Long?
  ) {
    if (idToken != null) putString(PREF_ID_TOKEN, idToken) else remove(PREF_ID_TOKEN)
    if (accessToken != null) putString(PREF_ACCESS_TOKEN, accessToken) else remove(PREF_ACCESS_TOKEN)
    if (userInfo != null) putString(PREF_USER_INFO, userMapToJson(userInfo)) else remove(PREF_USER_INFO)
    if (expiresAt != null) putLong(PREF_TOKEN_EXPIRES_AT, expiresAt) else remove(PREF_TOKEN_EXPIRES_AT)
    putBoolean(PREF_IS_SIGNED_IN, idToken != null)
  }

  private fun loadCredentialsSecurely(): Boolean {
    return try {
      if (!securePrefs.getBoolean(PREF_IS_SIGNED_IN, false)) {
        return false
      }
      
      synchronized(credentialLock) {
        cachedIdToken = securePrefs.getString(PREF_ID_TOKEN, null)
        cachedAccessToken = securePrefs.getString(PREF_ACCESS_TOKEN, null)
        tokenExpiresAt = securePrefs.getLong(PREF_TOKEN_EXPIRES_AT, 0).takeIf { it > 0 }
        
        cachedUserInfo = restoreUserMap(securePrefs.getString(PREF_USER_INFO, null), cachedIdToken)
        
        Log.d("GoogleAuth", "Credentials loaded from secure storage")
        return@synchronized cachedIdToken != null
      }
    } catch (e: Exception) {
      Log.e("GoogleAuth", "Failed to load credentials securely: " + (e.localizedMessage ?: "Unknown error"))
      false
    }
  }
  
  /**
   * Drop the session from memory and from secure storage. Memory is cleared
   * first and unconditionally. Returns the error when the saved copy could not
   * be removed, null otherwise.
   *
   * With [onlyForEmail], the session is only dropped when it belongs to that
   * account, and [SessionKept] is returned otherwise. The check and the
   * removal happen under the same lock that a sign-in takes to save its
   * session, so a session saved in between cannot be removed by mistake.
   */
  private fun clearCredentialsSecurely(onlyForEmail: String? = null, askedByApp: Boolean = true): Any? {
    synchronized(credentialLock) {
      // Nothing is touched: the counters and the expected redirect are those
      // of the instance that replaced this one
      if (isInvalidated) return InvalidatedException()
      if (onlyForEmail != null) {
        if (cachedUserInfo == null) {
          loadCredentialsSecurely()
        }
        val currentEmail = cachedUserInfo?.getString("email")?.takeIf { it.isNotBlank() }
        if (currentEmail != null && !currentEmail.equals(onlyForEmail, ignoreCase = true)) {
          return SessionKept
        }
      }

      cachedIdToken = null
      cachedAccessToken = null
      cachedUserInfo = null
      tokenExpiresAt = null
      sessionGeneration++
      // A sign-out or a revoke also ends a browser flow that is still open
      // (see endBrowserFlowForSignOut). Dropping a session Google no longer
      // accepts does not.
      if (askedByApp) {
        signOutCount++
        BrowserRedirect.forget(reactApplicationContext)
      }

      return try {
        val removed = securePrefs.edit().clear(keep = if (askedByApp) null else PREF_PENDING_BROWSER_FLOW).commit()
        if (removed) {
          Log.d("GoogleAuth", "Credentials cleared from secure storage")
          null
        } else {
          Log.e("GoogleAuth", "Failed to clear credentials securely: the change was not written")
          IllegalStateException("The saved session could not be removed from secure storage")
        }
      } catch (e: Exception) {
        Log.e("GoogleAuth", "Failed to clear credentials securely: " + (e.localizedMessage ?: "Unknown error"))
        e
      }
    }
  }

  /** Result of clearCredentialsSecurely when the session belongs to another account. */
  private object SessionKept

  companion object {
    const val NAME = "GoogleAuth"
    private const val PREF_ID_TOKEN = "id_token"
    private const val PREF_ACCESS_TOKEN = "access_token"
    private const val PREF_USER_INFO = "user_info"
    private const val PREF_TOKEN_EXPIRES_AT = "token_expires_at"
    private const val PREF_IS_SIGNED_IN = "is_signed_in"
    // Set on a session that was signed in through the browser
    private const val PREF_SESSION_SOURCE = "session_source"
    private const val PREF_REFRESH_TOKEN = "refresh_token"
    private const val PREF_GRANTED_SCOPES = "granted_scopes"
    private const val PREF_ACCESS_EXPIRES_AT = "access_expires_at"
    private const val PREF_PENDING_BROWSER_FLOW = "pending_browser_flow"
    private const val SESSION_SOURCE_BROWSER = "browser"
    private const val BROWSER_MODE_FALLBACK = "fallback"
    private const val BROWSER_MODE_ALWAYS = "always"
    // How long to wait for the redirect after the app is back in front,
    // before the sign-in counts as cancelled
    private const val BROWSER_CANCEL_DELAY_MS = 800L
    private const val REQUEST_CODE_AUTHORIZE = 53741
    private const val GOOGLE_ACCOUNT_TYPE = "com.google"
    private const val DEVELOPER_SETUP_MESSAGE =
      "Developer console is not set up correctly. Please verify your OAuth 2.0 Client ID configuration in Google Cloud Console and ensure the SHA-1 fingerprint is correctly added."
    private val REVOKE_SCOPES = listOf("openid", "email", "profile")
    private val USER_FIELDS = listOf("id", "name", "email", "photo", "familyName", "givenName")
  }

  /** Google returned no refresh token, and none is saved for the account. */
  private class MissingRefreshTokenException(val email: String?) :
    Exception("Google returned no refresh token")

  /** The session was signed out or replaced while a request for it was running. */
  private class SessionChangedException :
    Exception("The session changed while the request was running")

  /** React Native tore this instance down while a request was running. */
  private class InvalidatedException :
    Exception("The app was reloaded while the request was running")

  /** Silent sign-in found no account that has already authorized this app. */
  private class NoSavedCredentialException : Exception("No saved credential found")

  /** The chosen account is outside the hosted domain passed to configure(). */
  private class HostedDomainMismatchException(hostedDomain: String) :
    Exception("The account does not belong to the hosted domain $hostedDomain")

  /** The OAuth client / SHA-1 setup in Google Cloud Console is wrong. */
  private class DeveloperConfigurationException(message: String, cause: Throwable) : Exception(message, cause)
}
