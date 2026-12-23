package dev.homora.app.wear.ui

import android.text.format.DateUtils
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.wear.compose.material3.MaterialTheme
import androidx.wear.compose.material3.Text
import dev.homora.app.wear.R
import dev.homora.app.wear.data.Availability
import dev.homora.app.wear.data.Failure
import dev.homora.app.wear.data.Service
import dev.homora.app.wear.data.Snapshot
import java.time.Instant

fun Service.color(): Color = when {
    maintenance -> Ember
    availability == Availability.UNAVAILABLE -> Down
    availability == Availability.UNKNOWN -> Muted
    degraded -> Warn
    else -> Ok
}

fun Service.softBackground(): Color = when {
    maintenance -> EmberSoft
    availability == Availability.UNAVAILABLE -> DownSoft
    availability == Availability.UNKNOWN -> Card
    degraded -> WarnSoft
    else -> OkSoft
}

@Composable
fun stateText(service: Service): String {
    val since = service.downSince?.let { runCatching { Instant.parse(it).toEpochMilli() }.getOrNull() }
    return when {
        service.maintenance -> stringResource(R.string.maintenance)
        service.availability == Availability.UNKNOWN -> stringResource(R.string.unknown)
        service.availability == Availability.AVAILABLE ->
            stringResource(if (service.degraded) R.string.slow else R.string.online)
        since != null -> stringResource(R.string.offline_since, time(since))
        else -> stringResource(R.string.offline)
    }
}

/**
 * A window, as on the phone: lit when it answers, outlined when unknown, outlined and crossed out
 * when offline. Shape and text go with the color: the state is never told by color alone.
 */
@Composable
fun StateLight(service: Service) {
    val color = service.color()
    val square = RoundedCornerShape(3.dp)
    Box(
        Modifier.size(11.dp).then(
            when {
                service.availability == Availability.UNKNOWN -> Modifier.border(1.6.dp, color, CircleShape)
                service.availability == Availability.UNAVAILABLE && !service.maintenance ->
                    Modifier.border(1.6.dp, color, square).drawBehind {
                        drawLine(color, Offset(0f, size.height), Offset(size.width, 0f), strokeWidth = 1.6.dp.toPx())
                    }
                service.maintenance -> Modifier.border(1.6.dp, color, square)
                else -> Modifier.background(color, CircleShape)
            },
        ),
    )
}

@Composable
fun time(millis: Long): String =
    DateUtils.formatDateTime(LocalContext.current, millis, DateUtils.FORMAT_SHOW_TIME)

@Composable
fun Note(text: String, color: Color = Muted) =
    Text(
        text,
        color = color,
        textAlign = TextAlign.Center,
        style = MaterialTheme.typography.bodySmall,
        modifier = Modifier.fillMaxWidth(),
    )

/** Why the latest attempt failed and, when something older is shown, how old it is. */
@Composable
fun failureNotes(snapshot: Snapshot): List<Pair<String, Color>> {
    val failure = snapshot.failure ?: return emptyList()
    val message = when (failure) {
        Failure.UNAUTHORIZED -> R.string.failure_unauthorized
        Failure.UNREACHABLE -> R.string.failure_unreachable
        Failure.INVALID_ANSWER -> R.string.failure_invalid
        Failure.RATE_LIMITED -> R.string.failure_rate
    }
    return buildList {
        add(stringResource(message) to Down)
        if (snapshot.status != null) {
            add(stringResource(R.string.stale, time(snapshot.receivedAt)) to Muted)
        }
    }
}
