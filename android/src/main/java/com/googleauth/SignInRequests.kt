package com.googleauth

import androidx.credentials.exceptions.GetCredentialException
import com.google.android.libraries.identity.googleid.GetGoogleIdOption

/**
 * The Credential Manager requests behind the sign-in methods, and the rules
 * for reading their outcome. Kept free of Android framework calls so that they
 * can be unit tested on the JVM.
 */
internal object SignInRequests {

  /**
   * Accounts that already signed in to this app. With [autoSelect] and a
   * single such account, Google signs in without showing the sheet.
   */
  fun authorizedAccountsOption(
    serverClientId: String,
    autoSelect: Boolean,
    nonce: String? = null
  ): GetGoogleIdOption {
    return GetGoogleIdOption.Builder()
      .setServerClientId(serverClientId)
      .setFilterByAuthorizedAccounts(true)
      .setAutoSelectEnabled(autoSelect)
      .setNonce(nonce)
      .build()
  }

  /** Every Google account on the device, for a first sign-in. Never automatic. */
  fun allAccountsOption(serverClientId: String, nonce: String? = null): GetGoogleIdOption {
    return GetGoogleIdOption.Builder()
      .setServerClientId(serverClientId)
      .setFilterByAuthorizedAccounts(false)
      .setAutoSelectEnabled(false)
      .setNonce(nonce)
      .build()
  }

  /**
   * Whether an account may sign in when [hostedDomain] is configured.
   * [hostedDomainClaim] is the ID token's `hd` claim, which Google only sets
   * for Workspace accounts.
   *
   * GetGoogleIdOption has no hosted-domain filter, so this is how the bottom
   * sheet and silent paths enforce the configured domain.
   */
  fun isAllowedByHostedDomain(hostedDomain: String?, hostedDomainClaim: String?): Boolean {
    if (hostedDomain.isNullOrBlank()) {
      return true
    }
    return hostedDomain.trim().equals(hostedDomainClaim?.trim(), ignoreCase = true)
  }

  /**
   * Whether a Credential Manager failure is really a wrong OAuth client or
   * SHA-1 setup. Play services reports it with status 10 (DEVELOPER_ERROR) and
   * the text "[28444] Developer console is not set up correctly", under
   * several exception types, including NoCredentialException.
   */
  fun isDeveloperSetupFailure(exception: GetCredentialException): Boolean {
    val message = (exception.errorMessage?.toString() ?: exception.message ?: "").lowercase()
    return message.contains("developer console is not set up") ||
      message.contains("[28444]") ||
      message.contains("developer_error")
  }
}
