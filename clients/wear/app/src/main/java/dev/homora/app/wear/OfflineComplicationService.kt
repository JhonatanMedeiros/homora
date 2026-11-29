package dev.homora.app.wear

import android.app.PendingIntent
import android.content.Intent
import android.graphics.drawable.Icon
import androidx.wear.watchface.complications.data.ComplicationData
import androidx.wear.watchface.complications.data.ComplicationType
import androidx.wear.watchface.complications.data.MonochromaticImage
import androidx.wear.watchface.complications.data.PlainComplicationText
import androidx.wear.watchface.complications.data.RangedValueComplicationData
import androidx.wear.watchface.complications.data.ShortTextComplicationData
import androidx.wear.watchface.complications.datasource.ComplicationRequest
import androidx.wear.watchface.complications.datasource.SuspendingComplicationDataSourceService
import dev.homora.app.wear.data.Repository
import dev.homora.app.wear.data.Status
import dev.homora.app.wear.ui.MainActivity
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext

/** The number of services offline on the watch face; a dash when there is no current data. */
class OfflineComplicationService : SuspendingComplicationDataSourceService() {
    override fun getPreviewData(type: ComplicationType): ComplicationData? =
        data(type, Status(12, 11, 1, 0, emptyList()), tap = null)

    override suspend fun onComplicationRequest(request: ComplicationRequest): ComplicationData? {
        val snapshot = withContext(Dispatchers.IO) {
            Repository(this@OfflineComplicationService).refresh(maxAgeMs = 60_000)
        }
        val open = PendingIntent.getActivity(
            this,
            0,
            Intent(this, MainActivity::class.java),
            PendingIntent.FLAG_IMMUTABLE,
        )
        return data(request.complicationType, snapshot.current(System.currentTimeMillis()), open)
    }

    private fun data(type: ComplicationType, status: Status?, tap: PendingIntent?): ComplicationData? {
        fun text(value: String) = PlainComplicationText.Builder(value).build()
        val value = text(status?.offline?.toString() ?: "–")
        val label = text(getString(R.string.offline))
        val description = text(
            if (status == null) getString(R.string.tile_no_data)
            else getString(R.string.many_offline, status.offline),
        )
        val icon = MonochromaticImage.Builder(Icon.createWithResource(this, R.drawable.ic_house)).build()
        return when (type) {
            ComplicationType.SHORT_TEXT -> ShortTextComplicationData.Builder(value, description)
                .setTitle(label)
                .setMonochromaticImage(icon)
                .setTapAction(tap)
                .build()
            // The ring shows how much of the inventory is online.
            ComplicationType.RANGED_VALUE -> RangedValueComplicationData.Builder(
                value = status?.online?.toFloat() ?: 0f,
                min = 0f,
                max = maxOf(status?.total ?: 1, 1).toFloat(),
                contentDescription = description,
            )
                .setText(value)
                .setMonochromaticImage(icon)
                .setTapAction(tap)
                .build()
            else -> null
        }
    }
}
