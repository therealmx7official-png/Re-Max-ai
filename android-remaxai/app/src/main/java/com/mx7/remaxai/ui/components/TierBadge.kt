package com.mx7.remaxai.ui.components

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.mx7.remaxai.ui.theme.Hairline
import com.mx7.remaxai.ui.theme.InkMuted
import com.mx7.remaxai.ui.theme.NeonGreen
import com.mx7.remaxai.ui.theme.SecondaryMint
import com.mx7.remaxai.ui.theme.SurfaceDark
import com.mx7.remaxai.ui.theme.WarningAccent

enum class RemaxBadgeTier(
    val displayLabel: String,
    val bg: Color,
    val border: Color,
    val fg: Color
) {
    FREE(
        displayLabel = "FREE",
        bg = Color(0xFF101512),
        border = Hairline,
        fg = InkMuted
    ),
    TURBOPRO(
        displayLabel = "⚡ TURBOPRO",
        bg = Color(0x1AB7FF45),
        border = Color(0x73B7FF45),
        fg = NeonGreen
    ),
    TURBOPRO_S06(
        displayLabel = "💠 S06",
        bg = Color(0x1F63E6A2),
        border = Color(0x8063E6A2),
        fg = SecondaryMint
    ),
    TURBOPRO_S07(
        displayLabel = "💎 S07",
        bg = Color(0x1A5CE1FF),
        border = Color(0x735CE1FF),
        fg = Color(0xFF9CEBFF)
    ),
    TURBOMAX(
        displayLabel = "👑 TURBOMAX",
        bg = Color(0x1FFFC45B),
        border = Color(0x8CFFC45B),
        fg = WarningAccent
    ),
    TURBO_ULTRA(
        displayLabel = "✦ TURBO ULTRA",
        bg = Color(0x26B7FF45),
        border = Color(0x99B7FF45),
        fg = Color(0xFFE4FF9E)
    ),
    OWNER(
        displayLabel = "👑 REMAXai OWNER",
        bg = SurfaceDark,
        border = NeonGreen,
        fg = NeonGreen
    )
}

@Composable
fun TierBadge(tier: RemaxBadgeTier, modifier: Modifier = Modifier) {
    Text(
        text = tier.displayLabel,
        fontSize = 10.5.sp,
        fontWeight = FontWeight.Bold,
        color = tier.fg,
        modifier = modifier
            .clip(RoundedCornerShape(6.dp))
            .background(tier.bg)
            .border(1.dp, tier.border, RoundedCornerShape(6.dp))
            .padding(horizontal = 8.dp, vertical = 3.dp)
    )
}
