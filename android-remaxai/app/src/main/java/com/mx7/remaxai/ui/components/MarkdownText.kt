package com.mx7.remaxai.ui.components

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.ClickableText
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.Check
import androidx.compose.material.icons.rounded.ContentCopy
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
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
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalClipboardManager
import androidx.compose.ui.platform.LocalUriHandler
import androidx.compose.ui.text.AnnotatedString
import androidx.compose.ui.text.SpanStyle
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.buildAnnotatedString
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextDecoration
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.mx7.remaxai.ui.theme.Hairline
import com.mx7.remaxai.ui.theme.InkBody
import com.mx7.remaxai.ui.theme.InkLight
import com.mx7.remaxai.ui.theme.InkMuted
import com.mx7.remaxai.ui.theme.NeonGreen
import com.mx7.remaxai.ui.theme.NeonGreenBright
import com.mx7.remaxai.ui.theme.SidebarDark
import com.mx7.remaxai.util.NetworkUtils
import kotlinx.coroutines.delay

sealed interface MdBlock {
    data class Code(val language: String, val content: String) : MdBlock
    data class Heading(val level: Int, val text: String) : MdBlock
    data class BulletList(val items: List<String>) : MdBlock
    data class OrderedList(val items: List<String>) : MdBlock
    data class Quote(val text: String) : MdBlock
    data object Divider : MdBlock
    data class Paragraph(val text: String) : MdBlock
}

fun parseMarkdownBlocks(markdown: String): List<MdBlock> {
    val lines = markdown.replace("\r\n", "\n").split('\n')
    val blocks = mutableListOf<MdBlock>()
    var i = 0

    while (i < lines.size) {
        val line = lines[i]
        val fenceMatch = Regex("^```([\\w-]*)\\s*$").matchEntire(line)
        if (fenceMatch != null) {
            val lang = fenceMatch.groupValues[1].ifBlank { "code" }
            val codeLines = mutableListOf<String>()
            i++
            while (i < lines.size && !lines[i].matches(Regex("^```\\s*$"))) {
                codeLines.add(lines[i])
                i++
            }
            if (i < lines.size) i++
            blocks.add(MdBlock.Code(lang, codeLines.joinToString("\n")))
            continue
        }

        if (line.isBlank()) {
            i++
            continue
        }

        if (line.trim().matches(Regex("^(-{3,}|\\*{3,}|_{3,})$"))) {
            blocks.add(MdBlock.Divider)
            i++
            continue
        }

        val headingMatch = Regex("^(#{1,3})\\s+(.+)$").matchEntire(line)
        if (headingMatch != null) {
            blocks.add(
                MdBlock.Heading(
                    level = headingMatch.groupValues[1].length,
                    text = headingMatch.groupValues[2].trim()
                )
            )
            i++
            continue
        }

        if (line.matches(Regex("^>\\s?.*$"))) {
            val quotes = mutableListOf<String>()
            while (i < lines.size && lines[i].matches(Regex("^>\\s?.*$"))) {
                quotes.add(lines[i].replaceFirst(Regex("^>\\s?"), ""))
                i++
            }
            blocks.add(MdBlock.Quote(quotes.joinToString(" ").trim()))
            continue
        }

        if (line.matches(Regex("^\\s*[-*]\\s+.*$"))) {
            val items = mutableListOf<String>()
            while (i < lines.size && lines[i].matches(Regex("^\\s*[-*]\\s+.*$"))) {
                items.add(lines[i].replaceFirst(Regex("^\\s*[-*]\\s+"), "").trim())
                i++
            }
            blocks.add(MdBlock.BulletList(items))
            continue
        }

        if (line.matches(Regex("^\\s*\\d+\\.\\s+.*$"))) {
            val items = mutableListOf<String>()
            while (i < lines.size && lines[i].matches(Regex("^\\s*\\d+\\.\\s+.*$"))) {
                items.add(lines[i].replaceFirst(Regex("^\\s*\\d+\\.\\s+"), "").trim())
                i++
            }
            blocks.add(MdBlock.OrderedList(items))
            continue
        }

        val paraLines = mutableListOf<String>()
        while (
            i < lines.size &&
            lines[i].isNotBlank() &&
            !lines[i].startsWith("```") &&
            !lines[i].matches(Regex("^#{1,3}\\s+.*$")) &&
            !lines[i].matches(Regex("^\\s*[-*]\\s+.*$")) &&
            !lines[i].matches(Regex("^\\s*\\d+\\.\\s+.*$")) &&
            !lines[i].matches(Regex("^>\\s?.*$")) &&
            !lines[i].trim().matches(Regex("^(-{3,}|\\*{3,}|_{3,})$"))
        ) {
            paraLines.add(lines[i])
            i++
        }
        if (paraLines.isNotEmpty()) {
            blocks.add(MdBlock.Paragraph(paraLines.joinToString("\n")))
        }
    }

    return blocks
}

private val inlineRegex = Regex("(\\[[^\\]]+\\]\\([^)]+\\)|`[^`]+`|\\*\\*[^*]+\\*\\*|\\*[^*\\n]+\\*)")

private fun buildInlineAnnotated(text: String): AnnotatedString = buildAnnotatedString {
    var last = 0
    for (match in inlineRegex.findAll(text)) {
        if (match.range.first > last) {
            append(text.substring(last, match.range.first))
        }
        val token = match.value
        when {
            token.startsWith("[") -> {
                val m = Regex("^\\[([^\\]]+)\\]\\(([^)]+)\\)$").matchEntire(token)
                if (m != null) {
                    val label = m.groupValues[1]
                    val url = m.groupValues[2].trim()
                    if (NetworkUtils.isSafeHttpUrl(url)) {
                        val start = length
                        append(label)
                        addStyle(
                            SpanStyle(
                                color = NeonGreenBright,
                                textDecoration = TextDecoration.Underline
                            ),
                            start,
                            length
                        )
                        addStringAnnotation(tag = "URL", annotation = url, start = start, end = length)
                    } else {
                        append(label)
                    }
                } else {
                    append(token)
                }
            }
            token.startsWith("`") -> {
                val start = length
                append(token.substring(1, token.length - 1))
                addStyle(
                    SpanStyle(
                        fontFamily = FontFamily.Monospace,
                        background = Color(0x14FFFFFF),
                        color = Color(0xFFDDFCE7)
                    ),
                    start,
                    length
                )
            }
            token.startsWith("**") -> {
                val start = length
                append(token.substring(2, token.length - 2))
                addStyle(SpanStyle(fontWeight = FontWeight.SemiBold, color = InkLight), start, length)
            }
            token.startsWith("*") -> {
                val start = length
                append(token.substring(1, token.length - 1))
                addStyle(SpanStyle(fontStyle = FontStyle.Italic), start, length)
            }
            else -> append(token)
        }
        last = match.range.last + 1
    }
    if (last < text.length) append(text.substring(last))
}

@Suppress("DEPRECATION")
@Composable
private fun LinkedMarkdownLine(
    text: String,
    style: TextStyle,
    modifier: Modifier = Modifier
) {
    val uriHandler = LocalUriHandler.current
    val annotated = remember(text) { buildInlineAnnotated(text) }

    ClickableText(
        text = annotated,
        style = style,
        modifier = modifier,
        onClick = { offset ->
            annotated.getStringAnnotations(tag = "URL", start = offset, end = offset)
                .firstOrNull()
                ?.let { ann ->
                    if (NetworkUtils.isSafeHttpUrl(ann.item)) {
                        try {
                            uriHandler.openUri(ann.item)
                        } catch (_: Exception) {
                            // Ignore if no browser available
                        }
                    }
                }
        }
    )
}

@Composable
private fun CodeBlockCard(language: String, content: String) {
    val clipboard = LocalClipboardManager.current
    var copied by remember { mutableStateOf(false) }

    LaunchedEffect(copied) {
        if (copied) {
            delay(1800)
            copied = false
        }
    }

    Column(
        modifier = Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(14.dp))
            .background(SidebarDark)
            .border(1.dp, Hairline, RoundedCornerShape(14.dp))
    ) {
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .background(com.mx7.remaxai.ui.theme.SurfaceDark)
                .padding(start = 14.dp, end = 6.dp, top = 2.dp, bottom = 2.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.SpaceBetween
        ) {
            Text(
                text = language,
                fontFamily = FontFamily.Monospace,
                fontSize = 11.sp,
                fontWeight = FontWeight.Medium,
                color = InkMuted
            )
            TextButton(onClick = {
                clipboard.setText(AnnotatedString(content))
                copied = true
            }) {
                Icon(
                    imageVector = if (copied) Icons.Rounded.Check else Icons.Rounded.ContentCopy,
                    contentDescription = "Copy code",
                    tint = if (copied) NeonGreen else InkMuted,
                    modifier = Modifier.size(14.dp)
                )
                Spacer(modifier = Modifier.width(6.dp))
                Text(
                    text = if (copied) "Copied" else "Copy",
                    fontSize = 12.sp,
                    color = if (copied) NeonGreenBright else InkMuted
                )
            }
        }
        HorizontalDivider(color = Hairline)
        Text(
            text = content,
            fontFamily = FontFamily.Monospace,
            fontSize = 13.sp,
            lineHeight = 20.sp,
            color = Color(0xFFE6ECE9),
            modifier = Modifier
                .fillMaxWidth()
                .horizontalScroll(rememberScrollState())
                .padding(14.dp)
        )
    }
}

@Composable
fun MarkdownText(
    markdown: String,
    modifier: Modifier = Modifier
) {
    val blocks = remember(markdown) { parseMarkdownBlocks(markdown) }

    Column(
        modifier = modifier.fillMaxWidth(),
        verticalArrangement = Arrangement.spacedBy(10.dp)
    ) {
        blocks.forEach { block ->
            when (block) {
                is MdBlock.Code -> CodeBlockCard(block.language, block.content)
                is MdBlock.Heading -> {
                    val size = when (block.level) {
                        1 -> 19.sp
                        2 -> 17.sp
                        else -> 15.5.sp
                    }
                    LinkedMarkdownLine(
                        text = block.text,
                        style = TextStyle(
                            fontSize = size,
                            lineHeight = size * 1.35f,
                            fontWeight = FontWeight.SemiBold,
                            color = InkLight
                        )
                    )
                }
                is MdBlock.BulletList -> {
                    Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
                        block.items.forEach { item ->
                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                verticalAlignment = Alignment.Top
                            ) {
                                Text(
                                    text = "•",
                                    color = NeonGreen,
                                    fontSize = 15.sp,
                                    modifier = Modifier.padding(start = 4.dp, end = 10.dp)
                                )
                                LinkedMarkdownLine(
                                    text = item,
                                    style = TextStyle(
                                        fontSize = 15.sp,
                                        lineHeight = 23.sp,
                                        color = InkBody
                                    ),
                                    modifier = Modifier.weight(1f)
                                )
                            }
                        }
                    }
                }
                is MdBlock.OrderedList -> {
                    Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
                        block.items.forEachIndexed { idx, item ->
                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                verticalAlignment = Alignment.Top
                            ) {
                                Text(
                                    text = "${idx + 1}.",
                                    color = InkMuted,
                                    fontSize = 14.sp,
                                    modifier = Modifier.padding(start = 2.dp, end = 8.dp)
                                )
                                LinkedMarkdownLine(
                                    text = item,
                                    style = TextStyle(
                                        fontSize = 15.sp,
                                        lineHeight = 23.sp,
                                        color = InkBody
                                    ),
                                    modifier = Modifier.weight(1f)
                                )
                            }
                        }
                    }
                }
                is MdBlock.Quote -> {
                    LinkedMarkdownLine(
                        text = block.text,
                        style = TextStyle(
                            fontSize = 14.5.sp,
                            lineHeight = 22.sp,
                            fontStyle = FontStyle.Italic,
                            color = InkMuted
                        ),
                        modifier = Modifier
                            .fillMaxWidth()
                            .clip(RoundedCornerShape(12.dp))
                            .background(Color(0x08FFFFFF))
                            .border(1.dp, Hairline, RoundedCornerShape(12.dp))
                            .padding(horizontal = 14.dp, vertical = 10.dp)
                    )
                }
                is MdBlock.Divider -> {
                    Spacer(modifier = Modifier.height(2.dp))
                    HorizontalDivider(color = Hairline)
                    Spacer(modifier = Modifier.height(2.dp))
                }
                is MdBlock.Paragraph -> {
                    LinkedMarkdownLine(
                        text = block.text,
                        style = TextStyle(
                            fontSize = 15.sp,
                            lineHeight = 24.sp,
                            color = InkBody
                        )
                    )
                }
            }
        }
    }
}
