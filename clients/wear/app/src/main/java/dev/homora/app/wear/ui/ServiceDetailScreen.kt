package dev.homora.app.wear.ui

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.wear.compose.foundation.lazy.TransformingLazyColumn
import androidx.wear.compose.foundation.lazy.rememberTransformingLazyColumnState
import androidx.wear.compose.material3.Button
import androidx.wear.compose.material3.FilledTonalButton
import androidx.wear.compose.material3.ListHeader
import androidx.wear.compose.material3.MaterialTheme
import androidx.wear.compose.material3.ScreenScaffold
import androidx.wear.compose.material3.Text
import dev.homora.app.wear.R
import dev.homora.app.wear.data.DETAIL_FEATURE
import dev.homora.app.wear.data.Repository
import dev.homora.app.wear.data.Snapshot
import dev.homora.app.wear.data.fetchDayDetail
import dev.homora.app.wear.openOnPhone
import java.text.NumberFormat
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext

@Composable
fun ServiceDetailScreen(
    id: Int,
    snapshot: Snapshot,
    favorite: Boolean,
    onToggleFavorite: () -> Unit,
) {
    val context = LocalContext.current
    val list = rememberTransformingLazyColumnState()
    val service = snapshot.status?.services?.firstOrNull { it.id == id }
    val readsDetail = snapshot.status?.features?.contains(DETAIL_FEATURE) == true
    var uptime by remember(id) { mutableStateOf<Double?>(null) }
    var phoneAnswer by remember(id) { mutableIntStateOf(0) }
    val notes = failureNotes(snapshot)

    // Asked again with every new answer, so that the figure is never older than the state above it.
    LaunchedEffect(id, readsDetail, snapshot.receivedAt) {
        uptime = if (!readsDetail) null else withContext(Dispatchers.IO) {
            Repository(context).connection()?.let { fetchDayDetail(it, id) }?.uptimePct
        }
    }

    ScreenScaffold(scrollState = list) { padding ->
        TransformingLazyColumn(state = list, contentPadding = padding) {
            if (service == null) {
                item { Note(stringResource(R.string.service_gone)) }
                notes.forEach { (text, color) -> item { Note(text, color) } }
                return@TransformingLazyColumn
            }
            item { ListHeader { Text(service.name, maxLines = 2, overflow = TextOverflow.Ellipsis) } }
            item {
                Box(Modifier.fillMaxWidth(), contentAlignment = Alignment.Center) {
                    Row(
                        modifier = Modifier
                            .background(service.softBackground(), RoundedCornerShape(999.dp))
                            .padding(horizontal = 10.dp, vertical = 5.dp),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(6.dp),
                    ) {
                        StateLight(service)
                        Text(
                            stateText(service),
                            color = service.color(),
                            style = MaterialTheme.typography.labelMedium,
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis,
                        )
                    }
                }
            }
            notes.forEach { (text, color) -> item { Note(text, color) } }
            if (uptime != null || service.latencyMs != null) {
                item {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.spacedBy(6.dp),
                    ) {
                        uptime?.let { value ->
                            val percent = NumberFormat.getPercentInstance().apply { maximumFractionDigits = 1 }
                            MetricPill(
                                label = stringResource(R.string.metric_day),
                                value = percent.format(value / 100),
                                modifier = Modifier.weight(1f),
                            )
                        }
                        service.latencyMs?.let { ms ->
                            MetricPill(
                                label = stringResource(R.string.metric_latency),
                                value = stringResource(R.string.latency, ms),
                                modifier = Modifier.weight(1f),
                            )
                        }
                    }
                }
            }
            item {
                Button(
                    onClick = {
                        phoneAnswer = R.string.phone_asking
                        openOnPhone(context, id, Repository(context).phonePairing()) { sent ->
                            phoneAnswer = if (sent) R.string.phone_sent else R.string.phone_failed
                        }
                    },
                    modifier = Modifier.fillMaxWidth(),
                ) { Text(stringResource(R.string.open_on_phone)) }
            }
            if (phoneAnswer != 0) item { Note(stringResource(phoneAnswer)) }
            item {
                FilledTonalButton(onClick = onToggleFavorite, modifier = Modifier.fillMaxWidth()) {
                    Text(stringResource(if (favorite) R.string.favorite_remove else R.string.favorite_add))
                }
            }
        }
    }
}

@Composable
private fun MetricPill(label: String, value: String, modifier: Modifier = Modifier) {
    Column(
        modifier = modifier
            .background(Card, RoundedCornerShape(18.dp))
            .padding(horizontal = 8.dp, vertical = 9.dp),
        horizontalAlignment = Alignment.CenterHorizontally,
        verticalArrangement = Arrangement.spacedBy(2.dp),
    ) {
        Text(
            label.uppercase(),
            color = Muted,
            fontSize = 9.sp,
            fontFamily = BodyFont,
            fontWeight = FontWeight.Bold,
            letterSpacing = 0.6.sp,
            maxLines = 1,
        )
        Text(
            value,
            color = Ink,
            fontFamily = DisplayFont,
            fontWeight = FontWeight.Black,
            fontSize = 15.sp,
            maxLines = 1,
            overflow = TextOverflow.Ellipsis,
        )
    }
}
