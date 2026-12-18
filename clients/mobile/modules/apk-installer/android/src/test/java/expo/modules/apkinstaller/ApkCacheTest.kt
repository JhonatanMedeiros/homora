package expo.modules.apkinstaller

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test
import java.io.File
import java.nio.file.Files

class ApkCacheTest {
  @Test
  fun hashesTheKnownVectorAndAcceptsEitherDigestForm() {
    val hex = sha256Hex("abc".byteInputStream())
    assertEquals("ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad", hex)
    assertEquals(hex, normalizeSha256("sha256:$hex"))
    assertEquals(hex, normalizeSha256(hex.uppercase()))
    assertNull(normalizeSha256("sha256:abc"))
    assertNull(normalizeSha256("md5:$hex"))
    assertTrue(sha256Matches(hex.uppercase(), "sha256:$hex"))
    assertFalse(sha256Matches(hex, "0".repeat(64)))
    assertFalse(sha256Matches(hex, "abc"))
  }

  @Test
  fun acceptsOnlyAnUpdateApkInsideThePrivateCache() {
    val cache = Files.createTempDirectory("homora-updates").toFile()
    val updates = File(cache, "updates")
    updates.mkdirs()
    val apk = File(updates, "homora-phone-1.2.3.apk")
    apk.writeBytes("abc".toByteArray())
    val outside = File(cache, "homora-phone-1.2.3.apk")
    outside.writeBytes("no".toByteArray())
    val notes = File(updates, "notes.txt")
    notes.writeText("notes")

    assertEquals(apk.canonicalFile, apkInsideUpdates(cache, apk.path))
    assertEquals(apk.canonicalFile, apkInsideUpdates(cache, "file://${apk.absolutePath}"))
    assertEquals(hexOfAbc(), sha256Hex(apk))
    assertNull(apkInsideUpdates(cache, outside.path))
    assertNull(apkInsideUpdates(cache, File(updates, "../homora-phone-1.2.3.apk").path))
    assertNull(apkInsideUpdates(cache, notes.path))
    assertNull(apkInsideUpdates(cache, File(updates, "other.apk").path))
    assertNull(apkInsideUpdates(cache, ""))

    val nested = File(updates, "nested")
    nested.mkdirs()
    val nestedApk = File(nested, "homora-phone-1.2.3.apk")
    nestedApk.writeBytes("abc".toByteArray())
    assertNull(apkInsideUpdates(cache, nestedApk.path))
    assertEquals(listOf(apk.canonicalFile), staleCachedApks(cache).map { it.canonicalFile })
  }

  @Test
  fun refusesALinkThatLeavesTheUpdatesDirectory() {
    val cache = Files.createTempDirectory("homora-updates-link").toFile()
    val updates = File(cache, "updates")
    updates.mkdirs()
    val secret = File(cache, "secret.apk")
    secret.writeBytes("secret".toByteArray())
    val link = File(updates, "homora-phone-1.2.3.apk")
    Files.createSymbolicLink(link.toPath(), secret.toPath())
    assertNull(apkInsideUpdates(cache, link.path))
    assertTrue(staleCachedApks(cache).isEmpty())
  }

  private fun hexOfAbc() = "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad"
}
