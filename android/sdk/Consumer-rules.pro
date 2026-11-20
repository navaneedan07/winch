# Keep methods invoked by the bank host's JavaScript bridge after shrinking.
-keepclassmembers class * {
    @android.webkit.JavascriptInterface <methods>;
}
