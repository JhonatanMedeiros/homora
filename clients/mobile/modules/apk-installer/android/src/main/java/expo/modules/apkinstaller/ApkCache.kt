package expo.modules.apkinstaller

import java.io.File
import java.io.InputStream
import java.security.MessageDigest

private val SHA256_HEX = Regex("^[0-9a-fA-F]{64}$")
private val APK_NAME = Regex("""^homora-phone-\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?\.apk$""")

/** The hex of a GitHub `sha256:<hex>` digest, or of a bare hex string. */
fun normalizeSha256(value: String): String? {
  val trimmed = value.trim()
  val hex = if (trimmed.startsWith("sha256:")) trimmed.substring("sha256:".length) else trimmed
  if (!SHA256_HEX.matches(hex)) return null
  return hex.lowercase()
}

fun sha256Hex(input: InputStream): String {
  val digest = MessageDigest.getInstance("SHA-256")
  val buffer = ByteArray(8192)
  while (true) {
    val read = input.read(buffer)
    if (read < 0) break
    digest.update(buffer, 0, read)
  }
  val bytes = digest.digest()
  return buildString(bytes.size * 2) {
    // A Kotlin Byte is signed; masking keeps each octet as two hex characters.
    for (byte in bytes) append("%02x".format(byte.toInt() and 0xff))
  }
}

fun sha256Hex(file: File): String = file.inputStream().use(::sha256Hex)

/** Equal-length hex, compared without stopping at the first different character. */
fun sha256Matches(actual: String, expected: String): Boolean {
  val left = normalizeSha256(actual) ?: return false
  val right = normalizeSha256(expected) ?: return false
  return MessageDigest.isEqual(
    left.toByteArray(Charsets.US_ASCII),
    right.toByteArray(Charsets.US_ASCII),
  )
}

fun fileUriPath(uriOrPath: String): String =
  if (uriOrPath.startsWith("file://")) uriOrPath.removePrefix("file://") else uriOrPath

/**
 * An update APK directly inside [cacheDir]/updates.
 * A path that leaves that directory, including through "..", is refused before any installer sees it.
 */
fun apkInsideUpdates(cacheDir: File, uriOrPath: String): File? {
  if (uriOrPath.isBlank()) return null
  val root = File(cacheDir, "updates").canonicalFile
  val candidate = File(fileUriPath(uriOrPath)).canonicalFile
  if (candidate.parentFile != root) return null
  if (!APK_NAME.matches(candidate.name)) return null
  return candidate
}

/** APKs sitting directly in the updates directory. Other names are left alone. */
fun staleCachedApks(cacheDir: File): List<File> {
  val root = File(cacheDir, "updates")
  if (!root.isDirectory) return emptyList()
  return root.listFiles()?.mapNotNull { file ->
    apkInsideUpdates(cacheDir, file.path)?.takeIf { it.isFile }
  } ?: emptyList()
}
