package com.mx7.remaxai.ui.theme

import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Typography
import androidx.compose.material3.darkColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.sp

val Obsidian = Color(0xFF070908)
val SidebarDark = Color(0xFF0B0E0C)
val Charcoal = Color(0xFF111513)
val SurfaceDark = Color(0xFF161C19)
val SurfaceRaised = Color(0xFF1C2420)
val UserBubbleBg = Color(0xFF15201A)
val NeonGreen = Color(0xFF22E56B)
val NeonGreenBright = Color(0xFF53F490)
val NeonGreenSoft = Color(0x1F22E56B)
val InkLight = Color(0xFFF3F7F5)
val InkBody = Color(0xFFDDE6E1)
val InkMuted = Color(0xFF9AA8A1)
val InkSubtle = Color(0xFF6B7972)
val Hairline = Color(0x14FFFFFF)
val HairlineStrong = Color(0x26FFFFFF)
val ErrorBg = Color(0x18EF4444)
val ErrorBorder = Color(0x4AEF4444)
val ErrorText = Color(0xFFFECACA)
val WarningBg = Color(0x1AF59E0B)
val WarningBorder = Color(0x4DF59E0B)
val WarningText = Color(0xFFFDE68A)

private val RemaxDarkColorScheme = darkColorScheme(
    primary = NeonGreen,
    onPrimary = Color(0xFF051109),
    secondary = NeonGreenBright,
    onSecondary = Color(0xFF051109),
    background = Obsidian,
    onBackground = InkLight,
    surface = Charcoal,
    onSurface = InkLight,
    surfaceVariant = SurfaceDark,
    onSurfaceVariant = InkMuted,
    outline = Hairline,
    outlineVariant = HairlineStrong,
    error = Color(0xFFF87171),
    onError = Color(0xFF2A0909)
)

private val RemaxTypography = Typography(
    headlineLarge = TextStyle(
        fontFamily = FontFamily.SansSerif,
        fontWeight = FontWeight.Bold,
        fontSize = 28.sp,
        lineHeight = 35.sp,
        letterSpacing = (-0.7).sp,
        color = InkLight
    ),
    headlineSmall = TextStyle(
        fontFamily = FontFamily.SansSerif,
        fontWeight = FontWeight.Bold,
        fontSize = 23.sp,
        lineHeight = 29.sp,
        letterSpacing = (-0.4).sp,
        color = InkLight
    ),
    titleLarge = TextStyle(
        fontFamily = FontFamily.SansSerif,
        fontWeight = FontWeight.SemiBold,
        fontSize = 19.sp,
        lineHeight = 25.sp,
        letterSpacing = (-0.2).sp,
        color = InkLight
    ),
    titleMedium = TextStyle(
        fontFamily = FontFamily.SansSerif,
        fontWeight = FontWeight.SemiBold,
        fontSize = 15.5.sp,
        lineHeight = 21.sp,
        color = InkLight
    ),
    bodyLarge = TextStyle(
        fontFamily = FontFamily.SansSerif,
        fontWeight = FontWeight.Normal,
        fontSize = 15.sp,
        lineHeight = 24.sp,
        color = InkBody
    ),
    bodyMedium = TextStyle(
        fontFamily = FontFamily.SansSerif,
        fontWeight = FontWeight.Normal,
        fontSize = 13.5.sp,
        lineHeight = 20.sp,
        color = InkMuted
    ),
    bodySmall = TextStyle(
        fontFamily = FontFamily.SansSerif,
        fontWeight = FontWeight.Normal,
        fontSize = 12.sp,
        lineHeight = 16.sp,
        color = InkSubtle
    ),
    labelLarge = TextStyle(
        fontFamily = FontFamily.SansSerif,
        fontWeight = FontWeight.SemiBold,
        fontSize = 14.sp,
        lineHeight = 18.sp
    ),
    labelMedium = TextStyle(
        fontFamily = FontFamily.SansSerif,
        fontWeight = FontWeight.Medium,
        fontSize = 12.sp,
        lineHeight = 16.sp,
        letterSpacing = 0.2.sp
    )
)

@Composable
fun REMAXaiTheme(content: @Composable () -> Unit) {
    MaterialTheme(
        colorScheme = RemaxDarkColorScheme,
        typography = RemaxTypography,
        content = content
    )
}
