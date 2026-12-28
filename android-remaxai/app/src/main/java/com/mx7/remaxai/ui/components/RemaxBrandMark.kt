package com.mx7.remaxai.ui.components

import androidx.compose.animation.core.FastOutSlowInEasing
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.tween
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Text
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
import androidx.compose.ui.draw.scale
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.StrokeJoin
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.text.SpanStyle
import androidx.compose.ui.text.buildAnnotatedString
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.withStyle
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.TextUnit
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.mx7.remaxai.ui.theme.InkLight
import com.mx7.remaxai.ui.theme.InkSubtle
import com.mx7.remaxai.ui.theme.NeonGreen
import com.mx7.remaxai.ui.theme.Obsidian
import kotlinx.coroutines.delay

@Composable
fun RemaxBrandMark(
    modifier: Modifier = Modifier,
    size: Dp = 28.dp
) {
    Canvas(modifier = modifier.size(size)) {
        val w = this.size.width
        val h = this.size.height
        val stroke = w * 0.048f

        drawRoundRect(
            brush = Brush.linearGradient(
                colors = listOf(Color(0xFF131D17), Color(0xFF0B0F0D)),
                start = Offset(0f, 0f),
                end = Offset(w, h)
            ),
            cornerRadius = CornerRadius(w * 0.28f)
        )
        drawRoundRect(
            brush = Brush.linearGradient(
                colors = listOf(NeonGreen.copy(alpha = 0.85f), NeonGreen.copy(alpha = 0.28f)),
                start = Offset(0f, 0f),
                end = Offset(w, h)
            ),
            style = Stroke(width = stroke),
            cornerRadius = CornerRadius(w * 0.28f)
        )

        // Geometric R
        val rPath = Path().apply {
            moveTo(w * 0.28f, h * 0.72f)
            lineTo(w * 0.28f, h * 0.28f)
            lineTo(w * 0.52f, h * 0.28f)
            cubicTo(w * 0.63f, h * 0.28f, w * 0.67f, h * 0.34f, w * 0.67f, h * 0.42f)
            cubicTo(w * 0.67f, h * 0.50f, w * 0.62f, h * 0.54f, w * 0.55f, h * 0.56f)
            lineTo(w * 0.69f, h * 0.72f)
            lineTo(w * 0.57f, h * 0.72f)
            lineTo(w * 0.46f, h * 0.57f)
            lineTo(w * 0.38f, h * 0.57f)
            lineTo(w * 0.38f, h * 0.72f)
            close()
        }
        drawPath(path = rPath, color = InkLight)

        drawRect(
            color = Color(0xFF101713),
            topLeft = Offset(w * 0.38f, h * 0.36f),
            size = Size(w * 0.16f, h * 0.13f)
        )

        // Neon green directional chevron accent
        val chevron = Path().apply {
            moveTo(w * 0.66f, h * 0.23f)
            lineTo(w * 0.74f, h * 0.31f)
            lineTo(w * 0.66f, h * 0.39f)
        }
        drawPath(
            path = chevron,
            color = NeonGreen,
            style = Stroke(
                width = stroke * 1.15f,
                cap = StrokeCap.Round,
                join = StrokeJoin.Round
            )
        )
    }
}

@Composable
fun RemaxWordmark(
    iconSize: Dp = 28.dp,
    fontSize: TextUnit = 19.sp
) {
    Row(
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(10.dp)
    ) {
        RemaxBrandMark(size = iconSize)
        Text(
            text = buildAnnotatedString {
                withStyle(SpanStyle(color = InkLight, fontWeight = FontWeight.Bold)) {
                    append("REMAX")
                }
                withStyle(SpanStyle(color = NeonGreen, fontWeight = FontWeight.Bold)) {
                    append("ai")
                }
            },
            fontSize = fontSize,
            letterSpacing = (-0.4).sp
        )
    }
}

@Composable
fun RemaxSplashOverlay(onFinished: () -> Unit) {
    var started by remember { mutableStateOf(false) }
    val scale by animateFloatAsState(
        targetValue = if (started) 1f else 0.88f,
        animationSpec = tween(durationMillis = 480, easing = FastOutSlowInEasing),
        label = "splash_scale"
    )
    val contentAlpha by animateFloatAsState(
        targetValue = if (started) 1f else 0f,
        animationSpec = tween(durationMillis = 360),
        label = "splash_alpha"
    )
    val barProgress by animateFloatAsState(
        targetValue = if (started) 1f else 0.08f,
        animationSpec = tween(durationMillis = 820, easing = FastOutSlowInEasing),
        label = "splash_bar"
    )

    LaunchedEffect(Unit) {
        started = true
        delay(950)
        onFinished()
    }

    Box(
        modifier = Modifier
            .fillMaxSize()
            .background(
                Brush.radialGradient(
                    colors = listOf(Color(0xFF0E1B13), Obsidian),
                    radius = 900f
                )
            ),
        contentAlignment = Alignment.Center
    ) {
        Column(
            horizontalAlignment = Alignment.CenterHorizontally,
            modifier = Modifier
                .scale(scale)
                .alpha(contentAlpha)
        ) {
            RemaxBrandMark(size = 76.dp)
            Spacer(modifier = Modifier.height(18.dp))
            Text(
                text = buildAnnotatedString {
                    withStyle(SpanStyle(color = InkLight, fontWeight = FontWeight.Bold)) {
                        append("REMAX")
                    }
                    withStyle(SpanStyle(color = NeonGreen, fontWeight = FontWeight.Bold)) {
                        append("ai")
                    }
                },
                fontSize = 30.sp,
                letterSpacing = (-0.8).sp
            )
            Spacer(modifier = Modifier.height(6.dp))
            Text(
                text = "Made By Mx7 Devlopments inc.",
                fontSize = 12.sp,
                color = InkSubtle,
                letterSpacing = 0.2.sp
            )
            Spacer(modifier = Modifier.height(28.dp))
            Box(
                modifier = Modifier
                    .width(120.dp)
                    .height(3.dp)
                    .clip(RoundedCornerShape(99.dp))
                    .background(Color(0x1FFFFFFF))
            ) {
                Box(
                    modifier = Modifier
                        .width((120f * barProgress).dp)
                        .height(3.dp)
                        .clip(RoundedCornerShape(99.dp))
                        .background(NeonGreen)
                )
            }
        }
    }
}
