package dev.homora.app.wear.ui

import androidx.compose.foundation.Canvas
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.size
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.PathEffect
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.unit.dp
import androidx.wear.compose.material3.MaterialTheme
import androidx.wear.compose.material3.Text
import dev.homora.app.wear.R
import dev.homora.app.wear.data.Availability
import dev.homora.app.wear.data.Service
import dev.homora.app.wear.data.Status

/** Degrees left empty between two services, so that each one reads as its own window. */
private const val GAP = 4f

private val THICK = 8.dp
private val THIN = 3.dp

/** How a service is drawn on the ring: a lit window, or a thin, dashed or warm one. */
private data class Segment(val color: Color, val thin: Boolean, val dashed: Boolean)

private fun Service.segment(): Segment = when {
    maintenance -> Segment(Muted, thin = true, dashed = false)
    availability == Availability.UNAVAILABLE -> Segment(Down, thin = true, dashed = false)
    availability == Availability.UNKNOWN -> Segment(Muted, thin = false, dashed = true)
    degraded -> Segment(Warn, thin = false, dashed = false)
    else -> Segment(Ember, thin = false, dashed = false)
}

/**
 * The house at night on a round screen: one segment per service around the count of those online.
 * An offline service is a thin segment and an unknown one is dashed, so the ring never depends on
 * color alone. The words in the middle say the same for who cannot see it.
 */
@Composable
fun SummaryRing(status: Status) {
    val summary = stringResource(R.string.summary_online, status.online, status.total)
    val segments = status.services.map { it.segment() }
    Box(
        Modifier.fillMaxWidth().semantics(mergeDescendants = true) { contentDescription = summary },
        contentAlignment = Alignment.Center,
    ) {
        Box(Modifier.size(150.dp), contentAlignment = Alignment.Center) {
            Canvas(Modifier.fillMaxSize()) {
                if (segments.isEmpty()) return@Canvas
                val sweep = 360f / segments.size
                val gap = if (segments.size > 1) GAP.coerceAtMost(sweep / 2) else 0f
                val inset = THICK.toPx() / 2
                val box = Size(size.width - 2 * inset, size.height - 2 * inset)
                segments.forEachIndexed { index, segment ->
                    drawArc(
                        color = segment.color,
                        startAngle = -90f + index * sweep + gap / 2,
                        sweepAngle = sweep - gap,
                        useCenter = false,
                        topLeft = Offset(inset, inset),
                        size = box,
                        style = Stroke(
                            width = (if (segment.thin) THIN else THICK).toPx(),
                            pathEffect = if (segment.dashed) PathEffect.dashPathEffect(floatArrayOf(4f, 6f)) else null,
                        ),
                    )
                }
            }
            Column(horizontalAlignment = Alignment.CenterHorizontally) {
                Text(stringResource(R.string.online), color = Muted, style = MaterialTheme.typography.labelSmall)
                Text("${status.online}/${status.total}", style = MaterialTheme.typography.displaySmall)
                if (status.offline > 0) {
                    Text(
                        stringResource(R.string.many_offline, status.offline),
                        color = Down,
                        style = MaterialTheme.typography.labelMedium,
                    )
                }
            }
        }
    }
}
