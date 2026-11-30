plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}
android {
    namespace = "com.blendx3d.studio"
    compileSdk = 35
    defaultConfig {
        applicationId = "com.blendx3d.studio"
        minSdk = 26
        targetSdk = 35
        ndk { abiFilters += listOf("arm64-v8a", "armeabi-v7a", "x86_64") }
        versionCode = 13
        versionName = "3.1-unified-m11"
    }
    ndkVersion = "27.0.12077973"
    externalNativeBuild { cmake { path = file("src/main/cpp/CMakeLists.txt"); version = "3.22.1" } }
    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
    kotlinOptions { jvmTarget = "17" }
    // Filament ships .filamat/.ktx style blobs that must stay uncompressed-friendly for mmap.
    androidResources { noCompress += listOf("filamat", "ktx", "glb", "hdr") }
    packaging { jniLibs { useLegacyPackaging = false } }
}
dependencies {
    // Google Filament: renderer (Vulkan + OpenGL ES backends) and gltfio (ubershader PBR materials, no matc step needed).
    implementation("com.google.android.filament:filament-android:1.56.0")
    implementation("com.google.android.filament:gltfio-android:1.56.0")
}
