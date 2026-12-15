# Build notes

The APK workflow uses JDK 17, Android SDK Platform 35, Android Build Tools 35.0.0, and Gradle 8.9.

The debug APK is published as the `chart-technical-main-apk` Actions artifact after a successful build. It is a WebView shell for the hosted web application and therefore requires network access.
