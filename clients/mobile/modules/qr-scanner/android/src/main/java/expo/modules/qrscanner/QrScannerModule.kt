package expo.modules.qrscanner

import com.google.android.gms.common.moduleinstall.ModuleInstall
import com.google.android.gms.common.moduleinstall.ModuleInstallRequest
import com.google.mlkit.vision.barcode.common.Barcode
import com.google.mlkit.vision.codescanner.GmsBarcodeScannerOptions
import com.google.mlkit.vision.codescanner.GmsBarcodeScanning
import expo.modules.kotlin.Promise
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

/**
 * Reads one QR code with the scanner of Google Play services. The camera belongs to that scanner,
 * so the app asks for no camera permission and receives only the text of the code.
 */
class QrScannerModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("QrScanner")

    AsyncFunction("scan") { promise: Promise ->
      val activity = appContext.currentActivity ?: throw Exceptions.MissingActivity()
      val options = GmsBarcodeScannerOptions.Builder()
        .setBarcodeFormats(Barcode.FORMAT_QR_CODE)
        .enableAutoZoom()
        .build()
      val scanner = GmsBarcodeScanning.getClient(activity, options)
      val install = ModuleInstallRequest.newBuilder().addApi(scanner).build()
      fun fail(error: Exception) =
        promise.reject("ERR_QR_SCANNER", error.message ?: "Could not scan", error)
      // The scanner may still have to be downloaded, so it is requested before each scan.
      ModuleInstall.getClient(activity).installModules(install)
        .addOnSuccessListener {
          scanner.startScan()
            .addOnSuccessListener { code -> promise.resolve(code.rawValue) }
            .addOnCanceledListener { promise.resolve(null) }
            .addOnFailureListener { fail(it) }
        }
        .addOnFailureListener { fail(it) }
    }
  }
}
