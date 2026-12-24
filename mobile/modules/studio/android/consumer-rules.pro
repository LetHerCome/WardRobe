# ML Kit finds its parts by name, from the manifest. The rule it ships with keeps those classes
# but lets R8 drop their constructors, and then every photo fails in the release build only.
-keep class * implements com.google.firebase.components.ComponentRegistrar { <init>(); }

# LiteRT's native side finds these classes by name.
-keep class org.tensorflow.lite.** { *; }
-dontwarn org.tensorflow.lite.**
