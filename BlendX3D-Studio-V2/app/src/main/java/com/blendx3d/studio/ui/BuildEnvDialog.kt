package com.blendx3d.studio.ui

import android.app.Activity
import android.graphics.Color
import android.view.Gravity
import android.widget.LinearLayout
import android.widget.TextView
import java.io.File

/** "Build Environment" panel: shows whether Gradle, the Android SDK and the DEX compiler can be found. */
object BuildEnvDialog {

    private class Check(val name: String, val hint: String, val path: String?)

    private fun sdkRoot(): File? =
        listOf(System.getenv("ANDROID_HOME"), System.getenv("ANDROID_SDK_ROOT"))
            .filterNotNull()
            .map { File(it) }
            .firstOrNull { it.isDirectory }

    private fun findGradle(): File? {
        val dirs = ArrayList<File>()
        System.getenv("GRADLE_HOME")?.let { dirs.add(File(it, "bin")) }
        System.getenv("PATH")?.split(File.pathSeparator)?.forEach { if (it.isNotEmpty()) dirs.add(File(it)) }
        for (dir in dirs) {
            for (name in arrayOf("gradle", "gradlew")) {
                val f = File(dir, name)
                if (f.isFile && f.canExecute()) return f
            }
        }
        return null
    }

    private fun findDex(sdk: File?): File? {
        if (sdk == null) return null
        val versions = File(sdk, "build-tools").listFiles()?.sortedByDescending { it.name } ?: return null
        for (v in versions) {
            for (name in arrayOf("d8", "d8.bat", "dx", "dx.bat")) {
                val f = File(v, name)
                if (f.isFile) return f
            }
        }
        return null
    }

    private fun runChecks(): List<Check> {
        val sdk = sdkRoot()
        return listOf(
            Check("Gradle", "Build system", findGradle()?.absolutePath),
            Check("Android SDK", "ANDROID_HOME / ANDROID_SDK_ROOT", sdk?.absolutePath),
            Check("DEX compiler", "d8 / dx in build-tools", findDex(sdk)?.absolutePath)
        )
    }

    fun show(activity: Activity) {
        val content = LinearLayout(activity).apply { orientation = LinearLayout.VERTICAL }
        val rows = LinearLayout(activity).apply { orientation = LinearLayout.VERTICAL }

        fun fill() {
            rows.removeAllViews()
            for (c in runChecks()) {
                val row = LinearLayout(activity).apply {
                    orientation = LinearLayout.HORIZONTAL
                    gravity = Gravity.CENTER_VERTICAL
                    setPadding(UiKit.dp(activity, 6), UiKit.dp(activity, 5), UiKit.dp(activity, 6), UiKit.dp(activity, 5))
                    background = UiKit.rounded(activity, UiKit.BG_CARD, 3)
                }
                val texts = LinearLayout(activity).apply { orientation = LinearLayout.VERTICAL }
                texts.addView(UiKit.label(activity, c.name, 12f, true, UiKit.TEXT_PRIMARY))
                texts.addView(UiKit.label(activity, c.path ?: c.hint, 9.5f, false, UiKit.TEXT_MUTED).apply { maxLines = 2 })
                row.addView(texts, LinearLayout.LayoutParams(0, -2, 1f))

                val found = c.path != null
                val badge = UiKit.label(activity, if (found) "Found" else "Missing", 11f, true, Color.WHITE).apply {
                    gravity = Gravity.CENTER
                    setPadding(UiKit.dp(activity, 8), UiKit.dp(activity, 3), UiKit.dp(activity, 8), UiKit.dp(activity, 3))
                    background = UiKit.rounded(activity, if (found) UiKit.ACCENT_GREEN else UiKit.ACCENT_RED, 4)
                }
                row.addView(badge, LinearLayout.LayoutParams(-2, -2))
                rows.addView(row, LinearLayout.LayoutParams(-1, -2).apply { bottomMargin = UiKit.dp(activity, 4) })
            }
        }
        fill()
        content.addView(rows, LinearLayout.LayoutParams(-1, -2))
        content.addView(
            UiKit.button(activity, "Re-check") { fill() },
            LinearLayout.LayoutParams(-1, -2).apply { topMargin = UiKit.dp(activity, 4) }
        )
        UiKit.darkDialog(activity, "Build Environment", content).show()
    }
}
