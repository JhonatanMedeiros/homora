package dev.homora.app.wear

import android.content.Context
import androidx.wear.protolayout.ActionBuilders
import androidx.wear.protolayout.ColorBuilders.argb
import androidx.wear.protolayout.DimensionBuilders.dp
import androidx.wear.protolayout.DimensionBuilders.sp
import androidx.wear.protolayout.LayoutElementBuilders
import androidx.wear.protolayout.ModifiersBuilders
import dev.homora.app.wear.ui.EXTRA_NETWORK
import dev.homora.app.wear.ui.MainActivity

/** What the tiles are drawn with. */

const val OK = 0xFF5DD68F.toInt()
const val OK_SOFT = 0xFF173221.toInt()
const val DOWN = 0xFFFF6B68.toInt()
const val DOWN_SOFT = 0xFF441C1B.toInt()
const val INK = 0xFFF5F0EA.toInt()
const val MUTED = 0xFFA39990.toInt()
const val WARN = 0xFFF3CD52.toInt()
const val WARN_SOFT = 0xFF3B2D08.toInt()
const val CARD = 0xFF211C18.toInt()

/**
 * A tap anywhere on a tile opens the app, on the network summary when [network] is set and on the
 * list otherwise. Both say which, so that an app already open moves there.
 */
fun Context.openTile(network: Boolean = false): ModifiersBuilders.Clickable {
    val activity = ActionBuilders.AndroidActivity.Builder()
        .setPackageName(packageName)
        .setClassName(MainActivity::class.java.name)
    activity.addKeyToExtraMapping(EXTRA_NETWORK, ActionBuilders.booleanExtra(network))
    return ModifiersBuilders.Clickable.Builder()
        .setId("open")
        .setOnClick(ActionBuilders.LaunchAction.Builder().setAndroidActivity(activity.build()).build())
        .build()
}

fun pill(value: String, color: Int, background: Int) =
    LayoutElementBuilders.Box.Builder()
        .setModifiers(
            ModifiersBuilders.Modifiers.Builder()
                .setPadding(
                    ModifiersBuilders.Padding.Builder()
                        .setStart(dp(12f))
                        .setEnd(dp(12f))
                        .setTop(dp(4f))
                        .setBottom(dp(4f))
                        .build(),
                )
                .setBackground(
                    ModifiersBuilders.Background.Builder()
                        .setColor(argb(background))
                        .setCorner(ModifiersBuilders.Corner.Builder().setRadius(dp(999f)).build())
                        .build(),
                )
                .build(),
        )
        .addContent(
            LayoutElementBuilders.Text.Builder()
                .setText(value)
                .setMaxLines(1)
                .setOverflow(LayoutElementBuilders.TEXT_OVERFLOW_ELLIPSIZE)
                .setFontStyle(
                    LayoutElementBuilders.FontStyle.Builder()
                        .setSize(sp(13f))
                        .setWeight(LayoutElementBuilders.FONT_WEIGHT_BOLD)
                        .setColor(argb(color))
                        .build(),
                )
                .build(),
        )
        .build()

fun text(value: String, size: Float, color: Int) =
    LayoutElementBuilders.Text.Builder()
        .setText(value)
        .setMaxLines(1)
        .setOverflow(LayoutElementBuilders.TEXT_OVERFLOW_ELLIPSIZE)
        .setFontStyle(
            LayoutElementBuilders.FontStyle.Builder()
                .setSize(sp(size))
                .setColor(argb(color))
                .build(),
        )
        .setModifiers(
            ModifiersBuilders.Modifiers.Builder()
                .setPadding(
                    ModifiersBuilders.Padding.Builder().setStart(dp(24f)).setEnd(dp(24f)).build(),
                )
                .build(),
        )
        .build()
