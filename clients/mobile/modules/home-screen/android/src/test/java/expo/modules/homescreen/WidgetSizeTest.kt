package expo.modules.homescreen

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class WidgetSizeTest {
    @Test
    fun countsWhatDoesNotFit() {
        val plan = planSize(Kind.SERVICES, 250f, 132f, 1f, total = 8)
        assertEquals(3, plan.rows)
        assertTrue(plan.header && plan.overflow)
    }

    @Test
    fun givesTheHeaderToARowInTheSmallestList() {
        val plan = planSize(Kind.SERVICES, 110f, 40f, 1f, total = 8)
        assertFalse(plan.header)
        assertEquals(1, plan.rows)
        assertFalse(plan.stateText)
    }

    @Test
    fun showsFewerRowsWithLargeFonts() {
        val normal = planSize(Kind.SERVICES, 250f, 220f, 1f, total = 20)
        val large = planSize(Kind.SERVICES, 250f, 220f, 2f, total = 20)
        assertTrue(large.rows < normal.rows)
    }

    @Test
    fun keepsTheNameOfTheSingleServiceWithLargeFonts() {
        assertTrue(planSize(Kind.SINGLE, 180f, 64f, 1.5f, total = 1).header)
    }

    @Test
    fun dropsSecondaryTextInTheSmallestSizes() {
        val compact = planSize(Kind.COMPACT, 40f, 40f, 1f, total = 0)
        assertFalse(compact.stateText || compact.detail)
        val single = planSize(Kind.SINGLE, 40f, 40f, 1f, total = 1)
        assertFalse(single.stateText || single.detail)
    }
}
