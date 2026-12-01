package dev.homora.app.wear.ui

import androidx.compose.runtime.Composable
import androidx.compose.ui.graphics.Color
import androidx.wear.compose.material3.ColorScheme
import androidx.wear.compose.material3.MaterialTheme

/** The dark palette of DESIGN.md. */
val Ok = Color(0xFF54D08B)
val Down = Color(0xFFFF6159)
val Warn = Color(0xFFECCB52)
val Muted = Color(0xFFA49D96)
private val Ember = Color(0xFFF7A23F)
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

@Composable
fun HomoraTheme(content: @Composable () -> Unit) =
    MaterialTheme(colorScheme = HomoraColors, content = content)
