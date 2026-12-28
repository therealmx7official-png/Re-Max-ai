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

val Obsidian = Color(0xFF0A0C0B)
val SidebarDark = Color(0xFF0D100F)
val Charcoal = Color(0xFF121614)
val SurfaceDark = Color(0xFF171D1A)
val SurfaceRaised = Color(0xFF1D2521)
val NeonGreen = Color(0xFF22E56B)
val NeonGreenBright = Color(0xFF49F287)
val InkLight = Color(0xFFF1F5F3)
val InkBody = Color(0xFFDCE4E0)
val InkMuted = Color(0xFF9AA7A0)
val InkSubtle = Color(0xFF6E7B74)
val Hairline = Color(0x14FFFFFF)
val HairlineStrong = Color(0x24FFFFFF)
val ErrorBg = Color(0x18EF4444)
val ErrorBorder = Color(0x45EF4444)
val ErrorText = Color(0xFFFECACA)
val WarningBg = Color(0x1AF59E0B)
val WarningBorder = Color(0x4DF59E0B)
val WarningText = Color(0xFFFDE68A)

private val RemaxDarkColorScheme = darkColorScheme(
    primary = NeonGreen,
    onPrimary = Color(0xFF06120A),
    secondary = NeonGreenBright,
    onSecondary = Color(0xFF06120A),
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
        fontSize = 30.sp,
        lineHeight = 36.sp,
        letterSpacing = (-0.6).sp,
        color = InkLight
    ),
    headlineSmall = TextStyle(
        fontFamily = FontFamily.SansSerif,
        fontWeight = FontWeight.Bold,
        fontSize = 24.sp,
        lineHeight = 30.sp,
        letterSpacing = (-0.3).sp,
        color = InkLight
    ),
    titleLarge = TextStyle(
        fontFamily = FontFamily.SansSerif,
        fontWeight = FontWeight.SemiBold,
        fontSize = 20.sp,
        lineHeight = 26.sp,
        color = InkLight
    ),
    titleMedium = TextStyle(
        fontFamily = FontFamily.SansSerif,
        fontWeight = FontWeight.SemiBold,
        fontSize = 16.sp,
        lineHeight = 22.sp,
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
        fontSize = 14.sp,
        lineHeight = 21.sp,
        color = InkMuted
    ),
    bodySmall = TextStyle(
        fontFamily = FontFamily.SansSerif,
        fontWeight = FontWeight.Normal,
        fontSize = 12.sp,
        lineHeight = 17.sp,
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
        lineHeight = 16.sp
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
