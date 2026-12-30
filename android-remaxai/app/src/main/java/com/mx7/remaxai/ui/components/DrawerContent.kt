package com.mx7.remaxai.ui.components

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.Add
import androidx.compose.material.icons.rounded.Bolt
import androidx.compose.material.icons.rounded.ChatBubbleOutline
import androidx.compose.material.icons.rounded.Close
import androidx.compose.material.icons.rounded.DeleteOutline
import androidx.compose.material.icons.rounded.Edit
import androidx.compose.material.icons.rounded.Explore
import androidx.compose.material.icons.rounded.Search
import androidx.compose.material.icons.rounded.Settings
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.ModalDrawerSheet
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
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.mx7.remaxai.data.AppScreen
import com.mx7.remaxai.data.ChatConversation
import com.mx7.remaxai.ui.theme.Charcoal
import com.mx7.remaxai.ui.theme.Hairline
import com.mx7.remaxai.ui.theme.HairlineStrong
import com.mx7.remaxai.ui.theme.InkLight
import com.mx7.remaxai.ui.theme.InkMuted
import com.mx7.remaxai.ui.theme.InkSubtle
import com.mx7.remaxai.ui.theme.NeonGreen
import com.mx7.remaxai.ui.theme.Obsidian
import com.mx7.remaxai.ui.theme.SidebarDark
import com.mx7.remaxai.ui.theme.SurfaceDark
import com.mx7.remaxai.util.NetworkUtils

@Composable
fun RemaxDrawerContent(
    conversations: List<ChatConversation>,
    activeChatId: String?,
    currentScreen: AppScreen,
    searchQuery: String,
    onSearchChange: (String) -> Unit,
    onNewChat: () -> Unit,
    onSelectChat: (String) -> Unit,
    onRenameChat: (String, String) -> Unit,
    onDeleteChat: (String) -> Unit,
    onNavigate: (AppScreen) -> Unit
) {
    var renameTarget by remember { mutableStateOf<ChatConversation?>(null) }
    var renameText by remember { mutableStateOf("") }
    var deleteTarget by remember { mutableStateOf<ChatConversation?>(null) }

    ModalDrawerSheet(
        modifier = Modifier
            .width(304.dp)
            .fillMaxHeight(),
        drawerContainerColor = SidebarDark,
        drawerContentColor = InkLight
    ) {
        Column(
            modifier = Modifier
                .fillMaxHeight()
                .padding(horizontal = 14.dp, vertical = 18.dp)
        ) {
            // Logo
            Box(
                modifier = Modifier
                    .clip(RoundedCornerShape(10.dp))
                    .clickable { onNavigate(AppScreen.CHAT) }
                    .padding(horizontal = 4.dp, vertical = 6.dp)
            ) {
                RemaxWordmark(iconSize = 28.dp, fontSize = 19.sp)
            }

            Spacer(modifier = Modifier.height(16.dp))

            // New Chat CTA
            Button(
                onClick = onNewChat,
                shape = RoundedCornerShape(14.dp),
                colors = ButtonDefaults.buttonColors(
                    containerColor = NeonGreen,
                    contentColor = Color(0xFF06120A)
                ),
                modifier = Modifier
                    .fillMaxWidth()
                    .height(48.dp)
            ) {
                Icon(
                    imageVector = Icons.Rounded.Add,
                    contentDescription = null,
                    modifier = Modifier.size(18.dp)
                )
                Spacer(modifier = Modifier.width(8.dp))
                Text(text = "New Chat", fontWeight = FontWeight.SemiBold)
            }

            Spacer(modifier = Modifier.height(12.dp))

            // Search box
            OutlinedTextField(
                value = searchQuery,
                onValueChange = onSearchChange,
                placeholder = { Text("Search chats", fontSize = 13.sp, color = InkSubtle) },
                leadingIcon = {
                    Icon(
                        imageVector = Icons.Rounded.Search,
                        contentDescription = null,
                        tint = InkSubtle,
                        modifier = Modifier.size(18.dp)
                    )
                },
                trailingIcon = {
                    if (searchQuery.isNotEmpty()) {
                        IconButton(
                            onClick = { onSearchChange("") },
                            modifier = Modifier.size(28.dp)
                        ) {
                            Icon(
                                imageVector = Icons.Rounded.Close,
                                contentDescription = "Clear search",
                                tint = InkSubtle,
                                modifier = Modifier.size(16.dp)
                            )
                        }
                    }
                },
                singleLine = true,
                shape = RoundedCornerShape(12.dp),
                colors = OutlinedTextFieldDefaults.colors(
                    focusedContainerColor = Charcoal,
                    unfocusedContainerColor = Charcoal,
                    focusedBorderColor = NeonGreen.copy(alpha = 0.5f),
                    unfocusedBorderColor = Hairline,
                    focusedTextColor = InkLight,
                    unfocusedTextColor = InkLight,
                    cursorColor = NeonGreen
                ),
                modifier = Modifier.fillMaxWidth()
            )

            Spacer(modifier = Modifier.height(12.dp))

            // Primary nav
            DrawerNavItem(
                label = "Explore",
                icon = Icons.Rounded.Explore,
                selected = currentScreen == AppScreen.EXPLORE,
                onClick = { onNavigate(AppScreen.EXPLORE) }
            )
            DrawerNavItem(
                label = "Settings & Profile",
                icon = Icons.Rounded.Settings,
                selected = currentScreen == AppScreen.SETTINGS,
                onClick = { onNavigate(AppScreen.SETTINGS) }
            )

            Spacer(modifier = Modifier.height(10.dp))
            HorizontalDivider(color = Hairline)
            Spacer(modifier = Modifier.height(12.dp))

            // Recent Chats header
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(horizontal = 8.dp),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Text(
                    text = "Recent Chats",
                    style = MaterialTheme.typography.labelMedium,
                    color = InkSubtle
                )
                if (conversations.isNotEmpty()) {
                    Text(
                        text = conversations.size.toString(),
                        style = MaterialTheme.typography.bodySmall,
                        color = InkSubtle
                    )
                }
            }

            Spacer(modifier = Modifier.height(6.dp))

            if (conversations.isEmpty()) {
                Box(
                    modifier = Modifier
                        .weight(1f)
                        .fillMaxWidth()
                        .padding(horizontal = 8.dp, vertical = 20.dp),
                    contentAlignment = Alignment.TopCenter
                ) {
                    Text(
                        text = if (searchQuery.isNotBlank()) {
                            "No chats match your search."
                        } else {
                            "Start a conversation and your history will appear here."
                        },
                        style = MaterialTheme.typography.bodySmall,
                        color = InkSubtle,
                        textAlign = TextAlign.Center
                    )
                }
            } else {
                LazyColumn(
                    modifier = Modifier
                        .weight(1f)
                        .fillMaxWidth(),
                    verticalArrangement = Arrangement.spacedBy(4.dp)
                ) {
                    items(conversations, key = { it.id }) { chat ->
                        val active = currentScreen == AppScreen.CHAT && chat.id == activeChatId
                        Row(
                            modifier = Modifier
                                .fillMaxWidth()
                                .clip(RoundedCornerShape(12.dp))
                                .background(if (active) SurfaceDark else Color.Transparent)
                                .clickable { onSelectChat(chat.id) }
                                .padding(start = 6.dp, end = 2.dp, top = 8.dp, bottom = 8.dp),
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Box(
                                modifier = Modifier
                                    .width(3.dp)
                                    .height(22.dp)
                                    .clip(RoundedCornerShape(99.dp))
                                    .background(if (active) NeonGreen else Color.Transparent)
                            )
                            Spacer(modifier = Modifier.width(7.dp))
                            Icon(
                                imageVector = Icons.Rounded.ChatBubbleOutline,
                                contentDescription = null,
                                tint = if (active) NeonGreen else InkSubtle,
                                modifier = Modifier.size(16.dp)
                            )
                            Spacer(modifier = Modifier.width(10.dp))
                            Column(modifier = Modifier.weight(1f)) {
                                Text(
                                    text = chat.title,
                                    fontSize = 13.5.sp,
                                    fontWeight = if (active) FontWeight.SemiBold else FontWeight.Medium,
                                    color = if (active) InkLight else Color(0xFFBAC6BF),
                                    maxLines = 1,
                                    overflow = TextOverflow.Ellipsis
                                )
                                Text(
                                    text = "${NetworkUtils.formatRelativeTime(chat.updatedAt)} · ${chat.messages.size} msgs",
                                    fontSize = 11.sp,
                                    color = InkSubtle
                                )
                            }
                            IconButton(
                                onClick = {
                                    renameTarget = chat
                                    renameText = chat.title
                                },
                                modifier = Modifier.size(34.dp)
                            ) {
                                Icon(
                                    imageVector = Icons.Rounded.Edit,
                                    contentDescription = "Rename chat",
                                    tint = InkSubtle,
                                    modifier = Modifier.size(15.dp)
                                )
                            }
                            IconButton(
                                onClick = { deleteTarget = chat },
                                modifier = Modifier.size(34.dp)
                            ) {
                                Icon(
                                    imageVector = Icons.Rounded.DeleteOutline,
                                    contentDescription = "Delete chat",
                                    tint = InkSubtle,
                                    modifier = Modifier.size(16.dp)
                                )
                            }
                        }
                    }
                }
            }

            HorizontalDivider(color = Hairline)
            Spacer(modifier = Modifier.height(12.dp))

            // Upgrade to TURBO PRO
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .clip(RoundedCornerShape(14.dp))
                    .background(
                        if (currentScreen == AppScreen.SUBSCRIPTION) NeonGreen.copy(alpha = 0.12f)
                        else Charcoal
                    )
                    .border(
                        width = 1.dp,
                        color = if (currentScreen == AppScreen.SUBSCRIPTION) NeonGreen.copy(alpha = 0.6f)
                        else HairlineStrong,
                        shape = RoundedCornerShape(14.dp)
                    )
                    .clickable { onNavigate(AppScreen.SUBSCRIPTION) }
                    .padding(horizontal = 12.dp, vertical = 11.dp),
                verticalAlignment = Alignment.CenterVertically
            ) {
                Box(
                    modifier = Modifier
                        .size(34.dp)
                        .clip(RoundedCornerShape(10.dp))
                        .background(NeonGreen.copy(alpha = 0.16f)),
                    contentAlignment = Alignment.Center
                ) {
                    Icon(
                        imageVector = Icons.Rounded.Bolt,
                        contentDescription = null,
                        tint = NeonGreen,
                        modifier = Modifier.size(18.dp)
                    )
                }
                Spacer(modifier = Modifier.width(12.dp))
                Column(modifier = Modifier.weight(1f)) {
                    Text(
                        text = "Membership Plans",
                        fontSize = 13.5.sp,
                        fontWeight = FontWeight.SemiBold,
                        color = InkLight,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis
                    )
                    Text(
                        text = "FREE to TURBO ULTRA · BDT",
                        fontSize = 11.sp,
                        color = InkMuted
                    )
                }
            }

            Spacer(modifier = Modifier.height(10.dp))

            Text(
                text = "Made By Mx7 Devlopments inc.",
                style = MaterialTheme.typography.bodySmall,
                color = InkSubtle,
                textAlign = TextAlign.Center,
                modifier = Modifier.fillMaxWidth()
            )
        }
    }

    // Rename dialog
    renameTarget?.let { target ->
        AlertDialog(
            onDismissRequest = { renameTarget = null },
            containerColor = Charcoal,
            titleContentColor = InkLight,
            title = { Text("Rename chat") },
            text = {
                OutlinedTextField(
                    value = renameText,
                    onValueChange = { renameText = it },
                    singleLine = true,
                    placeholder = { Text("Chat title", color = InkSubtle) },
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
            },
            confirmButton = {
                TextButton(onClick = {
                    if (renameText.isNotBlank()) onRenameChat(target.id, renameText)
                    renameTarget = null
                }) {
                    Text("Save", color = NeonGreen, fontWeight = FontWeight.SemiBold)
                }
            },
            dismissButton = {
                TextButton(onClick = { renameTarget = null }) {
                    Text("Cancel", color = InkMuted)
                }
            }
        )
    }

    // Confirm delete dialog
    deleteTarget?.let { target ->
        AlertDialog(
            onDismissRequest = { deleteTarget = null },
            containerColor = Charcoal,
            titleContentColor = InkLight,
            title = { Text("Delete chat?") },
            text = {
                Text(
                    "\"${target.title}\" will be removed from this device.",
                    color = InkMuted
                )
            },
            confirmButton = {
                TextButton(onClick = {
                    onDeleteChat(target.id)
                    deleteTarget = null
                }) {
                    Text("Delete", color = com.mx7.remaxai.ui.theme.ErrorText, fontWeight = FontWeight.SemiBold)
                }
            },
            dismissButton = {
                TextButton(onClick = { deleteTarget = null }) {
                    Text("Cancel", color = InkMuted)
                }
            }
        )
    }
}

@Composable
private fun DrawerNavItem(
    label: String,
    icon: ImageVector,
    selected: Boolean,
    onClick: () -> Unit
) {
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(12.dp))
            .background(if (selected) SurfaceDark else Color.Transparent)
            .clickable(onClick = onClick)
            .padding(horizontal = 12.dp, vertical = 11.dp),
        verticalAlignment = Alignment.CenterVertically
    ) {
        Icon(
            imageVector = icon,
            contentDescription = null,
            tint = if (selected) NeonGreen else InkMuted,
            modifier = Modifier.size(18.dp)
        )
        Spacer(modifier = Modifier.width(12.dp))
        Text(
            text = label,
            fontSize = 14.sp,
            fontWeight = FontWeight.Medium,
            color = if (selected) InkLight else Color(0xFFA8B4AE)
        )
    }
}
