package com.mx7.remaxai.ui.screens

import android.content.Context
import android.net.Uri
import android.provider.OpenableColumns
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.animation.AnimatedContent
import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.core.LinearEasing
import androidx.compose.animation.core.RepeatMode
import androidx.compose.animation.core.animateFloat
import androidx.compose.animation.core.infiniteRepeatable
import androidx.compose.animation.core.rememberInfiniteTransition
import androidx.compose.animation.core.tween
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.scaleIn
import androidx.compose.animation.scaleOut
import androidx.compose.animation.togetherWith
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
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.lazy.rememberLazyListState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicTextField
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.ArrowUpward
import androidx.compose.material.icons.rounded.AttachFile
import androidx.compose.material.icons.rounded.AutoAwesome
import androidx.compose.material.icons.rounded.Check
import androidx.compose.material.icons.rounded.Close
import androidx.compose.material.icons.rounded.Code
import androidx.compose.material.icons.rounded.ContentCopy
import androidx.compose.material.icons.rounded.Description
import androidx.compose.material.icons.rounded.KeyboardArrowDown
import androidx.compose.material.icons.rounded.Lightbulb
import androidx.compose.material.icons.rounded.OpenInNew
import androidx.compose.material.icons.rounded.Public
import androidx.compose.material.icons.rounded.Refresh
import androidx.compose.material.icons.rounded.Stop
import androidx.compose.material.icons.rounded.WarningAmber
import androidx.compose.material.icons.rounded.WifiOff
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.SmallFloatingActionButton
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.derivedStateOf
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.alpha
import androidx.compose.ui.draw.clip
import androidx.compose.ui.focus.onFocusChanged
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.platform.LocalClipboardManager
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalUriHandler
import androidx.compose.ui.text.AnnotatedString
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.mx7.remaxai.data.ChatMessage
import com.mx7.remaxai.data.MessageRole
import com.mx7.remaxai.data.QUICK_STARTERS
import com.mx7.remaxai.data.SearchStatus
import com.mx7.remaxai.data.WebSource
import com.mx7.remaxai.ui.RemaxUiState
import com.mx7.remaxai.ui.components.MarkdownText
import com.mx7.remaxai.ui.components.RemaxBrandMark
import com.mx7.remaxai.ui.theme.Charcoal
import com.mx7.remaxai.ui.theme.ErrorBg
import com.mx7.remaxai.ui.theme.ErrorBorder
import com.mx7.remaxai.ui.theme.ErrorText
import com.mx7.remaxai.ui.theme.Hairline
import com.mx7.remaxai.ui.theme.HairlineStrong
import com.mx7.remaxai.ui.theme.InkLight
import com.mx7.remaxai.ui.theme.InkMuted
import com.mx7.remaxai.ui.theme.InkSubtle
import com.mx7.remaxai.ui.theme.NeonGreen
import com.mx7.remaxai.ui.theme.NeonGreenBright
import com.mx7.remaxai.ui.theme.NeonGreenSoft
import com.mx7.remaxai.ui.theme.Obsidian
import com.mx7.remaxai.ui.theme.SurfaceDark
import com.mx7.remaxai.ui.theme.SurfaceRaised
import com.mx7.remaxai.ui.theme.UserBubbleBg
import com.mx7.remaxai.ui.theme.WarningBg
import com.mx7.remaxai.ui.theme.WarningBorder
import com.mx7.remaxai.ui.theme.WarningText
import com.mx7.remaxai.util.NetworkUtils
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext

private data class AttachedTextFile(
    val name: String,
    val content: String,
    val truncated: Boolean
)

private val TEXT_EXTENSIONS = setOf(
    "txt", "md", "markdown", "json", "csv", "xml", "html", "css",
    "js", "ts", "tsx", "jsx", "kt", "java", "py", "sh", "yaml", "yml",
    "toml", "ini", "log", "sql", "gradle", "kts"
)

private const val MAX_ATTACHMENT_CHARS = 10_000
private const val MAX_ATTACHMENT_BYTES = 40_000

private fun readAttachedTextFile(context: Context, uri: Uri): AttachedTextFile? {
    val resolver = context.contentResolver
    val mime = resolver.getType(uri).orEmpty().lowercase()
    var displayName = "attachment.txt"
    resolver.query(uri, arrayOf(OpenableColumns.DISPLAY_NAME), null, null, null)?.use { cursor ->
        if (cursor.moveToFirst()) {
            val idx = cursor.getColumnIndex(OpenableColumns.DISPLAY_NAME)
            if (idx >= 0) {
                cursor.getString(idx)?.takeIf { it.isNotBlank() }?.let { displayName = it }
            }
        }
    }
    val ext = displayName.substringAfterLast('.', "").lowercase()
    val allowedMime = mime.startsWith("text/") ||
        mime == "application/json" ||
        mime == "application/xml" ||
        mime == "application/javascript"
    if (!allowedMime && ext !in TEXT_EXTENSIONS) {
        return null
    }
    return resolver.openInputStream(uri)?.use { stream ->
        val buffer = ByteArray(4096)
        val out = java.io.ByteArrayOutputStream()
        var total = 0
        var hitByteLimit = false
        while (total < MAX_ATTACHMENT_BYTES) {
            val toRead = minOf(buffer.size, MAX_ATTACHMENT_BYTES - total)
            val read = stream.read(buffer, 0, toRead)
            if (read <= 0) break
            out.write(buffer, 0, read)
            total += read
        }
        if (total >= MAX_ATTACHMENT_BYTES && stream.read() != -1) {
            hitByteLimit = true
        }
        val decoded = out.toString(Charsets.UTF_8.name())
        val truncated = hitByteLimit || decoded.length > MAX_ATTACHMENT_CHARS
        val content = if (decoded.length > MAX_ATTACHMENT_CHARS) {
            decoded.take(MAX_ATTACHMENT_CHARS)
        } else {
            decoded
        }
        if (content.isBlank()) null else AttachedTextFile(displayName, content, truncated)
    }
}

@Composable
fun ChatScreen(
    state: RemaxUiState,
    onSendMessage: (String, Boolean?) -> Unit,
    onToggleWebSearch: () -> Unit,
    onStopGeneration: () -> Unit,
    onRegenerate: (String, Boolean?) -> Unit,
    onRetryConnectivity: () -> Unit,
    onShowMessage: (String) -> Unit
) {
    val context = LocalContext.current
    val scope = rememberCoroutineScope()
    var draft by remember { mutableStateOf("") }
    var attachedFile by remember { mutableStateOf<AttachedTextFile?>(null) }
    var composerFocused by remember { mutableStateOf(false) }

    val messages = state.activeConversation?.messages.orEmpty()
    val listState = rememberLazyListState()
    val lastAssistantId = remember(messages) {
        messages.lastOrNull { it.role == MessageRole.ASSISTANT }?.id
    }
    val showScrollToBottom by remember {
        derivedStateOf {
            messages.isNotEmpty() && listState.canScrollForward
        }
    }

    val filePicker = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.OpenDocument()
    ) { uri: Uri? ->
        if (uri != null) {
            scope.launch {
                val parsed = try {
                    withContext(Dispatchers.IO) { readAttachedTextFile(context, uri) }
                } catch (_: Exception) {
                    null
                }
                if (parsed != null) {
                    attachedFile = parsed
                    if (parsed.truncated) {
                        onShowMessage("Attached first 10,000 characters of ${parsed.name}")
                    }
                } else {
                    onShowMessage("Attach a plain text, markdown, JSON, CSV, or code file.")
                }
            }
        }
    }

    LaunchedEffect(messages.size, messages.lastOrNull()?.content?.length) {
        if (messages.isNotEmpty()) {
            listState.animateScrollToItem(messages.lastIndex)
        }
    }

    fun submitDraft() {
        val text = draft.trim()
        val file = attachedFile
        if (text.isEmpty() && file == null) return
        val composed = if (file != null) {
            val header = "Attached file (${file.name}${if (file.truncated) ", truncated" else ""}):"
            val body = "```\n${file.content}\n```"
            val joined = if (text.isNotEmpty()) "$text\n\n$header\n$body" else "Analyze this file.\n\n$header\n$body"
            joined.take(12_000)
        } else {
            text.take(12_000)
        }
        draft = ""
        attachedFile = null
        onSendMessage(composed, null)
    }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(Obsidian)
            .imePadding()
    ) {
        // Offline status banner
        AnimatedVisibility(visible = state.isOffline) {
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .background(WarningBg)
                    .border(1.dp, WarningBorder)
                    .padding(horizontal = 16.dp, vertical = 10.dp),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(10.dp)
            ) {
                Icon(
                    imageVector = Icons.Rounded.WifiOff,
                    contentDescription = null,
                    tint = WarningText,
                    modifier = Modifier.size(18.dp)
                )
                Text(
                    text = "You are offline. Reconnect to send messages.",
                    color = WarningText,
                    fontSize = 12.5.sp,
                    modifier = Modifier.weight(1f)
                )
                TextButton(
                    onClick = onRetryConnectivity,
                    contentPadding = PaddingValues(horizontal = 10.dp, vertical = 4.dp)
                ) {
                    Text("Retry", color = WarningText, fontWeight = FontWeight.SemiBold, fontSize = 12.sp)
                }
            }
        }

        // Main chat area
        Box(
            modifier = Modifier
                .weight(1f)
                .fillMaxWidth(),
            contentAlignment = Alignment.Center
        ) {
            if (messages.isEmpty()) {
                WelcomeEmptyState(
                    serverKeyMissing = state.serverKeyMissing,
                    isGenerating = state.isGenerating,
                    onPickStarter = { prompt, useSearch -> onSendMessage(prompt, useSearch) }
                )
            } else {
                LazyColumn(
                    state = listState,
                    modifier = Modifier
                        .fillMaxSize()
                        .widthIn(max = 760.dp),
                    contentPadding = PaddingValues(horizontal = 16.dp, vertical = 20.dp),
                    verticalArrangement = Arrangement.spacedBy(22.dp)
                ) {
                    items(messages, key = { it.id }) { msg ->
                        if (msg.role == MessageRole.USER) {
                            UserMessageBubble(msg.content)
                        } else {
                            AssistantMessageRow(
                                message = msg,
                                isStreaming = state.isGenerating && msg.id == state.streamingMessageId,
                                isLatestAssistant = msg.id == lastAssistantId,
                                isGenerating = state.isGenerating,
                                onRegenerate = { overrideSearch -> onRegenerate(msg.id, overrideSearch) }
                            )
                        }
                    }
                }
            }

            // Floating jump-to-latest button
            androidx.compose.animation.AnimatedVisibility(
                visible = showScrollToBottom,
                enter = fadeIn() + scaleIn(),
                exit = fadeOut() + scaleOut(),
                modifier = Modifier
                    .align(Alignment.BottomCenter)
                    .padding(bottom = 12.dp)
            ) {
                SmallFloatingActionButton(
                    onClick = {
                        scope.launch {
                            if (messages.isNotEmpty()) {
                                listState.animateScrollToItem(messages.lastIndex)
                            }
                        }
                    },
                    shape = CircleShape,
                    containerColor = SurfaceRaised,
                    contentColor = InkLight,
                    modifier = Modifier
                        .size(36.dp)
                        .border(1.dp, HairlineStrong, CircleShape)
                ) {
                    Icon(
                        imageVector = Icons.Rounded.KeyboardArrowDown,
                        contentDescription = "Scroll to latest message",
                        modifier = Modifier.size(20.dp)
                    )
                }
            }
        }

        // Composer dock
        HorizontalDivider(color = Hairline)
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .background(Obsidian)
                .padding(horizontal = 14.dp, vertical = 10.dp),
            horizontalAlignment = Alignment.CenterHorizontally
        ) {
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .widthIn(max = 760.dp)
                    .clip(RoundedCornerShape(24.dp))
                    .background(Charcoal)
                    .border(
                        width = 1.dp,
                        color = if (composerFocused) NeonGreen.copy(alpha = 0.55f) else HairlineStrong,
                        shape = RoundedCornerShape(24.dp)
                    )
            ) {
                // Attached file preview chip
                AnimatedVisibility(visible = attachedFile != null) {
                    attachedFile?.let { file ->
                        Row(
                            modifier = Modifier
                                .padding(start = 14.dp, end = 10.dp, top = 12.dp)
                                .clip(RoundedCornerShape(12.dp))
                                .background(SurfaceDark)
                                .border(1.dp, NeonGreen.copy(alpha = 0.35f), RoundedCornerShape(12.dp))
                                .padding(start = 10.dp, end = 4.dp, top = 6.dp, bottom = 6.dp),
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(8.dp)
                        ) {
                            Icon(
                                imageVector = Icons.Rounded.Description,
                                contentDescription = null,
                                tint = NeonGreen,
                                modifier = Modifier.size(16.dp)
                            )
                            Text(
                                text = "${file.name} · ${file.content.length} chars",
                                fontSize = 12.sp,
                                color = InkLight,
                                maxLines = 1,
                                overflow = TextOverflow.Ellipsis,
                                modifier = Modifier.weight(1f, fill = false)
                            )
                            IconButton(
                                onClick = { attachedFile = null },
                                modifier = Modifier.size(26.dp)
                            ) {
                                Icon(
                                    imageVector = Icons.Rounded.Close,
                                    contentDescription = "Remove attachment",
                                    tint = InkMuted,
                                    modifier = Modifier.size(15.dp)
                                )
                            }
                        }
                    }
                }

                Box(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(start = 18.dp, end = 18.dp, top = 14.dp, bottom = 8.dp)
                ) {
                    if (draft.isEmpty()) {
                        Text(
                            text = if (state.webSearchEnabled) {
                                "Ask anything with live web search…"
                            } else {
                                "Message REMAXai…"
                            },
                            color = InkSubtle,
                            fontSize = 15.sp
                        )
                    }
                    BasicTextField(
                        value = draft,
                        onValueChange = { draft = it },
                        textStyle = TextStyle(
                            color = InkLight,
                            fontSize = 15.sp,
                            lineHeight = 22.sp
                        ),
                        cursorBrush = SolidColor(NeonGreen),
                        maxLines = 6,
                        modifier = Modifier
                            .fillMaxWidth()
                            .onFocusChanged { composerFocused = it.isFocused }
                    )
                }

                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(start = 8.dp, end = 10.dp, bottom = 8.dp),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.SpaceBetween
                ) {
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(6.dp)
                    ) {
                        // Attachment button
                        IconButton(
                            onClick = {
                                filePicker.launch(
                                    arrayOf("text/*", "application/json", "application/xml", "application/octet-stream")
                                )
                            },
                            enabled = !state.isGenerating,
                            modifier = Modifier
                                .size(38.dp)
                                .clip(CircleShape)
                                .background(SurfaceDark)
                                .border(1.dp, Hairline, CircleShape)
                        ) {
                            Icon(
                                imageVector = Icons.Rounded.AttachFile,
                                contentDescription = "Attach text or code file",
                                tint = if (attachedFile != null) NeonGreen else InkMuted,
                                modifier = Modifier.size(18.dp)
                            )
                        }

                        // Web Search toggle
                        val activeSearch = state.webSearchEnabled
                        Row(
                            modifier = Modifier
                                .clip(RoundedCornerShape(18.dp))
                                .background(if (activeSearch) NeonGreenSoft else SurfaceDark)
                                .border(
                                    1.dp,
                                    if (activeSearch) NeonGreen.copy(alpha = 0.55f) else Hairline,
                                    RoundedCornerShape(18.dp)
                                )
                                .clickable(onClick = onToggleWebSearch)
                                .padding(horizontal = 12.dp, vertical = 8.dp),
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(6.dp)
                        ) {
                            Icon(
                                imageVector = Icons.Rounded.Public,
                                contentDescription = null,
                                tint = if (activeSearch) NeonGreenBright else InkMuted,
                                modifier = Modifier.size(15.dp)
                            )
                            Text(
                                text = "Search",
                                fontSize = 12.5.sp,
                                fontWeight = FontWeight.Medium,
                                color = if (activeSearch) NeonGreenBright else InkMuted
                            )
                        }
                    }

                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        Text(
                            text = state.preferences.model.shortName,
                            fontSize = 11.5.sp,
                            color = InkSubtle,
                            maxLines = 1
                        )

                        AnimatedContent(
                            targetState = state.isGenerating,
                            transitionSpec = { (fadeIn() + scaleIn()).togetherWith(fadeOut() + scaleOut()) },
                            label = "send_stop"
                        ) { generating ->
                            if (generating) {
                                IconButton(
                                    onClick = onStopGeneration,
                                    modifier = Modifier
                                        .size(38.dp)
                                        .clip(CircleShape)
                                        .background(Color(0x28FFFFFF))
                                ) {
                                    Icon(
                                        imageVector = Icons.Rounded.Stop,
                                        contentDescription = "Stop generating",
                                        tint = InkLight,
                                        modifier = Modifier.size(18.dp)
                                    )
                                }
                            } else {
                                val canSend = draft.isNotBlank() || attachedFile != null
                                IconButton(
                                    onClick = { submitDraft() },
                                    enabled = canSend,
                                    modifier = Modifier
                                        .size(38.dp)
                                        .clip(CircleShape)
                                        .background(if (canSend) NeonGreen else Color(0x16FFFFFF))
                                ) {
                                    Icon(
                                        imageVector = Icons.Rounded.ArrowUpward,
                                        contentDescription = "Send message",
                                        tint = if (canSend) Color(0xFF051109) else InkSubtle,
                                        modifier = Modifier.size(20.dp)
                                    )
                                }
                            }
                        }
                    }
                }
            }

            Spacer(modifier = Modifier.height(6.dp))
            Text(
                text = "REMAXai uses free-tier Gemini limits · Verify important facts",
                fontSize = 11.sp,
                color = InkSubtle,
                textAlign = TextAlign.Center,
                modifier = Modifier.fillMaxWidth()
            )
        }
    }
}

@Composable
private fun WelcomeEmptyState(
    serverKeyMissing: Boolean,
    isGenerating: Boolean,
    onPickStarter: (String, Boolean) -> Unit
) {
    LazyColumn(
        modifier = Modifier
            .fillMaxSize()
            .widthIn(max = 640.dp),
        contentPadding = PaddingValues(horizontal = 20.dp, vertical = 28.dp),
        horizontalAlignment = Alignment.CenterHorizontally,
        verticalArrangement = Arrangement.Center
    ) {
        item {
            Box(
                modifier = Modifier
                    .size(72.dp)
                    .clip(RoundedCornerShape(22.dp))
                    .background(
                        Brush.radialGradient(
                            colors = listOf(NeonGreen.copy(alpha = 0.22f), Color.Transparent)
                        )
                    ),
                contentAlignment = Alignment.Center
            ) {
                RemaxBrandMark(size = 50.dp)
            }
            Spacer(modifier = Modifier.height(16.dp))
            Text(
                text = "How can I help today?",
                style = MaterialTheme.typography.headlineLarge,
                textAlign = TextAlign.Center
            )
            Spacer(modifier = Modifier.height(8.dp))
            Text(
                text = "Ask questions, analyze attached text or code, and toggle Web Search for cited research.",
                style = MaterialTheme.typography.bodyMedium,
                textAlign = TextAlign.Center,
                modifier = Modifier.widthIn(max = 380.dp)
            )
        }

        if (serverKeyMissing) {
            item {
                Spacer(modifier = Modifier.height(18.dp))
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(16.dp))
                        .background(WarningBg)
                        .border(1.dp, WarningBorder, RoundedCornerShape(16.dp))
                        .padding(14.dp),
                    verticalAlignment = Alignment.Top,
                    horizontalArrangement = Arrangement.spacedBy(10.dp)
                ) {
                    Icon(
                        imageVector = Icons.Rounded.WarningAmber,
                        contentDescription = null,
                        tint = WarningText,
                        modifier = Modifier.size(18.dp)
                    )
                    Text(
                        text = "Live responses require GEMINI_API_KEY configured on the REMAXai server. Keys are never stored in this APK.",
                        color = WarningText,
                        fontSize = 12.5.sp,
                        lineHeight = 18.sp
                    )
                }
            }
        }

        item { Spacer(modifier = Modifier.height(26.dp)) }

        items(QUICK_STARTERS) { starter ->
            val icon = when {
                starter.webSearch -> Icons.Rounded.Public
                starter.title.contains("Code", ignoreCase = true) ||
                    starter.title.contains("Debug", ignoreCase = true) -> Icons.Rounded.Code
                starter.title.contains("Plan", ignoreCase = true) ||
                    starter.title.contains("Explain", ignoreCase = true) -> Icons.Rounded.Lightbulb
                else -> Icons.Rounded.AutoAwesome
            }
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(vertical = 5.dp)
                    .clip(RoundedCornerShape(18.dp))
                    .background(Charcoal)
                    .border(1.dp, Hairline, RoundedCornerShape(18.dp))
                    .clickable(enabled = !isGenerating) {
                        onPickStarter(starter.prompt, starter.webSearch)
                    }
                    .padding(14.dp),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(12.dp)
            ) {
                Box(
                    modifier = Modifier
                        .size(38.dp)
                        .clip(RoundedCornerShape(12.dp))
                        .background(if (starter.webSearch) NeonGreenSoft else SurfaceDark),
                    contentAlignment = Alignment.Center
                ) {
                    Icon(
                        imageVector = icon,
                        contentDescription = null,
                        tint = if (starter.webSearch) NeonGreen else InkMuted,
                        modifier = Modifier.size(19.dp)
                    )
                }
                Column(modifier = Modifier.weight(1f)) {
                    Text(
                        text = starter.title,
                        fontSize = 14.5.sp,
                        fontWeight = FontWeight.SemiBold,
                        color = InkLight
                    )
                    Spacer(modifier = Modifier.height(2.dp))
                    Text(
                        text = starter.prompt,
                        fontSize = 12.5.sp,
                        lineHeight = 17.sp,
                        color = InkMuted,
                        maxLines = 2,
                        overflow = TextOverflow.Ellipsis
                    )
                }
            }
        }
    }
}

@Composable
private fun UserMessageBubble(content: String) {
    Box(
        modifier = Modifier.fillMaxWidth(),
        contentAlignment = Alignment.CenterEnd
    ) {
        Text(
            text = content,
            fontSize = 15.sp,
            lineHeight = 22.sp,
            color = InkLight,
            modifier = Modifier
                .widthIn(max = 320.dp)
                .clip(RoundedCornerShape(topStart = 20.dp, topEnd = 20.dp, bottomStart = 20.dp, bottomEnd = 6.dp))
                .background(UserBubbleBg)
                .border(
                    1.dp,
                    NeonGreen.copy(alpha = 0.22f),
                    RoundedCornerShape(topStart = 20.dp, topEnd = 20.dp, bottomStart = 20.dp, bottomEnd = 6.dp)
                )
                .padding(horizontal = 16.dp, vertical = 12.dp)
        )
    }
}

@Composable
private fun AssistantMessageRow(
    message: ChatMessage,
    isStreaming: Boolean,
    isLatestAssistant: Boolean,
    isGenerating: Boolean,
    onRegenerate: (Boolean?) -> Unit
) {
    val clipboard = LocalClipboardManager.current
    var copied by remember { mutableStateOf(false) }

    LaunchedEffect(copied) {
        if (copied) {
            delay(1800)
            copied = false
        }
    }

    Row(
        modifier = Modifier.fillMaxWidth(),
        verticalAlignment = Alignment.Top,
        horizontalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        RemaxBrandMark(size = 26.dp, modifier = Modifier.padding(top = 1.dp))

        Column(modifier = Modifier.weight(1f)) {
            Row(
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(6.dp)
            ) {
                Text(
                    text = "REMAXai",
                    fontSize = 13.5.sp,
                    fontWeight = FontWeight.SemiBold,
                    color = InkLight
                )
                Text("·", color = InkSubtle, fontSize = 12.sp)
                Text(
                    text = message.model.shortName,
                    fontFamily = FontFamily.Monospace,
                    fontSize = 11.sp,
                    color = InkSubtle
                )
                if (message.webSearch) {
                    Text("·", color = InkSubtle, fontSize = 12.sp)
                    Text("Web", fontSize = 11.sp, color = NeonGreenBright, fontWeight = FontWeight.Medium)
                }
            }

            Spacer(modifier = Modifier.height(7.dp))

            when {
                message.error != null -> {
                    Column(
                        modifier = Modifier
                            .fillMaxWidth()
                            .clip(RoundedCornerShape(16.dp))
                            .background(ErrorBg)
                            .border(1.dp, ErrorBorder, RoundedCornerShape(16.dp))
                            .padding(14.dp),
                        verticalArrangement = Arrangement.spacedBy(10.dp)
                    ) {
                        Row(
                            verticalAlignment = Alignment.Top,
                            horizontalArrangement = Arrangement.spacedBy(8.dp)
                        ) {
                            Icon(
                                imageVector = Icons.Rounded.WarningAmber,
                                contentDescription = null,
                                tint = ErrorText,
                                modifier = Modifier.size(18.dp)
                            )
                            Text(
                                text = message.error.message,
                                color = ErrorText,
                                fontSize = 13.5.sp,
                                lineHeight = 20.sp
                            )
                        }
                        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                            if (message.error.retryable) {
                                OutlinedButton(
                                    onClick = { onRegenerate(null) },
                                    enabled = !isGenerating,
                                    shape = RoundedCornerShape(10.dp),
                                    contentPadding = PaddingValues(horizontal = 12.dp, vertical = 6.dp)
                                ) {
                                    Icon(
                                        imageVector = Icons.Rounded.Refresh,
                                        contentDescription = null,
                                        tint = ErrorText,
                                        modifier = Modifier.size(14.dp)
                                    )
                                    Spacer(modifier = Modifier.width(6.dp))
                                    Text("Retry", color = ErrorText, fontSize = 12.sp)
                                }
                            }
                            if (message.error.code == "SEARCH_UNAVAILABLE" || (message.webSearch && message.error.code == "RATE_LIMIT")) {
                                Button(
                                    onClick = { onRegenerate(false) },
                                    enabled = !isGenerating,
                                    shape = RoundedCornerShape(10.dp),
                                    colors = ButtonDefaults.buttonColors(
                                        containerColor = NeonGreenSoft,
                                        contentColor = NeonGreenBright
                                    ),
                                    contentPadding = PaddingValues(horizontal = 12.dp, vertical = 6.dp)
                                ) {
                                    Text("Retry without Web", fontSize = 12.sp)
                                }
                            }
                        }
                    }
                }
                isStreaming && message.content.isEmpty() -> {
                    TypingIndicator(isSearching = message.webSearch)
                }
                else -> {
                    MarkdownText(markdown = message.content)
                    if (isStreaming) {
                        StreamingPulseCursor()
                    }
                }
            }

            // Sources block
            if (!isStreaming && message.error == null && (message.sources.isNotEmpty() || !message.searchMessage.isNullOrBlank())) {
                Spacer(modifier = Modifier.height(14.dp))
                HorizontalDivider(color = Hairline)
                Spacer(modifier = Modifier.height(10.dp))

                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(6.dp)
                ) {
                    Icon(
                        imageVector = Icons.Rounded.Public,
                        contentDescription = null,
                        tint = when (message.searchStatus) {
                            SearchStatus.USED -> NeonGreen
                            SearchStatus.UNAVAILABLE -> WarningText
                            else -> InkMuted
                        },
                        modifier = Modifier.size(14.dp)
                    )
                    Text(
                        text = message.searchMessage ?: "${message.sources.size} sources",
                        fontSize = 12.sp,
                        fontWeight = FontWeight.Medium,
                        color = InkMuted
                    )
                }

                if (message.sources.isNotEmpty()) {
                    Spacer(modifier = Modifier.height(8.dp))
                    Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                        message.sources.forEach { src ->
                            SourceCard(src)
                        }
                    }
                }
            }

            // Actions under finished messages
            if (!isStreaming) {
                Spacer(modifier = Modifier.height(6.dp))
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(2.dp)
                ) {
                    if (message.error == null && message.content.isNotBlank()) {
                        TextButton(
                            onClick = {
                                clipboard.setText(AnnotatedString(message.content))
                                copied = true
                            },
                            contentPadding = PaddingValues(horizontal = 8.dp, vertical = 4.dp)
                        ) {
                            Icon(
                                imageVector = if (copied) Icons.Rounded.Check else Icons.Rounded.ContentCopy,
                                contentDescription = "Copy response",
                                tint = if (copied) NeonGreen else InkMuted,
                                modifier = Modifier.size(15.dp)
                            )
                            Spacer(modifier = Modifier.width(6.dp))
                            Text(
                                text = if (copied) "Copied" else "Copy",
                                fontSize = 12.sp,
                                color = if (copied) NeonGreenBright else InkMuted
                            )
                        }
                    }
                    if (isLatestAssistant) {
                        TextButton(
                            onClick = { onRegenerate(null) },
                            enabled = !isGenerating,
                            contentPadding = PaddingValues(horizontal = 8.dp, vertical = 4.dp)
                        ) {
                            Icon(
                                imageVector = Icons.Rounded.Refresh,
                                contentDescription = "Regenerate response",
                                tint = InkMuted,
                                modifier = Modifier.size(15.dp)
                            )
                            Spacer(modifier = Modifier.width(6.dp))
                            Text(
                                text = "Regenerate",
                                fontSize = 12.sp,
                                color = InkMuted
                            )
                        }
                    }
                }
            }
        }
    }
}

@Composable
private fun SourceCard(source: WebSource) {
    val uriHandler = LocalUriHandler.current
    Column(
        modifier = Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(14.dp))
            .background(Charcoal)
            .border(1.dp, Hairline, RoundedCornerShape(14.dp))
            .clickable {
                if (NetworkUtils.isSafeHttpUrl(source.url)) {
                    try {
                        uriHandler.openUri(source.url)
                    } catch (_: Exception) {
                        // Ignore if no browser available
                    }
                }
            }
            .padding(12.dp)
    ) {
        Row(
            modifier = Modifier.fillMaxWidth(),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(8.dp)
        ) {
            Box(
                modifier = Modifier
                    .size(7.dp)
                    .clip(CircleShape)
                    .background(NeonGreen)
            )
            Text(
                text = source.title.ifBlank { source.domain },
                fontSize = 13.sp,
                fontWeight = FontWeight.Medium,
                color = InkLight,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis,
                modifier = Modifier.weight(1f)
            )
            Icon(
                imageVector = Icons.Rounded.OpenInNew,
                contentDescription = "Open source",
                tint = InkSubtle,
                modifier = Modifier.size(14.dp)
            )
        }
        if (source.snippet.isNotBlank()) {
            Spacer(modifier = Modifier.height(5.dp))
            Text(
                text = source.snippet,
                fontSize = 12.sp,
                lineHeight = 17.sp,
                color = InkMuted,
                maxLines = 2,
                overflow = TextOverflow.Ellipsis
            )
        }
        Spacer(modifier = Modifier.height(4.dp))
        Text(
            text = source.domain.ifBlank { source.url },
            fontFamily = FontFamily.Monospace,
            fontSize = 11.sp,
            color = InkSubtle,
            maxLines = 1,
            overflow = TextOverflow.Ellipsis
        )
    }
}

@Composable
private fun StreamingPulseCursor() {
    val transition = rememberInfiniteTransition(label = "cursor")
    val alpha by transition.animateFloat(
        initialValue = 0.25f,
        targetValue = 1f,
        animationSpec = infiniteRepeatable(tween(420, easing = LinearEasing), RepeatMode.Reverse),
        label = "cursor_alpha"
    )
    Spacer(modifier = Modifier.height(4.dp))
    Box(
        modifier = Modifier
            .size(width = 8.dp, height = 14.dp)
            .alpha(alpha)
            .clip(RoundedCornerShape(3.dp))
            .background(NeonGreen)
    )
}

@Composable
private fun TypingIndicator(isSearching: Boolean) {
    val transition = rememberInfiniteTransition(label = "typing")
    val a1 by transition.animateFloat(
        initialValue = 0.25f,
        targetValue = 1f,
        animationSpec = infiniteRepeatable(tween(550, easing = LinearEasing), RepeatMode.Reverse),
        label = "d1"
    )
    val a2 by transition.animateFloat(
        initialValue = 0.25f,
        targetValue = 1f,
        animationSpec = infiniteRepeatable(tween(550, delayMillis = 150, easing = LinearEasing), RepeatMode.Reverse),
        label = "d2"
    )
    val a3 by transition.animateFloat(
        initialValue = 0.25f,
        targetValue = 1f,
        animationSpec = infiniteRepeatable(tween(550, delayMillis = 300, easing = LinearEasing), RepeatMode.Reverse),
        label = "d3"
    )

    Row(
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(8.dp),
        modifier = Modifier.padding(vertical = 6.dp)
    ) {
        Row(horizontalArrangement = Arrangement.spacedBy(4.dp)) {
            Box(Modifier.size(6.dp).alpha(a1).clip(CircleShape).background(NeonGreen))
            Box(Modifier.size(6.dp).alpha(a2).clip(CircleShape).background(NeonGreen))
            Box(Modifier.size(6.dp).alpha(a3).clip(CircleShape).background(NeonGreen))
        }
        Text(
            text = if (isSearching) "Searching the web & thinking…" else "Thinking…",
            fontSize = 13.sp,
            color = InkMuted
        )
    }
}
