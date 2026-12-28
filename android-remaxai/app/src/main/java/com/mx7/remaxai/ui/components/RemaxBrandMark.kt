package com.mx7.remaxai.ui.components

import androidx.compose.foundation.Canvas
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.size
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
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
import com.mx7.remaxai.ui.theme.NeonGreen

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
            color = Color(0xFF111613),
            cornerRadius = CornerRadius(w * 0.27f)
        )
        drawRoundRect(
            color = NeonGreen.copy(alpha = 0.55f),
            style = Stroke(width = stroke),
            cornerRadius = CornerRadius(w * 0.27f)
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
            color = Color(0xFF111613),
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
