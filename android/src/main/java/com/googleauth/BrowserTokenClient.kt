package com.googleauth

import java.net.HttpURLConnection
import java.net.URL
import org.json.JSONObject

/** The tokens Google's token endpoint returns. */
internal class BrowserTokens(
  val idToken: String?,
  val accessToken: String?,
  /** Absent when tokens are renewed: the refresh token in use stays valid. */
  val refreshToken: String?,
  val expiresInSeconds: Long,
  /** The granted scopes, separated by spaces. */
  val scope: String?
)

/** An error answer of Google's OAuth endpoints, such as `invalid_grant`. */
internal class OAuthException(val error: String, val description: String?) :
  Exception(if (description.isNullOrBlank()) error else "$error: $description")

/** The HTTPS calls of the browser sign-in. Each call blocks, so call them off the main thread. */
internal object BrowserTokenClient {
  private const val TIMEOUT_MS = 15000

  /** Exchanges the code of a flow for tokens, with the audience the flow asked for. */
  fun exchangeCode(clientId: String, code: String, flow: BrowserSignIn.PendingFlow): BrowserTokens =
    readTokens(postForm(BrowserSignIn.TOKEN_ENDPOINT, BrowserSignIn.codeExchangeBody(clientId, code, flow)))

  /** Gets new tokens for a session. With an [audience], the new ID token has it as its audience. */
  fun refresh(clientId: String, refreshToken: String, audience: String? = null): BrowserTokens =
    readTokens(postForm(BrowserSignIn.TOKEN_ENDPOINT, BrowserSignIn.refreshBody(clientId, refreshToken, audience)))

  /** Revokes the grant the token belongs to. Throws [OAuthException] when Google refuses. */
  fun revoke(token: String) {
    postForm(BrowserSignIn.REVOCATION_ENDPOINT, BrowserSignIn.revocationBody(token))
  }

  private fun readTokens(body: String): BrowserTokens {
    val json = JSONObject(body)
    return BrowserTokens(
      idToken = json.optString("id_token", "").takeIf { it.isNotEmpty() },
      accessToken = json.optString("access_token", "").takeIf { it.isNotEmpty() },
      refreshToken = json.optString("refresh_token", "").takeIf { it.isNotEmpty() },
      expiresInSeconds = json.optLong("expires_in", 0),
      scope = json.optString("scope", "").takeIf { it.isNotEmpty() }
    )
  }

  /** Posts a form and returns the body of a 2xx answer. */
  private fun postForm(endpoint: String, form: String): String {
    val connection = URL(endpoint).openConnection() as HttpURLConnection
    try {
      connection.requestMethod = "POST"
      connection.connectTimeout = TIMEOUT_MS
      connection.readTimeout = TIMEOUT_MS
      connection.doOutput = true
      connection.setRequestProperty("Content-Type", "application/x-www-form-urlencoded")
      connection.outputStream.use { it.write(form.toByteArray(Charsets.UTF_8)) }

      val status = connection.responseCode
      val stream = if (status in 200..299) connection.inputStream else connection.errorStream
      val body = stream?.bufferedReader()?.use { it.readText() } ?: ""
      if (status in 200..299) return body

      val error = try {
        JSONObject(body)
      } catch (e: Exception) {
        null
      }
      throw OAuthException(
        error?.optString("error", "")?.takeIf { it.isNotEmpty() } ?: "http_$status",
        error?.optString("error_description", "")
      )
    } finally {
      connection.disconnect()
    }
  }
}
