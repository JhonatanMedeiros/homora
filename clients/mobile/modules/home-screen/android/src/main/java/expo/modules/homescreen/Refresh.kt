package expo.modules.homescreen

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.os.Build
import android.util.Log
import androidx.work.CoroutineWorker
import androidx.work.ExistingWorkPolicy
import androidx.work.OneTimeWorkRequestBuilder
import androidx.work.OutOfQuotaPolicy
import androidx.work.WorkManager
import androidx.work.WorkerParameters
import expo.modules.backgroundtask.BackgroundTaskConsumer
import expo.modules.interfaces.taskManager.TaskServiceProviderHelper
import kotlin.coroutines.resume
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.suspendCancellableCoroutine
import kotlinx.coroutines.withContext
import kotlinx.coroutines.withTimeoutOrNull

private const val WORK = "homora-widget-tap-refresh"
private const val TIMEOUT_MS = 45_000L

/** Reads the server again without opening the app. */
fun requestRefresh(context: Context) {
    val store = HomeStore(context)
    store.refreshingSince = System.currentTimeMillis()
    Widgets.drawAll(context)
    val request = OneTimeWorkRequestBuilder<RefreshWorker>().apply {
        // Before Android 12 an expedited request needs a foreground service and its notification.
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S)
            setExpedited(OutOfQuotaPolicy.RUN_AS_NON_EXPEDITED_WORK_REQUEST)
    }.build()
    // Repeated taps join the request on its way.
    WorkManager.getInstance(context).enqueueUniqueWork(WORK, ExistingWorkPolicy.KEEP, request)
}

/**
 * Runs the background task the app registers, so that there is one way to read the server: the
 * JavaScript one, which also keeps the answer and coalesces concurrent reads.
 */
class RefreshWorker(context: Context, parameters: WorkerParameters) : CoroutineWorker(context, parameters) {
    override suspend fun doWork(): Result {
        try {
            withTimeoutOrNull(TIMEOUT_MS) { runBackgroundTask() }
        } catch (error: Exception) {
            Log.w("HomoraRefresh", "Could not refresh the widgets", error)
        } finally {
            HomeStore(applicationContext).refreshingSince = 0
            Widgets.drawAll(applicationContext)
        }
        return Result.success()
    }

    private suspend fun runBackgroundTask() = withContext(Dispatchers.Main) {
        val service = TaskServiceProviderHelper.getTaskServiceImpl(applicationContext) ?: return@withContext
        val consumer = service.getTaskConsumers(applicationContext.packageName)
            .filterIsInstance<BackgroundTaskConsumer>()
            .firstOrNull() ?: return@withContext
        suspendCancellableCoroutine { continuation ->
            consumer.executeTask { if (continuation.isActive) continuation.resume(Unit) }
        }
    }
}

/** Taps on the refresh button, and an update of the app. Only this app and Android reach it. */
class WidgetActionReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        when (intent.action) {
            REFRESH -> requestRefresh(context)
            Intent.ACTION_MY_PACKAGE_REPLACED -> {
                // What earlier versions drew was kept with the names of the services.
                context.deleteSharedPreferences("expo.modules.widgets")
                ShortcutPublisher.apply(context, again = true)
                requestRefresh(context)
            }
        }
    }

    companion object {
        const val REFRESH = "dev.homora.app.action.REFRESH_WIDGETS"
    }
}
