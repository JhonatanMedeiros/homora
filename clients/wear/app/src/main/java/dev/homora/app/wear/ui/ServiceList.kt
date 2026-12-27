package dev.homora.app.wear.ui

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.wear.compose.foundation.lazy.TransformingLazyColumn
import androidx.wear.compose.foundation.lazy.TransformingLazyColumnState
import androidx.wear.compose.foundation.lazy.items
import androidx.wear.compose.material3.Button
import androidx.wear.compose.material3.ButtonDefaults
import androidx.wear.compose.material3.FilledTonalButton
import androidx.wear.compose.material3.ListHeader
import androidx.wear.compose.material3.ListSubHeader
import androidx.wear.compose.material3.MaterialTheme
import androidx.wear.compose.material3.ScreenScaffold
import androidx.wear.compose.material3.Text
import dev.homora.app.wear.R
import dev.homora.app.wear.data.Availability
import dev.homora.app.wear.data.Capacity
import dev.homora.app.wear.data.SectionTitle
import dev.homora.app.wear.data.Service
import dev.homora.app.wear.data.Heartbeat
import dev.homora.app.wear.data.Snapshot
import dev.homora.app.wear.data.sections

@Composable
fun ServiceList(
    snapshot: Snapshot,
    favorites: Set<Int>,
    list: TransformingLazyColumnState,
    onShow: (Service) -> Unit,
    onNetwork: () -> Unit,
    onRefresh: () -> Unit,
    hidden: Boolean,
    hiddenByPhone: Boolean,
    onHide: (Boolean) -> Unit,
    onDisconnect: () -> Unit,
) {
    var confirming by remember { mutableStateOf(false) }
    val notes = failureNotes(snapshot)
    ScreenScaffold(scrollState = list) { padding ->
        // Scrolls with the rotating bezel as well as by touch.
        TransformingLazyColumn(state = list, contentPadding = padding) {
            item { ListHeader { Text(stringResource(R.string.services)) } }
            notes.forEach { (text, color) -> item { Note(text, color) } }
            val status = snapshot.status
            if (status == null) {
                if (snapshot.failure == null) item { Note(stringResource(R.string.loading)) }
            } else {
                item {
                    if (status.total == 0) Note(stringResource(R.string.no_services)) else SummaryRing(status)
                }
                if (!status.network.isNullOrEmpty()) {
                    item {
                        FilledTonalButton(onClick = onNetwork, modifier = Modifier.fillMaxWidth()) {
                            Text(stringResource(R.string.network))
                        }
                    }
                }
                if (status.servicesTruncated) {
                    item { Note(stringResource(R.string.services_truncated, status.services.size, status.total)) }
                }
                if (status.capacity.isNotEmpty()) {
                    item { ListSubHeader { Text(stringResource(R.string.capacity)) } }
                    status.capacity.take(2).forEach { entry ->
                        item { CapacityNote(entry, snapshot.failure != null || System.currentTimeMillis() - snapshot.receivedAt >= 60_000L) }
                    }
                }
                sections(status, favorites).forEach { section ->
                    section.title?.let { title ->
                        item {
                            ListSubHeader {
                                Text(
                                    when (title) {
                                        SectionTitle.Attention -> stringResource(R.string.attention)
                                        SectionTitle.Favorites -> stringResource(R.string.favorites)
                                        SectionTitle.Others -> stringResource(R.string.others)
                                        is SectionTitle.Named -> title.name
                                    },
                                    maxLines = 1,
                                    overflow = TextOverflow.Ellipsis,
                                )
                            }
                        }
                    }
                    items(section.services, key = { it.id }) { ServiceRow(it, onShow) }
                }
                if (status.heartbeats.isNotEmpty()) {
                    item { ListSubHeader { Text(stringResource(R.string.heartbeats)) } }
                    items(status.heartbeats, key = { "heartbeat-${it.id}" }) { heartbeat ->
                        HeartbeatRow(heartbeat, status.services.find { it.id == heartbeat.serviceId }?.name)
                    }
                }
                if (status.heartbeatsTruncated) item { Note(stringResource(R.string.heartbeats_truncated)) }
            }
            item {
                Button(onClick = onRefresh, modifier = Modifier.fillMaxWidth()) {
                    Text(stringResource(R.string.refresh))
                }
            }
            item {
                if (hiddenByPhone) {
                    Note(stringResource(R.string.names_hidden_by_phone))
                } else {
                    FilledTonalButton(
                        onClick = { onHide(!hidden) },
                        modifier = Modifier.fillMaxWidth(),
                    ) {
                        Text(stringResource(if (hidden) R.string.show_names else R.string.hide_names))
                    }
                }
            }
            item {
                FilledTonalButton(
                    onClick = { if (confirming) onDisconnect() else confirming = true },
                    modifier = Modifier.fillMaxWidth(),
                ) {
                    Text(stringResource(if (confirming) R.string.forget_confirm else R.string.forget))
                }
            }
        }
    }
}

@Composable
private fun ServiceRow(service: Service, onShow: (Service) -> Unit) {
    val state = stateText(service)
    val offline = service.availability == Availability.UNAVAILABLE && !service.maintenance
    val slow = service.degraded && service.availability == Availability.AVAILABLE && !service.maintenance
    FilledTonalButton(
        onClick = { onShow(service) },
        modifier = Modifier.fillMaxWidth(),
        // Offline and degraded services stand out with warm tinted capsules.
        colors = when {
            offline -> ButtonDefaults.filledTonalButtonColors(containerColor = DownSoft, contentColor = Ink)
            slow -> ButtonDefaults.filledTonalButtonColors(containerColor = WarnSoft, contentColor = Ink)
            else -> ButtonDefaults.filledTonalButtonColors(containerColor = Card, contentColor = Ink)
        },
        icon = { StateLight(service) },
        secondaryLabel = { Text(state, color = service.color(), maxLines = 1, overflow = TextOverflow.Ellipsis) },
    ) {
        Text(
            service.name,
            maxLines = 2,
            overflow = TextOverflow.Ellipsis,
            fontFamily = BodyFont,
            fontWeight = FontWeight.Bold,
        )
    }
}

@Composable
private fun CapacityNote(entry: Capacity, cached: Boolean) {
    val metric = stringResource(when (entry.metric) {
        "cpu" -> R.string.capacity_cpu
        "memory" -> R.string.capacity_memory
        else -> R.string.capacity_disk
    })
    val state = stringResource(when {
        cached || entry.freshness == "stale" -> R.string.capacity_stale
        entry.freshness == "unavailable" -> R.string.capacity_unavailable
        entry.severity == "critical" -> R.string.capacity_critical
        entry.severity == "attention" -> R.string.capacity_attention
        entry.severity == "normal" -> R.string.capacity_normal
        else -> R.string.capacity_no_rule
    })
    val value = entry.percent?.let { java.text.NumberFormat.getPercentInstance().format(it / 100) } ?: "–"
    val last = entry.observedAt?.let { runCatching { java.time.Instant.parse(it).toEpochMilli() }.getOrNull() }
    val observed = if (last == null) "" else " · " + stringResource(R.string.capacity_observed, time(last))
    val maintenance = if (cached) "" else when (entry.maintenance) {
        "active" -> " · " + stringResource(R.string.capacity_maintenance)
        "missing" -> " · " + stringResource(R.string.capacity_maintenance_missing)
        else -> ""
    }
    val valueColor = when {
        entry.severity == "critical" -> Down
        entry.severity == "attention" -> Warn
        else -> Ember
    }
    Column(
        modifier = Modifier
            .fillMaxWidth()
            .background(Card, RoundedCornerShape(20.dp))
            .padding(horizontal = 14.dp, vertical = 10.dp),
        verticalArrangement = Arrangement.spacedBy(2.dp),
    ) {
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically,
        ) {
            Text(
                "${entry.name} · $metric",
                color = Ink,
                style = MaterialTheme.typography.labelMedium,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis,
                modifier = Modifier.weight(1f),
            )
            Text(
                value,
                color = valueColor,
                fontFamily = DisplayFont,
                fontWeight = FontWeight.Black,
                fontSize = 15.sp,
            )
        }
        Text(
            "$state$maintenance$observed",
            color = Muted,
            style = MaterialTheme.typography.bodySmall,
            maxLines = 2,
            overflow = TextOverflow.Ellipsis,
        )
    }
}

@Composable
private fun HeartbeatRow(heartbeat: Heartbeat, serviceName: String?) {
    val service = Service(heartbeat.id, heartbeat.name, heartbeat.availability, heartbeat.maintenance, null)
    Column(
        modifier = Modifier
            .fillMaxWidth()
            .background(Card, RoundedCornerShape(20.dp))
            .padding(horizontal = 14.dp, vertical = 10.dp),
        verticalArrangement = Arrangement.spacedBy(2.dp),
    ) {
        Row(
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(8.dp),
        ) {
            StateLight(service)
            Text(
                heartbeat.name,
                color = Ink,
                fontFamily = BodyFont,
                fontWeight = FontWeight.Bold,
                style = MaterialTheme.typography.bodyMedium,
                maxLines = 2,
                overflow = TextOverflow.Ellipsis,
            )
        }
        Text(stateText(service), color = service.color(), style = MaterialTheme.typography.labelSmall)
        if (serviceName != null) {
            Text(
                stringResource(R.string.heartbeat_service, serviceName),
                color = Muted,
                style = MaterialTheme.typography.bodySmall,
            )
        }
        if (heartbeat.manuallyResolved) {
            Text(
                stringResource(R.string.heartbeat_manual),
                color = Warn,
                style = MaterialTheme.typography.bodySmall,
            )
        }
    }
}
