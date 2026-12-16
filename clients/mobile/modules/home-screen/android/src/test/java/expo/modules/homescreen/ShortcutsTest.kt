package expo.modules.homescreen

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

private val SET = ShortcutSet(
    "a",
    listOf(Destination.Favorites, Destination.Incidents, Destination.Service(3, "Files")),
)

class ShortcutsTest {
    @Test
    fun linksCarryIdentifiersOnly() {
        val made = shortcuts(SET, discreet = false)
        assertEquals(
            listOf("?filter=favorites&pairing=a", "incidents?pairing=a", "service/3?pairing=a"),
            made.map { it.path },
        )
        assertFalse(made.any { "Files" in it.path || "Files" in it.id })
    }

    @Test
    fun namesNoServiceInDiscreetMode() {
        assertEquals(Label.Named("Files"), shortcuts(SET, discreet = false).last().label)
        assertEquals(Label.Service(3), shortcuts(SET, discreet = true).last().label)
    }

    @Test
    fun givesEachPairingItsOwnIds() {
        val other = shortcuts(SET.copy(pairing = "b"), discreet = false)
        assertTrue(other.map { it.id }.intersect(shortcuts(SET, false).map { it.id }.toSet()).isEmpty())
    }

    @Test
    fun readsWhatTheAppSendsAndNothingFromDamagedText() {
        val read = parseShortcutSet(
            """{"pairing":"a","items":[{"kind":"favorites"},{"kind":"new"},{"kind":"service","id":3,"name":"Files"}]}""",
        )
        assertEquals(listOf(Destination.Favorites, Destination.Service(3, "Files")), read?.destinations)
        for (text in listOf(null, "", "{}", """{"pairing":"a","items":[{"kind":"service"}]}"""))
            assertNull(parseShortcutSet(text))
    }
}
