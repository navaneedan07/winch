plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}
android {
    namespace = "com.winch.demobank"
    compileSdk = 35
    defaultConfig {
        applicationId = "com.winch.demobank"
        minSdk = 29
        targetSdk = 34
        versionCode = 2
        versionName = "0.3"
        ndk { abiFilters += "arm64-v8a" }
    }
    compileOptions { sourceCompatibility = JavaVersion.VERSION_17; targetCompatibility = JavaVersion.VERSION_17 }
    kotlinOptions { jvmTarget = "17" }
    packaging {
        jniLibs { useLegacyPackaging = true }
        dex { useLegacyPackaging = true }
    }
}
dependencies {
    // The bank app embeds the WINCH SDK, which embeds the Kekava call engine.
    implementation(project(":winch-sdk"))
    implementation("androidx.core:core-ktx:1.13.1")
    implementation("androidx.appcompat:appcompat:1.7.0")
}
