package expo.modules.homescreen

import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test

class SelectionTest {
    @Test
    fun keepsEachPairingApartAndSurvivesBeingStored() {
        val stored = Selections()
            .set("a", 1, Selection.Group(7))
            .set("a", 2, Selection.Services(listOf(3, 4)))
            .set("b", 1, Selection.Single(9))
        val read = parseSelections(stored.serialize())
        assertEquals(stored, read)
        assertNull(read.get("b", 2))
        assertNull(read.get("c", 1))
    }

    @Test
    fun forgetsRemovedWidgetsAndPairings() {
        val stored = Selections().set("a", 1, Selection.All).set("b", 1, Selection.All).set("b", 2, Selection.All)
        assertEquals(setOf("b"), stored.removeWidgets(listOf(1)).byPairing.keys)
        assertEquals(setOf("a"), stored.removePairing("b").byPairing.keys)
    }

    @Test
    fun handsTheSharedGroupToTheServerItBelongsToOnly() {
        val adopted = Selections()
            .set("a", 2, Selection.Favorites)
            .adopt(Selection.Group(7), active = "a", others = listOf("b"), widgets = listOf(1, 2))
        assertEquals(Selection.Group(7), adopted.get("a", 1))
        assertEquals(Selection.All, adopted.get("b", 1))
        // A choice made since is kept.
        assertEquals(Selection.Favorites, adopted.get("a", 2))
    }

    @Test
    fun readsDamagedTextAsNoChoice() {
        for (text in listOf(null, "", "[]", "{\"a\":{\"x\":{\"scope\":\"all\"}}}", "{\"a\":{\"1\":{\"scope\":\"no\"}}}"))
            assertNull(parseSelections(text).get("a", 1))
    }
}
