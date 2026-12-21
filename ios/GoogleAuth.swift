import Foundation
import GoogleSignIn
#if os(macOS)
import AppKit

// GoogleSignIn presents its sign-in from a window on macOS, and from a view
// controller on iOS. The rest of the calls are the same.
typealias GoogleAuthPresentingAnchor = NSWindow
#else
import UIKit

typealias GoogleAuthPresentingAnchor = UIViewController
#endif

// The shapes of React Native's RCTPromiseResolveBlock and RCTPromiseRejectBlock.
// Declared here so this file builds without React's headers: under SwiftPM it is
// compiled in a target of its own, apart from the Objective-C bridge module.
typealias GoogleAuthResolveBlock = (Any?) -> Void
typealias GoogleAuthRejectBlock = (String?, String?, Error?) -> Void

@objc(GoogleAuth)
class GoogleAuth: NSObject {

    @objc static let shared = GoogleAuth()
    private var isConfigured = false

    private var configuredScopes: [String] = []
    private var forceAccountPicker: Bool = false
    private var signInMode: String = "auto" // 'silent', 'interactive' or 'auto'

    // GoogleSignIn keeps one set of options and one completion handler for
    // restoring, interactive sign-in and adding scopes: a second call replaces
    // the first one's handler, whose promise would then never settle. A revoke
    // signs out whoever is current when Google answers. So these operations
    // run one at a time. Only read and written on the main queue.
    private enum SessionOperation {
        case signIn, authorization, revoke
    }
    private var activeOperation: SessionOperation?

    // The hosted domain passed to configure(), checked on every sign-in result
    private var configuredHostedDomain: String?
    private var profileImageSize: UInt = GoogleAuth.defaultProfileImageSize

    private static let defaultProfileImageSize: UInt = 120

    private override init() {
        super.init()
    }
    
    // MARK: - Configuration
    
    @objc
    func configure(_ params: [String: Any], resolve: @escaping GoogleAuthResolveBlock, reject: @escaping GoogleAuthRejectBlock) {
        // A failed configure must leave the module unconfigured, also when an
        // earlier call succeeded: sign-in would otherwise use the old settings.
        isConfigured = false

        // Validate configuration parameters
        let validationResult = validateConfiguration(params)
        if !validationResult.isValid {
            print("GoogleAuth: Configuration validation failed: \(validationResult.errorMessage)")
            reject("INVALID_CONFIG", validationResult.errorMessage, nil)
            return
        }

        // Sign-in mode, shared with Android: 'silent', 'interactive' or 'auto'
        let requestedMode = (params["credentialManagerMode"] as? String) ?? "auto"
        guard ["silent", "interactive", "auto"].contains(requestedMode) else {
            reject("INVALID_CONFIG", "credentialManagerMode must be 'silent', 'interactive', or 'auto'", nil)
            return
        }
        
        // Get client ID with automatic detection from Info.plist
        guard let clientId = getClientId(from: params) else {
            let message = "No client ID found. Please provide iosClientId in configure params, add GIDClientID to Info.plist, or bundle GoogleService-Info.plist"
            print("GoogleAuth: \(message)")
            reject("INVALID_CONFIG", message, nil)
            return
        }
        
        // Get hosted domain and OpenID realm if provided
        let hostedDomain = params["hostedDomain"] as? String
        let openIdRealm = params["openIdRealm"] as? String
        
        // Configure Google Sign-In with validation
        do {
            // Server (web) client ID: configure() param first, then GIDServerClientID from Info.plist
            let webClientId = (params["webClientId"] as? String) ?? getServerClientIdFromInfoPlist()
            let configuration = try createGoogleSignInConfiguration(clientId: clientId, webClientId: webClientId, hostedDomain: hostedDomain, openIdRealm: openIdRealm)
            GIDSignIn.sharedInstance.configuration = configuration
            print("GoogleAuth: Successfully configured with client ID: \(maskClientId(clientId))")
            
            // Store scopes for later use during sign-in. Every call starts from
            // the defaults, so options from an earlier call do not linger.
            configuredScopes = []
            if let scopes = params["scopes"] as? [String] {
                validateAndStoreScopes(scopes)
            }

            signInMode = requestedMode
            configuredHostedDomain = (hostedDomain?.isEmpty == false) ? hostedDomain : nil

            // Store forceAccountPicker preference
            forceAccountPicker = (params["forceAccountPicker"] as? Bool) ?? false
            print("GoogleAuth: forceAccountPicker set to \(forceAccountPicker)")

            // Profile image size in pixels
            if let size = (params["profileImageSize"] as? NSNumber)?.intValue, size > 0 {
                profileImageSize = UInt(size)
            } else {
                profileImageSize = GoogleAuth.defaultProfileImageSize
            }

            isConfigured = true
            print("GoogleAuth: Configuration completed successfully")
            resolve(nil)
        } catch {
            print("GoogleAuth: Configuration failed: \(error.localizedDescription)")
            reject("CONFIG_ERROR", "Failed to configure Google Auth: \(error.localizedDescription)", error)
        }
    }
    
    // MARK: - Sign-in Methods
    
    @objc
    func signIn(_ options: [String: Any], resolve: @escaping GoogleAuthResolveBlock, reject: @escaping GoogleAuthRejectBlock) {
        let nonce = GoogleAuth.nonce(from: options)
        let loginHint = GoogleAuth.loginHint(from: options)
        guard isConfigured else {
            reject("NOT_CONFIGURED", "GoogleAuth must be configured before signing in", nil)
            return
        }

        DispatchQueue.main.async {
            guard let promise = self.reserve(.signIn, resolve: resolve, reject: reject) else { return }

            guard let presentingViewController = self.getPresentingViewController() else {
                promise.reject("NO_VIEW_CONTROLLER", "No presenting view controller found", nil)
                return
            }

            // Silent mode: only restore a previous sign-in, never show UI
            if self.signInMode == "silent" {
                self.restoreSignIn(nonce: nonce, resolve: promise.resolve, reject: promise.reject)
                return
            }

            // Interactive mode or forceAccountPicker: skip the restore and show the account picker.
            // The same goes for a nonce: a restored ID token cannot carry a new one.
            if self.forceAccountPicker || self.signInMode == "interactive" || nonce != nil {
                print("GoogleAuth: skipping silent sign-in, showing the account picker")
                self.performInteractiveSignIn(presentingViewController: presentingViewController, nonce: nonce, loginHint: loginHint, resolve: promise.resolve, reject: promise.reject)
                return
            }

            // Try silent sign-in first. The reservation covers the restore and
            // the interactive fallback.
            GIDSignIn.sharedInstance.restorePreviousSignIn { [weak self] result, error in
                guard let self = self else { return }
                if let user = result, error == nil {
                    self.handleSignInSuccess(user: user, resolve: promise.resolve, reject: promise.reject)
                } else {
                    // No previous sign-in, show interactive sign-in
                    self.performInteractiveSignIn(presentingViewController: presentingViewController, nonce: nil, loginHint: loginHint, resolve: promise.resolve, reject: promise.reject)
                }
            }
        }
    }
    
    /// Restore the previous sign-in without showing any UI.
    @objc
    func signInSilently(_ options: [String: Any], resolve: @escaping GoogleAuthResolveBlock, reject: @escaping GoogleAuthRejectBlock) {
        guard isConfigured else {
            reject("NOT_CONFIGURED", "GoogleAuth must be configured before signing in", nil)
            return
        }

        let nonce = GoogleAuth.nonce(from: options)
        DispatchQueue.main.async {
            guard let promise = self.reserve(.signIn, resolve: resolve, reject: reject) else { return }
            self.restoreSignIn(nonce: nonce, resolve: promise.resolve, reject: promise.reject)
        }
    }

    /// Show the Google sign-in screen for a first sign-in.
    @objc
    func createAccount(_ options: [String: Any], resolve: @escaping GoogleAuthResolveBlock, reject: @escaping GoogleAuthRejectBlock) {
        presentInteractiveSignIn(nonce: GoogleAuth.nonce(from: options), loginHint: GoogleAuth.loginHint(from: options), resolve: resolve, reject: reject)
    }

    /// Show the Google sign-in screen, for a button tap.
    @objc
    func presentSignIn(_ options: [String: Any], resolve: @escaping GoogleAuthResolveBlock, reject: @escaping GoogleAuthRejectBlock) {
        presentInteractiveSignIn(nonce: GoogleAuth.nonce(from: options), loginHint: GoogleAuth.loginHint(from: options), resolve: resolve, reject: reject)
    }

    /// Turns on App Check for Google's sign-in endpoints: App Attest, or the
    /// debug provider when an API key is given. GoogleSignIn creates the App
    /// Attest key now, so that sign-ins later don't wait for it.
    @objc
    func enableAppCheck(_ params: [String: Any], resolve: @escaping GoogleAuthResolveBlock, reject: @escaping GoogleAuthRejectBlock) {
        #if os(macOS)
        // GoogleSignIn has App Check on iOS only. Do nothing, as on Android.
        resolve(nil)
        #else
        let apiKey = (params["debugProviderApiKey"] as? String).flatMap { $0.isEmpty ? nil : $0 }
        DispatchQueue.main.async {
            let completion: (Error?) -> Void = { error in
                if let error = error {
                    reject("APP_CHECK_ERROR", "App Check could not be set up: \(error.localizedDescription)", error)
                } else {
                    resolve(nil)
                }
            }
            if let apiKey = apiKey {
                GIDSignIn.sharedInstance.configureDebugProvider(withAPIKey: apiKey, completion: completion)
            } else {
                GIDSignIn.sharedInstance.configure(completion: completion)
            }
        }
        #endif
    }

    @objc
    func hasPreviousSignIn(_ resolve: @escaping GoogleAuthResolveBlock, reject: @escaping GoogleAuthRejectBlock) {
        resolve(GIDSignIn.sharedInstance.hasPreviousSignIn())
    }

    // MARK: - Private Helper Methods

    /// Reserve the session for one operation. Call it on the main queue.
    ///
    /// Returns promise callbacks that release the reservation before they
    /// settle the promise, so every outcome frees it. When another operation
    /// is running, rejects with IN_PROGRESS and returns nil.
    private func reserve(
        _ operation: SessionOperation,
        resolve: @escaping GoogleAuthResolveBlock,
        reject: @escaping GoogleAuthRejectBlock
    ) -> (resolve: GoogleAuthResolveBlock, reject: GoogleAuthRejectBlock)? {
        guard activeOperation == nil else {
            reject("IN_PROGRESS", "Another sign-in, authorization or revoke request is already in progress", nil)
            return nil
        }
        activeOperation = operation

        // GoogleSignIn may call back on another queue
        let settle: (@escaping () -> Void) -> Void = { [weak self] finish in
            let releaseAndFinish = {
                self?.activeOperation = nil
                finish()
            }
            if Thread.isMainThread {
                releaseAndFinish()
            } else {
                DispatchQueue.main.async(execute: releaseAndFinish)
            }
        }
        return (
            resolve: { value in settle { resolve(value) } },
            reject: { code, message, error in settle { reject(code, message, error) } }
        )
    }

    /// The nonce of a sign-in call, or nil when none was given.
    private static func nonce(from options: [String: Any]) -> String? {
        guard let nonce = options["nonce"] as? String, !nonce.isEmpty else { return nil }
        return nonce
    }

    /// The account to suggest in the sign-in screen, or nil when none was given.
    private static func loginHint(from options: [String: Any]) -> String? {
        guard let hint = options["loginHint"] as? String, !hint.isEmpty else { return nil }
        return hint
    }

    private func presentInteractiveSignIn(nonce: String?, loginHint: String?, resolve: @escaping GoogleAuthResolveBlock, reject: @escaping GoogleAuthRejectBlock) {
        guard isConfigured else {
            reject("NOT_CONFIGURED", "GoogleAuth must be configured before signing in", nil)
            return
        }

        DispatchQueue.main.async {
            guard let promise = self.reserve(.signIn, resolve: resolve, reject: reject) else { return }

            guard let presentingViewController = self.getPresentingViewController() else {
                promise.reject("NO_VIEW_CONTROLLER", "No presenting view controller found", nil)
                return
            }
            self.performInteractiveSignIn(presentingViewController: presentingViewController, nonce: nonce, loginHint: loginHint, resolve: promise.resolve, reject: promise.reject)
        }
    }

    /// Restore the previous sign-in. "Nobody has signed in yet" is a result,
    /// not an error. The caller holds the session reservation.
    ///
    /// A restored session returns the ID token Google issued earlier, which
    /// cannot carry a new nonce. With a nonce there is therefore nothing to
    /// restore, and the caller goes on to an interactive sign-in.
    private func restoreSignIn(nonce: String?, resolve: @escaping GoogleAuthResolveBlock, reject: @escaping GoogleAuthRejectBlock) {
        guard nonce == nil else {
            resolve([
                "type": "noSavedCredentialFound",
                "data": NSNull()
            ])
            return
        }

        GIDSignIn.sharedInstance.restorePreviousSignIn { [weak self] user, error in
            guard let self = self else { return }
            if let user = user, error == nil {
                self.handleSignInSuccess(user: user, resolve: resolve, reject: reject)
                return
            }
            let code = (error as NSError?)?.code
            if error == nil || code == GIDSignInError.hasNoAuthInKeychain.rawValue {
                resolve([
                    "type": "noSavedCredentialFound",
                    "data": NSNull()
                ])
            } else if let nsError = error as NSError? {
                reject("SIGN_IN_ERROR", self.getDetailedErrorMessage(for: nsError), nsError)
            }
        }
    }

    /// Show the Google sign-in screen. The caller holds the session reservation.
    private func performInteractiveSignIn(presentingViewController: GoogleAuthPresentingAnchor, nonce: String?, loginHint: String?, resolve: @escaping GoogleAuthResolveBlock, reject: @escaping GoogleAuthRejectBlock) {
        GIDSignIn.sharedInstance.signIn(
            withPresenting: presentingViewController,
            hint: loginHint,
            additionalScopes: configuredScopes.isEmpty ? nil : configuredScopes,
            nonce: nonce
        ) { [weak self] result, error in
            self?.handleSignInResult(result: result, error: error, resolve: resolve, reject: reject)
        }
    }
    
    private func handleSignInResult(result: GIDSignInResult?, error: Error?, resolve: @escaping GoogleAuthResolveBlock, reject: @escaping GoogleAuthRejectBlock) {
        if let error = error {
            let nsError = error as NSError
            if nsError.code == GIDSignInError.canceled.rawValue {
                resolve([
                    "type": "cancelled",
                    "data": NSNull()
                ])
            } else {
                let errorMessage = getDetailedErrorMessage(for: nsError)
                reject("SIGN_IN_ERROR", errorMessage, error)
            }
            return
        }
        
        if let user = result?.user {
            handleSignInSuccess(user: user, resolve: resolve, reject: reject)
        } else {
            reject("SIGN_IN_ERROR", "No user returned from sign-in", nil)
        }
    }
    
    private func getDetailedErrorMessage(for error: NSError) -> String {
        switch error.code {
        case GIDSignInError.canceled.rawValue:
            return "Sign-in was cancelled by the user"
        case GIDSignInError.keychain.rawValue:
            return "Keychain error occurred. Please check app permissions"
        case GIDSignInError.hasNoAuthInKeychain.rawValue:
            return "No authentication data found in keychain"
        case GIDSignInError.unknown.rawValue:
            return "An unknown error occurred during sign-in"
        default:
            return error.localizedDescription
        }
    }
    
    // MARK: - Authorization

    @objc
    func requestAuthorization(_ params: [String: Any], resolve: @escaping GoogleAuthResolveBlock, reject: @escaping GoogleAuthRejectBlock) {
        // The revoke flag lives on the main queue, and every path below,
        // including the one that needs no consent screen, has to respect it.
        guard Thread.isMainThread else {
            DispatchQueue.main.async {
                self.requestAuthorization(params, resolve: resolve, reject: reject)
            }
            return
        }

        guard activeOperation != .revoke else {
            reject("IN_PROGRESS", "Access is being revoked. Request authorization again once revokeAccess() has settled", nil)
            return
        }

        let requestedScopes = ((params["scopes"] as? [Any]) ?? []).compactMap { $0 as? String }.filter { !$0.isEmpty }
        guard !requestedScopes.isEmpty else {
            reject("INVALID_SCOPES_TYPE", "requestAuthorization needs a non-empty array of scope strings", nil)
            return
        }

        guard let user = GIDSignIn.sharedInstance.currentUser else {
            reject("NOT_SIGNED_IN", "Sign in before requesting authorization", nil)
            return
        }

        // A server auth code can only be issued for a server (web) client ID.
        if (params["offlineAccess"] as? Bool) == true {
            let serverClientId = GIDSignIn.sharedInstance.configuration?.serverClientID ?? ""
            if serverClientId.isEmpty {
                reject("INVALID_CONFIG", "offlineAccess needs a web client ID. Provide webClientId in configure() or set GIDServerClientID in Info.plist.", nil)
                return
            }
        }

        // Nothing to ask for: return a fresh access token without showing UI.
        let granted = Set(user.grantedScopes ?? [])
        if Set(requestedScopes).isSubset(of: granted) {
            resolveAuthorization(for: user, serverAuthCode: nil, resolve: resolve, reject: reject)
            return
        }

        // The consent screen uses the same GoogleSignIn state as a sign-in
        guard let promise = reserve(.authorization, resolve: resolve, reject: reject) else { return }

        guard let presentingViewController = getPresentingViewController() else {
            promise.reject("NO_VIEW_CONTROLLER", "No presenting view controller found", nil)
            return
        }

        user.addScopes(requestedScopes, presenting: presentingViewController) { [weak self] result, error in
            guard let self = self else { return }

            if let nsError = error as NSError? {
                switch nsError.code {
                case GIDSignInError.canceled.rawValue:
                    promise.resolve([
                        "type": "cancelled",
                        "data": NSNull()
                    ])
                case GIDSignInError.scopesAlreadyGranted.rawValue:
                    self.resolveAuthorization(for: user, serverAuthCode: nil, resolve: promise.resolve, reject: promise.reject)
                default:
                    promise.reject("AUTHORIZATION_ERROR", "Authorization failed: \(nsError.localizedDescription)", nsError)
                }
                return
            }

            guard let result = result else {
                promise.reject("AUTHORIZATION_ERROR", "Authorization returned no result", nil)
                return
            }
            self.resolveAuthorization(for: result.user, serverAuthCode: result.serverAuthCode, resolve: promise.resolve, reject: promise.reject)
        }
    }

    /// Resolve with a valid access token and the scopes granted so far.
    private func resolveAuthorization(for user: GIDGoogleUser, serverAuthCode: String?, resolve: @escaping GoogleAuthResolveBlock, reject: @escaping GoogleAuthRejectBlock) {
        user.refreshTokensIfNeeded { refreshedUser, error in
            if let error = error {
                reject("AUTHORIZATION_ERROR", "Failed to get an access token: \(error.localizedDescription)", error)
                return
            }
            let current = refreshedUser ?? user
            // The user may have signed out, or another account signed in, while
            // the token was refreshed: never hand out a token for someone else.
            guard let signedIn = GIDSignIn.sharedInstance.currentUser, signedIn.userID == current.userID else {
                reject("NOT_SIGNED_IN", "The user signed out before the authorization finished", nil)
                return
            }
            let authCode: Any = serverAuthCode.map { $0 as Any } ?? NSNull()
            resolve([
                "type": "success",
                "data": [
                    "accessToken": current.accessToken.tokenString,
                    "grantedScopes": current.grantedScopes ?? [],
                    "serverAuthCode": authCode
                ]
            ])
        }
    }

    // MARK: - Sign-out
    
    @objc
    func signOut(_ resolve: @escaping GoogleAuthResolveBlock, reject: @escaping GoogleAuthRejectBlock) {
        GIDSignIn.sharedInstance.signOut()
        resolve(nil)
    }
    
    // MARK: - Revoke access

    @objc
    func revokeAccess(_ resolve: @escaping GoogleAuthResolveBlock, reject: @escaping GoogleAuthRejectBlock) {
        DispatchQueue.main.async {
            guard let promise = self.reserve(.revoke, resolve: resolve, reject: reject) else { return }

            guard GIDSignIn.sharedInstance.currentUser != nil else {
                promise.reject("NOT_SIGNED_IN", "Sign in before revoking access", nil)
                return
            }

            // Revokes the app's access to the account and signs the user out
            GIDSignIn.sharedInstance.disconnect { error in
                if let error = error {
                    promise.reject("REVOKE_ACCESS_ERROR", "Failed to revoke access: \(error.localizedDescription)", error)
                } else {
                    promise.resolve(nil)
                }
            }
        }
    }

    @objc
    func clearCachedAccessToken(_ token: String, resolve: @escaping GoogleAuthResolveBlock, reject: @escaping GoogleAuthRejectBlock) {
        // GoogleSignIn refreshes access tokens itself and keeps no cache to clear
        resolve(nil)
    }

    // MARK: - Token Management
    
    @objc
    func getTokens(_ resolve: @escaping GoogleAuthResolveBlock, reject: @escaping GoogleAuthRejectBlock) {
        guard let user = GIDSignIn.sharedInstance.currentUser else {
            reject("NOT_SIGNED_IN", "No user is currently signed in", nil)
            return
        }
        
        user.refreshTokensIfNeeded { user, error in
            if let error = error {
                reject("TOKEN_REFRESH_ERROR", error.localizedDescription, error)
                return
            }
            
            guard let user = user,
                  let idToken = user.idToken?.tokenString else {
                reject("TOKEN_ERROR", "Failed to get tokens", nil)
                return
            }
            let accessToken = user.accessToken.tokenString
            
            resolve([
                "idToken": idToken,
                "accessToken": accessToken
            ])
        }
    }
    
    @objc
    func refreshTokens(_ resolve: @escaping GoogleAuthResolveBlock, reject: @escaping GoogleAuthRejectBlock) {
        guard let user = GIDSignIn.sharedInstance.currentUser else {
            reject("NOT_SIGNED_IN", "No user is currently signed in", nil)
            return
        }
        
        user.refreshTokensIfNeeded { user, error in
            if let error = error {
                reject("TOKEN_REFRESH_ERROR", error.localizedDescription, error)
                return
            }
            
            guard let user = user,
                  let idToken = user.idToken?.tokenString else {
                reject("TOKEN_ERROR", "Failed to refresh tokens", nil)
                return
            }
            
            let accessToken = user.accessToken.tokenString
            let expiresAt = user.accessToken.expirationDate?.timeIntervalSince1970 ?? 0
            
            let userInfo = self.userDictionary(for: user)
            
            let result: [String: Any] = [
                "idToken": idToken,
                "accessToken": accessToken,
                "expiresAt": expiresAt * 1000, // Convert to milliseconds
                "user": userInfo
            ]
            
            resolve(result)
        }
    }
    
    @objc
    func isTokenExpired(_ resolve: @escaping GoogleAuthResolveBlock, reject: @escaping GoogleAuthRejectBlock) {
        guard let user = GIDSignIn.sharedInstance.currentUser else {
            resolve(true) // No user, consider expired
            return
        }
        
        let isExpired = user.accessToken.expirationDate?.timeIntervalSinceNow ?? 0 <= 0
        resolve(isExpired)
    }
    
    @objc
    func getCurrentUser(_ resolve: @escaping GoogleAuthResolveBlock, reject: @escaping GoogleAuthRejectBlock) {
        guard let user = GIDSignIn.sharedInstance.currentUser else {
            resolve(nil)
            return
        }
        
        resolve(userDictionary(for: user))
    }
    
    // MARK: - Utility Methods
    
    @objc
    func checkPlayServices(_ showErrorDialog: Bool, resolve: @escaping GoogleAuthResolveBlock, reject: @escaping GoogleAuthRejectBlock) {
        // On iOS, Google Sign-In doesn't require Play Services
        // Always return available
        resolve([
            "isAvailable": true
        ])
    }
    

    
    // MARK: - Configuration Helper Methods
    
    private func validateConfiguration(_ params: [String: Any]) -> (isValid: Bool, errorMessage: String) {
        // Check for required parameters or Info.plist configuration
        let hasIosClientId = params["iosClientId"] as? String != nil
        let hasInfoPlistClientId = getClientIdFromInfoPlist() != nil
        let hasGoogleServiceClientId = getClientIdFromGoogleServiceInfo() != nil
        
        if !hasIosClientId && !hasInfoPlistClientId && !hasGoogleServiceClientId {
            return (false, "No client ID found. Please provide iosClientId parameter, add GIDClientID to Info.plist, or bundle GoogleService-Info.plist")
        }
        
        // Validate client ID format if provided
        if let iosClientId = params["iosClientId"] as? String {
            if !isValidClientIdFormat(iosClientId) {
                return (false, "Invalid iosClientId format. Expected format: xxxxxx.apps.googleusercontent.com")
            }
        }
        
        // Validate hosted domain format if provided
        if let hostedDomain = params["hostedDomain"] as? String {
            if !isValidDomainFormat(hostedDomain) {
                return (false, "Invalid hostedDomain format. Please provide a valid domain name")
            }
        }
        
        // Validate scopes if provided
        if let scopes = params["scopes"] as? [String] {
            for scope in scopes {
                if !isValidScopeFormat(scope) {
                    return (false, "Invalid scope format: \(scope). Scopes should be valid OAuth 2.0 scope URLs")
                }
            }
        }
        
        return (true, "")
    }
    
    private func getClientId(from params: [String: Any]) -> String? {
        // First priority: iosClientId from params
        if let iosClientId = params["iosClientId"] as? String, !iosClientId.isEmpty {
            return iosClientId
        }
        
        // Second priority: CLIENT_ID from Info.plist
        if let plistClientId = getClientIdFromInfoPlist() {
            return plistClientId
        }
        
        // Third priority: CLIENT_ID from GoogleService-Info.plist
        if let googleServiceClientId = getClientIdFromGoogleServiceInfo() {
            return googleServiceClientId
        }
        
        return nil
    }
    
    private func getClientIdFromInfoPlist() -> String? {
        return Bundle.main.object(forInfoDictionaryKey: "GIDClientID") as? String
    }
    
    private func getServerClientIdFromInfoPlist() -> String? {
        guard let serverClientId = Bundle.main.object(forInfoDictionaryKey: "GIDServerClientID") as? String,
              !serverClientId.isEmpty else {
            return nil
        }
        return serverClientId
    }
    
    private func getClientIdFromGoogleServiceInfo() -> String? {
        guard let path = Bundle.main.path(forResource: "GoogleService-Info", ofType: "plist"),
              let plist = NSDictionary(contentsOfFile: path),
              let clientId = plist["CLIENT_ID"] as? String else {
            return nil
        }
        return clientId
    }
    
    private func createGoogleSignInConfiguration(clientId: String, webClientId: String?, hostedDomain: String?, openIdRealm: String?) throws -> GIDConfiguration {
        guard !clientId.isEmpty else {
            throw NSError(domain: "GoogleAuthError", code: 1001, userInfo: [NSLocalizedDescriptionKey: "Client ID cannot be empty"])
        }

        let domain = (hostedDomain?.isEmpty == false) ? hostedDomain : nil
        let realm = (openIdRealm?.isEmpty == false) ? openIdRealm : nil

        return GIDConfiguration(clientID: clientId, serverClientID: webClientId, hostedDomain: domain, openIDRealm: realm)
    }
    
    private func validateAndStoreScopes(_ scopes: [String]) {
        let validScopes = scopes.filter { isValidScopeFormat($0) }
        configuredScopes = validScopes
        
        if validScopes.count != scopes.count {
            let invalidScopes = scopes.filter { !isValidScopeFormat($0) }
            print("GoogleAuth: Warning - Invalid scopes ignored: \(invalidScopes)")
        }
        
        print("GoogleAuth: Configured with \(validScopes.count) valid scopes")
    }
    
    private func isValidClientIdFormat(_ clientId: String) -> Bool {
        // Basic validation for Google OAuth client ID format
        let pattern = "^[0-9]+-[a-zA-Z0-9_]+\\.apps\\.googleusercontent\\.com$"
        let regex = try? NSRegularExpression(pattern: pattern)
        let range = NSRange(location: 0, length: clientId.utf16.count)
        return regex?.firstMatch(in: clientId, options: [], range: range) != nil
    }
    
    private func isValidDomainFormat(_ domain: String) -> Bool {
        // Basic domain validation
        let pattern = "^[a-zA-Z0-9][a-zA-Z0-9-]{0,61}[a-zA-Z0-9]?\\.[a-zA-Z]{2,}$"
        let regex = try? NSRegularExpression(pattern: pattern)
        let range = NSRange(location: 0, length: domain.utf16.count)
        return regex?.firstMatch(in: domain, options: [], range: range) != nil
    }
    
    private func isValidScopeFormat(_ scope: String) -> Bool {
        // Validate OAuth 2.0 scope format
        return scope.hasPrefix("https://www.googleapis.com/auth/") ||
               scope == "openid" ||
               scope == "email" ||
               scope == "profile"
    }
    
    private func maskClientId(_ clientId: String) -> String {
        // Mask client ID for logging (show only first 8 and last 4 characters)
        guard clientId.count > 12 else { return "****" }
        let start = clientId.prefix(8)
        let end = clientId.suffix(4)
        return "\(start)****\(end)"
    }
    
    // MARK: - Helper Methods
    
    private func handleSignInSuccess(user: GIDGoogleUser, resolve: @escaping GoogleAuthResolveBlock, reject: @escaping GoogleAuthRejectBlock) {
        guard let idToken = user.idToken?.tokenString else {
            resolve([
                "type": "noSavedCredentialFound",
                "data": NSNull()
            ])
            return
        }

        // GoogleSignIn applies the hosted domain to the sign-in screen only. A
        // restored user may have signed in before the domain was configured,
        // so the domain is checked on the result of every sign-in.
        if let hostedDomain = configuredHostedDomain,
           !GoogleAuth.isAllowed(byHostedDomain: hostedDomain, claim: GoogleAuth.hostedDomainClaim(ofIdToken: idToken)) {
            // Do not keep a session that the configuration does not allow
            GIDSignIn.sharedInstance.signOut()
            reject("HOSTED_DOMAIN_MISMATCH", "The account does not belong to the hosted domain \(hostedDomain)", nil)
            return
        }
        
        let response: [String: Any] = [
            "type": "success",
            "data": [
                "idToken": idToken,
                "accessToken": user.accessToken.tokenString,
                "user": userDictionary(for: user)
            ]
        ]
        
        resolve(response)
    }

    /// Whether an account may sign in when a hosted domain is configured.
    /// `claim` is the ID token's `hd` claim, which only Workspace accounts have.
    static func isAllowed(byHostedDomain hostedDomain: String, claim: String?) -> Bool {
        let expected = hostedDomain.trimmingCharacters(in: .whitespaces).lowercased()
        guard !expected.isEmpty else { return true }
        return claim?.trimmingCharacters(in: .whitespaces).lowercased() == expected
    }

    /// The `hd` claim of an ID token, read without verifying the token: it
    /// comes straight from GoogleSignIn.
    static func hostedDomainClaim(ofIdToken idToken: String) -> String? {
        let segments = idToken.split(separator: ".")
        guard segments.count >= 2 else { return nil }
        var payload = String(segments[1])
            .replacingOccurrences(of: "-", with: "+")
            .replacingOccurrences(of: "_", with: "/")
        payload += String(repeating: "=", count: (4 - payload.count % 4) % 4)
        guard let data = Data(base64Encoded: payload),
              let claims = try? JSONSerialization.jsonObject(with: data) as? [String: Any],
              let domain = claims["hd"] as? String, !domain.isEmpty else {
            return nil
        }
        return domain
    }

    /// The user object returned to JS. Profile fields that Google did not
    /// provide are `null`, never an empty string.
    private func userDictionary(for user: GIDGoogleUser) -> [String: Any] {
        func orNull(_ value: String?) -> Any {
            guard let value = value, !value.isEmpty else { return NSNull() }
            return value
        }

        return [
            "id": user.userID ?? "",
            "name": orNull(user.profile?.name),
            "email": user.profile?.email ?? "",
            "photo": orNull(user.profile?.imageURL(withDimension: profileImageSize)?.absoluteString),
            "familyName": orNull(user.profile?.familyName),
            "givenName": orNull(user.profile?.givenName)
        ]
    }
    
    #if os(macOS)
    private func getPresentingViewController() -> GoogleAuthPresentingAnchor? {
        // The window the user works in, or the app's main window when a panel
        // has the focus
        return NSApplication.shared.keyWindow ?? NSApplication.shared.mainWindow
    }
    #else
    private func getPresentingViewController() -> GoogleAuthPresentingAnchor? {
        guard let scene = UIApplication.shared.connectedScenes.first as? UIWindowScene,
              let window = scene.windows.first(where: { $0.isKeyWindow }),
              var topViewController = window.rootViewController else {
            return nil
        }
        
        // Traverse the presentation hierarchy to find the topmost presented view controller
        while let presentedViewController = topViewController.presentedViewController {
            topViewController = presentedViewController
        }
        
        return topViewController
    }
    #endif
}
