package com.googleauth

import androidx.credentials.exceptions.GetCredentialCancellationException
import androidx.credentials.exceptions.NoCredentialException
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

class SignInRequestsTest {

  private val clientId = "123-web.apps.googleusercontent.com"

  @Test
  fun silentSignInOnlyOffersAuthorizedAccountsAndAutoSelects() {
    val option = SignInRequests.authorizedAccountsOption(clientId, autoSelect = true)

    assertEquals(clientId, option.serverClientId)
    assertTrue(option.filterByAuthorizedAccounts)
    assertTrue(option.autoSelectEnabled)
  }

  @Test
  fun existingSilentCallersDoNotAutoSelect() {
    val option = SignInRequests.authorizedAccountsOption(clientId, autoSelect = false)

    assertTrue(option.filterByAuthorizedAccounts)
    assertFalse(option.autoSelectEnabled)
  }

  @Test
  fun createAccountOffersEveryAccountAndNeverAutoSelects() {
    val option = SignInRequests.allAccountsOption(clientId)

    assertEquals(clientId, option.serverClientId)
    assertFalse(option.filterByAuthorizedAccounts)
    assertFalse(option.autoSelectEnabled)
  }

  @Test
  fun theNonceIsPutInTheRequestOnlyWhenGiven() {
    assertEquals("n-1", SignInRequests.authorizedAccountsOption(clientId, autoSelect = true, nonce = "n-1").nonce)
    assertEquals("n-2", SignInRequests.allAccountsOption(clientId, nonce = "n-2").nonce)
    assertNull(SignInRequests.authorizedAccountsOption(clientId, autoSelect = false).nonce)
    assertNull(SignInRequests.allAccountsOption(clientId).nonce)
  }

  @Test
  fun anyAccountIsAllowedWithoutAHostedDomain() {
    assertTrue(SignInRequests.isAllowedByHostedDomain(null, null))
    assertTrue(SignInRequests.isAllowedByHostedDomain("", "corp.com"))
    assertTrue(SignInRequests.isAllowedByHostedDomain("  ", null))
  }

  @Test
  fun onlyAccountsOfTheHostedDomainAreAllowed() {
    assertTrue(SignInRequests.isAllowedByHostedDomain("corp.com", "corp.com"))
    assertTrue(SignInRequests.isAllowedByHostedDomain("corp.com", "CORP.com"))
    assertFalse(SignInRequests.isAllowedByHostedDomain("corp.com", "other.com"))
    // A personal account has no hd claim
    assertFalse(SignInRequests.isAllowedByHostedDomain("corp.com", null))
  }

  @Test
  fun developerSetupFailuresAreRecognizedUnderAnyExceptionType() {
    assertTrue(
      SignInRequests.isDeveloperSetupFailure(
        NoCredentialException("[28444] Developer console is not set up correctly.")
      )
    )
    assertTrue(
      SignInRequests.isDeveloperSetupFailure(
        GetCredentialCancellationException("10: DEVELOPER_ERROR")
      )
    )
  }

  @Test
  fun missingCredentialsAndCancellationsAreNotSetupFailures() {
    assertFalse(SignInRequests.isDeveloperSetupFailure(NoCredentialException("No credentials available")))
    assertFalse(SignInRequests.isDeveloperSetupFailure(GetCredentialCancellationException("activity is cancelled by the user.")))
  }
}
