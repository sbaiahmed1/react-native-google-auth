// swift-tools-version: 6.0

import Foundation
import PackageDescription

// React Native's SwiftPM tooling (`npx react-native spm add`) builds this package
// from the app's node_modules. CocoaPods builds the same sources from
// GoogleAuth.podspec. SwiftPM can't mix Swift and Objective-C in one target, so
// the Swift implementation and the Objective-C bridge module are two targets.

let reactHeaders: [Target.Dependency] = [
    .product(name: "ReactHeaders", package: "ReactNative"),
    .product(name: "ReactNativeHeaders", package: "ReactNative"),
    .product(name: "ReactNativeDependenciesHeaders", package: "ReactNative"),
    .product(name: "ReactAppHeaders", package: "React-GeneratedCode"),
]

let usedRootEntries: Set<String> = ["ios", "spm-headers", "Package.swift"]
let unusedRootEntries = try! FileManager.default.contentsOfDirectory(atPath: Context.packageDirectory)
    .filter { !usedRootEntries.contains($0) }
    .sorted()

let package = Package(
    name: "GoogleAuth",
    platforms: [.iOS("15.1")],
    products: [
        .library(
            name: "GoogleAuth",
            targets: ["GoogleAuth", "GoogleAuthObjC"]
        ),
    ],
    dependencies: [
        .package(name: "ReactNative", path: "../../../../xcframeworks"),
        .package(name: "React-GeneratedCode", path: "../../../ios"),
        // Same range as the podspec's GoogleSignIn dependency.
        .package(url: "https://github.com/google/GoogleSignIn-iOS", "9.0.0"..<"11.0.0"),
    ],
    targets: [
        .target(
            name: "GoogleAuth",
            dependencies: [
                .product(name: "GoogleSignIn", package: "GoogleSignIn-iOS"),
            ],
            path: ".",
            exclude: unusedRootEntries + ["spm-headers", "ios/GoogleAuthModule.h", "ios/GoogleAuthModule.m"],
            sources: ["ios/GoogleAuth.swift"]
        ),
        .target(
            name: "GoogleAuthObjC",
            dependencies: ["GoogleAuth"] + reactHeaders,
            path: ".",
            exclude: unusedRootEntries + ["ios/GoogleAuth.swift"],
            sources: ["ios/GoogleAuthModule.m"],
            publicHeadersPath: "spm-headers/public",
            cSettings: [
                .define("DEBUG", .when(configuration: .debug)),
                .define("NDEBUG", .when(configuration: .release)),
                .headerSearchPath("ios"),
            ]
        ),
    ],
    swiftLanguageModes: [.v5]
)
