package expo.modules.homescreen

import org.json.JSONArray
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test

class SnapshotTest {
    @Test
    fun survivesBeingStored() {
        val snapshot = Snapshot(
            pairing = "a",
            services = listOf(
                ServiceEntry(1, "Files", ServiceState.UNAVAILABLE, degraded = true, groupId = 2, favorite = true),
                ServiceEntry(3, "Wiki", ServiceState.UNKNOWN),
            ),
            groups = listOf(GroupEntry(2, "Storage")),
            updatedAt = 5,
            receivedAt = 6,
            failure = Failure.RATE_LIMITED,
        )
        assertEquals(snapshot, parseSnapshot(snapshot.toJson()))
        val empty = Snapshot("a", null, emptyList(), null, 6, null)
        assertEquals(empty, parseSnapshot(empty.toJson()))
    }

    @Test
    fun readsDamagedTextAsNoData() {
        for (text in listOf(null, "", "{}", "{\"pairing\":\"a\",\"services\":[{}]}"))
            assertNull(parseSnapshot(text))
    }

    @Test
    fun neverReadsAnUnknownStateAsHealthy() {
        val read = readServices(JSONArray("""[{"id":1,"name":"Files","state":"new-state"}]"""))
        assertEquals(ServiceState.UNKNOWN, read.single().state)
    }

    @Test
    fun readsTheWordsTheAppUses() {
        assertEquals(Failure.INVALID_ANSWER, readFailure("invalid-answer"))
        val read = readServices(JSONArray("""[{"id":1,"name":"Files","state":"available"}]"""))
        assertEquals(ServiceState.AVAILABLE, read.single().state)
    }
}
