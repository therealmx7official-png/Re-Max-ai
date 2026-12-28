package com.mx7.remaxai.ui.screens

import androidx.compose.animation.core.LinearEasing
import androidx.compose.animation.core.RepeatMode
import androidx.compose.animation.core.animateFloat
import androidx.compose.animation.core.infiniteRepeatable
import androidx.compose.animation.core.rememberInfiniteTransition
import androidx.compose.animation.core.tween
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
import androidx.compose.material.icons.rounded.Check
import androidx.compose.material.icons.rounded.ContentCopy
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
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.alpha
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.platform.LocalClipboardManager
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
import com.mx7.remaxai.ui.theme.Obsidian
import com.mx7.remaxai.ui.theme.SurfaceDark
import com.mx7.remaxai.ui.theme.WarningBg
import com.mx7.remaxai.ui.theme.WarningBorder
import com.mx7.remaxai.ui.theme.WarningText
import com.mx7.remaxai.util.NetworkUtils
import kotlinx.coroutines.delay

@Composable
fun ChatScreen(
    state: RemaxUiState,
    onSendMessage: (String, Boolean?) -> Unit,
    onToggleWebSearch: () -> Unit,
    onStopGeneration: () -> Unit,
    onRegenerate: (String, Boolean?) -> Unit,
    onRetryConnectivity: () -> Unit
) {
    var draft by remember { mutableStateOf("") }
    val messages = state.activeConversation?.messages.orEmpty()
    val listState = rememberLazyListState()
    val lastAssistantId = remember(messages) {
        messages.lastOrNull { it.role == MessageRole.ASSISTANT }?.id
    }

    LaunchedEffect(messages.size, messages.lastOrNull()?.content?.length) {
        if (messages.isNotEmpty()) {
            listState.animateScrollToItem(messages.lastIndex)
        }
    }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(Obsidian)
            .imePadding()
    ) {
        // Offline status banner
        if (state.isOffline) {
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
                TextButton(onClick = onRetryConnectivity) {
                    Text("Retry", color = WarningText, fontWeight = FontWeight.SemiBold, fontSize = 12.sp)
                }
            }
        }

        // Main chat area
        Box(modifier = Modifier.weight(1f).fillMaxWidth()) {
            if (messages.isEmpty()) {
                WelcomeEmptyState(
                    serverKeyMissing = state.serverKeyMissing,
                    isGenerating = state.isGenerating,
                    onPickStarter = { prompt, useSearch -> onSendMessage(prompt, useSearch) }
                )
            } else {
                LazyColumn(
                    state = listState,
                    modifier = Modifier.fillMaxSize(),
                    contentPadding = PaddingValues(horizontal = 16.dp, vertical = 18.dp),
                    verticalArrangement = Arrangement.spacedBy(20.dp)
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
        }

        // Composer
        HorizontalDivider(color = Hairline)
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .background(Obsidian)
                .padding(horizontal = 14.dp, vertical = 10.dp)
        ) {
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .clip(RoundedCornerShape(20.dp))
                    .background(Charcoal)
                    .border(1.dp, HairlineStrong, RoundedCornerShape(20.dp))
            ) {
                Box(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(start = 16.dp, end = 16.dp, top = 14.dp, bottom = 8.dp)
                ) {
                    if (draft.isEmpty()) {
                        Text(
                            text = if (state.webSearchEnabled) {
                                "Ask REMAXai — web search is on…"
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
                        modifier = Modifier.fillMaxWidth()
                    )
                }

                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(start = 10.dp, end = 10.dp, bottom = 8.dp),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.SpaceBetween
                ) {
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        val activeSearch = state.webSearchEnabled
                        Row(
                            modifier = Modifier
                                .clip(RoundedCornerShape(12.dp))
                                .background(
                                    if (activeSearch) NeonGreen.copy(alpha = 0.14f) else SurfaceDark
                                )
                                .border(
                                    1.dp,
                                    if (activeSearch) NeonGreen.copy(alpha = 0.55f) else Hairline,
                                    RoundedCornerShape(12.dp)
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
                                modifier = Modifier.size(16.dp)
                            )
                            Text(
                                text = "Web Search",
                                fontSize = 12.5.sp,
                                fontWeight = FontWeight.Medium,
                                color = if (activeSearch) NeonGreenBright else InkMuted
                            )
                        }

                        Text(
                            text = state.preferences.model.shortName,
                            fontSize = 12.sp,
                            color = InkSubtle
                        )
                    }

                    if (state.isGenerating) {
                        IconButton(
                            onClick = onStopGeneration,
                            modifier = Modifier
                                .size(40.dp)
                                .clip(RoundedCornerShape(12.dp))
                                .background(Color(0x1FFFFFFF))
                        ) {
                            Icon(
                                imageVector = Icons.Rounded.Stop,
                                contentDescription = "Stop generating",
                                tint = InkLight,
                                modifier = Modifier.size(18.dp)
                            )
                        }
                    } else {
                        val canSend = draft.isNotBlank()
                        IconButton(
                            onClick = {
                                val text = draft.trim()
                                if (text.isNotEmpty()) {
                                    draft = ""
                                    onSendMessage(text, null)
                                }
                            },
                            enabled = canSend,
                            modifier = Modifier
                                .size(40.dp)
                                .clip(RoundedCornerShape(12.dp))
                                .background(if (canSend) NeonGreen else Color(0x14FFFFFF))
                        ) {
                            Icon(
                                imageVector = Icons.Rounded.ArrowUpward,
                                contentDescription = "Send message",
                                tint = if (canSend) Color(0xFF06120A) else InkSubtle,
                                modifier = Modifier.size(20.dp)
                            )
                        }
                    }
                }
            }

            Spacer(modifier = Modifier.height(6.dp))
            Text(
                text = "REMAXai uses free-tier Gemini API limits and can make mistakes.",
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
        modifier = Modifier.fillMaxSize(),
        contentPadding = PaddingValues(horizontal = 20.dp, vertical = 28.dp),
        horizontalAlignment = Alignment.CenterHorizontally,
        verticalArrangement = Arrangement.Center
    ) {
        item {
            RemaxBrandMark(size = 44.dp)
            Spacer(modifier = Modifier.height(18.dp))
            Text(
                text = "What should we solve today?",
                style = MaterialTheme.typography.headlineLarge,
                textAlign = TextAlign.Center
            )
            Spacer(modifier = Modifier.height(10.dp))
            Text(
                text = "Native Gemini chat with optional live web research, Markdown formatting, and persistent local history.",
                style = MaterialTheme.typography.bodyMedium,
                textAlign = TextAlign.Center,
                modifier = Modifier.widthIn(max = 420.dp)
            )
        }

        if (serverKeyMissing) {
            item {
                Spacer(modifier = Modifier.height(18.dp))
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(14.dp))
                        .background(WarningBg)
                        .border(1.dp, WarningBorder, RoundedCornerShape(14.dp))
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
                        text = "Live responses require GEMINI_API_KEY configured on the REMAXai server. Keys are never stored inside this APK.",
                        color = WarningText,
                        fontSize = 12.5.sp,
                        lineHeight = 18.sp
                    )
                }
            }
        }

        item { Spacer(modifier = Modifier.height(26.dp)) }

        items(QUICK_STARTERS) { starter ->
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(vertical = 5.dp)
                    .clip(RoundedCornerShape(16.dp))
                    .background(Charcoal)
                    .border(1.dp, Hairline, RoundedCornerShape(16.dp))
                    .clickable(enabled = !isGenerating) {
                        onPickStarter(starter.prompt, starter.webSearch)
                    }
                    .padding(16.dp)
            ) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.SpaceBetween
                ) {
                    Text(
                        text = starter.title,
                        fontSize = 15.sp,
                        fontWeight = FontWeight.SemiBold,
                        color = InkLight
                    )
                    if (starter.webSearch) {
                        Icon(
                            imageVector = Icons.Rounded.Public,
                            contentDescription = "Uses web search",
                            tint = NeonGreen,
                            modifier = Modifier.size(16.dp)
                        )
                    }
                }
                Spacer(modifier = Modifier.height(6.dp))
                Text(
                    text = starter.prompt,
                    fontSize = 12.5.sp,
                    lineHeight = 18.sp,
                    color = InkMuted
                )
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
                .widthIn(max = 310.dp)
                .clip(RoundedCornerShape(topStart = 18.dp, topEnd = 18.dp, bottomStart = 18.dp, bottomEnd = 6.dp))
                .background(Color(0xFF18201C))
                .border(
                    1.dp,
                    Hairline,
                    RoundedCornerShape(topStart = 18.dp, topEnd = 18.dp, bottomStart = 18.dp, bottomEnd = 6.dp)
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
        horizontalArrangement = Arrangement.spacedBy(10.dp)
    ) {
        RemaxBrandMark(size = 24.dp, modifier = Modifier.padding(top = 2.dp))

        Column(modifier = Modifier.weight(1f)) {
            Row(
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(6.dp)
            ) {
                Text(
                    text = "REMAXai",
                    fontSize = 13.sp,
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
                    Text("Web", fontSize = 11.sp, color = NeonGreenBright)
                }
            }

            Spacer(modifier = Modifier.height(6.dp))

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
                            if (message.error.code == "SEARCH_UNAVAILABLE") {
                                Button(
                                    onClick = { onRegenerate(false) },
                                    enabled = !isGenerating,
                                    shape = RoundedCornerShape(10.dp),
                                    colors = ButtonDefaults.buttonColors(
                                        containerColor = NeonGreen.copy(alpha = 0.18f),
                                        contentColor = NeonGreenBright
                                    ),
                                    contentPadding = PaddingValues(horizontal = 12.dp, vertical = 6.dp)
                                ) {
                                    Text("Retry without Web Search", fontSize = 12.sp)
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
                }
            }

            // Sources block
            if (!isStreaming && message.error == null && (message.sources.isNotEmpty() || !message.searchMessage.isNullOrBlank())) {
                Spacer(modifier = Modifier.height(12.dp))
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
                    horizontalArrangement = Arrangement.spacedBy(4.dp)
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
            .clip(RoundedCornerShape(12.dp))
            .background(Charcoal)
            .border(1.dp, Hairline, RoundedCornerShape(12.dp))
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
            horizontalArrangement = Arrangement.SpaceBetween
        ) {
            Text(
                text = source.title.ifBlank { source.domain },
                fontSize = 13.sp,
                fontWeight = FontWeight.Medium,
                color = InkLight,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis,
                modifier = Modifier.weight(1f)
            )
            Spacer(modifier = Modifier.width(8.dp))
            Icon(
                imageVector = Icons.Rounded.OpenInNew,
                contentDescription = "Open source",
                tint = InkSubtle,
                modifier = Modifier.size(14.dp)
            )
        }
        if (source.snippet.isNotBlank()) {
            Spacer(modifier = Modifier.height(4.dp))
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
