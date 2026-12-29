package com.googleauth

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotEquals
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

class BrowserSignInTest {

  private val clientId = "123-abc.apps.googleusercontent.com"
  private val webClientId = "456-def.apps.googleusercontent.com"
  private val redirectUri = "com.googleusercontent.apps.123-abc:/oauth2redirect"
  private val flow = BrowserSignIn.PendingFlow(
    state = "state-1",
    codeVerifier = "dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk",
    redirectUri = redirectUri,
    nonce = null,
    scopes = BrowserSignIn.SIGN_IN_SCOPES
  )

  private fun query(url: String): Map<String, String> =
    url.substringAfter('?').split('&').associate {
      java.net.URLDecoder.decode(it.substringBefore('='), "UTF-8") to java.net.URLDecoder.decode(it.substringAfter('='), "UTF-8")
    }

  @Test
  fun theRedirectSchemeIsTheClientIdInReverse() {
    assertEquals("com.googleusercontent.apps.123-abc", BrowserSignIn.redirectScheme(clientId))
    assertEquals(redirectUri, BrowserSignIn.defaultRedirectUri(clientId))
  }

  @Test
  fun aValueThatIsNotAClientIdHasNoRedirectScheme() {
    assertNull(BrowserSignIn.redirectScheme("not-a-client-id"))
    assertNull(BrowserSignIn.redirectScheme(".apps.googleusercontent.com"))
  }

  @Test
  fun theCodeChallengeIsTheOneOfTheRfcExample() {
    // RFC 7636, appendix B
    assertEquals(
      "E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM",
      BrowserSignIn.codeChallenge("dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk")
    )
  }

  @Test
  fun base64UrlHasNoPaddingAndUsesTheUrlAlphabet() {
    assertEquals("", BrowserSignIn.base64Url(ByteArray(0)))
    assertEquals("Zg", BrowserSignIn.base64Url("f".toByteArray()))
    assertEquals("Zm8", BrowserSignIn.base64Url("fo".toByteArray()))
    assertEquals("Zm9v", BrowserSignIn.base64Url("foo".toByteArray()))
    assertEquals("-_8", BrowserSignIn.base64Url(byteArrayOf(0xFB.toByte(), 0xFF.toByte())))
  }

  @Test
  fun theAuthorizationUrlCarriesTheFlowAndPkce() {
    val params = query(BrowserSignIn.authorizationUrl(clientId, flow))

    assertTrue(BrowserSignIn.authorizationUrl(clientId, flow).startsWith(BrowserSignIn.AUTHORIZATION_ENDPOINT + "?"))
    assertEquals(clientId, params["client_id"])
    assertEquals(redirectUri, params["redirect_uri"])
    assertEquals("code", params["response_type"])
    assertEquals("openid email profile", params["scope"])
    assertEquals("state-1", params["state"])
    assertEquals("E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM", params["code_challenge"])
    assertEquals("S256", params["code_challenge_method"])
    assertEquals("offline", params["access_type"])
    assertFalse(params.containsKey("nonce"))
    assertFalse(params.containsKey("hd"))
    assertFalse(params.containsKey("prompt"))
    assertFalse(params.containsKey("audience"))
  }

  @Test
  fun optionalValuesAreOnlySentWhenGiven() {
    val url = BrowserSignIn.authorizationUrl(
      clientId,
      flow.copy(nonce = "n-1"),
      hostedDomain = "corp.com",
      loginHint = "ada@corp.com",
      prompt = BrowserSignIn.PROMPT_SELECT_ACCOUNT
    )
    val params = query(url)

    assertEquals("n-1", params["nonce"])
    assertEquals("corp.com", params["hd"])
    assertEquals("ada@corp.com", params["login_hint"])
    assertEquals("select_account", params["prompt"])
  }

  @Test
  fun theConsentPromptIsSentAsGiven() {
    val url = BrowserSignIn.authorizationUrl(clientId, flow, prompt = BrowserSignIn.PROMPT_CONSENT)

    assertEquals("consent", query(url)["prompt"])
  }

  @Test
  fun onlyTheRedirectOfTheFlowIsRecognised() {
    assertTrue(BrowserSignIn.isRedirectOf("$redirectUri?state=state-1&code=abc", redirectUri, "state-1"))
    assertTrue(BrowserSignIn.isRedirectOf("$redirectUri?error=access_denied&state=state-1", redirectUri, "state-1"))
    assertFalse(BrowserSignIn.isRedirectOf("$redirectUri?state=other&code=abc", redirectUri, "state-1"))
    assertFalse(BrowserSignIn.isRedirectOf("$redirectUri?code=abc", redirectUri, "state-1"))
    assertFalse(BrowserSignIn.isRedirectOf("other.scheme:/oauth2redirect?state=state-1", redirectUri, "state-1"))
    assertFalse(BrowserSignIn.isRedirectOf("$redirectUri?state=state-1&code=%ZZ", redirectUri, "state-1"))
  }

  @Test
  fun aNewFlowHasFreshRandomValues() {
    val first = BrowserSignIn.newFlow(redirectUri, null, BrowserSignIn.SIGN_IN_SCOPES)
    val second = BrowserSignIn.newFlow(redirectUri, null, BrowserSignIn.SIGN_IN_SCOPES)

    assertNotEquals(first.state, second.state)
    assertNotEquals(first.codeVerifier, second.codeVerifier)
    // RFC 7636 asks for 43 to 128 characters
    assertEquals(43, first.codeVerifier.length)
  }

  @Test
  fun aRedirectWithTheCodeAndTheStateIsAccepted() {
    val result = BrowserSignIn.readRedirect("$redirectUri?state=state-1&code=4%2Fabc&scope=email", flow)

    assertEquals(BrowserSignIn.RedirectResult.Code("4/abc"), result)
  }

  @Test
  fun aRedirectWithAnotherStateIsNotOurs() {
    assertEquals(
      BrowserSignIn.RedirectResult.NotOurs,
      BrowserSignIn.readRedirect("$redirectUri?state=other&code=abc", flow)
    )
    assertEquals(
      BrowserSignIn.RedirectResult.NotOurs,
      BrowserSignIn.readRedirect("$redirectUri?code=abc", flow)
    )
    assertEquals(
      BrowserSignIn.RedirectResult.NotOurs,
      BrowserSignIn.readRedirect("other.scheme:/oauth2redirect?state=state-1&code=abc", flow)
    )
  }

  @Test
  fun aRedirectToAnotherPathIsNotOurs() {
    assertEquals(
      BrowserSignIn.RedirectResult.NotOurs,
      BrowserSignIn.readRedirect("${redirectUri}andmore?state=state-1&code=abc", flow)
    )
    assertEquals(
      BrowserSignIn.RedirectResult.NotOurs,
      BrowserSignIn.readRedirect("$redirectUri/other?state=state-1&code=abc", flow)
    )
  }

  @Test
  fun aRedirectThatIsNotValidEncodingIsNotOursAndDoesNotThrow() {
    assertEquals(
      BrowserSignIn.RedirectResult.NotOurs,
      BrowserSignIn.readRedirect("$redirectUri?state=state-1&code=%ZZ", flow)
    )
    assertEquals(
      BrowserSignIn.RedirectResult.NotOurs,
      BrowserSignIn.readRedirect("$redirectUri?state=%", flow)
    )
  }

  @Test
  fun fixedParametersOfTheRedirectAddressHaveToComeBack() {
    val custom = flow.copy(redirectUri = "my.app:/callback?provider=google")

    assertEquals(
      BrowserSignIn.RedirectResult.Code("abc"),
      BrowserSignIn.readRedirect("my.app:/callback?provider=google&state=state-1&code=abc", custom)
    )
    assertEquals(
      BrowserSignIn.RedirectResult.NotOurs,
      BrowserSignIn.readRedirect("my.app:/callback?provider=other&state=state-1&code=abc", custom)
    )
    assertEquals(
      BrowserSignIn.RedirectResult.NotOurs,
      BrowserSignIn.readRedirect("my.app:/callback?state=state-1&code=abc", custom)
    )
  }

  @Test
  fun aFragmentAfterTheQueryIsIgnored() {
    assertEquals(
      BrowserSignIn.RedirectResult.Code("abc"),
      BrowserSignIn.readRedirect("$redirectUri?state=state-1&code=abc#fragment", flow)
    )
  }

  @Test
  fun aNewFlowKeepsItsPurposeAndItsAccount() {
    val signIn = BrowserSignIn.newFlow(redirectUri, null, BrowserSignIn.SIGN_IN_SCOPES)
    val authorization = BrowserSignIn.newFlow(
      redirectUri, null, BrowserSignIn.SIGN_IN_SCOPES, BrowserSignIn.Purpose.AUTHORIZATION, "user-1"
    )

    assertEquals(BrowserSignIn.Purpose.SIGN_IN, signIn.purpose)
    assertNull(signIn.expectedUserId)
    assertEquals(BrowserSignIn.Purpose.AUTHORIZATION, authorization.purpose)
    assertEquals("user-1", authorization.expectedUserId)
  }

  @Test
  fun aRefusalOnTheGooglePageIsDenied() {
    assertEquals(
      BrowserSignIn.RedirectResult.Denied,
      BrowserSignIn.readRedirect("$redirectUri?error=access_denied&state=state-1", flow)
    )
  }

  @Test
  fun anotherErrorOrAMissingCodeFails() {
    assertEquals(
      BrowserSignIn.RedirectResult.Failed("invalid_request"),
      BrowserSignIn.readRedirect("$redirectUri?error=invalid_request&state=state-1", flow)
    )
    assertTrue(BrowserSignIn.readRedirect("$redirectUri?state=state-1", flow) is BrowserSignIn.RedirectResult.Failed)
  }

  @Test
  fun theCodeExchangeSendsTheVerifierAndNoSecret() {
    val params = query("?" + BrowserSignIn.codeExchangeBody(clientId, "4/abc", flow))

    assertEquals(
      mapOf(
        "client_id" to clientId,
        "code" to "4/abc",
        "code_verifier" to flow.codeVerifier,
        "grant_type" to "authorization_code",
        "redirect_uri" to redirectUri
      ),
      params
    )
  }

  @Test
  fun theRefreshAndRevocationBodiesAreFormEncoded() {
    assertEquals(
      mapOf("client_id" to clientId, "grant_type" to "refresh_token", "refresh_token" to "1//r t"),
      query("?" + BrowserSignIn.refreshBody(clientId, "1//r t"))
    )
    assertEquals("token=1%2F%2Fr", BrowserSignIn.revocationBody("1//r"))
  }

  @Test
  fun aFlowWithAnAudienceAsksForItOnThePageAndInTheCodeExchange() {
    val withAudience = flow.copy(audience = webClientId)

    assertEquals(webClientId, query(BrowserSignIn.authorizationUrl(clientId, withAudience))["audience"])
    assertEquals(webClientId, query("?" + BrowserSignIn.codeExchangeBody(clientId, "4/abc", withAudience))["audience"])
  }

  @Test
  fun aNewFlowKeepsItsAudienceAndTakesABlankOneAsNone() {
    val scopes = BrowserSignIn.SIGN_IN_SCOPES

    assertEquals(webClientId, BrowserSignIn.newFlow(redirectUri, null, scopes, audience = webClientId).audience)
    assertNull(BrowserSignIn.newFlow(redirectUri, null, scopes, audience = " ").audience)
    assertNull(BrowserSignIn.newFlow(redirectUri, null, scopes).audience)
  }

  @Test
  fun theRefreshBodyCarriesAnAudienceOnlyWhenGiven() {
    assertEquals(webClientId, query("?" + BrowserSignIn.refreshBody(clientId, "1//r", webClientId))["audience"])
    assertFalse(query("?" + BrowserSignIn.refreshBody(clientId, "1//r")).containsKey("audience"))
  }

  @Test
  fun aSessionIsRenewedWithTheAudienceOfItsIdToken() {
    assertEquals(webClientId, BrowserSignIn.audienceToRenew(webClientId, clientId))
    // The ID token of a session from before the audience was asked for
    assertNull(BrowserSignIn.audienceToRenew(clientId, clientId))
    assertNull(BrowserSignIn.audienceToRenew(null, clientId))
    assertNull(BrowserSignIn.audienceToRenew("", clientId))
  }

  @Test
  fun aRefusedAudienceIsReportedWithTheReasonOfGoogleAndWhatToCheck() {
    val message = BrowserSignIn.refusedAudienceMessage("The audience client and the client need to be in the same project.")

    assertTrue(message.startsWith("Google refused the web client ID as the audience of the ID token: The audience client"))
    assertTrue(message.endsWith("in the Google Cloud project of androidBrowserClientId."))
    assertTrue(BrowserSignIn.refusedAudienceMessage(null).contains("No reason given."))
  }

  @Test
  fun theProjectNumberIsTheDigitsAClientIdStartsWith() {
    assertEquals("123", BrowserSignIn.projectNumber(clientId))
    assertEquals("456", BrowserSignIn.projectNumber(" 456-def-ghi.apps.googleusercontent.com "))
    // A client ID from before Google added the dash
    assertEquals("123", BrowserSignIn.projectNumber("123.apps.googleusercontent.com"))
  }

  @Test
  fun aClientIdWithoutADashIsInTheProjectOfItsNumber() {
    val oldWebClient = "123.apps.googleusercontent.com"

    assertEquals(oldWebClient, BrowserSignIn.audienceFor(oldWebClient, clientId))
    assertNull(BrowserSignIn.twoProjectsWarning(oldWebClient, clientId))
    assertNull(BrowserSignIn.audienceFor("456.apps.googleusercontent.com", clientId))
  }

  @Test
  fun clientsOfOneProjectGetTheWebClientAsAudience() {
    val webOfSameProject = "123-web.apps.googleusercontent.com"

    assertEquals(webOfSameProject, BrowserSignIn.audienceFor(webOfSameProject, clientId))
    assertNull(BrowserSignIn.twoProjectsWarning(webOfSameProject, clientId))
  }

  @Test
  fun clientsOfTwoProjectsGetNoAudienceAndAWarning() {
    // Google would refuse the sign-in. Without an audience it works as before.
    assertNull(BrowserSignIn.audienceFor(webClientId, clientId))

    val warning = BrowserSignIn.twoProjectsWarning(webClientId, clientId)
    assertTrue(warning!!.contains("clients of two Google Cloud projects"))
    assertTrue(warning.contains("Accept both client IDs on your backend, or create both clients in one project."))
    assertTrue(warning.contains("/docs/without-play-services#check-the-id-token-on-your-backend"))
  }

  @Test
  fun theWebClientItselfOrAMissingClientGetsNoAudienceAndNoWarning() {
    assertNull(BrowserSignIn.audienceFor(clientId, clientId))
    assertNull(BrowserSignIn.audienceFor(null, clientId))
    assertNull(BrowserSignIn.audienceFor(" ", clientId))
    assertNull(BrowserSignIn.audienceFor(webClientId, null))
    assertNull(BrowserSignIn.twoProjectsWarning(clientId, clientId))
    assertNull(BrowserSignIn.twoProjectsWarning(null, clientId))
    assertNull(BrowserSignIn.twoProjectsWarning(webClientId, null))
  }

  @Test
  fun anIdTokenWithTheAndroidClientAsAudienceGetsAWarningThatNamesBothClients() {
    val warning = BrowserSignIn.audienceWarning(clientId, webClientId)

    assertTrue(warning!!.contains("has the audience (aud) $clientId, not the web client ID $webClientId."))
    assertTrue(warning.contains("Add $clientId to the audiences your backend accepts."))
    assertTrue(warning.contains("/docs/without-play-services#check-the-id-token-on-your-backend"))
  }

  @Test
  fun anIdTokenWithTheWebClientAsAudienceGetsNoWarning() {
    assertNull(BrowserSignIn.audienceWarning(clientId, clientId))
  }

  @Test
  fun anIdTokenWithoutAnAudienceGetsNoWarning() {
    assertNull(BrowserSignIn.audienceWarning(null, clientId))
    assertNull(BrowserSignIn.audienceWarning("", clientId))
  }

  @Test
  fun theWarningStillShowsWhenTheWebClientIdIsUnknown() {
    val warning = BrowserSignIn.audienceWarning(clientId, null)

    assertTrue(warning!!.contains("has the audience (aud) $clientId, not the web client ID."))
  }

  @Test
  fun grantedScopesCoverARequestOnlyWhenEveryScopeIsThere() {
    val granted = "openid email https://www.googleapis.com/auth/drive.readonly"

    assertTrue(BrowserSignIn.coversScopes(granted, listOf("email")))
    assertTrue(BrowserSignIn.coversScopes(granted, listOf("https://www.googleapis.com/auth/drive.readonly", "openid")))
    assertFalse(BrowserSignIn.coversScopes(granted, listOf("email", "https://www.googleapis.com/auth/calendar")))
    assertFalse(BrowserSignIn.coversScopes(null, listOf("email")))
  }
}
