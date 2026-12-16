package dev.homora.app.wear

import android.app.PendingIntent
import android.graphics.drawable.Icon
import android.text.format.DateUtils
import androidx.wear.watchface.complications.data.ComplicationData
import androidx.wear.watchface.complications.data.ComplicationType
import androidx.wear.watchface.complications.data.LongTextComplicationData
import androidx.wear.watchface.complications.data.MonochromaticImage
import androidx.wear.watchface.complications.data.PlainComplicationText
import androidx.wear.watchface.complications.data.RangedValueComplicationData
import androidx.wear.watchface.complications.data.ShortTextComplicationData
import androidx.wear.watchface.complications.datasource.ComplicationRequest
import androidx.wear.watchface.complications.datasource.SuspendingComplicationDataSourceService
import dev.homora.app.wear.data.Repository
import dev.homora.app.wear.data.Status
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext

/** What one request of the watch face has to say. */
data class Reading(
    val connected: Boolean,
    /** Null when there is nothing recent enough to present as the state now. */
    val current: Status?,
    /** The last answer of any age, for names only. */
    val known: Status?,
    /** Zero before the first answer. */
    val readAt: Long,
    val favorites: Set<Int>?,
    val discreet: Boolean,
    val pairing: String,
)

/**
 * One cached read behind every complication. Android decides when to ask, within the update period
 * of the manifest.
 */
abstract class StatusComplicationService : SuspendingComplicationDataSourceService() {
    override suspend fun onComplicationRequest(request: ComplicationRequest): ComplicationData? {
        val repository = Repository(this)
        val snapshot = withContext(Dispatchers.IO) {
            repository.refresh(maxAgeMs = 60_000, onRevoked = { updateSurfaces(this@StatusComplicationService) })
        }
        val reading = Reading(
            connected = repository.connection() != null,
            current = snapshot.current(System.currentTimeMillis()),
            known = snapshot.status,
            readAt = snapshot.receivedAt,
            favorites = repository.favorites(),
            discreet = repository.discreet(),
            pairing = repository.pairing(),
        )
        return data(request.complicationType, reading, request.complicationInstanceId)
    }

    /** [slot] identifies this place on the watch face. */
    protected abstract fun data(type: ComplicationType, reading: Reading, slot: Int): ComplicationData?

    protected fun time(millis: Long): String =
        DateUtils.formatDateTime(this, millis, DateUtils.FORMAT_SHOW_TIME)

    /** The app name, with when the data was read where there is room for it. */
    protected fun heading(reading: Reading): String =
        if (reading.current == null) getString(R.string.app_name)
        else getString(R.string.heading_at, time(reading.readAt))

    /** Why there is no number. Old data is told apart from an outage. */
    protected fun missing(reading: Reading): String = when {
        !reading.connected -> getString(R.string.tile_connect)
        reading.readAt > 0 -> getString(R.string.no_data_since, time(reading.readAt))
        else -> getString(R.string.tile_no_data)
    }

    private fun text(value: String) = PlainComplicationText.Builder(value).build()

    private fun icon() =
        MonochromaticImage.Builder(Icon.createWithResource(this, R.drawable.ic_house)).build()

    protected fun short(value: String, title: String, description: String, tap: PendingIntent?) =
        ShortTextComplicationData.Builder(text(value), text(description))
            .setTitle(text(title))
            .setMonochromaticImage(icon())
            .setTapAction(tap)
            .build()

    protected fun long(value: String, title: String, description: String, tap: PendingIntent?) =
        LongTextComplicationData.Builder(text(value), text(description))
            .setTitle(text(title))
            .setMonochromaticImage(icon())
            .setTapAction(tap)
            .build()

    /** A ring showing how much of the inventory is online. */
    protected fun ring(value: String, status: Status?, description: String, tap: PendingIntent?) =
        RangedValueComplicationData.Builder(
            value = status?.online?.toFloat() ?: 0f,
            min = 0f,
            max = maxOf(status?.total ?: 1, 1).toFloat(),
            contentDescription = text(description),
        )
            .setText(text(value))
            .setMonochromaticImage(icon())
            .setTapAction(tap)
            .build()
}
