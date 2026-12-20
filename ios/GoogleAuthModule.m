#import "GoogleAuthModule.h"

@class GoogleAuth;

@implementation GoogleAuthModule

RCT_EXPORT_MODULE(GoogleAuth)

+ (BOOL)requiresMainQueueSetup {
    return YES; // Google Sign-In requires main queue
}

// MARK: - Configuration

RCT_EXPORT_METHOD(configure:(NSDictionary *)params
                  resolve:(RCTPromiseResolveBlock)resolve
                  reject:(RCTPromiseRejectBlock)reject) {
    Class GoogleAuthClass = NSClassFromString(@"GoogleAuth");
    id googleAuth = GoogleAuthClass ? [GoogleAuthClass performSelector:@selector(shared)] : nil;
    SEL selector = @selector(configure:resolve:reject:);
    if (![googleAuth respondsToSelector:selector]) {
        // Never report success when the Swift implementation was not reached.
        reject(@"CONFIG_ERROR", @"GoogleAuth native implementation is not available", nil);
        return;
    }

    NSMethodSignature *signature = [googleAuth methodSignatureForSelector:selector];
    NSInvocation *invocation = [NSInvocation invocationWithMethodSignature:signature];
    [invocation setTarget:googleAuth];
    [invocation setSelector:selector];
    [invocation setArgument:&params atIndex:2];
    [invocation setArgument:&resolve atIndex:3];
    [invocation setArgument:&reject atIndex:4];
    [invocation invoke];
}

// MARK: - Sign-in Methods

// Sign-in methods that take an options dictionary share this bridge call.
static void GoogleAuthInvokeSignIn(SEL selector, NSDictionary *options,
                                   RCTPromiseResolveBlock resolve, RCTPromiseRejectBlock reject) {
    Class GoogleAuthClass = NSClassFromString(@"GoogleAuth");
    id googleAuth = GoogleAuthClass ? [GoogleAuthClass performSelector:@selector(shared)] : nil;
    if (![googleAuth respondsToSelector:selector]) {
        reject(@"SIGN_IN_ERROR", @"GoogleAuth native implementation is not available", nil);
        return;
    }

    NSDictionary *params = options ?: @{};
    NSMethodSignature *signature = [googleAuth methodSignatureForSelector:selector];
    NSInvocation *invocation = [NSInvocation invocationWithMethodSignature:signature];
    [invocation setTarget:googleAuth];
    [invocation setSelector:selector];
    [invocation setArgument:&params atIndex:2];
    [invocation setArgument:&resolve atIndex:3];
    [invocation setArgument:&reject atIndex:4];
    [invocation invoke];
}

RCT_EXPORT_METHOD(signIn:(NSDictionary *)options
                  resolve:(RCTPromiseResolveBlock)resolve
                  reject:(RCTPromiseRejectBlock)reject) {
    GoogleAuthInvokeSignIn(@selector(signIn:resolve:reject:), options, resolve, reject);
}

RCT_EXPORT_METHOD(signInSilently:(NSDictionary *)options
                  resolve:(RCTPromiseResolveBlock)resolve
                  reject:(RCTPromiseRejectBlock)reject) {
    GoogleAuthInvokeSignIn(@selector(signInSilently:resolve:reject:), options, resolve, reject);
}

RCT_EXPORT_METHOD(createAccount:(NSDictionary *)options
                  resolve:(RCTPromiseResolveBlock)resolve
                  reject:(RCTPromiseRejectBlock)reject) {
    GoogleAuthInvokeSignIn(@selector(createAccount:resolve:reject:), options, resolve, reject);
}

RCT_EXPORT_METHOD(presentSignIn:(NSDictionary *)options
                  resolve:(RCTPromiseResolveBlock)resolve
                  reject:(RCTPromiseRejectBlock)reject) {
    GoogleAuthInvokeSignIn(@selector(presentSignIn:resolve:reject:), options, resolve, reject);
}

RCT_EXPORT_METHOD(hasPreviousSignIn:(RCTPromiseResolveBlock)resolve
                  reject:(RCTPromiseRejectBlock)reject) {
    Class GoogleAuthClass = NSClassFromString(@"GoogleAuth");
    id googleAuth = GoogleAuthClass ? [GoogleAuthClass performSelector:@selector(shared)] : nil;
    SEL selector = @selector(hasPreviousSignIn:reject:);
    if (![googleAuth respondsToSelector:selector]) {
        reject(@"SIGN_IN_ERROR", @"GoogleAuth native implementation is not available", nil);
        return;
    }
    [googleAuth performSelector:selector withObject:resolve withObject:reject];
}

// MARK: - Authorization

RCT_EXPORT_METHOD(requestAuthorization:(NSDictionary *)params
                  resolve:(RCTPromiseResolveBlock)resolve
                  reject:(RCTPromiseRejectBlock)reject) {
    Class GoogleAuthClass = NSClassFromString(@"GoogleAuth");
    id googleAuth = GoogleAuthClass ? [GoogleAuthClass performSelector:@selector(shared)] : nil;
    SEL selector = @selector(requestAuthorization:resolve:reject:);
    if (![googleAuth respondsToSelector:selector]) {
        reject(@"AUTHORIZATION_ERROR", @"GoogleAuth native implementation is not available", nil);
        return;
    }

    NSMethodSignature *signature = [googleAuth methodSignatureForSelector:selector];
    NSInvocation *invocation = [NSInvocation invocationWithMethodSignature:signature];
    [invocation setTarget:googleAuth];
    [invocation setSelector:selector];
    [invocation setArgument:&params atIndex:2];
    [invocation setArgument:&resolve atIndex:3];
    [invocation setArgument:&reject atIndex:4];
    [invocation invoke];
}

// MARK: - Sign-out

RCT_EXPORT_METHOD(signOut:(RCTPromiseResolveBlock)resolve
                  reject:(RCTPromiseRejectBlock)reject) {
    Class GoogleAuthClass = NSClassFromString(@"GoogleAuth");
    if (GoogleAuthClass) {
        id googleAuth = [GoogleAuthClass performSelector:@selector(shared)];
        if ([googleAuth respondsToSelector:@selector(signOut:reject:)]) {
            [googleAuth performSelector:@selector(signOut:reject:) withObject:resolve withObject:reject];
        }
    }
}

// MARK: - Revoke access

RCT_EXPORT_METHOD(revokeAccess:(RCTPromiseResolveBlock)resolve
                  reject:(RCTPromiseRejectBlock)reject) {
    Class GoogleAuthClass = NSClassFromString(@"GoogleAuth");
    id googleAuth = GoogleAuthClass ? [GoogleAuthClass performSelector:@selector(shared)] : nil;
    SEL selector = @selector(revokeAccess:reject:);
    if (![googleAuth respondsToSelector:selector]) {
        reject(@"REVOKE_ACCESS_ERROR", @"GoogleAuth native implementation is not available", nil);
        return;
    }
    [googleAuth performSelector:selector withObject:resolve withObject:reject];
}

RCT_EXPORT_METHOD(clearCachedAccessToken:(NSString *)token
                  resolve:(RCTPromiseResolveBlock)resolve
                  reject:(RCTPromiseRejectBlock)reject) {
    Class GoogleAuthClass = NSClassFromString(@"GoogleAuth");
    id googleAuth = GoogleAuthClass ? [GoogleAuthClass performSelector:@selector(shared)] : nil;
    SEL selector = @selector(clearCachedAccessToken:resolve:reject:);
    if (![googleAuth respondsToSelector:selector]) {
        reject(@"TOKEN_ERROR", @"GoogleAuth native implementation is not available", nil);
        return;
    }

    NSMethodSignature *signature = [googleAuth methodSignatureForSelector:selector];
    NSInvocation *invocation = [NSInvocation invocationWithMethodSignature:signature];
    [invocation setTarget:googleAuth];
    [invocation setSelector:selector];
    [invocation setArgument:&token atIndex:2];
    [invocation setArgument:&resolve atIndex:3];
    [invocation setArgument:&reject atIndex:4];
    [invocation invoke];
}

RCT_EXPORT_METHOD(enableAppCheck:(NSDictionary *)params
                  resolve:(RCTPromiseResolveBlock)resolve
                  reject:(RCTPromiseRejectBlock)reject) {
    Class GoogleAuthClass = NSClassFromString(@"GoogleAuth");
    id googleAuth = GoogleAuthClass ? [GoogleAuthClass performSelector:@selector(shared)] : nil;
    SEL selector = @selector(enableAppCheck:resolve:reject:);
    if (![googleAuth respondsToSelector:selector]) {
        reject(@"APP_CHECK_ERROR", @"GoogleAuth native implementation is not available", nil);
        return;
    }

    NSDictionary *options = params ?: @{};
    NSMethodSignature *signature = [googleAuth methodSignatureForSelector:selector];
    NSInvocation *invocation = [NSInvocation invocationWithMethodSignature:signature];
    [invocation setTarget:googleAuth];
    [invocation setSelector:selector];
    [invocation setArgument:&options atIndex:2];
    [invocation setArgument:&resolve atIndex:3];
    [invocation setArgument:&reject atIndex:4];
    [invocation invoke];
}

// MARK: - Token Management

RCT_EXPORT_METHOD(getTokens:(RCTPromiseResolveBlock)resolve
                  reject:(RCTPromiseRejectBlock)reject) {
    Class GoogleAuthClass = NSClassFromString(@"GoogleAuth");
    if (GoogleAuthClass) {
        id googleAuth = [GoogleAuthClass performSelector:@selector(shared)];
        if ([googleAuth respondsToSelector:@selector(getTokens:reject:)]) {
            [googleAuth performSelector:@selector(getTokens:reject:) withObject:resolve withObject:reject];
        }
    }
}

RCT_EXPORT_METHOD(refreshTokens:(RCTPromiseResolveBlock)resolve
                  reject:(RCTPromiseRejectBlock)reject) {
    Class GoogleAuthClass = NSClassFromString(@"GoogleAuth");
    if (GoogleAuthClass) {
        id googleAuth = [GoogleAuthClass performSelector:@selector(shared)];
        if ([googleAuth respondsToSelector:@selector(refreshTokens:reject:)]) {
            [googleAuth performSelector:@selector(refreshTokens:reject:) withObject:resolve withObject:reject];
        }
    }
}

RCT_EXPORT_METHOD(isTokenExpired:(RCTPromiseResolveBlock)resolve
                  reject:(RCTPromiseRejectBlock)reject) {
    Class GoogleAuthClass = NSClassFromString(@"GoogleAuth");
    if (GoogleAuthClass) {
        id googleAuth = [GoogleAuthClass performSelector:@selector(shared)];
        if ([googleAuth respondsToSelector:@selector(isTokenExpired:reject:)]) {
            [googleAuth performSelector:@selector(isTokenExpired:reject:) withObject:resolve withObject:reject];
        }
    }
}

RCT_EXPORT_METHOD(getCurrentUser:(RCTPromiseResolveBlock)resolve
                  reject:(RCTPromiseRejectBlock)reject) {
    Class GoogleAuthClass = NSClassFromString(@"GoogleAuth");
    if (GoogleAuthClass) {
        id googleAuth = [GoogleAuthClass performSelector:@selector(shared)];
        if ([googleAuth respondsToSelector:@selector(getCurrentUser:reject:)]) {
            [googleAuth performSelector:@selector(getCurrentUser:reject:) withObject:resolve withObject:reject];
        }
    }
}

// MARK: - Utility Methods

RCT_EXPORT_METHOD(checkPlayServices:(BOOL)showErrorDialog
                  resolve:(RCTPromiseResolveBlock)resolve
                  reject:(RCTPromiseRejectBlock)reject) {
    Class GoogleAuthClass = NSClassFromString(@"GoogleAuth");
    if (GoogleAuthClass) {
        id googleAuth = [GoogleAuthClass performSelector:@selector(shared)];
        if ([googleAuth respondsToSelector:@selector(checkPlayServices:resolve:reject:)]) {
            NSMethodSignature *signature = [googleAuth methodSignatureForSelector:@selector(checkPlayServices:resolve:reject:)];
            NSInvocation *invocation = [NSInvocation invocationWithMethodSignature:signature];
            [invocation setTarget:googleAuth];
            [invocation setSelector:@selector(checkPlayServices:resolve:reject:)];
            [invocation setArgument:&showErrorDialog atIndex:2];
            [invocation setArgument:&resolve atIndex:3];
            [invocation setArgument:&reject atIndex:4];
            [invocation invoke];
        }
    }
}


@end