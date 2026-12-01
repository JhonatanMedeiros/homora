package dev.homora.app.wear

import android.app.PendingIntent
import android.content.Intent
import android.graphics.drawable.Icon
import androidx.wear.watchface.complications.data.ComplicationData
import androidx.wear.watchface.complications.data.ComplicationType
import androidx.wear.watchface.complications.data.LongTextComplicationData
import androidx.wear.watchface.complications.data.MonochromaticImage
import androidx.wear.watchface.complications.data.PlainComplicationText
import androidx.wear.watchface.complications.data.RangedValueComplicationData
import androidx.wear.watchface.complications.data.ShortTextComplicationData
import androidx.wear.watchface.complications.datasource.ComplicationRequest
import androidx.wear.watchface.complications.datasource.SuspendingComplicationDataSourceService
import dev.homora.app.wear.data.Availability
import dev.homora.app.wear.data.Repository
import dev.homora.app.wear.data.Service
import dev.homora.app.wear.data.Status
import dev.homora.app.wear.data.favoriteIds
import dev.homora.app.wear.data.mainProblem
import dev.homora.app.wear.ui.MainActivity
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext

/**
 * The services offline on the watch face, naming the main problem where the shape has room; a dash
 * when there is no current data.
 */
class OfflineComplicationService : SuspendingComplicationDataSourceService() {
    override fun getPreviewData(type: ComplicationType): ComplicationData? {
        val sample = Service(1, "NAS", Availability.UNAVAILABLE, maintenance = false, downSince = null)
        return data(type, Status(12, 11, 1, 0, listOf(sample)), emptySet(), tap = null)
    }

    override suspend fun onComplicationRequest(request: ComplicationRequest): ComplicationData? {
        val repository = Repository(this)
        val snapshot = withContext(Dispatchers.IO) { repository.refresh(maxAgeMs = 60_000) }
        val open = PendingIntent.getActivity(
            this,
            0,
            Intent(this, MainActivity::class.java),
            PendingIntent.FLAG_IMMUTABLE,
        )
        val status = snapshot.current(System.currentTimeMillis())
        return data(request.complicationType, status, repository.favorites(), open)
    }

    private fun data(
        type: ComplicationType,
        status: Status?,
        chosen: Set<Int>?,
        tap: PendingIntent?,
    ): ComplicationData? {
        fun text(value: String) = PlainComplicationText.Builder(value).build()
        val value = text(status?.offline?.toString() ?: "–")
        val problem = status?.let { mainProblem(it, favoriteIds(it.services, chosen)) }
        val sentence = when {
            status == null -> getString(R.string.tile_no_data)
            problem != null -> problemText(problem)
            else -> quietText(status)
        }
        val description = text(sentence)
        val icon = MonochromaticImage.Builder(Icon.createWithResource(this, R.drawable.ic_house)).build()
        return when (type) {
            // The watch face cuts a long name; the number stays whole.
            ComplicationType.SHORT_TEXT -> ShortTextComplicationData.Builder(value, description)
                .setTitle(
                    text(
                        problem?.takeIf { it.availability == Availability.UNAVAILABLE }?.name
                            ?: getString(R.string.offline),
                    ),
                )
                .setMonochromaticImage(icon)
                .setTapAction(tap)
                .build()
            ComplicationType.LONG_TEXT -> LongTextComplicationData.Builder(description, description)
                .setTitle(text(getString(R.string.app_name)))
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
