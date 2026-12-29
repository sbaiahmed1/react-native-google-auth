package com.googleauth

import java.net.URLDecoder
import java.net.URLEncoder
import java.security.MessageDigest
import java.security.SecureRandom

/**
 * Sign in with Google through the browser, for devices without Google Play
 * services: the OAuth 2.0 authorization code flow with PKCE, as Google
 * documents it for installed apps.
 *
 * This object only builds and reads the requests. It uses no Android framework
 * class, so that it can be unit tested on the JVM.
 */
internal object BrowserSignIn {

  const val AUTHORIZATION_ENDPOINT = "https://accounts.google.com/o/oauth2/v2/auth"
  const val TOKEN_ENDPOINT = "https://oauth2.googleapis.com/token"
  const val REVOCATION_ENDPOINT = "https://oauth2.googleapis.com/revoke"

  /** The scopes of a sign-in: who the user is. */
  val SIGN_IN_SCOPES = listOf("openid", "email", "profile")

  /** Shows the account chooser, also when one account is signed in to the browser. */
  const val PROMPT_SELECT_ACCOUNT = "select_account"
  /** Shows the consent screen again. Google then returns a refresh token again. */
  const val PROMPT_CONSENT = "consent"

  /** The token endpoint's answer to an audience that is no client of the same Google Cloud project. */
  const val ERROR_INVALID_AUDIENCE = "invalid_audience"

  private const val CLIENT_ID_SUFFIX = ".apps.googleusercontent.com"
  private const val REDIRECT_PATH = ":/oauth2redirect"

  /** What a browser flow is for. */
  enum class Purpose { SIGN_IN, AUTHORIZATION }

  /** What one browser flow has to remember until Google redirects back. */
  data class PendingFlow(
    val state: String,
    val codeVerifier: String,
    val redirectUri: String,
    val nonce: String?,
    val scopes: List<String>,
    val purpose: Purpose = Purpose.SIGN_IN,
    /** The account an authorization is for. A sign-in accepts any account. */
    val expectedUserId: String? = null,
    /**
     * The client ID to get as the audience of the ID token: the web client ID,
     * as in a sign-in with Google Play services. Without one, the audience is
     * the client ID of the browser sign-in.
     */
    val audience: String? = null
  )

  /** What the redirect from Google says. */
  sealed class RedirectResult {
    data class Code(val code: String) : RedirectResult()
    /** The user refused on Google's page. */
    object Denied : RedirectResult()
    data class Failed(val message: String) : RedirectResult()
    /** The redirect belongs to another flow, or to nobody. */
    object NotOurs : RedirectResult()
  }

  /**
   * The URL scheme Google redirects to for a client ID: the client ID with its
   * parts in reverse order, as on iOS. Null when the value is not a client ID.
   */
  fun redirectScheme(clientId: String): String? {
    val id = clientId.trim()
    if (!id.endsWith(CLIENT_ID_SUFFIX) || id.length == CLIENT_ID_SUFFIX.length) return null
    return "com.googleusercontent.apps." + id.removeSuffix(CLIENT_ID_SUFFIX)
  }

  fun defaultRedirectUri(clientId: String): String? = redirectScheme(clientId)?.let { it + REDIRECT_PATH }

  /** A new flow, with a random state and PKCE verifier. */
  fun newFlow(
    redirectUri: String,
    nonce: String?,
    scopes: List<String>,
    purpose: Purpose = Purpose.SIGN_IN,
    expectedUserId: String? = null,
    audience: String? = null,
    random: SecureRandom = SecureRandom()
  ): PendingFlow {
    return PendingFlow(
      state = randomToken(random, 16),
      codeVerifier = randomToken(random, 32),
      redirectUri = redirectUri,
      nonce = nonce,
      scopes = scopes,
      purpose = purpose,
      expectedUserId = expectedUserId,
      audience = audience?.takeIf { it.isNotBlank() }
    )
  }

  /** The page to open in the browser. */
  fun authorizationUrl(
    clientId: String,
    flow: PendingFlow,
    hostedDomain: String? = null,
    loginHint: String? = null,
    prompt: String? = null
  ): String {
    val params = linkedMapOf(
      "client_id" to clientId,
      "redirect_uri" to flow.redirectUri,
      "response_type" to "code",
      "scope" to flow.scopes.joinToString(" "),
      "state" to flow.state,
      "code_challenge" to codeChallenge(flow.codeVerifier),
      "code_challenge_method" to "S256",
      // Asks for the refresh token that renews the session
      "access_type" to "offline",
      // Scopes granted earlier stay granted when more are asked for
      "include_granted_scopes" to "true"
    )
    flow.nonce?.let { params["nonce"] = it }
    flow.audience?.let { params["audience"] = it }
    hostedDomain?.takeIf { it.isNotBlank() }?.let { params["hd"] = it }
    loginHint?.takeIf { it.isNotBlank() }?.let { params["login_hint"] = it }
    prompt?.let { params["prompt"] = it }
    return AUTHORIZATION_ENDPOINT + "?" + formEncode(params)
  }

  /** Whether an address is the redirect of the flow with this address and state. */
  fun isRedirectOf(redirect: String, redirectUri: String, state: String): Boolean =
    redirectParams(redirect, redirectUri, state) != null

  /** The parameters of the redirect of a flow, or null for any other address. */
  private fun redirectParams(redirect: String, redirectUri: String, state: String): Map<String, String>? {
    // The address before the query has to be the registered one, exactly
    val target = redirect.substringBefore('#').substringBefore('?')
    if (target != redirectUri.substringBefore('?')) return null

    val params = parseQuery(redirect.substringBefore('#').substringAfter('?', "")) ?: return null
    // Parameters that are part of the registered address come back unchanged
    val fixed = parseQuery(redirectUri.substringAfter('?', "")) ?: return null
    if (fixed.any { (name, value) -> params[name] != value }) return null
    return params.takeIf { it["state"] == state }
  }

  /** Read the address Google redirected to. */
  fun readRedirect(redirect: String, flow: PendingFlow): RedirectResult {
    val params = redirectParams(redirect, flow.redirectUri, flow.state) ?: return RedirectResult.NotOurs

    val error = params["error"]
    if (error != null) {
      return if (error == "access_denied") RedirectResult.Denied else RedirectResult.Failed(error)
    }
    val code = params["code"]
    return if (code.isNullOrEmpty()) RedirectResult.Failed("Google returned no authorization code") else RedirectResult.Code(code)
  }

  /**
   * The body that exchanges the code for tokens. An Android client has no
   * secret. With an audience in the flow, the ID token gets that client ID
   * as its audience.
   */
  fun codeExchangeBody(clientId: String, code: String, flow: PendingFlow): String {
    val params = linkedMapOf(
      "client_id" to clientId,
      "code" to code,
      "code_verifier" to flow.codeVerifier,
      "grant_type" to "authorization_code",
      "redirect_uri" to flow.redirectUri
    )
    flow.audience?.let { params["audience"] = it }
    return formEncode(params)
  }

  /** The body that gets new tokens from a refresh token. With an [audience], as [codeExchangeBody]. */
  fun refreshBody(clientId: String, refreshToken: String, audience: String? = null): String {
    val params = linkedMapOf(
      "client_id" to clientId,
      "grant_type" to "refresh_token",
      "refresh_token" to refreshToken
    )
    audience?.let { params["audience"] = it }
    return formEncode(params)
  }

  /**
   * What to tell the developer when Google refuses the audience of a sign-in.
   * A second request without the audience can't save the sign-in: Google
   * accepts the code of a sign-in once. [reason] is Google's own sentence.
   */
  fun refusedAudienceMessage(reason: String?): String {
    val why = reason?.trim().orEmpty().ifEmpty { "No reason given." }
    return "Google refused the web client ID as the audience of the ID token: $why " +
      "Check that the web client ID you configured is the ID of a client that exists, " +
      "in the Google Cloud project of androidBrowserClientId."
  }

  /**
   * The Google Cloud project number of a client ID: the digits it starts
   * with. A client ID from before Google added a dash is that number
   * followed by the Google suffix.
   */
  fun projectNumber(clientId: String): String = clientId.trim().takeWhile { it in '0'..'9' }

  /**
   * The audience to ask for in the ID token of a browser sign-in: the web
   * client ID, which is the audience of a sign-in with Google Play services.
   * A backend then accepts the ID tokens of both.
   *
   * Null when the browser sign-in uses the web client itself, and when the
   * two clients are in two Google Cloud projects. Google gives one client as
   * the audience of another only inside a project, and refuses the sign-in
   * otherwise. Without an audience the sign-in works as it did before the
   * library asked for one: the ID token has the client of the browser sign-in
   * as its audience.
   */
  fun audienceFor(webClientId: String?, browserClientId: String?): String? {
    val web = webClientId?.trim().orEmpty()
    val browser = browserClientId?.trim().orEmpty()
    if (web.isEmpty() || browser.isEmpty() || web == browser) return null
    return web.takeIf { projectNumber(web) == projectNumber(browser) }
  }

  /**
   * What to tell the developer when the two clients are in two Google Cloud
   * projects, so that [audienceFor] gives no audience. Null otherwise.
   */
  fun twoProjectsWarning(webClientId: String?, browserClientId: String?): String? {
    val web = webClientId?.trim().orEmpty()
    val browser = browserClientId?.trim().orEmpty()
    if (web.isEmpty() || browser.isEmpty() || web == browser) return null
    if (projectNumber(web) == projectNumber(browser)) return null
    return "[react-native-google-auth] The web client ID and androidBrowserClientId are clients of two Google Cloud " +
      "projects. Google gives the web client ID as the audience (aud) of an ID token only inside one project, so " +
      "the ID tokens of the browser sign-in have androidBrowserClientId as their audience. Accept both client IDs " +
      "on your backend, or create both clients in one project. $AUDIENCE_DOCS_URL"
  }

  /**
   * The audience to renew a session with: the one its ID token has, when
   * that is not the client of the browser sign-in itself. A session keeps
   * the audience it was created with.
   */
  fun audienceToRenew(idTokenAudience: String?, clientId: String): String? =
    idTokenAudience?.takeIf { it.isNotBlank() && it != clientId }

  fun revocationBody(token: String): String = formEncode(linkedMapOf("token" to token))

  /** The PKCE code challenge of a verifier: its SHA-256 hash, in base64url without padding. */
  fun codeChallenge(codeVerifier: String): String {
    val digest = MessageDigest.getInstance("SHA-256").digest(codeVerifier.toByteArray(Charsets.US_ASCII))
    return base64Url(digest)
  }

  /** Base64url without padding (RFC 4648 section 5). */
  fun base64Url(bytes: ByteArray): String {
    val alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_"
    val out = StringBuilder((bytes.size * 4 + 2) / 3)
    var index = 0
    while (index < bytes.size) {
      val b0 = bytes[index].toInt() and 0xFF
      val b1 = if (index + 1 < bytes.size) bytes[index + 1].toInt() and 0xFF else -1
      val b2 = if (index + 2 < bytes.size) bytes[index + 2].toInt() and 0xFF else -1
      out.append(alphabet[b0 shr 2])
      out.append(alphabet[((b0 and 0x03) shl 4) or (if (b1 >= 0) b1 shr 4 else 0)])
      if (b1 >= 0) out.append(alphabet[((b1 and 0x0F) shl 2) or (if (b2 >= 0) b2 shr 6 else 0)])
      if (b2 >= 0) out.append(alphabet[b2 and 0x3F])
      index += 3
    }
    return out.toString()
  }

  /** Whether every wanted scope is in a space-separated list of granted scopes. */
  fun coversScopes(granted: String?, wanted: List<String>): Boolean {
    val have = granted.orEmpty().split(' ').filter { it.isNotBlank() }.toSet()
    return wanted.all { it in have }
  }

  /**
   * What to tell the developer about the audience of the ID token of a browser
   * sign-in. Null when the audience is the client ID of the normal sign-in,
   * which is the one a backend already accepts.
   */
  fun audienceWarning(audience: String?, webClientId: String?): String? {
    if (audience.isNullOrBlank() || audience == webClientId) return null
    val expected = if (webClientId.isNullOrBlank()) "the web client ID" else "the web client ID $webClientId"
    return "[react-native-google-auth] The ID token of this browser sign-in has the audience (aud) $audience, " +
      "not $expected. A backend that accepts only the web client ID refuses this token. " +
      "Add $audience to the audiences your backend accepts. " +
      "This warning shows in debug builds only. $AUDIENCE_DOCS_URL"
  }

  private const val AUDIENCE_DOCS_URL =
    "https://sbaiahmed1.github.io/react-native-google-auth/docs/without-play-services#check-the-id-token-on-your-backend"

  private fun randomToken(random: SecureRandom, byteCount: Int): String {
    val bytes = ByteArray(byteCount)
    random.nextBytes(bytes)
    return base64Url(bytes)
  }

  private fun formEncode(params: Map<String, String>): String {
    return params.entries.joinToString("&") { (name, value) ->
      URLEncoder.encode(name, "UTF-8") + "=" + URLEncoder.encode(value, "UTF-8")
    }
  }

  /** The parameters of a query, or null when it is not valid percent-encoding. */
  private fun parseQuery(query: String): Map<String, String>? {
    if (query.isEmpty()) return emptyMap()
    return try {
      query.split('&').mapNotNull { pair ->
        val name = pair.substringBefore('=')
        if (name.isEmpty()) null else URLDecoder.decode(name, "UTF-8") to URLDecoder.decode(pair.substringAfter('=', ""), "UTF-8")
      }.toMap()
    } catch (e: IllegalArgumentException) {
      null
    }
  }
}
