require "json"

package = JSON.parse(File.read(File.join(__dir__, "package.json")))

Pod::Spec.new do |s|
  s.name         = "GoogleAuth"
  s.version      = package["version"]
  s.summary      = package["description"]
  s.homepage     = package["homepage"]
  s.license      = package["license"]
  s.authors      = package["author"]

  # react-native-macos defines min_macos_version_supported; React Native
  # itself doesn't, so iOS apps keep the iOS platform alone.
  s.platforms    = defined?(min_macos_version_supported) ?
    { :ios => min_ios_version_supported, :osx => min_macos_version_supported } :
    { :ios => min_ios_version_supported }
  s.source       = { :git => "https://github.com/sbaiahmed1/react-native-google-auth.git", :tag => "#{s.version}" }

  s.source_files = "ios/**/*.{h,m,mm,swift}"
  s.swift_version = "5.0"

  # Google Sign-In dependency
  s.dependency "GoogleSignIn", ">= 9.0", "< 11"

  install_modules_dependencies(s)
end
