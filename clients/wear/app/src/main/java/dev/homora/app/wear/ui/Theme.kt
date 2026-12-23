package dev.homora.app.wear.ui

import androidx.compose.runtime.Composable
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.Font
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.wear.compose.material3.ColorScheme
import androidx.wear.compose.material3.MaterialTheme
import androidx.wear.compose.material3.Typography
import dev.homora.app.wear.R

/** Warm tactile dark palette aligned with the mobile Lamplight Tátil tokens. */
val Ok = Color(0xFF5DD68F)
val OkSoft = Color(0xFF173221)
val Down = Color(0xFFFF6B68)
val DownSoft = Color(0xFF441C1B)
val Warn = Color(0xFFF3CD52)
val WarnSoft = Color(0xFF3B2D08)
val Muted = Color(0xFFA39990)
val Ember = Color(0xFFFEAB4D)
val OnEmber = Color(0xFF241409)
val EmberSoft = Color(0xFF422812)
val Background = Color(0xFF0D0B0A)
val Card = Color(0xFF211C18)
val CardSoft = Color(0xFF2B231F)
val Ink = Color(0xFFF5F0EA)

val DisplayFont = FontFamily(
    Font(R.font.nunito_bold, FontWeight.Bold),
    Font(R.font.nunito_extra_bold, FontWeight.ExtraBold),
    Font(R.font.nunito_black, FontWeight.Black),
)

val BodyFont = FontFamily(
    Font(R.font.plus_jakarta_sans_regular, FontWeight.Normal),
    Font(R.font.plus_jakarta_sans_medium, FontWeight.Medium),
    Font(R.font.plus_jakarta_sans_semi_bold, FontWeight.SemiBold),
    Font(R.font.plus_jakarta_sans_bold, FontWeight.Bold),
)

val MonoFont = FontFamily(
    Font(R.font.jet_brains_mono_medium, FontWeight.Medium),
    Font(R.font.jet_brains_mono_semi_bold, FontWeight.SemiBold),
)

private val HomoraColors = ColorScheme(
    primary = Ember,
    onPrimary = OnEmber,
    background = Background,
    onBackground = Ink,
    surfaceContainerLow = Card,
    surfaceContainer = Card,
    surfaceContainerHigh = CardSoft,
    onSurface = Ink,
    onSurfaceVariant = Muted,
    error = Down,
)

private val BaseTypography = Typography()

private val HomoraTypography = Typography(
    displayLarge = BaseTypography.displayLarge.copy(fontFamily = DisplayFont, fontWeight = FontWeight.Black),
    displayMedium = BaseTypography.displayMedium.copy(fontFamily = DisplayFont, fontWeight = FontWeight.Black),
    displaySmall = BaseTypography.displaySmall.copy(fontFamily = DisplayFont, fontWeight = FontWeight.Black),
    titleLarge = BaseTypography.titleLarge.copy(fontFamily = DisplayFont, fontWeight = FontWeight.ExtraBold),
    titleMedium = BaseTypography.titleMedium.copy(fontFamily = DisplayFont, fontWeight = FontWeight.ExtraBold),
    titleSmall = BaseTypography.titleSmall.copy(fontFamily = DisplayFont, fontWeight = FontWeight.Bold),
    bodyLarge = BaseTypography.bodyLarge.copy(fontFamily = BodyFont, fontWeight = FontWeight.Medium),
    bodyMedium = BaseTypography.bodyMedium.copy(fontFamily = BodyFont, fontWeight = FontWeight.Medium),
    bodySmall = BaseTypography.bodySmall.copy(fontFamily = BodyFont, fontWeight = FontWeight.Medium),
    labelLarge = BaseTypography.labelLarge.copy(fontFamily = DisplayFont, fontWeight = FontWeight.ExtraBold),
    labelMedium = BaseTypography.labelMedium.copy(fontFamily = BodyFont, fontWeight = FontWeight.SemiBold),
    labelSmall = BaseTypography.labelSmall.copy(fontFamily = BodyFont, fontWeight = FontWeight.SemiBold),
)

@Composable
fun HomoraTheme(content: @Composable () -> Unit) =
    MaterialTheme(
        colorScheme = HomoraColors,
        typography = HomoraTypography,
        content = content,
    )
