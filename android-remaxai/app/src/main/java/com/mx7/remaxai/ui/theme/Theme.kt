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

// Official REMAXai Midnight-Black & Electric-Lime Design Language
val Obsidian = Color(0xFF090B0A)
val SidebarDark = Color(0xFF101512)
val Charcoal = Color(0xFF101512)
val SurfaceDark = Color(0xFF171F1A)
val SurfaceRaised = Color(0xFF1E2822)
val UserBubbleBg = Color(0xFF171F1A)
val NeonGreen = Color(0xFFB7FF45)        // Primary accent: Electric Lime
val NeonGreenBright = Color(0xFFC8FF6B)  // Hover / highlighted lime
val SecondaryMint = Color(0xFF63E6A2)    // Secondary accent: Soft Mint
val NeonGreenSoft = Color(0x1EB7FF45)
val InkLight = Color(0xFFF5F7F4)
val InkBody = Color(0xFFE3EAE5)
val InkMuted = Color(0xFFA1ACA4)
val InkSubtle = Color(0xFF738077)
val Hairline = Color(0xFF27332B)
val HairlineStrong = Color(0xFF34453A)
val ErrorBg = Color(0x1FFF626C)
val ErrorBorder = Color(0x66FF626C)
val ErrorText = Color(0xFFFFB2B7)
val ErrorAccent = Color(0xFFFF626C)
val WarningBg = Color(0x1FFFC45B)
val WarningBorder = Color(0x66FFC45B)
val WarningText = Color(0xFFFFE5B0)
val WarningAccent = Color(0xFFFFC45B)

private val RemaxDarkColorScheme = darkColorScheme(
    primary = NeonGreen,
    onPrimary = Color(0xFF090B0A),
    secondary = SecondaryMint,
    onSecondary = Color(0xFF090B0A),
    background = Obsidian,
    onBackground = InkLight,
    surface = Charcoal,
    onSurface = InkLight,
    surfaceVariant = SurfaceDark,
    onSurfaceVariant = InkMuted,
    outline = Hairline,
    outlineVariant = HairlineStrong,
    error = ErrorAccent,
    onError = Color(0xFF2A0909)
)

private val RemaxTypography = Typography(
    headlineLarge = TextStyle(
        fontFamily = FontFamily.SansSerif,
        fontWeight = FontWeight.Bold,
        fontSize = 28.sp,
        lineHeight = 35.sp,
        letterSpacing = (-0.6).sp,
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
