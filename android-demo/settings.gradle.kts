pluginManagement { repositories { google(); mavenCentral(); gradlePluginPortal() } }
dependencyResolutionManagement { repositories { google(); mavenCentral() } }
rootProject.name = "winch-android-demo"
// Kekava is inside WINCH, and WINCH is inside the bank app.
include(":kekava-call-engine", ":winch-sdk", ":bank-app")
