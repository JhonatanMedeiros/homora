package dev.homora.app.wear.ui

import android.app.RemoteInput
import android.content.Intent
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.res.stringResource
import androidx.wear.compose.foundation.lazy.TransformingLazyColumn
import androidx.wear.compose.foundation.lazy.rememberTransformingLazyColumnState
import androidx.wear.compose.material3.Button
import androidx.wear.compose.material3.FilledTonalButton
import androidx.wear.compose.material3.ListHeader
import androidx.wear.compose.material3.ScreenScaffold
import androidx.wear.compose.material3.Text
import androidx.wear.input.RemoteInputIntentHelper
import dev.homora.app.wear.BuildConfig
import dev.homora.app.wear.R
import dev.homora.app.wear.data.Connection
import dev.homora.app.wear.data.isTokenShaped
import dev.homora.app.wear.data.normalizeServerUrl

/** Typing is the fallback; the phone app sends the same two values. */
@Composable
fun ConnectScreen(onConnect: (Connection) -> Unit) {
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
