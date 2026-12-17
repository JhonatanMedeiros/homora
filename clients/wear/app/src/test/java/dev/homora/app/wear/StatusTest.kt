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
    fun readsTheAnswerOfCurrentAndOlderServers() {
        for (name in listOf("status.json", "status-v0.8.json")) {
            val status = parseStatus(contract(name))!!
            assertEquals(4, status.total)
            assertEquals(listOf("Files", "Backup", "Media", "Photos"), status.services.map { it.name })
            assertEquals("2025-12-31T00:00:00.000Z", status.services[0].downSince)
        }
    }

    @Test
    fun readsOptionalCapacityAndKeepsOldAnswersWorking() {
        val capacity = """"capacity":{"items":[{"name":"Disk","metric":"disk","freshness":"unavailable","severity":"critical","percent":92.0,"observedAt":"2026-01-01T00:00:00Z"}],"truncated":false},"""
        val status = parseStatus(BODY.replace("\"summary\":", capacity + "\"summary\":"))!!
        assertEquals(92.0, status.capacity.single().percent!!, 0.0)
        assertEquals("unavailable", status.capacity.single().freshness)
        assertTrue(parseStatus(BODY)!!.capacity.isEmpty())
}

    @Test
    fun knowsWhenOnlyTheStartOfTheListArrived() {
        assertTrue(!parseStatus(BODY)!!.servicesTruncated)
        val partial = BODY.replace("\"services\":[", "\"servicesTruncated\":true,\"services\":[")
        assertTrue(parseStatus(partial)!!.servicesTruncated)
    }

    @Test
    fun readsHeartbeatSummariesAndIgnoresMalformedOptionalItems() {
        val added = BODY.replace("\"services\":[", "\"heartbeatsTruncated\":true,\"heartbeats\":[{\"id\":9,\"serviceId\":1,\"name\":\"Backup\",\"status\":\"unavailable\",\"maintenance\":false,\"manuallyResolved\":true},{\"id\":\"bad\",\"name\":\"Broken\",\"status\":\"unknown\",\"maintenance\":false}],\"services\":[")
        val status = parseStatus(added)!!
        assertEquals(listOf("Backup"), status.heartbeats.map { it.name })
        assertTrue(status.heartbeats[0].manuallyResolved)
        assertEquals(1, status.heartbeats[0].serviceId)
        assertTrue(status.heartbeatsTruncated)
        assertTrue(parseStatus(BODY)!!.heartbeats.isEmpty())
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
