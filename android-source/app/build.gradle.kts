import java.net.URI
import org.gradle.api.DefaultTask
import org.gradle.api.file.DirectoryProperty
import org.gradle.api.file.RegularFileProperty
import org.gradle.api.provider.Property
import org.gradle.api.tasks.Input
import org.gradle.api.tasks.InputFile
import org.gradle.api.tasks.Optional
import org.gradle.api.tasks.OutputDirectory
import org.gradle.api.tasks.PathSensitive
import org.gradle.api.tasks.PathSensitivity
import org.gradle.api.tasks.TaskAction
import java.io.File

plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}

val bxRust = providers.gradleProperty("bxRust").map { it.toBooleanStrict() }.orElse(true)
val filamentVersion = "1.56.0"
val threeUrl = "https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js"

/**
 * Produces three.min.js (needed by the HTML UI) as a *generated asset directory*, so AGP wires the task dependency
 * correctly. Offline builds: drop a copy at <repo>/third_party/three.min.js and no download happens.
 */
abstract class FetchThree : DefaultTask() {
    @get:Input abstract val url: Property<String>
    @get:Optional @get:InputFile @get:PathSensitive(PathSensitivity.NONE) abstract val localCopy: RegularFileProperty
    @get:OutputDirectory abstract val outDir: DirectoryProperty

    @TaskAction
    fun run() {
        val dir = outDir.get().asFile.apply { mkdirs() }
        val target = File(dir, "three.min.js")
        if (localCopy.isPresent) {
            localCopy.get().asFile.copyTo(target, overwrite = true)
        } else {
            logger.lifecycle("Downloading ${url.get()}")
            val conn = URI(url.get()).toURL().openConnection().apply { connectTimeout = 20_000; readTimeout = 60_000 }
            conn.getInputStream().use { input -> target.outputStream().use { input.copyTo(it) } }
        }
        val text = target.readText()
        check(target.length() > 100_000 && text.contains("THREE")) { "three.min.js looks invalid (${target.length()} bytes)" }
    }
}

android {
    namespace = "com.blendx3d.studio"
    compileSdk = 35
    buildToolsVersion = "35.0.0"
    ndkVersion = "27.0.12077973"
    defaultConfig {
        applicationId = "com.blendx3d.studio"
        minSdk = 26
        targetSdk = 35
        versionCode = 15
        versionName = "3.1-rust-preview"
        ndk { abiFilters += listOf("arm64-v8a", "armeabi-v7a", "x86_64") }
        // c++_static: libbxcore has no C++ ABI boundary with other .so files, and this avoids a libc++_shared.so clash with Filament.
        externalNativeBuild { cmake { arguments += listOf("-DANDROID_STL=c++_static", "-DBX_WITH_RUST=${if (bxRust.get()) "ON" else "OFF"}") } }
    }
    externalNativeBuild { cmake { path = file("src/main/cpp/CMakeLists.txt"); version = "3.22.1" } }
    buildTypes {
        release { isMinifyEnabled = false }  // no shrinking: Filament/JNI reflection safety
    }
    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
    kotlinOptions { jvmTarget = "17" }
    packaging {
        jniLibs {
            useLegacyPackaging = false
            pickFirsts += listOf("**/libc++_shared.so")
        }
    }
    androidResources { noCompress += listOf("glb", "js") }
}

androidComponents {
    onVariants { variant ->
        val task = tasks.register<FetchThree>("fetchThree${variant.name.replaceFirstChar { it.uppercase() }}") {
            url.set(threeUrl)
            outDir.set(layout.buildDirectory.dir("generated/bx/three/${variant.name}"))
            val local = rootProject.file("third_party/three.min.js")
            if (local.exists()) localCopy.set(local)
        }
        variant.sources.assets?.addGeneratedSourceDirectory(task, FetchThree::outDir)
    }
}

dependencies {
    implementation("androidx.activity:activity-ktx:1.9.3")
    implementation("androidx.webkit:webkit:1.12.1")
    implementation("com.google.android.filament:filament-android:$filamentVersion")
    implementation("com.google.android.filament:gltfio-android:$filamentVersion")
}
