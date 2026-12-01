package dev.homora.app.wear

import dev.homora.app.wear.data.DETAIL_FEATURE
import dev.homora.app.wear.data.SectionTitle
import dev.homora.app.wear.data.favoriteIds
import dev.homora.app.wear.data.parseServiceDetail
import dev.homora.app.wear.data.parseStatus
import dev.homora.app.wear.data.sections
import dev.homora.app.wear.data.toggleFavorite
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

class ArrangementTest {
    private val current = parseStatus(contract("status.json"))!!
    private val older = parseStatus(contract("status-v0.8.json"))!!

    private fun titled(status: dev.homora.app.wear.data.Status, favorites: Set<Int>) =
        sections(status, favorites).map { section -> section.title to section.services.map { it.name } }

    @Test
    fun readsWhatTheScreensShow() {
        val photos = current.services.first { it.name == "Photos" }
        assertTrue(photos.degraded)
        assertEquals(1500, photos.latencyMs)
        assertEquals(listOf("Storage", "Media"), current.groups.map { it.name })
        assertTrue(DETAIL_FEATURE in current.features)
    }

    @Test
    fun putsFavoritesFirstAndThenTheGroups() {
        assertEquals(
            listOf(
                SectionTitle.Favorites to listOf("Media"),
                SectionTitle.Named("Storage") to listOf("Files", "Backup"),
                SectionTitle.Named("Media") to listOf("Photos"),
            ),
            titled(current, favoriteIds(current.services, null)),
        )
    }

    @Test
    fun listsAnOlderServerWithoutHeadings() {
        assertEquals(
            listOf(null to listOf("Files", "Backup", "Media", "Photos")),
            titled(older, favoriteIds(older.services, null)),
        )
        assertEquals(
            listOf(
                SectionTitle.Favorites to listOf("Photos"),
                SectionTitle.Others to listOf("Files", "Backup", "Media"),
            ),
            titled(older, setOf(3)),
        )
    }

    @Test
    fun startsFromThePinsAndThenKeepsTheChoiceOfTheWatch() {
        assertEquals(setOf(1, 2), toggleFavorite(current.services, null, 2))
        assertEquals(emptySet<Int>(), toggleFavorite(current.services, null, 1))
        assertEquals(emptySet<Int>(), favoriteIds(current.services, emptySet()))
    }

    @Test
    fun readsTheAvailabilityOfAService() {
        val detail = parseServiceDetail(contract("service-detail.json"))!!
        assertEquals(2, detail.serviceId)
        assertEquals(96.5, detail.uptimePct!!, 0.0)
        assertNull(parseServiceDetail("{\"version\":2}"))
    }
}
