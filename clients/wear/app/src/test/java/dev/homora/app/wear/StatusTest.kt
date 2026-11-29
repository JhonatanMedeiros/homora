package dev.homora.app.wear

import dev.homora.app.wear.data.Availability
import dev.homora.app.wear.data.Snapshot
import dev.homora.app.wear.data.isTokenShaped
import dev.homora.app.wear.data.normalizeServerUrl
import dev.homora.app.wear.data.parseStatus
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

private const val BODY = """
{"version":1,"generatedAt":"2026-01-01T00:00:00.000Z",
 "summary":{"total":2,"online":1,"offline":1,"unknown":0},
 "services":[
  {"id":2,"name":"Files","status":"unavailable","maintenance":false,"lastCheckedAt":null,"downSince":"2026-01-01T00:00:00.000Z","latencyMs":null},
  {"id":1,"name":"Media","status":"available","maintenance":false,"lastCheckedAt":null,"downSince":null,"latencyMs":12}
 ]}
"""

class StatusTest {
    @Test
    fun readsTheContract() {
        val status = parseStatus(BODY)!!
        assertEquals(2, status.total)
        assertEquals(listOf("Files", "Media"), status.services.map { it.name })
        assertEquals(Availability.UNAVAILABLE, status.services[0].availability)
        assertNull(status.services[1].downSince)
    }

    @Test
    fun rejectsOtherAnswers() {
        assertNull(parseStatus("<html></html>"))
        assertNull(parseStatus(BODY.replace("\"version\":1", "\"version\":2")))
        assertNull(parseStatus(BODY.replace("\"available\"", "\"fine\"")))
        assertNull(parseStatus("{\"version\":1}"))
    }

    @Test
    fun acceptsOnlySecureAddresses() {
        assertEquals("https://homora.example.com", normalizeServerUrl(" homora.example.com/ ", false))
        assertEquals("https://example.com:8443/homora", normalizeServerUrl("https://example.com:8443/homora/", false))
        assertEquals("http://10.0.2.2:5173", normalizeServerUrl("http://10.0.2.2:5173", true))
        assertNull(normalizeServerUrl("http://10.0.2.2:5173", false))
        for (input in listOf("", "http://example.com", "ftp://example.com", "https://a:b@example.com", "https://example.com/?a=1")) {
            assertNull(input, normalizeServerUrl(input, true))
        }
    }

    @Test
    fun recognizesADeviceToken() {
        assertTrue(isTokenShaped("hmd_" + "a".repeat(43)))
        assertFalse(isTokenShaped("hmd_short"))
    }

    @Test
    fun oldNumbersAreNotCurrent() {
        val snapshot = Snapshot(parseStatus(BODY), receivedAt = 1_000, failure = null)
        assertEquals(2, snapshot.current(1_000 + Snapshot.CURRENT_FOR_MS)?.total)
        assertNull(snapshot.current(1_001 + Snapshot.CURRENT_FOR_MS))
    }
}
