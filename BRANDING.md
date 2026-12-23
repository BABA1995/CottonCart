# BabaBedding

Local shops. Better sleep.

The approved wordmark is in src/assets/bababedding-logo.png. Use src/assets/icon/bababedding.svg for the small storefront symbol. The Android adaptive icon uses a cream background (#FFF9E9) and a transparent foreground.

## Android test builds

The android folder is generated and ignored by Git. If regenerating it, keep the Android applicationId com.cottoncart.app.onlinetest, the existing signing key and the existing Firebase test configuration for update compatibility. Set app_name and title_activity_main to BabaBedding. Build 0.13.2-test uses versionCode 15. Increment the code for later releases.

After adding the platform, install @resvg/resvg-js@2.6.2 as a local build tool (npm install --no-save --package-lock=false @resvg/resvg-js@2.6.2). Run node brand-icons.cjs from the project root before building the web app. It generates Android icons and splash screens, the web icon and the Apple touch icon. Keep both adaptive launchers pointing to @mipmap/ic_launcher_foreground with @color/ic_launcher_background set to #FFF9E9. In AppTheme.NoActionBarLaunch set windowSplashScreenBackground to that color resource and windowSplashScreenAnimatedIcon to that foreground.

Build Angular using the online configuration, then copy the web build into Capacitor Android. Verify the app label, signature and package before sharing. Keep existing internal project identifiers, storage keys and legacy reference formats for compatibility. No changes to Firebase resources are required.
