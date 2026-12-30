package com.mx7.remaxai.ui.screens

import android.Manifest
import android.content.ContentValues
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.net.Uri
import android.os.Build
import android.os.Environment
import android.provider.MediaStore
import android.provider.OpenableColumns
import android.util.Base64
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
import androidx.compose.foundation.Image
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
import androidx.compose.foundation.layout.heightIn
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
import androidx.compose.material.icons.rounded.AddPhotoAlternate
import androidx.compose.material.icons.rounded.ArrowUpward
import androidx.compose.material.icons.rounded.AttachFile
import androidx.compose.material.icons.rounded.AutoAwesome
import androidx.compose.material.icons.rounded.Check
import androidx.compose.material.icons.rounded.Close
import androidx.compose.material.icons.rounded.Code
import androidx.compose.material.icons.rounded.ContentCopy
import androidx.compose.material.icons.rounded.Description
import androidx.compose.material.icons.rounded.Download
import androidx.compose.material.icons.rounded.Edit
import androidx.compose.material.icons.rounded.KeyboardArrowDown
import androidx.compose.material.icons.rounded.Lightbulb
import androidx.compose.material.icons.rounded.Mic
import androidx.compose.material.icons.rounded.OpenInNew
import androidx.compose.material.icons.rounded.Public
import androidx.compose.material.icons.rounded.Refresh
import androidx.compose.material.icons.rounded.Share
import androidx.compose.material.icons.rounded.Stop
import androidx.compose.material.icons.rounded.VolumeOff
import androidx.compose.material.icons.rounded.WarningAmber
import androidx.compose.material.icons.rounded.WifiOff
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.OutlinedTextFieldDefaults
import androidx.compose.material3.SmallFloatingActionButton
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.derivedStateOf
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.produceState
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
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.layout.ContentScale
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
import androidx.core.content.ContextCompat
import androidx.core.content.FileProvider
import com.mx7.remaxai.data.ChatImageData
import com.mx7.remaxai.data.ChatMessage
import com.mx7.remaxai.data.IntelligenceMode
import com.mx7.remaxai.data.MessageRole
import com.mx7.remaxai.data.QUICK_STARTERS
import com.mx7.remaxai.data.SearchStatus
import com.mx7.remaxai.data.VoiceLanguage
import com.mx7.remaxai.data.VoiceState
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
import java.io.ByteArrayOutputStream
import java.io.File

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
private const val MAX_IMAGE_UPLOAD_BYTES = 6 * 1024 * 1024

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
    if (!allowedMime && ext !in TEXT_EXTENSIONS) return null

    return resolver.openInputStream(uri)?.use { stream ->
        val buffer = ByteArray(4096)
        val out = ByteArrayOutputStream()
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
        val content = if (decoded.length > MAX_ATTACHMENT_CHARS) decoded.take(MAX_ATTACHMENT_CHARS) else decoded
        if (content.isBlank()) null else AttachedTextFile(displayName, content, truncated)
    }
}

private fun readImageAsDataUrl(context: Context, uri: Uri): Pair<String, String>? {
    val resolver = context.contentResolver
    val mime = resolver.getType(uri).orEmpty().lowercase().ifBlank { "image/png" }
    if (mime != "image/png" && mime != "image/jpeg" && mime != "image/webp") return null
    val bytes = resolver.openInputStream(uri)?.use { stream ->
        val out = ByteArrayOutputStream()
        val buf = ByteArray(8192)
        var total = 0
        while (total <= MAX_IMAGE_UPLOAD_BYTES) {
            val read = stream.read(buf)
            if (read <= 0) break
            total += read
            if (total > MAX_IMAGE_UPLOAD_BYTES) return null
            out.write(buf, 0, read)
        }
        out.toByteArray()
    } ?: return null
    if (bytes.isEmpty()) return null
    val b64 = Base64.encodeToString(bytes, Base64.NO_WRAP)
    return "data:$mime;base64,$b64" to mime
}

private fun decodeDataUrlBitmap(dataUrl: String): Bitmap? {
    val base64Part = dataUrl.substringAfter("base64,", "")
    if (base64Part.isBlank()) return null
    return try {
        val bytes = Base64.decode(base64Part, Base64.DEFAULT)
        BitmapFactory.decodeByteArray(bytes, 0, bytes.size)
    } catch (_: Exception) {
        null
    }
}

private fun saveImageToGallery(context: Context, image: ChatImageData): Boolean {
    return try {
        val base64Part = image.dataUrl.substringAfter("base64,", "")
        if (base64Part.isBlank()) return false
        val bytes = Base64.decode(base64Part, Base64.DEFAULT)
        val fileName = "REMAXai_${System.currentTimeMillis()}.png"
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            val values = ContentValues().apply {
                put(MediaStore.Images.Media.DISPLAY_NAME, fileName)
                put(MediaStore.Images.Media.MIME_TYPE, "image/png")
                put(MediaStore.Images.Media.RELATIVE_PATH, "${Environment.DIRECTORY_PICTURES}/REMAXai")
            }
            val uri = context.contentResolver.insert(MediaStore.Images.Media.EXTERNAL_CONTENT_URI, values)
                ?: return false
            context.contentResolver.openOutputStream(uri)?.use { it.write(bytes) } ?: return false
            true
        } else {
            val dir = File(context.cacheDir, "shared_images").apply { mkdirs() }
            File(dir, fileName).writeBytes(bytes)
            true
        }
    } catch (_: Exception) {
        false
    }
}

private fun shareImage(context: Context, image: ChatImageData): Boolean {
    return try {
        val base64Part = image.dataUrl.substringAfter("base64,", "")
        if (base64Part.isBlank()) return false
        val bytes = Base64.decode(base64Part, Base64.DEFAULT)
        val dir = File(context.cacheDir, "shared_images").apply { mkdirs() }
        val file = File(dir, "remaxai_share_${System.currentTimeMillis()}.png")
        file.writeBytes(bytes)
        val uri = FileProvider.getUriForFile(context, "${context.packageName}.fileprovider", file)
        val intent = Intent(Intent.ACTION_SEND).apply {
            type = "image/png"
            putExtra(Intent.EXTRA_STREAM, uri)
            addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
        }
        context.startActivity(Intent.createChooser(intent, "Share REMAXai image"))
        true
    } catch (_: Exception) {
        false
    }
}

@Composable
fun ChatScreen(
    state: RemaxUiState,
    onSendMessage: (String, Boolean?, IntelligenceMode?) -> Unit,
    onSetMode: (IntelligenceMode) -> Unit,
    onToggleWebSearch: () -> Unit,
    onStopGeneration: () -> Unit,
    onRegenerate: (String, Boolean?) -> Unit,
    onGenerateImage: (String, String, (String?) -> Unit) -> Unit,
    onEditImage: (String, String, String, String, (String?) -> Unit) -> Unit,
    onUpdateVoiceLanguage: (VoiceLanguage) -> Unit,
    onStartVoice: () -> Unit,
    onInterruptVoice: () -> Unit,
    onStopVoice: () -> Unit,
    onRetryConnectivity: () -> Unit,
    onShowMessage: (String) -> Unit
) {
    val context = LocalContext.current
    val scope = rememberCoroutineScope()
    var draft by remember { mutableStateOf("") }
    var attachedFile by remember { mutableStateOf<AttachedTextFile?>(null) }
    var composerFocused by remember { mutableStateOf(false) }

    var showImageDialog by remember { mutableStateOf(false) }
    var imageEditTarget by remember { mutableStateOf<ChatImageData?>(null) }
    var showVoiceDialog by remember { mutableStateOf(false) }

    val messages = state.activeConversation?.messages.orEmpty()
    val listState = rememberLazyListState()
    val lastAssistantId = remember(messages) {
        messages.lastOrNull { it.role == MessageRole.ASSISTANT }?.id
    }
    val showScrollToBottom by remember {
        derivedStateOf { messages.isNotEmpty() && listState.canScrollForward }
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

    val micPermissionLauncher = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.RequestPermission()
    ) { granted ->
        if (granted) {
            onStartVoice()
        } else {
            onShowMessage("Microphone permission is required for live voice conversation.")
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
        onSendMessage(composed, null, null)
    }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(Obsidian)
            .imePadding()
    ) {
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
                Icon(Icons.Rounded.WifiOff, contentDescription = null, tint = WarningText, modifier = Modifier.size(18.dp))
                Text(
                    text = "You are offline. Reconnect to send messages.",
                    color = WarningText,
                    fontSize = 12.5.sp,
                    modifier = Modifier.weight(1f)
                )
                TextButton(onClick = onRetryConnectivity, contentPadding = PaddingValues(horizontal = 10.dp, vertical = 4.dp)) {
                    Text("Retry", color = WarningText, fontWeight = FontWeight.SemiBold, fontSize = 12.sp)
                }
            }
        }

        Box(
            modifier = Modifier
                .weight(1f)
                .fillMaxWidth(),
            contentAlignment = Alignment.Center
        ) {
            if (messages.isEmpty()) {
                WelcomeEmptyState(
                    serverKeyMissing = state.serverKeyMissing,
                    activeMode = state.activeMode,
                    researchReady = state.capabilities.research,
                    isGenerating = state.isGenerating,
                    onPickStarter = { prompt, useSearch, mode -> onSendMessage(prompt, useSearch, mode) }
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
                            UserMessageBubble(msg)
                        } else {
                            AssistantMessageRow(
                                message = msg,
                                isStreaming = state.isGenerating && msg.id == state.streamingMessageId,
                                isLatestAssistant = msg.id == lastAssistantId,
                                isGenerating = state.isGenerating,
                                onRegenerate = { overrideSearch -> onRegenerate(msg.id, overrideSearch) },
                                onEditImage = { img ->
                                    imageEditTarget = img
                                    showImageDialog = true
                                },
                                onShowMessage = onShowMessage
                            )
                        }
                    }
                }
            }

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
                            if (messages.isNotEmpty()) listState.animateScrollToItem(messages.lastIndex)
                        }
                    },
                    shape = CircleShape,
                    containerColor = SurfaceRaised,
                    contentColor = InkLight,
                    modifier = Modifier
                        .size(36.dp)
                        .border(1.dp, HairlineStrong, CircleShape)
                ) {
                    Icon(Icons.Rounded.KeyboardArrowDown, contentDescription = "Scroll to latest message", modifier = Modifier.size(20.dp))
                }
            }
        }

        // Composer dock
        HorizontalDivider(color = Hairline)
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .background(Obsidian)
                .padding(horizontal = 12.dp, vertical = 10.dp),
            horizontalAlignment = Alignment.CenterHorizontally
        ) {
            // Intelligence Mode segmented bar
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .widthIn(max = 760.dp)
                    .padding(bottom = 8.dp)
                    .clip(RoundedCornerShape(14.dp))
                    .background(Charcoal)
                    .border(1.dp, Hairline, RoundedCornerShape(14.dp))
                    .padding(4.dp),
                horizontalArrangement = Arrangement.spacedBy(4.dp)
            ) {
                IntelligenceMode.entries.forEach { m ->
                    val selected = state.activeMode == m
                    Box(
                        modifier = Modifier
                            .weight(1f)
                            .clip(RoundedCornerShape(10.dp))
                            .background(if (selected) NeonGreen else Color.Transparent)
                            .clickable(enabled = !state.isGenerating) { onSetMode(m) }
                            .padding(vertical = 7.dp),
                        contentAlignment = Alignment.Center
                    ) {
                        Text(
                            text = m.shortLabel,
                            fontSize = 12.sp,
                            fontWeight = FontWeight.SemiBold,
                            color = if (selected) Color(0xFF051109) else InkMuted,
                            maxLines = 1
                        )
                    }
                }
            }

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
                            Icon(Icons.Rounded.Description, contentDescription = null, tint = NeonGreen, modifier = Modifier.size(16.dp))
                            Text(
                                text = "${file.name} · ${file.content.length} chars",
                                fontSize = 12.sp,
                                color = InkLight,
                                maxLines = 1,
                                overflow = TextOverflow.Ellipsis,
                                modifier = Modifier.weight(1f, fill = false)
                            )
                            IconButton(onClick = { attachedFile = null }, modifier = Modifier.size(26.dp)) {
                                Icon(Icons.Rounded.Close, contentDescription = "Remove attachment", tint = InkMuted, modifier = Modifier.size(15.dp))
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
                            text = when (state.activeMode) {
                                IntelligenceMode.DEEP_RESEARCH -> "Ask a research question for a cited report…"
                                IntelligenceMode.THINK -> "Ask a complex question to analyze carefully…"
                                IntelligenceMode.QUICK -> "Message REMAXai…"
                            },
                            color = InkSubtle,
                            fontSize = 15.sp
                        )
                    }
                    BasicTextField(
                        value = draft,
                        onValueChange = { draft = it },
                        textStyle = TextStyle(color = InkLight, fontSize = 15.sp, lineHeight = 22.sp),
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
                        IconButton(
                            onClick = {
                                filePicker.launch(arrayOf("text/*", "application/json", "application/xml", "application/octet-stream"))
                            },
                            enabled = !state.isGenerating,
                            modifier = Modifier
                                .size(38.dp)
                                .clip(CircleShape)
                                .background(SurfaceDark)
                                .border(1.dp, Hairline, CircleShape)
                        ) {
                            Icon(
                                Icons.Rounded.AttachFile,
                                contentDescription = "Attach text or code file",
                                tint = if (attachedFile != null) NeonGreen else InkMuted,
                                modifier = Modifier.size(18.dp)
                            )
                        }

                        IconButton(
                            onClick = {
                                imageEditTarget = null
                                showImageDialog = true
                            },
                            enabled = !state.isGenerating,
                            modifier = Modifier
                                .size(38.dp)
                                .clip(CircleShape)
                                .background(SurfaceDark)
                                .border(1.dp, Hairline, CircleShape)
                        ) {
                            Icon(
                                Icons.Rounded.AddPhotoAlternate,
                                contentDescription = "Generate or edit image",
                                tint = InkMuted,
                                modifier = Modifier.size(18.dp)
                            )
                        }

                        IconButton(
                            onClick = { showVoiceDialog = true },
                            enabled = !state.isGenerating,
                            modifier = Modifier
                                .size(38.dp)
                                .clip(CircleShape)
                                .background(SurfaceDark)
                                .border(1.dp, Hairline, CircleShape)
                        ) {
                            Icon(
                                Icons.Rounded.Mic,
                                contentDescription = "Voice conversation",
                                tint = InkMuted,
                                modifier = Modifier.size(18.dp)
                            )
                        }

                        if (state.activeMode != IntelligenceMode.DEEP_RESEARCH) {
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
                                    .padding(horizontal = 10.dp, vertical = 8.dp),
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.spacedBy(5.dp)
                            ) {
                                Icon(
                                    Icons.Rounded.Public,
                                    contentDescription = null,
                                    tint = if (activeSearch) NeonGreenBright else InkMuted,
                                    modifier = Modifier.size(15.dp)
                                )
                                Text(
                                    text = "Web",
                                    fontSize = 12.sp,
                                    fontWeight = FontWeight.Medium,
                                    color = if (activeSearch) NeonGreenBright else InkMuted
                                )
                            }
                        }
                    }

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
                                Icon(Icons.Rounded.Stop, contentDescription = "Stop generating", tint = InkLight, modifier = Modifier.size(18.dp))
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
                                    Icons.Rounded.ArrowUpward,
                                    contentDescription = "Send message",
                                    tint = if (canSend) Color(0xFF051109) else InkSubtle,
                                    modifier = Modifier.size(20.dp)
                                )
                            }
                        }
                    }
                }
            }

            Spacer(modifier = Modifier.height(6.dp))
            Text(
                text = "I'm an AI, and I can make mistakes. Please verify important information.",
                fontSize = 11.sp,
                color = InkSubtle,
                textAlign = TextAlign.Center,
                modifier = Modifier.fillMaxWidth()
            )
        }
    }

    if (showImageDialog) {
        ImageStudioDialog(
            initialEditImage = imageEditTarget,
            imagesAvailable = state.capabilities.imageGeneration,
            busy = state.imageBusy,
            onDismiss = { showImageDialog = false },
            onGenerate = { prompt, size, onResult -> onGenerateImage(prompt, size, onResult) },
            onEdit = { prompt, dataUrl, mime, size, onResult -> onEditImage(prompt, dataUrl, mime, size, onResult) }
        )
    }

    if (showVoiceDialog) {
        VoiceConversationDialog(
            voiceState = state.voiceState,
            voiceError = state.voiceError,
            voiceLanguage = state.preferences.voiceLanguage,
            voiceAvailable = state.capabilities.voiceRealtime,
            userTranscript = state.voiceUserTranscript,
            assistantTranscript = state.voiceAssistantTranscript,
            onChangeLanguage = onUpdateVoiceLanguage,
            onStart = {
                val granted = ContextCompat.checkSelfPermission(
                    context,
                    Manifest.permission.RECORD_AUDIO
                ) == PackageManager.PERMISSION_GRANTED
                if (granted) {
                    onStartVoice()
                } else {
                    micPermissionLauncher.launch(Manifest.permission.RECORD_AUDIO)
                }
            },
            onInterrupt = onInterruptVoice,
            onStop = onStopVoice,
            onDismiss = {
                onStopVoice()
                showVoiceDialog = false
            }
        )
    }
}

@Composable
private fun ImageStudioDialog(
    initialEditImage: ChatImageData?,
    imagesAvailable: Boolean,
    busy: Boolean,
    onDismiss: () -> Unit,
    onGenerate: (String, String, (String?) -> Unit) -> Unit,
    onEdit: (String, String, String, String, (String?) -> Unit) -> Unit
) {
    val context = LocalContext.current
    val scope = rememberCoroutineScope()
    var isEditTab by remember(initialEditImage) { mutableStateOf(initialEditImage != null) }
    var prompt by remember { mutableStateOf("") }
    var size by remember { mutableStateOf("1024x1024") }
    var sourceDataUrl by remember(initialEditImage) { mutableStateOf(initialEditImage?.dataUrl) }
    var sourceMime by remember(initialEditImage) { mutableStateOf(initialEditImage?.mimeType ?: "image/png") }
    var errorMsg by remember { mutableStateOf<String?>(null) }

    val imagePicker = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.OpenDocument()
    ) { uri: Uri? ->
        if (uri != null) {
            scope.launch {
                val loaded = withContext(Dispatchers.IO) { readImageAsDataUrl(context, uri) }
                if (loaded != null) {
                    sourceDataUrl = loaded.first
                    sourceMime = loaded.second
                    errorMsg = null
                } else {
                    errorMsg = "Select a PNG, JPEG, or WebP image under 6 MB."
                }
            }
        }
    }

    AlertDialog(
        onDismissRequest = { if (!busy) onDismiss() },
        containerColor = Charcoal,
        titleContentColor = InkLight,
        title = { Text("Image Studio", fontWeight = FontWeight.SemiBold) },
        text = {
            Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(10.dp))
                        .background(Obsidian)
                        .padding(4.dp),
                    horizontalArrangement = Arrangement.spacedBy(4.dp)
                ) {
                    listOf(false to "Generate", true to "Edit").forEach { (tabEdit, label) ->
                        Box(
                            modifier = Modifier
                                .weight(1f)
                                .clip(RoundedCornerShape(8.dp))
                                .background(if (isEditTab == tabEdit) NeonGreen else Color.Transparent)
                                .clickable(enabled = !busy) { isEditTab = tabEdit }
                                .padding(vertical = 7.dp),
                            contentAlignment = Alignment.Center
                        ) {
                            Text(
                                text = label,
                                fontSize = 12.sp,
                                fontWeight = FontWeight.SemiBold,
                                color = if (isEditTab == tabEdit) Color(0xFF06120A) else InkMuted
                            )
                        }
                    }
                }

                if (!imagesAvailable) {
                    Text(
                        text = "Requires OPENAI_API_KEY configured on the REMAXai server. No placeholder images are generated.",
                        color = WarningText,
                        fontSize = 11.5.sp
                    )
                }

                if (isEditTab) {
                    OutlinedButton(
                        onClick = { imagePicker.launch(arrayOf("image/png", "image/jpeg", "image/webp")) },
                        enabled = !busy,
                        modifier = Modifier.fillMaxWidth()
                    ) {
                        Icon(Icons.Rounded.AddPhotoAlternate, contentDescription = null, modifier = Modifier.size(16.dp))
                        Spacer(modifier = Modifier.width(6.dp))
                        Text(if (sourceDataUrl != null) "Image ready (tap to change)" else "Pick image to edit", fontSize = 12.sp)
                    }
                }

                OutlinedTextField(
                    value = prompt,
                    onValueChange = { prompt = it },
                    label = { Text(if (isEditTab) "Describe the edit" else "Describe the image") },
                    minLines = 2,
                    maxLines = 4,
                    enabled = !busy,
                    colors = OutlinedTextFieldDefaults.colors(
                        focusedBorderColor = NeonGreen,
                        unfocusedBorderColor = HairlineStrong,
                        focusedTextColor = InkLight,
                        unfocusedTextColor = InkLight,
                        cursorColor = NeonGreen
                    ),
                    modifier = Modifier.fillMaxWidth()
                )

                Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                    listOf("1024x1024" to "1:1", "1024x1536" to "2:3", "1536x1024" to "3:2").forEach { (id, label) ->
                        Box(
                            modifier = Modifier
                                .clip(RoundedCornerShape(8.dp))
                                .background(if (size == id) NeonGreenSoft else Obsidian)
                                .border(1.dp, if (size == id) NeonGreen else Hairline, RoundedCornerShape(8.dp))
                                .clickable(enabled = !busy) { size = id }
                                .padding(horizontal = 12.dp, vertical = 6.dp)
                        ) {
                            Text(label, fontSize = 11.5.sp, color = if (size == id) NeonGreenBright else InkMuted)
                        }
                    }
                }

                if (!errorMsg.isNullOrBlank()) {
                    Text(errorMsg.orEmpty(), color = ErrorText, fontSize = 12.sp)
                }
            }
        },
        confirmButton = {
            Button(
                enabled = !busy,
                onClick = {
                    errorMsg = null
                    if (isEditTab) {
                        val url = sourceDataUrl
                        if (url == null) {
                            errorMsg = "Select an image first."
                            return@Button
                        }
                        onEdit(prompt, url, sourceMime, size) { err ->
                            if (err == null) onDismiss() else errorMsg = err
                        }
                    } else {
                        onGenerate(prompt, size) { err ->
                            if (err == null) onDismiss() else errorMsg = err
                        }
                    }
                },
                colors = ButtonDefaults.buttonColors(containerColor = NeonGreen, contentColor = Color(0xFF06120A))
            ) {
                Text(if (busy) "Working…" else if (isEditTab) "Apply Edit" else "Generate")
            }
        },
        dismissButton = {
            TextButton(enabled = !busy, onClick = onDismiss) {
                Text("Cancel", color = InkMuted)
            }
        }
    )
}

@Composable
private fun VoiceConversationDialog(
    voiceState: VoiceState,
    voiceError: String?,
    voiceLanguage: VoiceLanguage,
    voiceAvailable: Boolean,
    userTranscript: String,
    assistantTranscript: String,
    onChangeLanguage: (VoiceLanguage) -> Unit,
    onStart: () -> Unit,
    onInterrupt: () -> Unit,
    onStop: () -> Unit,
    onDismiss: () -> Unit
) {
    val isActive = voiceState == VoiceState.CONNECTING || voiceState == VoiceState.LISTENING || voiceState == VoiceState.SPEAKING

    AlertDialog(
        onDismissRequest = onDismiss,
        containerColor = Charcoal,
        titleContentColor = InkLight,
        title = { Text("Voice Conversation", fontWeight = FontWeight.SemiBold) },
        text = {
            Column(
                modifier = Modifier.fillMaxWidth(),
                horizontalAlignment = Alignment.CenterHorizontally,
                verticalArrangement = Arrangement.spacedBy(12.dp)
            ) {
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(10.dp))
                        .background(Obsidian)
                        .padding(4.dp),
                    horizontalArrangement = Arrangement.spacedBy(4.dp)
                ) {
                    VoiceLanguage.entries.forEach { lang ->
                        Box(
                            modifier = Modifier
                                .weight(1f)
                                .clip(RoundedCornerShape(8.dp))
                                .background(if (voiceLanguage == lang) NeonGreen else Color.Transparent)
                                .clickable(enabled = !isActive) { onChangeLanguage(lang) }
                                .padding(vertical = 7.dp),
                            contentAlignment = Alignment.Center
                        ) {
                            Text(
                                text = lang.label,
                                fontSize = 11.5.sp,
                                fontWeight = FontWeight.SemiBold,
                                color = if (voiceLanguage == lang) Color(0xFF06120A) else InkMuted
                            )
                        }
                    }
                }

                Box(
                    modifier = Modifier
                        .size(74.dp)
                        .clip(CircleShape)
                        .background(if (isActive) NeonGreenSoft else Obsidian)
                        .border(1.5.dp, if (isActive) NeonGreen else HairlineStrong, CircleShape),
                    contentAlignment = Alignment.Center
                ) {
                    Icon(
                        imageVector = Icons.Rounded.Mic,
                        contentDescription = null,
                        tint = if (isActive) NeonGreenBright else InkMuted,
                        modifier = Modifier.size(34.dp)
                    )
                }

                Text(voiceState.label, color = InkLight, fontSize = 13.5.sp, fontWeight = FontWeight.Medium)

                if (!voiceAvailable && voiceState == VoiceState.IDLE) {
                    Text(
                        text = "Requires OPENAI_API_KEY configured on the REMAXai server. No permanent keys are stored in this app.",
                        color = WarningText,
                        fontSize = 11.5.sp,
                        textAlign = TextAlign.Center
                    )
                }

                if (!voiceError.isNullOrBlank()) {
                    Text(voiceError, color = ErrorText, fontSize = 12.sp, textAlign = TextAlign.Center)
                }

                if (userTranscript.isNotBlank() || assistantTranscript.isNotBlank()) {
                    Column(
                        modifier = Modifier
                            .fillMaxWidth()
                            .heightIn(max = 120.dp)
                            .clip(RoundedCornerShape(10.dp))
                            .background(Obsidian)
                            .padding(10.dp),
                        verticalArrangement = Arrangement.spacedBy(4.dp)
                    ) {
                        if (userTranscript.isNotBlank()) {
                            Text("You: $userTranscript", fontSize = 11.5.sp, color = InkMuted)
                        }
                        if (assistantTranscript.isNotBlank()) {
                            Text("REMAXai: $assistantTranscript", fontSize = 11.5.sp, color = NeonGreenBright)
                        }
                    }
                }
            }
        },
        confirmButton = {
            if (!isActive) {
                Button(
                    onClick = onStart,
                    colors = ButtonDefaults.buttonColors(containerColor = NeonGreen, contentColor = Color(0xFF06120A))
                ) {
                    Text("Start")
                }
            } else {
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    OutlinedButton(onClick = onInterrupt, enabled = voiceState == VoiceState.SPEAKING) {
                        Icon(Icons.Rounded.VolumeOff, contentDescription = null, modifier = Modifier.size(16.dp))
                        Spacer(modifier = Modifier.width(4.dp))
                        Text("Interrupt", fontSize = 12.sp)
                    }
                    Button(
                        onClick = onStop,
                        colors = ButtonDefaults.buttonColors(containerColor = ErrorBorder, contentColor = InkLight)
                    ) {
                        Text("Stop")
                    }
                }
            }
        },
        dismissButton = {
            TextButton(onClick = onDismiss) {
                Text("Close", color = InkMuted)
            }
        }
    )
}

@Composable
private fun WelcomeEmptyState(
    serverKeyMissing: Boolean,
    activeMode: IntelligenceMode,
    researchReady: Boolean,
    isGenerating: Boolean,
    onPickStarter: (String, Boolean, IntelligenceMode) -> Unit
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
                    .background(Brush.radialGradient(colors = listOf(NeonGreen.copy(alpha = 0.22f), Color.Transparent))),
                contentAlignment = Alignment.Center
            ) {
                RemaxBrandMark(size = 50.dp)
            }
            Spacer(modifier = Modifier.height(16.dp))
            Text("How can I help today?", style = MaterialTheme.typography.headlineLarge, textAlign = TextAlign.Center)
            Spacer(modifier = Modifier.height(8.dp))
            Text(
                text = "REMAXai — fast answers, careful thinking, cited deep research, image creation, and live voice.",
                style = MaterialTheme.typography.bodyMedium,
                textAlign = TextAlign.Center,
                modifier = Modifier.widthIn(max = 380.dp)
            )
        }

        if (serverKeyMissing || (activeMode == IntelligenceMode.DEEP_RESEARCH && !researchReady)) {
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
                    Icon(Icons.Rounded.WarningAmber, contentDescription = null, tint = WarningText, modifier = Modifier.size(18.dp))
                    Text(
                        text = if (activeMode == IntelligenceMode.DEEP_RESEARCH && !researchReady) {
                            "Deep Research requires OPENAI_API_KEY configured on the REMAXai server."
                        } else {
                            "Server AI credentials are not configured yet. Add OPENAI_API_KEY on the server."
                        },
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
                starter.mode == IntelligenceMode.DEEP_RESEARCH -> Icons.Rounded.Public
                starter.title.contains("Kotlin", ignoreCase = true) -> Icons.Rounded.Code
                starter.mode == IntelligenceMode.THINK -> Icons.Rounded.Lightbulb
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
                        onPickStarter(starter.prompt, starter.webSearch, starter.mode)
                    }
                    .padding(14.dp),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(12.dp)
            ) {
                Box(
                    modifier = Modifier
                        .size(38.dp)
                        .clip(RoundedCornerShape(12.dp))
                        .background(if (starter.mode == IntelligenceMode.DEEP_RESEARCH) NeonGreenSoft else SurfaceDark),
                    contentAlignment = Alignment.Center
                ) {
                    Icon(
                        imageVector = icon,
                        contentDescription = null,
                        tint = if (starter.mode == IntelligenceMode.DEEP_RESEARCH) NeonGreen else InkMuted,
                        modifier = Modifier.size(19.dp)
                    )
                }
                Column(modifier = Modifier.weight(1f)) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Text(starter.title, fontSize = 14.5.sp, fontWeight = FontWeight.SemiBold, color = InkLight)
                        Text(starter.mode.shortLabel, fontSize = 11.sp, color = InkSubtle)
                    }
                    Spacer(modifier = Modifier.height(2.dp))
                    Text(starter.prompt, fontSize = 12.5.sp, lineHeight = 17.sp, color = InkMuted, maxLines = 2, overflow = TextOverflow.Ellipsis)
                }
            }
        }
    }
}

@Composable
private fun UserMessageBubble(msg: ChatMessage) {
    Box(modifier = Modifier.fillMaxWidth(), contentAlignment = Alignment.CenterEnd) {
        Column(
            modifier = Modifier
                .widthIn(max = 320.dp)
                .clip(RoundedCornerShape(topStart = 20.dp, topEnd = 20.dp, bottomStart = 20.dp, bottomEnd = 6.dp))
                .background(UserBubbleBg)
                .border(1.dp, NeonGreen.copy(alpha = 0.22f), RoundedCornerShape(topStart = 20.dp, topEnd = 20.dp, bottomStart = 20.dp, bottomEnd = 6.dp))
                .padding(horizontal = 16.dp, vertical = 12.dp),
            verticalArrangement = Arrangement.spacedBy(8.dp)
        ) {
            msg.image?.let { img ->
                MessageBitmapView(dataUrl = img.dataUrl, maxHeight = 180)
            }
            if (msg.content.isNotBlank()) {
                Text(msg.content, fontSize = 15.sp, lineHeight = 22.sp, color = InkLight)
            }
        }
    }
}

@Composable
private fun MessageBitmapView(dataUrl: String, maxHeight: Int = 280) {
    val bitmap by produceState<Bitmap?>(initialValue = null, key1 = dataUrl) {
        value = withContext(Dispatchers.IO) { decodeDataUrlBitmap(dataUrl) }
    }
    val current = bitmap
    if (current != null) {
        Image(
            bitmap = current.asImageBitmap(),
            contentDescription = "REMAXai image",
            contentScale = ContentScale.Fit,
            modifier = Modifier
                .fillMaxWidth()
                .heightIn(max = maxHeight.dp)
                .clip(RoundedCornerShape(12.dp))
        )
    }
}

@Composable
private fun AssistantMessageRow(
    message: ChatMessage,
    isStreaming: Boolean,
    isLatestAssistant: Boolean,
    isGenerating: Boolean,
    onRegenerate: (Boolean?) -> Unit,
    onEditImage: (ChatImageData) -> Unit,
    onShowMessage: (String) -> Unit
) {
    val context = LocalContext.current
    val scope = rememberCoroutineScope()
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
                Text("REMAXai", fontSize = 13.5.sp, fontWeight = FontWeight.SemiBold, color = InkLight)
                Text("·", color = InkSubtle, fontSize = 12.sp)
                Text(message.mode.label, fontSize = 11.sp, color = InkSubtle)
                if (message.webSearch && message.mode != IntelligenceMode.DEEP_RESEARCH) {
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
                        Row(verticalAlignment = Alignment.Top, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                            Icon(Icons.Rounded.WarningAmber, contentDescription = null, tint = ErrorText, modifier = Modifier.size(18.dp))
                            Text(message.error.message, color = ErrorText, fontSize = 13.5.sp, lineHeight = 20.sp)
                        }
                        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                            if (message.error.retryable) {
                                OutlinedButton(
                                    onClick = { onRegenerate(null) },
                                    enabled = !isGenerating,
                                    shape = RoundedCornerShape(10.dp),
                                    contentPadding = PaddingValues(horizontal = 12.dp, vertical = 6.dp)
                                ) {
                                    Icon(Icons.Rounded.Refresh, contentDescription = null, tint = ErrorText, modifier = Modifier.size(14.dp))
                                    Spacer(modifier = Modifier.width(6.dp))
                                    Text("Retry", color = ErrorText, fontSize = 12.sp)
                                }
                            }
                            if (message.error.code == "SEARCH_UNAVAILABLE" || (message.webSearch && message.error.code == "RATE_LIMIT")) {
                                Button(
                                    onClick = { onRegenerate(false) },
                                    enabled = !isGenerating,
                                    shape = RoundedCornerShape(10.dp),
                                    colors = ButtonDefaults.buttonColors(containerColor = NeonGreenSoft, contentColor = NeonGreenBright),
                                    contentPadding = PaddingValues(horizontal = 12.dp, vertical = 6.dp)
                                ) {
                                    Text("Retry without Web", fontSize = 12.sp)
                                }
                            }
                        }
                    }
                }
                isStreaming && message.content.isEmpty() && message.image == null -> {
                    TypingIndicator(
                        statusText = message.researchStatus ?: when (message.mode) {
                            IntelligenceMode.DEEP_RESEARCH -> "Planning research report…"
                            IntelligenceMode.THINK -> "Analyzing carefully…"
                            IntelligenceMode.QUICK -> if (message.webSearch) "Searching the web…" else "Thinking…"
                        }
                    )
                }
                else -> {
                    message.image?.let { img ->
                        Column(
                            modifier = Modifier
                                .fillMaxWidth()
                                .clip(RoundedCornerShape(16.dp))
                                .background(Charcoal)
                                .border(1.dp, HairlineStrong, RoundedCornerShape(16.dp))
                                .padding(10.dp),
                            verticalArrangement = Arrangement.spacedBy(8.dp)
                        ) {
                            MessageBitmapView(dataUrl = img.dataUrl)
                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.spacedBy(6.dp)
                            ) {
                                OutlinedButton(
                                    onClick = { onEditImage(img) },
                                    contentPadding = PaddingValues(horizontal = 10.dp, vertical = 4.dp),
                                    modifier = Modifier.weight(1f)
                                ) {
                                    Icon(Icons.Rounded.Edit, contentDescription = null, modifier = Modifier.size(14.dp))
                                    Spacer(modifier = Modifier.width(4.dp))
                                    Text("Edit", fontSize = 11.5.sp)
                                }
                                OutlinedButton(
                                    onClick = {
                                        scope.launch {
                                            val ok = withContext(Dispatchers.IO) { saveImageToGallery(context, img) }
                                            onShowMessage(if (ok) "Image saved" else "Could not save image")
                                        }
                                    },
                                    contentPadding = PaddingValues(horizontal = 10.dp, vertical = 4.dp),
                                    modifier = Modifier.weight(1f)
                                ) {
                                    Icon(Icons.Rounded.Download, contentDescription = null, modifier = Modifier.size(14.dp))
                                    Spacer(modifier = Modifier.width(4.dp))
                                    Text("Save", fontSize = 11.5.sp)
                                }
                                OutlinedButton(
                                    onClick = {
                                        if (!shareImage(context, img)) {
                                            onShowMessage("Could not share image")
                                        }
                                    },
                                    contentPadding = PaddingValues(horizontal = 10.dp, vertical = 4.dp),
                                    modifier = Modifier.weight(1f)
                                ) {
                                    Icon(Icons.Rounded.Share, contentDescription = null, modifier = Modifier.size(14.dp))
                                    Spacer(modifier = Modifier.width(4.dp))
                                    Text("Share", fontSize = 11.5.sp)
                                }
                            }
                        }
                        Spacer(modifier = Modifier.height(8.dp))
                    }
                    if (message.content.isNotBlank()) {
                        MarkdownText(markdown = message.content)
                    }
                    if (isStreaming) StreamingPulseCursor()
                }
            }

            if (!isStreaming && message.error == null && (message.sources.isNotEmpty() || !message.searchMessage.isNullOrBlank())) {
                Spacer(modifier = Modifier.height(14.dp))
                HorizontalDivider(color = Hairline)
                Spacer(modifier = Modifier.height(10.dp))
                Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(6.dp)) {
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
                        message.sources.forEach { SourceCard(it) }
                    }
                }
            }

            if (!isStreaming && message.image == null) {
                Spacer(modifier = Modifier.height(6.dp))
                Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(2.dp)) {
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
                            Text(if (copied) "Copied" else "Copy", fontSize = 12.sp, color = if (copied) NeonGreenBright else InkMuted)
                        }
                    }
                    if (isLatestAssistant) {
                        TextButton(
                            onClick = { onRegenerate(null) },
                            enabled = !isGenerating,
                            contentPadding = PaddingValues(horizontal = 8.dp, vertical = 4.dp)
                        ) {
                            Icon(Icons.Rounded.Refresh, contentDescription = "Regenerate response", tint = InkMuted, modifier = Modifier.size(15.dp))
                            Spacer(modifier = Modifier.width(6.dp))
                            Text("Regenerate", fontSize = 12.sp, color = InkMuted)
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
                    }
                }
            }
            .padding(12.dp)
    ) {
        Row(modifier = Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            Box(Modifier.size(7.dp).clip(CircleShape).background(NeonGreen))
            Text(
                text = source.title.ifBlank { source.domain },
                fontSize = 13.sp,
                fontWeight = FontWeight.Medium,
                color = InkLight,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis,
                modifier = Modifier.weight(1f)
            )
            Icon(Icons.Rounded.OpenInNew, contentDescription = "Open source", tint = InkSubtle, modifier = Modifier.size(14.dp))
        }
        if (source.snippet.isNotBlank()) {
            Spacer(modifier = Modifier.height(5.dp))
            Text(source.snippet, fontSize = 12.sp, lineHeight = 17.sp, color = InkMuted, maxLines = 2, overflow = TextOverflow.Ellipsis)
        }
        Spacer(modifier = Modifier.height(4.dp))
        Text(source.domain.ifBlank { source.url }, fontFamily = FontFamily.Monospace, fontSize = 11.sp, color = InkSubtle, maxLines = 1, overflow = TextOverflow.Ellipsis)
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
    Box(Modifier.size(width = 8.dp, height = 14.dp).alpha(alpha).clip(RoundedCornerShape(3.dp)).background(NeonGreen))
}

@Composable
private fun TypingIndicator(statusText: String) {
    val transition = rememberInfiniteTransition(label = "typing")
    val a1 by transition.animateFloat(0.25f, 1f, infiniteRepeatable(tween(550, easing = LinearEasing), RepeatMode.Reverse), label = "d1")
    val a2 by transition.animateFloat(0.25f, 1f, infiniteRepeatable(tween(550, delayMillis = 150, easing = LinearEasing), RepeatMode.Reverse), label = "d2")
    val a3 by transition.animateFloat(0.25f, 1f, infiniteRepeatable(tween(550, delayMillis = 300, easing = LinearEasing), RepeatMode.Reverse), label = "d3")
    Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp), modifier = Modifier.padding(vertical = 6.dp)) {
        Row(horizontalArrangement = Arrangement.spacedBy(4.dp)) {
            Box(Modifier.size(6.dp).alpha(a1).clip(CircleShape).background(NeonGreen))
            Box(Modifier.size(6.dp).alpha(a2).clip(CircleShape).background(NeonGreen))
            Box(Modifier.size(6.dp).alpha(a3).clip(CircleShape).background(NeonGreen))
        }
        Text(statusText, fontSize = 13.sp, color = InkMuted)
    }
}
