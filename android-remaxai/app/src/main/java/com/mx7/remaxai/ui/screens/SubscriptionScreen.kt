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
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.Bolt
import androidx.compose.material.icons.rounded.Check
import androidx.compose.material.icons.rounded.Info
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.OutlinedTextFieldDefaults
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.mx7.remaxai.ui.RemaxUiState
import com.mx7.remaxai.ui.theme.Charcoal
import com.mx7.remaxai.ui.theme.ErrorText
import com.mx7.remaxai.ui.theme.Hairline
import com.mx7.remaxai.ui.theme.HairlineStrong
import com.mx7.remaxai.ui.theme.InkLight
import com.mx7.remaxai.ui.theme.InkMuted
import com.mx7.remaxai.ui.theme.InkSubtle
import com.mx7.remaxai.ui.theme.NeonGreen
import com.mx7.remaxai.ui.theme.NeonGreenBright
import com.mx7.remaxai.ui.theme.Obsidian
import com.mx7.remaxai.util.NetworkUtils

@Composable
fun SubscriptionScreen(
    state: RemaxUiState,
    onJoinWaitlist: (String) -> Unit,
    onLeaveWaitlist: () -> Unit,
    onBackToChat: () -> Unit
) {
    var email by remember(state.preferences.waitlistEmail) {
        mutableStateOf(state.preferences.waitlistEmail)
    }
    var errorMsg by remember { mutableStateOf("") }

    LazyColumn(
        modifier = Modifier
            .fillMaxSize()
            .background(Obsidian),
        contentPadding = PaddingValues(horizontal = 16.dp, vertical = 20.dp),
        verticalArrangement = Arrangement.spacedBy(16.dp)
    ) {
        // Hero header
        item {
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .clip(RoundedCornerShape(22.dp))
                    .background(
                        Brush.verticalGradient(
                            colors = listOf(Color(0xFF101914), Charcoal)
                        )
                    )
                    .border(1.dp, HairlineStrong, RoundedCornerShape(22.dp))
                    .padding(22.dp)
            ) {
                Text(
                    text = "Planned Subscription · UI Preview Only",
                    fontSize = 12.sp,
                    fontWeight = FontWeight.Medium,
                    color = NeonGreenBright
                )
                Spacer(modifier = Modifier.height(6.dp))
                Text(
                    text = "REMAXai TURBO PRO",
                    style = MaterialTheme.typography.headlineSmall
                )
                Spacer(modifier = Modifier.height(8.dp))
                Text(
                    text = "Built for heavier daily usage, priority access, faster responses, and advanced research workflows.",
                    style = MaterialTheme.typography.bodyMedium
                )
            }
        }

        // Honest payment notice
        item {
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .clip(RoundedCornerShape(16.dp))
                    .background(NeonGreen.copy(alpha = 0.08f))
                    .border(1.dp, NeonGreen.copy(alpha = 0.3f), RoundedCornerShape(16.dp))
                    .padding(14.dp),
                verticalAlignment = Alignment.Top,
                horizontalArrangement = Arrangement.spacedBy(10.dp)
            ) {
                Icon(
                    imageVector = Icons.Rounded.Info,
                    contentDescription = null,
                    tint = NeonGreen,
                    modifier = Modifier.size(18.dp)
                )
                Text(
                    text = "Payments are not active yet. This screen previews the planned ৳200/month tier. No card details are collected and no charges occur. REMAXai remains usable on the Free plan.",
                    fontSize = 12.5.sp,
                    lineHeight = 18.sp,
                    color = Color(0xFFDCEAE1)
                )
            }
        }

        // Free tier card
        item {
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .clip(RoundedCornerShape(20.dp))
                    .background(Charcoal)
                    .border(1.dp, HairlineStrong, RoundedCornerShape(20.dp))
                    .padding(20.dp)
            ) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Text("Free", style = MaterialTheme.typography.titleLarge)
                    Text("Active now", fontSize = 12.sp, color = InkMuted)
                }
                Spacer(modifier = Modifier.height(8.dp))
                Row(verticalAlignment = Alignment.Bottom) {
                    Text("৳0", fontSize = 36.sp, fontWeight = FontWeight.Bold, color = InkLight)
                    Spacer(modifier = Modifier.width(6.dp))
                    Text("/month", fontSize = 14.sp, color = InkMuted, modifier = Modifier.padding(bottom = 6.dp))
                }
                Text(
                    "Uses free-tier Gemini API quotas. Subject to rate limits and not unlimited.",
                    fontSize = 12.sp,
                    color = InkSubtle
                )
                Spacer(modifier = Modifier.height(14.dp))
                HorizontalDivider(color = Hairline)
                Spacer(modifier = Modifier.height(14.dp))
                FeatureLine("Multi-turn Gemini chat with streaming replies")
                FeatureLine("Web Search toggle when free grounding is available")
                FeatureLine("Local history, search, rename, delete, and export")
                FeatureLine("No subscription or billing required")
                Spacer(modifier = Modifier.height(16.dp))
                OutlinedButton(
                    onClick = onBackToChat,
                    shape = RoundedCornerShape(14.dp),
                    modifier = Modifier
                        .fillMaxWidth()
                        .height(48.dp)
                ) {
                    Text("Continue on Free", color = InkLight, fontWeight = FontWeight.Medium)
                }
            }
        }

        // TURBO PRO card
        item {
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .clip(RoundedCornerShape(20.dp))
                    .background(Color(0xFF111914))
                    .border(1.dp, NeonGreen.copy(alpha = 0.5f), RoundedCornerShape(20.dp))
                    .padding(20.dp)
            ) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(6.dp)
                    ) {
                        Icon(
                            imageVector = Icons.Rounded.Bolt,
                            contentDescription = null,
                            tint = NeonGreen,
                            modifier = Modifier.size(20.dp)
                        )
                        Text("TURBO PRO", style = MaterialTheme.typography.titleLarge)
                    }
                    Text("Coming soon", fontSize = 12.sp, color = NeonGreenBright)
                }
                Spacer(modifier = Modifier.height(8.dp))
                Row(verticalAlignment = Alignment.Bottom) {
                    Text("৳200", fontSize = 36.sp, fontWeight = FontWeight.Bold, color = InkLight)
                    Spacer(modifier = Modifier.width(6.dp))
                    Text("/month planned", fontSize = 14.sp, color = InkMuted, modifier = Modifier.padding(bottom = 6.dp))
                }
                Text(
                    "Preview only — billing is disabled until paid services are explicitly enabled.",
                    fontSize = 12.sp,
                    color = InkMuted
                )
                Spacer(modifier = Modifier.height(14.dp))
                HorizontalDivider(color = Hairline)
                Spacer(modifier = Modifier.height(14.dp))
                FeatureLine("Higher usage limits across daily conversations")
                FeatureLine("Priority access during high-demand periods")
                FeatureLine("Faster responses with dedicated throughput")
                FeatureLine("Advanced research features and source synthesis")
                Spacer(modifier = Modifier.height(16.dp))

                if (state.preferences.waitlistJoined) {
                    Column(
                        modifier = Modifier
                            .fillMaxWidth()
                            .clip(RoundedCornerShape(14.dp))
                            .background(NeonGreen.copy(alpha = 0.1f))
                            .border(1.dp, NeonGreen.copy(alpha = 0.35f), RoundedCornerShape(14.dp))
                            .padding(14.dp)
                    ) {
                        Text(
                            "Waitlist preview saved locally",
                            fontSize = 13.sp,
                            fontWeight = FontWeight.SemiBold,
                            color = InkLight
                        )
                        Spacer(modifier = Modifier.height(4.dp))
                        Text(
                            text = state.preferences.waitlistEmail,
                            fontFamily = FontFamily.Monospace,
                            fontSize = 12.sp,
                            color = NeonGreenBright
                        )
                        Spacer(modifier = Modifier.height(4.dp))
                        Text(
                            "No payment or remote registration was made.",
                            fontSize = 11.5.sp,
                            color = InkMuted
                        )
                        TextButton(
                            onClick = onLeaveWaitlist,
                            contentPadding = PaddingValues(0.dp)
                        ) {
                            Text("Remove preview", color = NeonGreenBright, fontSize = 12.sp)
                        }
                    }
                } else {
                    OutlinedTextField(
                        value = email,
                        onValueChange = {
                            email = it
                            if (errorMsg.isNotEmpty()) errorMsg = ""
                        },
                        placeholder = { Text("you@example.com", color = InkSubtle) },
                        singleLine = true,
                        shape = RoundedCornerShape(12.dp),
                        colors = OutlinedTextFieldDefaults.colors(
                            focusedContainerColor = Obsidian,
                            unfocusedContainerColor = Obsidian,
                            focusedBorderColor = NeonGreen,
                            unfocusedBorderColor = HairlineStrong,
                            focusedTextColor = InkLight,
                            unfocusedTextColor = InkLight,
                            cursorColor = NeonGreen
                        ),
                        modifier = Modifier.fillMaxWidth()
                    )
                    if (errorMsg.isNotEmpty()) {
                        Spacer(modifier = Modifier.height(6.dp))
                        Text(errorMsg, fontSize = 12.sp, color = ErrorText)
                    }
                    Spacer(modifier = Modifier.height(10.dp))
                    Button(
                        onClick = {
                            if (NetworkUtils.isValidEmail(email)) {
                                errorMsg = ""
                                onJoinWaitlist(email)
                            } else {
                                errorMsg = "Enter a valid email address."
                            }
                        },
                        shape = RoundedCornerShape(14.dp),
                        colors = ButtonDefaults.buttonColors(
                            containerColor = NeonGreen,
                            contentColor = Color(0xFF06120A)
                        ),
                        modifier = Modifier
                            .fillMaxWidth()
                            .height(48.dp)
                    ) {
                        Text("Join Waitlist (No Charge)", fontWeight = FontWeight.SemiBold)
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
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(vertical = 8.dp)
            )
        }
    }
}

@Composable
private fun FeatureLine(text: String) {
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .padding(vertical = 4.dp),
        verticalAlignment = Alignment.Top,
        horizontalArrangement = Arrangement.spacedBy(10.dp)
    ) {
        Icon(
            imageVector = Icons.Rounded.Check,
            contentDescription = null,
            tint = NeonGreen,
            modifier = Modifier
                .padding(top = 2.dp)
                .size(16.dp)
        )
        Text(text, fontSize = 13.5.sp, lineHeight = 20.sp, color = Color(0xFFDCE4E0))
    }
}
