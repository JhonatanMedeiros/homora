package dev.homora.app.wear.ui

import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.PathEffect
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.SpanStyle
import androidx.compose.ui.text.buildAnnotatedString
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.withStyle
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.wear.compose.material3.MaterialTheme
import androidx.wear.compose.material3.Text
import dev.homora.app.wear.R
import dev.homora.app.wear.data.Availability
import dev.homora.app.wear.data.Service
import dev.homora.app.wear.data.Status

/** Degrees left empty between segments (extra room accounts for rounded stroke caps). */
private const val GAP = 12f

private val THICK = 8.dp
private val THIN = 3.5.dp

/** How a service is drawn on the ring: unified semantic colors with distinct thickness/dashing. */
private data class Segment(val color: Color, val thin: Boolean, val dashed: Boolean)

private fun Service.segment(): Segment = when {
    maintenance -> Segment(Ember, thin = true, dashed = false)
    availability == Availability.UNAVAILABLE -> Segment(Down, thin = true, dashed = false)
    availability == Availability.UNKNOWN -> Segment(Muted, thin = false, dashed = true)
    degraded -> Segment(Warn, thin = false, dashed = false)
    else -> Segment(Ok, thin = false, dashed = false)
}

/**
 * The house at night on a round screen: one rounded segment per service around the count of those
 * online. Offline is thin and unknown is dashed, so the ring never depends on color alone.
 */
@Composable
fun SummaryRing(status: Status) {
    val summary = stringResource(R.string.summary_online, status.online, status.total)
    val segments = status.services.map { it.segment() }
    Box(
        Modifier.fillMaxWidth().semantics(mergeDescendants = true) { contentDescription = summary },
        contentAlignment = Alignment.Center,
    ) {
        Box(Modifier.size(142.dp), contentAlignment = Alignment.Center) {
            Canvas(Modifier.fillMaxSize()) {
                if (segments.isEmpty()) return@Canvas
                val sweep = 360f / segments.size
                val gap = if (segments.size > 1) GAP.coerceAtMost(sweep * 0.45f) else 0f
                val inset = THICK.toPx() / 2
                val box = Size(size.width - 2 * inset, size.height - 2 * inset)
                segments.forEachIndexed { index, segment ->
                    drawArc(
                        color = segment.color,
                        startAngle = -90f + index * sweep + gap / 2,
                        sweepAngle = (sweep - gap).coerceAtLeast(1.5f),
                        useCenter = false,
                        topLeft = Offset(inset, inset),
                        size = box,
                        style = Stroke(
                            width = (if (segment.thin) THIN else THICK).toPx(),
                            cap = if (segment.dashed) StrokeCap.Butt else StrokeCap.Round,
                            pathEffect = if (segment.dashed) PathEffect.dashPathEffect(floatArrayOf(4f, 6f)) else null,
                        ),
                    )
                }
            }
            Column(horizontalAlignment = Alignment.CenterHorizontally) {
                Text(
                    stringResource(R.string.online).uppercase(),
                    color = Muted,
                    fontSize = 9.sp,
                    fontFamily = BodyFont,
                    fontWeight = FontWeight.Bold,
                    letterSpacing = 0.8.sp,
                )
                Text(
                    text = buildAnnotatedString {
                        append("${status.online}")
                        withStyle(SpanStyle(color = Muted, fontSize = 18.sp, fontWeight = FontWeight.Bold)) {
                            append("/${status.total}")
                        }
                    },
                    color = Ink,
                    fontFamily = DisplayFont,
                    fontWeight = FontWeight.Black,
                    fontSize = 28.sp,
                )
                if (status.offline > 0) {
                    Text(
                        "■ ${stringResource(R.string.many_offline, status.offline)}",
                        color = Down,
                        style = MaterialTheme.typography.labelSmall,
                        modifier = Modifier
                            .padding(top = 2.dp)
                            .background(DownSoft, RoundedCornerShape(999.dp))
                            .padding(horizontal = 8.dp, vertical = 2.dp),
                    )
                } else {
                    Text(
                        "● ${stringResource(R.string.all_online)}",
                        color = Ok,
                        style = MaterialTheme.typography.labelSmall,
                        modifier = Modifier
                            .padding(top = 2.dp)
                            .background(OkSoft, RoundedCornerShape(999.dp))
                            .padding(horizontal = 8.dp, vertical = 2.dp),
                    )
                }
            }
        }
    }
}
