package com.mx7.remaxai.ui.screens

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.Check
import androidx.compose.material.icons.rounded.Info
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.mx7.remaxai.ui.RemaxUiState
import com.mx7.remaxai.ui.components.RemaxBadgeTier
import com.mx7.remaxai.ui.components.TierBadge
import com.mx7.remaxai.ui.theme.Charcoal
import com.mx7.remaxai.ui.theme.Hairline
import com.mx7.remaxai.ui.theme.InkLight
import com.mx7.remaxai.ui.theme.InkMuted
import com.mx7.remaxai.ui.theme.InkSubtle
import com.mx7.remaxai.ui.theme.NeonGreen
import com.mx7.remaxai.ui.theme.Obsidian
import com.mx7.remaxai.ui.theme.SecondaryMint
import com.mx7.remaxai.ui.theme.SurfaceDark
import com.mx7.remaxai.ui.theme.WarningBg
import com.mx7.remaxai.ui.theme.WarningBorder
import com.mx7.remaxai.ui.theme.WarningText

private data class NativePlanCardData(
    val tier: RemaxBadgeTier,
    val name: String,
    val priceBdt: Int,
    val tagline: String,
    val modelTier: String,
    val imageSpec: String,
    val researchSpec: String,
    val voiceSpec: String,
    val highlighted: Boolean = false,
    val perks: List<String>
)

private val REMAX_PLANS = listOf(
    NativePlanCardData(
        tier = RemaxBadgeTier.FREE,
        name = "FREE",
        priceBdt = 0,
        tagline = "Everyday chat and starter Image Studio",
        modelTier = "Fast Core Model",
        imageSpec = "5 imgs/mo · standard",
        researchSpec = "3 reports/mo",
        voiceSpec = "10 min/mo",
        perks = listOf("Quick & Think streaming chat", "Basic image editing & prompt enhancer", "Ad-supported (inactive until configured)")
    ),
    NativePlanCardData(
        tier = RemaxBadgeTier.TURBOPRO,
        name = "TURBOPRO",
        priceBdt = 200,
        tagline = "Ad-free daily work with stronger analysis",
        modelTier = "Enhanced Reasoning",
        imageSpec = "30 imgs/mo · medium",
        researchSpec = "20 reports/mo",
        voiceSpec = "45 min/mo",
        highlighted = true,
        perks = listOf("Ad-free experience", "Upgraded Think reasoning model", "All aspect ratios unlocked")
    ),
    NativePlanCardData(
        tier = RemaxBadgeTier.TURBOPRO_S06,
        name = "TURBOPRO S06",
        priceBdt = 450,
        tagline = "Balanced creator & research tier",
        modelTier = "Series 06 Reasoning",
        imageSpec = "75 imgs/mo · medium",
        researchSpec = "45 reports/mo",
        voiceSpec = "90 min/mo",
        perks = listOf("Flagship Deep Research synthesis", "Reference-image editing workflows", "Priority routing")
    ),
    NativePlanCardData(
        tier = RemaxBadgeTier.TURBOPRO_S07,
        name = "TURBOPRO S07",
        priceBdt = 750,
        tagline = "High-quality visuals & technical workflows",
        modelTier = "Series 07 High-Precision",
        imageSpec = "140 imgs/mo · high",
        researchSpec = "90 reports/mo",
        voiceSpec = "160 min/mo",
        perks = listOf("High-quality Image Studio unlocked", "Expanded file & code analysis", "Priority throughput")
    ),
    NativePlanCardData(
        tier = RemaxBadgeTier.TURBOMAX,
        name = "TURBOMAX",
        priceBdt = 1200,
        tagline = "Heavy daily capacity for builders",
        modelTier = "Max Reasoning Capacity",
        imageSpec = "300 imgs/mo · high",
        researchSpec = "200 reports/mo",
        voiceSpec = "320 min/mo",
        perks = listOf("Flagship model on every mode", "Largest standard priority queue", "Up to 20 MB upload support")
    ),
    NativePlanCardData(
        tier = RemaxBadgeTier.TURBO_ULTRA,
        name = "TURBO ULTRA",
        priceBdt = 2000,
        tagline = "Flagship capacity across every studio",
        modelTier = "Ultra Flagship Suite",
        imageSpec = "650 imgs/mo · high",
        researchSpec = "500 reports/mo",
        voiceSpec = "700 min/mo",
        highlighted = true,
        perks = listOf("Maximum supported context & capacity", "Top priority routing & early releases", "All studio features unlocked")
    )
)

@Composable
fun SubscriptionScreen(
    @Suppress("UNUSED_PARAMETER") state: RemaxUiState,
    @Suppress("UNUSED_PARAMETER") onJoinWaitlist: (String) -> Unit,
    @Suppress("UNUSED_PARAMETER") onLeaveWaitlist: () -> Unit,
    onBackToChat: () -> Unit
) {
    LazyColumn(
        modifier = Modifier
            .fillMaxSize()
            .background(Obsidian),
        contentPadding = PaddingValues(horizontal = 16.dp, vertical = 20.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp)
    ) {
        item {
            Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
                Text(
                    text = "REMAXai MEMBERSHIP · BDT PRICING",
                    fontSize = 11.sp,
                    fontWeight = FontWeight.Bold,
                    color = NeonGreen
                )
                Text(
                    text = "6 Real Capability Tiers",
                    style = MaterialTheme.typography.headlineSmall
                )
                Text(
                    text = "Badges and entitlements are verified on the backend. Paid plans are never activated through unverified payments.",
                    style = MaterialTheme.typography.bodyMedium
                )
            }
        }

        item {
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .clip(RoundedCornerShape(14.dp))
                    .background(WarningBg)
                    .border(1.dp, WarningBorder, RoundedCornerShape(14.dp))
                    .padding(12.dp),
                horizontalArrangement = Arrangement.spacedBy(10.dp),
                verticalAlignment = Alignment.Top
            ) {
                Icon(
                    imageVector = Icons.Rounded.Info,
                    contentDescription = null,
                    tint = WarningText,
                    modifier = Modifier.size(18.dp)
                )
                Text(
                    text = "Payment gateways are not active yet. Sign in via GitHub on the web dashboard to verify your account badge or OWNER access (therealmx7official-png).",
                    fontSize = 12.sp,
                    lineHeight = 17.sp,
                    color = WarningText
                )
            }
        }

        items(REMAX_PLANS, key = { it.name }) { plan ->
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .clip(RoundedCornerShape(18.dp))
                    .background(if (plan.highlighted) SurfaceDark else Charcoal)
                    .border(
                        width = 1.dp,
                        color = if (plan.highlighted) NeonGreen.copy(alpha = 0.5f) else Hairline,
                        shape = RoundedCornerShape(18.dp)
                    )
                    .padding(18.dp),
                verticalArrangement = Arrangement.spacedBy(10.dp)
            ) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    TierBadge(tier = plan.tier)
                    Text(
                        text = plan.modelTier,
                        fontSize = 11.sp,
                        color = SecondaryMint,
                        fontWeight = FontWeight.Medium
                    )
                }

                Column {
                    Text(plan.name, style = MaterialTheme.typography.titleLarge)
                    Text(plan.tagline, fontSize = 12.5.sp, color = InkMuted)
                }

                Row(verticalAlignment = Alignment.Bottom) {
                    Text(
                        text = "৳${plan.priceBdt}",
                        fontSize = 30.sp,
                        fontWeight = FontWeight.Bold,
                        color = InkLight
                    )
                    Text(
                        text = " / month",
                        fontSize = 12.5.sp,
                        color = InkMuted,
                        modifier = Modifier.padding(bottom = 5.dp)
                    )
                }

                Text(
                    text = "${plan.imageSpec}  ·  ${plan.researchSpec}  ·  ${plan.voiceSpec}",
                    fontSize = 11.5.sp,
                    color = InkSubtle
                )

                HorizontalDivider(color = Hairline)

                plan.perks.forEach { perk ->
                    Row(
                        horizontalArrangement = Arrangement.spacedBy(8.dp),
                        verticalAlignment = Alignment.Top
                    ) {
                        Icon(
                            imageVector = Icons.Rounded.Check,
                            contentDescription = null,
                            tint = NeonGreen,
                            modifier = Modifier.size(16.dp).padding(top = 2.dp)
                        )
                        Text(perk, fontSize = 13.sp, color = Color(0xFFDFE7E2))
                    }
                }

                Spacer(modifier = Modifier.height(2.dp))
                if (plan.tier == RemaxBadgeTier.FREE) {
                    OutlinedButton(
                        onClick = onBackToChat,
                        shape = RoundedCornerShape(12.dp),
                        modifier = Modifier.fillMaxWidth().height(44.dp)
                    ) {
                        Text("Continue on FREE", color = InkLight)
                    }
                } else {
                    Button(
                        onClick = onBackToChat,
                        shape = RoundedCornerShape(12.dp),
                        colors = ButtonDefaults.buttonColors(
                            containerColor = if (plan.highlighted) NeonGreen else Charcoal,
                            contentColor = if (plan.highlighted) Obsidian else InkLight
                        ),
                        modifier = Modifier.fillMaxWidth().height(44.dp)
                    ) {
                        Text("Pending Payment Verification", fontWeight = FontWeight.SemiBold, fontSize = 12.5.sp)
                    }
                }
            }
        }

        item {
            Text(
                text = "REMAXai · Made By Mx7 Devlopments inc.",
                style = MaterialTheme.typography.bodySmall,
                color = InkSubtle,
                textAlign = TextAlign.Center,
                modifier = Modifier.fillMaxWidth().padding(vertical = 8.dp)
            )
        }
    }
}
