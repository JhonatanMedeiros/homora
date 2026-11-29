package dev.homora.app.wear.ui

import android.app.RemoteInput
import android.content.Intent
import android.text.format.DateUtils
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.compose.LocalLifecycleOwner
import androidx.lifecycle.repeatOnLifecycle
import androidx.wear.compose.foundation.lazy.TransformingLazyColumn
import androidx.wear.compose.foundation.lazy.items
import androidx.wear.compose.foundation.lazy.rememberTransformingLazyColumnState
import androidx.wear.compose.material3.AppScaffold
import androidx.wear.compose.material3.Button
import androidx.wear.compose.material3.ColorScheme
import androidx.wear.compose.material3.FilledTonalButton
import androidx.wear.compose.material3.ListHeader
import androidx.wear.compose.material3.MaterialTheme
import androidx.wear.compose.material3.ScreenScaffold
import androidx.wear.compose.material3.Text
import androidx.wear.input.RemoteInputIntentHelper
import com.google.android.gms.wearable.Wearable
import dev.homora.app.wear.BuildConfig
import dev.homora.app.wear.R
import dev.homora.app.wear.applyPhoneConnection
import dev.homora.app.wear.data.Availability
import dev.homora.app.wear.data.Connection
import dev.homora.app.wear.data.Failure
import dev.homora.app.wear.data.Repository
import dev.homora.app.wear.data.Service
import dev.homora.app.wear.data.isTokenShaped
import dev.homora.app.wear.data.normalizeServerUrl
import dev.homora.app.wear.updateSurfaces
import java.time.Instant
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.delay
import kotlinx.coroutines.withContext

/** The dark palette of DESIGN.md. */
private val Ember = Color(0xFFF7A23F)
private val Ok = Color(0xFF54D08B)
private val Down = Color(0xFFFF6159)
private val Muted = Color(0xFFA49D96)
private val Card = Color(0xFF181614)
private val Raised = Color(0xFF2D2A27)
private val Ink = Color(0xFFF0EDE8)

private val HomoraColors = ColorScheme(
    primary = Ember,
    onPrimary = Color(0xFF221408),
    surfaceContainerLow = Card,
    surfaceContainer = Raised,
    surfaceContainerHigh = Raised,
    onSurface = Ink,
    onSurfaceVariant = Muted,
    error = Down,
)
private const val POLL_MS = 30_000L

@Composable
fun HomoraApp() {
    val context = LocalContext.current
    val repository = remember { Repository(context) }
    // Changes whenever the connection changes, so that everything is read again.
    var version by remember { mutableIntStateOf(0) }
    var connected by remember { mutableStateOf(repository.connection() != null) }
    var snapshot by remember { mutableStateOf(repository.snapshot()) }
    var requested by remember { mutableIntStateOf(0) }
    val lifecycle = LocalLifecycleOwner.current.lifecycle

    fun changed() {
        connected = repository.connection() != null
        snapshot = repository.snapshot()
        version++
        updateSurfaces(context)
    }

    // Polls only while the app is on screen.
    androidx.compose.runtime.LaunchedEffect(version, requested, lifecycle) {
        lifecycle.repeatOnLifecycle(Lifecycle.State.STARTED) {
            // The connection may have been sent before this app was installed.
            Wearable.getDataClient(context).dataItems.addOnSuccessListener { items ->
                var applied = false
                items.forEach { if (applyPhoneConnection(context, it)) applied = true }
                items.release()
                if (applied) changed()
            }
            while (true) {
                connected = repository.connection() != null
                snapshot = withContext(Dispatchers.IO) { repository.refresh() }
                updateSurfaces(context)
                delay(POLL_MS)
            }
        }
    }

    MaterialTheme(colorScheme = HomoraColors) {
        AppScaffold {
            if (!connected) {
                ConnectScreen(onConnect = {
                    repository.connect(it)
                    changed()
                })
            } else {
                val list = rememberTransformingLazyColumnState()
                var confirming by remember { mutableStateOf(false) }
                ScreenScaffold(scrollState = list) { padding ->
                    // Scrolls with the rotating bezel as well as by touch.
                    TransformingLazyColumn(state = list, contentPadding = padding) {
                        item { ListHeader { Text(stringResource(R.string.services)) } }
                        val status = snapshot.status
                        snapshot.failure?.let { failure ->
                            item { Note(stringResource(failure.message()), Down) }
                            if (status != null) {
                                item {
                                    Note(stringResource(R.string.stale, time(snapshot.receivedAt)), Muted)
                                }
                            }
                        }
                        if (status == null) {
                            if (snapshot.failure == null) {
                                item { Note(stringResource(R.string.loading), Muted) }
                            }
                        } else {
                            item {
                                Note(
                                    if (status.total == 0) stringResource(R.string.no_services)
                                    else stringResource(R.string.summary_online, status.online, status.total),
                                    Muted,
                                )
                            }
                            items(status.services, key = { it.id }) { ServiceRow(it) }
                        }
                        item {
                            Button(onClick = { requested++ }, modifier = Modifier.fillMaxWidth()) {
                                Text(stringResource(R.string.refresh))
                            }
                        }
                        item {
                            FilledTonalButton(
                                onClick = {
                                    if (confirming) {
                                        repository.disconnect()
                                        confirming = false
                                        changed()
                                    } else {
                                        confirming = true
                                    }
                                },
                                modifier = Modifier.fillMaxWidth(),
                            ) {
                                Text(
                                    stringResource(
                                        if (confirming) R.string.forget_confirm else R.string.forget,
                                    ),
                                )
                            }
                        }
                    }
                }
            }
        }
    }
}

private fun Failure.message() = when (this) {
    Failure.UNAUTHORIZED -> R.string.failure_unauthorized
    Failure.UNREACHABLE -> R.string.failure_unreachable
    Failure.INVALID_ANSWER -> R.string.failure_invalid
    Failure.RATE_LIMITED -> R.string.failure_rate
}

@Composable
private fun time(millis: Long): String =
    DateUtils.formatDateTime(LocalContext.current, millis, DateUtils.FORMAT_SHOW_TIME)

@Composable
private fun Note(text: String, color: Color) =
    Text(
        text,
        color = color,
        textAlign = TextAlign.Center,
        style = MaterialTheme.typography.bodySmall,
        modifier = Modifier.fillMaxWidth(),
    )

/** The light is never alone: the state is also written. */
@Composable
private fun ServiceRow(service: Service) {
    val color = when (service.availability) {
        Availability.AVAILABLE -> Ok
        Availability.UNAVAILABLE -> Down
        Availability.UNKNOWN -> Muted
    }
    val since = service.downSince?.let { runCatching { Instant.parse(it).toEpochMilli() }.getOrNull() }
    val state = when {
        service.maintenance -> stringResource(R.string.maintenance)
        service.availability == Availability.AVAILABLE -> stringResource(R.string.online)
        service.availability == Availability.UNKNOWN -> stringResource(R.string.unknown)
        since != null -> stringResource(R.string.offline_since, time(since))
        else -> stringResource(R.string.offline)
    }
    FilledTonalButton(
        onClick = {},
        modifier = Modifier.fillMaxWidth(),
        icon = {
            val shape = RoundedCornerShape(3.dp)
            Box(
                Modifier.size(12.dp).then(
                    if (service.availability == Availability.UNKNOWN) Modifier.border(1.5.dp, color, shape)
                    else Modifier.background(color, shape),
                ),
            )
        },
        secondaryLabel = { Text(state, color = color) },
    ) {
        Text(service.name, maxLines = 2, overflow = TextOverflow.Ellipsis)
    }
}

/** Typing is the fallback; the phone app sends the same two values. */
@Composable
private fun ConnectScreen(onConnect: (Connection) -> Unit) {
    var server by rememberSaveable { mutableStateOf("") }
    var token by rememberSaveable { mutableStateOf("") }
    var error by rememberSaveable { mutableIntStateOf(0) }
    val list = rememberTransformingLazyColumnState()

    @Composable
    fun input(label: String, onValue: (String) -> Unit): () -> Unit {
        val launcher = rememberLauncherForActivityResult(
            ActivityResultContracts.StartActivityForResult(),
        ) { result ->
            result.data
                ?.let { RemoteInput.getResultsFromIntent(it)?.getCharSequence("value") }
                ?.let { onValue(it.toString().trim()) }
        }
        return {
            val intent: Intent = RemoteInputIntentHelper.createActionRemoteInputIntent()
            RemoteInputIntentHelper.putRemoteInputsExtra(
                intent,
                listOf(RemoteInput.Builder("value").setLabel(label).build()),
            )
            launcher.launch(intent)
        }
    }

    val editServer = input(stringResource(R.string.server)) { server = it }
    val editToken = input(stringResource(R.string.token)) { token = it }

    ScreenScaffold(scrollState = list) { padding ->
        TransformingLazyColumn(state = list, contentPadding = padding) {
            item { ListHeader { Text(stringResource(R.string.connect_title)) } }
            item { Note(stringResource(R.string.connect_hint), Muted) }
            item {
                FilledTonalButton(
                    onClick = editServer,
                    modifier = Modifier.fillMaxWidth(),
                    secondaryLabel = if (server.isEmpty()) null else ({ Text(server, maxLines = 1) }),
                ) { Text(stringResource(R.string.server)) }
            }
            item {
                FilledTonalButton(
                    onClick = editToken,
                    modifier = Modifier.fillMaxWidth(),
                    secondaryLabel = if (token.isEmpty()) null else ({ Text("••••••") }),
                ) { Text(stringResource(R.string.token)) }
            }
            if (error != 0) item { Note(stringResource(error), Down) }
            item {
                Button(
                    onClick = {
                        val url = normalizeServerUrl(server, BuildConfig.DEBUG)
                        error = when {
                            url == null -> R.string.invalid_server
                            !isTokenShaped(token) -> R.string.invalid_token
                            else -> 0
                        }
                        if (url != null && error == 0) onConnect(Connection(url, token))
                    },
                    modifier = Modifier.fillMaxWidth(),
                ) { Text(stringResource(R.string.save)) }
            }
        }
    }
}
