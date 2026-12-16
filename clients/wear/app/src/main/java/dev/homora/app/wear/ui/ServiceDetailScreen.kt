package dev.homora.app.wear.ui

import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.res.stringResource
import androidx.wear.compose.foundation.lazy.TransformingLazyColumn
import androidx.wear.compose.foundation.lazy.rememberTransformingLazyColumnState
import androidx.wear.compose.material3.Button
import androidx.wear.compose.material3.FilledTonalButton
import androidx.wear.compose.material3.ListHeader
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
            item { ListHeader { Text(service.name) } }
            item { Note(stateText(service), if (service.maintenance) Warn else service.color()) }
            notes.forEach { (text, color) -> item { Note(text, color) } }
            service.latencyMs?.let { item { Note(stringResource(R.string.latency, it)) } }
            uptime?.let { value ->
                item {
                    val percent = NumberFormat.getPercentInstance().apply { maximumFractionDigits = 2 }
                    Note(stringResource(R.string.available_day, percent.format(value / 100)))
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
