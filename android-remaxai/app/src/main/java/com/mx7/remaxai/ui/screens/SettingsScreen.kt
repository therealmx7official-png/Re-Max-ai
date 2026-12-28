package com.mx7.remaxai.ui.screens

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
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
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.Check
import androidx.compose.material.icons.rounded.ContentCopy
import androidx.compose.material.icons.rounded.DeleteOutline
import androidx.compose.material.icons.rounded.Info
import androidx.compose.material.icons.rounded.Person
import androidx.compose.material.icons.rounded.Public
import androidx.compose.material.icons.rounded.Refresh
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.OutlinedTextFieldDefaults
import androidx.compose.material3.Switch
import androidx.compose.material3.SwitchDefaults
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
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalClipboardManager
import androidx.compose.ui.text.AnnotatedString
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.mx7.remaxai.data.RemaxModel
import com.mx7.remaxai.data.ResponseStyle
import com.mx7.remaxai.ui.ConnectionState
import com.mx7.remaxai.ui.RemaxUiState
import com.mx7.remaxai.ui.theme.Charcoal
import com.mx7.remaxai.ui.theme.ErrorBorder
import com.mx7.remaxai.ui.theme.ErrorText
import com.mx7.remaxai.ui.theme.Hairline
import com.mx7.remaxai.ui.theme.HairlineStrong
import com.mx7.remaxai.ui.theme.InkLight
import com.mx7.remaxai.ui.theme.InkMuted
import com.mx7.remaxai.ui.theme.InkSubtle
import com.mx7.remaxai.ui.theme.NeonGreen
import com.mx7.remaxai.ui.theme.NeonGreenBright
import com.mx7.remaxai.ui.theme.Obsidian

@Composable
fun SettingsScreen(
    state: RemaxUiState,
    onUpdateModel: (RemaxModel) -> Unit,
    onUpdateStyle: (ResponseStyle) -> Unit,
    onUpdateDefaultWebSearch: (Boolean) -> Unit,
    onSaveProfile: (String, String) -> Unit,
    onTestConnection: () -> Unit,
    onGetExportJson: () -> String,
    onClearAllHistory: () -> Unit,
    onOpenSubscription: () -> Unit
) {
    val clipboard = LocalClipboardManager.current
    var nameInput by remember(state.preferences.profile.displayName) {
        mutableStateOf(state.preferences.profile.displayName)
    }
    var emailInput by remember(state.preferences.profile.email) {
        mutableStateOf(state.preferences.profile.email)
    }
    var confirmClearDialog by remember { mutableStateOf(false) }

    LazyColumn(
        modifier = Modifier
            .fillMaxSize()
            .background(Obsidian),
        contentPadding = PaddingValues(horizontal = 16.dp, vertical = 20.dp),
        verticalArrangement = Arrangement.spacedBy(20.dp)
    ) {
        item {
            Text("Settings & Profile", style = MaterialTheme.typography.headlineSmall)
            Spacer(modifier = Modifier.height(4.dp))
            Text(
                "Manage your local profile, Gemini defaults, and saved chat history.",
                style = MaterialTheme.typography.bodyMedium
            )
        }

        // User profile section
        item {
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .clip(RoundedCornerShape(18.dp))
                    .background(Charcoal)
                    .border(1.dp, Hairline, RoundedCornerShape(18.dp))
                    .padding(16.dp),
                verticalArrangement = Arrangement.spacedBy(12.dp)
            ) {
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(12.dp)
                ) {
                    Box(
                        modifier = Modifier
                            .size(44.dp)
                            .clip(CircleShape)
                            .background(NeonGreen.copy(alpha = 0.14f))
                            .border(1.dp, NeonGreen.copy(alpha = 0.35f), CircleShape),
                        contentAlignment = Alignment.Center
                    ) {
                        val initials = remember(state.preferences.profile.displayName) {
                            state.preferences.profile.displayName
                                .trim()
                                .split(Regex("\\s+"))
                                .filter { it.isNotBlank() }
                                .take(2)
                                .joinToString("") { it.first().uppercase() }
                        }
                        if (initials.isNotEmpty()) {
                            Text(
                                text = initials,
                                fontWeight = FontWeight.Bold,
                                color = NeonGreenBright,
                                fontSize = 15.sp
                            )
                        } else {
                            Icon(
                                imageVector = Icons.Rounded.Person,
                                contentDescription = null,
                                tint = NeonGreen,
                                modifier = Modifier.size(22.dp)
                            )
                        }
                    }
                    Column {
                        Text("User Profile", style = MaterialTheme.typography.titleMedium)
                        Text(
                            "Stored locally on device · Free plan",
                            style = MaterialTheme.typography.bodySmall,
                            color = InkMuted
                        )
                    }
                }

                OutlinedTextField(
                    value = nameInput,
                    onValueChange = { nameInput = it },
                    label = { Text("Display name") },
                    singleLine = true,
                    colors = darkFieldColors(),
                    shape = RoundedCornerShape(12.dp),
                    modifier = Modifier.fillMaxWidth()
                )
                OutlinedTextField(
                    value = emailInput,
                    onValueChange = { emailInput = it },
                    label = { Text("Email (optional)") },
                    singleLine = true,
                    colors = darkFieldColors(),
                    shape = RoundedCornerShape(12.dp),
                    modifier = Modifier.fillMaxWidth()
                )
                Button(
                    onClick = { onSaveProfile(nameInput, emailInput) },
                    shape = RoundedCornerShape(12.dp),
                    colors = ButtonDefaults.buttonColors(
                        containerColor = NeonGreen,
                        contentColor = Color(0xFF06120A)
                    ),
                    modifier = Modifier.height(44.dp)
                ) {
                    Text("Save Profile", fontWeight = FontWeight.SemiBold)
                }
            }
        }

        // Model selection
        item {
            HorizontalDivider(color = Hairline)
            Spacer(modifier = Modifier.height(16.dp))
            Text("Default Model", style = MaterialTheme.typography.titleMedium)
            Spacer(modifier = Modifier.height(4.dp))
            Text(
                "Both models run securely on the server using free-tier eligible quotas.",
                style = MaterialTheme.typography.bodySmall,
                color = InkMuted
            )
            Spacer(modifier = Modifier.height(12.dp))
            Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                RemaxModel.entries.forEach { option ->
                    val selected = state.preferences.model == option
                    Column(
                        modifier = Modifier
                            .fillMaxWidth()
                            .clip(RoundedCornerShape(16.dp))
                            .background(if (selected) NeonGreen.copy(alpha = 0.09f) else Charcoal)
                            .border(
                                1.dp,
                                if (selected) NeonGreen.copy(alpha = 0.6f) else Hairline,
                                RoundedCornerShape(16.dp)
                            )
                            .clickable { onUpdateModel(option) }
                            .padding(14.dp)
                    ) {
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Text(option.displayName, fontWeight = FontWeight.SemiBold, color = InkLight)
                            if (selected) {
                                Icon(
                                    imageVector = Icons.Rounded.Check,
                                    contentDescription = "Selected",
                                    tint = NeonGreen,
                                    modifier = Modifier.size(18.dp)
                                )
                            }
                        }
                        Text(option.tierLabel, fontSize = 11.5.sp, color = InkSubtle)
                        Spacer(modifier = Modifier.height(4.dp))
                        Text(option.description, fontSize = 12.5.sp, color = InkMuted)
                    }
                }
            }
        }

        // Response style
        item {
            HorizontalDivider(color = Hairline)
            Spacer(modifier = Modifier.height(16.dp))
            Text("Response Style", style = MaterialTheme.typography.titleMedium)
            Spacer(modifier = Modifier.height(10.dp))
            Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                ResponseStyle.entries.forEach { style ->
                    val selected = state.preferences.responseStyle == style
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .clip(RoundedCornerShape(14.dp))
                            .background(if (selected) NeonGreen.copy(alpha = 0.09f) else Charcoal)
                            .border(
                                1.dp,
                                if (selected) NeonGreen.copy(alpha = 0.6f) else Hairline,
                                RoundedCornerShape(14.dp)
                            )
                            .clickable { onUpdateStyle(style) }
                            .padding(horizontal = 14.dp, vertical = 12.dp),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.SpaceBetween
                    ) {
                        Column(modifier = Modifier.weight(1f)) {
                            Text(style.label, fontSize = 14.sp, fontWeight = FontWeight.Medium, color = InkLight)
                            Text(style.description, fontSize = 12.sp, color = InkMuted)
                        }
                        if (selected) {
                            Icon(
                                imageVector = Icons.Rounded.Check,
                                contentDescription = "Selected",
                                tint = NeonGreen,
                                modifier = Modifier.size(18.dp)
                            )
                        }
                    }
                }
            }
        }

        // Default Web Search switch
        item {
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .clip(RoundedCornerShape(16.dp))
                    .background(Charcoal)
                    .border(1.dp, Hairline, RoundedCornerShape(16.dp))
                    .padding(14.dp),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(12.dp)
            ) {
                Icon(
                    imageVector = Icons.Rounded.Public,
                    contentDescription = null,
                    tint = NeonGreen,
                    modifier = Modifier.size(20.dp)
                )
                Column(modifier = Modifier.weight(1f)) {
                    Text(
                        "Default Web Search",
                        fontSize = 14.sp,
                        fontWeight = FontWeight.Medium,
                        color = InkLight
                    )
                    Text(
                        "Turn on live search grounding automatically for new chats.",
                        fontSize = 12.sp,
                        color = InkMuted
                    )
                }
                Switch(
                    checked = state.preferences.defaultWebSearch,
                    onCheckedChange = onUpdateDefaultWebSearch,
                    colors = SwitchDefaults.colors(
                        checkedThumbColor = Color(0xFF06120A),
                        checkedTrackColor = NeonGreen,
                        uncheckedTrackColor = Obsidian,
                        uncheckedBorderColor = HairlineStrong
                    )
                )
            }
        }

        // Live AI server connection check
        item {
            val dotColor = when (state.connectionState) {
                ConnectionState.CONNECTED -> NeonGreen
                ConnectionState.CHECKING -> InkMuted
                else -> ErrorText
            }
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .clip(RoundedCornerShape(16.dp))
                    .background(Charcoal)
                    .border(1.dp, Hairline, RoundedCornerShape(16.dp))
                    .padding(14.dp),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(12.dp)
            ) {
                Box(
                    modifier = Modifier
                        .size(10.dp)
                        .clip(CircleShape)
                        .background(dotColor)
                )
                Column(modifier = Modifier.weight(1f)) {
                    Text(
                        "AI Server Status",
                        fontSize = 14.sp,
                        fontWeight = FontWeight.Medium,
                        color = InkLight
                    )
                    Text(
                        state.connectionState.label,
                        fontSize = 12.sp,
                        color = InkMuted
                    )
                }
                OutlinedButton(
                    onClick = onTestConnection,
                    enabled = state.connectionState != ConnectionState.CHECKING,
                    shape = RoundedCornerShape(10.dp),
                    contentPadding = PaddingValues(horizontal = 12.dp, vertical = 6.dp)
                ) {
                    Icon(
                        imageVector = Icons.Rounded.Refresh,
                        contentDescription = null,
                        tint = InkLight,
                        modifier = Modifier.size(14.dp)
                    )
                    Spacer(modifier = Modifier.width(6.dp))
                    Text("Test", color = InkLight, fontSize = 12.sp)
                }
            }
        }

        // Free-first notice
        item {
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .clip(RoundedCornerShape(16.dp))
                    .background(Charcoal)
                    .border(1.dp, HairlineStrong, RoundedCornerShape(16.dp))
                    .padding(16.dp),
                verticalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    Icon(
                        imageVector = Icons.Rounded.Info,
                        contentDescription = null,
                        tint = NeonGreen,
                        modifier = Modifier.size(18.dp)
                    )
                    Text("Free-First Architecture", fontWeight = FontWeight.SemiBold, color = InkLight)
                }
                Text(
                    "All Gemini API keys remain strictly on the backend server—no API keys are stored in this APK. Chat history is saved locally on your phone with no required paid database.",
                    fontSize = 12.5.sp,
                    lineHeight = 18.sp,
                    color = InkMuted
                )
                TextButton(onClick = onOpenSubscription, contentPadding = PaddingValues(0.dp)) {
                    Text(
                        "View planned TURBO PRO details (৳200/month) →",
                        color = NeonGreenBright,
                        fontSize = 12.5.sp
                    )
                }
            }
        }

        // Local history actions
        item {
            Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                Text("Local Chat History", style = MaterialTheme.typography.titleMedium)
                Text(
                    "${state.conversations.size} saved conversations on this device.",
                    style = MaterialTheme.typography.bodySmall,
                    color = InkMuted
                )
                Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                    OutlinedButton(
                        onClick = { clipboard.setText(AnnotatedString(onGetExportJson())) },
                        enabled = state.conversations.isNotEmpty(),
                        shape = RoundedCornerShape(12.dp)
                    ) {
                        Icon(
                            imageVector = Icons.Rounded.ContentCopy,
                            contentDescription = null,
                            tint = InkLight,
                            modifier = Modifier.size(16.dp)
                        )
                        Spacer(modifier = Modifier.width(6.dp))
                        Text("Copy JSON", color = InkLight, fontSize = 13.sp)
                    }
                    OutlinedButton(
                        onClick = { confirmClearDialog = true },
                        enabled = state.conversations.isNotEmpty(),
                        shape = RoundedCornerShape(12.dp),
                        border = androidx.compose.foundation.BorderStroke(1.dp, ErrorBorder)
                    ) {
                        Icon(
                            imageVector = Icons.Rounded.DeleteOutline,
                            contentDescription = null,
                            tint = ErrorText,
                            modifier = Modifier.size(16.dp)
                        )
                        Spacer(modifier = Modifier.width(6.dp))
                        Text("Clear All", color = ErrorText, fontSize = 13.sp)
                    }
                }
            }
            Spacer(modifier = Modifier.height(16.dp))
        }
    }

    if (confirmClearDialog) {
        AlertDialog(
            onDismissRequest = { confirmClearDialog = false },
            containerColor = Charcoal,
            titleContentColor = InkLight,
            title = { Text("Clear all chats?") },
            text = { Text("This deletes all saved conversations from this device.", color = InkMuted) },
            confirmButton = {
                TextButton(onClick = {
                    onClearAllHistory()
                    confirmClearDialog = false
                }) {
                    Text("Delete all", color = ErrorText, fontWeight = FontWeight.SemiBold)
                }
            },
            dismissButton = {
                TextButton(onClick = { confirmClearDialog = false }) {
                    Text("Cancel", color = InkMuted)
                }
            }
        )
    }
}

@Composable
private fun darkFieldColors() = OutlinedTextFieldDefaults.colors(
    focusedContainerColor = Obsidian,
    unfocusedContainerColor = Obsidian,
    focusedBorderColor = NeonGreen.copy(alpha = 0.6f),
    unfocusedBorderColor = HairlineStrong,
    focusedTextColor = InkLight,
    unfocusedTextColor = InkLight,
    focusedLabelColor = NeonGreenBright,
    unfocusedLabelColor = InkMuted,
    cursorColor = NeonGreen
)
