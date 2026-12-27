package expo.modules.homescreen

import kotlin.math.floor

/**
 * What fits one widget of a given size, in dp. Secondary content goes first; refresh stays. Without a
 * header, the single-service widget puts the name on the line of the mark.
 */
data class SizePlan(
    val header: Boolean,
    val rows: Int,
    /** The state in words beside each name; the colored mark stays without it. */
    val stateText: Boolean,
    val detail: Boolean,
    /** The line saying how many rows did not fit. */
    val overflow: Boolean,
)

private const val PADDING = 20f
private const val HEADER = 32f
private const val LINE = 20f

/**
 * [fontScale] makes each line taller, so that large fonts show fewer rows instead of cutting them.
 * [total] is how many rows there are to show.
 */
fun planSize(kind: Kind, widthDp: Float, heightDp: Float, fontScale: Float, total: Int): SizePlan {
    val line = LINE * fontScale
    return when (kind) {
        Kind.SERVICES, Kind.NETWORK -> {
            // Below this the header gives its place to a row.
            val header = heightDp >= PADDING + HEADER + line
            val space = heightDp - PADDING - if (header) HEADER else 0f
            val fits = floor(space / line).toInt().coerceAtLeast(1)
            val overflow = total > fits && fits > 1
            SizePlan(
                header = header,
                rows = minOf(total, if (overflow) fits - 1 else fits),
                stateText = widthDp >= 180f * fontScale,
                detail = widthDp >= 180f,
                overflow = overflow,
            )
        }
        Kind.SUMMARY -> SizePlan(
            header = heightDp >= 130f * fontScale,
            rows = 0,
            stateText = widthDp >= 110f,
            detail = heightDp >= 110f * fontScale,
            overflow = false,
        )
        Kind.COMPACT -> SizePlan(
            header = false,
            rows = 0,
            stateText = heightDp >= 90f * fontScale,
            detail = heightDp >= 120f * fontScale,
            overflow = false,
        )
        // The name matters most: a state alone does not say which service it is about.
        Kind.SINGLE -> SizePlan(
            header = heightDp >= 36f * fontScale,
            rows = 1,
            stateText = widthDp >= 100f,
            detail = heightDp >= 90f * fontScale,
            overflow = false,
        )
    }
}
