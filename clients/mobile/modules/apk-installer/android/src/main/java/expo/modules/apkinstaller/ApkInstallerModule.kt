package expo.modules.apkinstaller

import android.content.ClipData
import android.content.Intent
import android.content.pm.PackageManager
import android.net.Uri
import android.os.Build
import android.provider.Settings
import androidx.core.content.FileProvider
import expo.modules.kotlin.exception.CodedException
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.functions.Coroutine
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import java.io.File

private const val APK_TYPE = "application/vnd.android.package-archive"

class ApkPathException : CodedException("The update file is not in the app's private cache")

class ApkDigestException : CodedException("The digest is not a SHA-256 hex string")

/**
 * Downloads stay in the app's private cache. This module checks that path again, then lets the
 * system installer read only that directory through [UpdatesFileProvider].
 */
class ApkInstallerModule : Module() {
  private val context
    get() = appContext.reactContext ?: throw Exceptions.ReactContextLost()

  /** The same private cache `expo-file-system` uses for `Paths.cache`. */
  private val cacheDir
    get() = appContext.cacheDirectory

  override fun definition() = ModuleDefinition {
    Name("ApkInstaller")

    Function("canRequestPackageInstalls") {
      if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) true
      else context.packageManager.canRequestPackageInstalls()
    }

    // `{ ->` selects the zero-argument overload. A bare lambda is ambiguous with the one-argument form.
    AsyncFunction("openInstallPermissionSettings") Coroutine { ->
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
        val activity = appContext.currentActivity ?: throw Exceptions.MissingActivity()
        val intent = Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES).apply {
          data = Uri.parse("package:${activity.packageName}")
        }
        withContext(Dispatchers.Main) { activity.startActivity(intent) }
      }
    }

    AsyncFunction("verifySha256") Coroutine { path: String, expected: String ->
      withContext(Dispatchers.IO) {
        val file = existingApk(path) ?: throw ApkPathException()
        val expectedHex = normalizeSha256(expected) ?: throw ApkDigestException()
        sha256Matches(sha256Hex(file), expectedHex)
      }
    }

    Function("clearCachedApks") {
      for (file in staleCachedApks(cacheDir)) file.delete()
    }

    AsyncFunction("install") Coroutine { path: String ->
      val activity = appContext.currentActivity ?: throw Exceptions.MissingActivity()
      val file = existingApk(path) ?: throw ApkPathException()
      val authority = "${context.packageName}.updates"
      val uri = FileProvider.getUriForFile(context, authority, file)
      val intent = Intent(Intent.ACTION_VIEW).apply {
        setDataAndType(uri, APK_TYPE)
        clipData = ClipData.newRawUri("update", uri)
        addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
      }
      val readers = context.packageManager.queryIntentActivities(
        intent,
        PackageManager.MATCH_DEFAULT_ONLY,
      )
      for (reader in readers) {
        context.grantUriPermission(
          reader.activityInfo.packageName,
          uri,
          Intent.FLAG_GRANT_READ_URI_PERMISSION,
        )
      }
      withContext(Dispatchers.Main) { activity.startActivity(intent) }
    }
  }

  private fun existingApk(path: String): File? =
    apkInsideUpdates(cacheDir, path)?.takeIf { it.isFile }
}
