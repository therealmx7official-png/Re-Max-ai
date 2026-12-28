package com.mx7.remaxai.util

import android.content.Context
import android.net.ConnectivityManager
import android.net.NetworkCapabilities
import android.net.Uri
import android.util.Patterns
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

object NetworkUtils {

    fun isOnline(context: Context): Boolean {
        val cm = context.getSystemService(Context.CONNECTIVITY_SERVICE) as? ConnectivityManager
            ?: return false
        val network = cm.activeNetwork ?: return false
        val capabilities = cm.getNetworkCapabilities(network) ?: return false
        return capabilities.hasCapability(NetworkCapabilities.NET_CAPABILITY_INTERNET)
    }

    fun isSafeHttpUrl(raw: String): Boolean {
        return try {
            val scheme = Uri.parse(raw).scheme?.lowercase()
            scheme == "https" || scheme == "http"
        } catch (_: Exception) {
            false
        }
    }

    fun isValidEmail(raw: String): Boolean {
        val trimmed = raw.trim()
        return trimmed.isNotEmpty() && Patterns.EMAIL_ADDRESS.matcher(trimmed).matches()
    }

    fun formatRelativeTime(timestamp: Long, now: Long = System.currentTimeMillis()): String {
        val diffSec = ((now - timestamp) / 1000L).coerceAtLeast(0L)
        return when {
            diffSec < 60L -> "Just now"
            diffSec < 3600L -> "${diffSec / 60L}m ago"
            diffSec < 86400L -> "${diffSec / 3600L}h ago"
            diffSec < 172800L -> "Yesterday"
            diffSec < 604800L -> "${diffSec / 86400L}d ago"
            else -> SimpleDateFormat("MMM d", Locale.US).format(Date(timestamp))
        }
    }

    fun deriveChatTitle(firstMessage: String): String {
        val cleaned = firstMessage.replace(Regex("\\s+"), " ").trim()
        if (cleaned.isEmpty()) return "New Chat"
        if (cleaned.length <= 42) return cleaned
        val sliced = cleaned.take(42)
        val lastSpace = sliced.lastIndexOf(' ')
        return "${(if (lastSpace > 18) sliced.take(lastSpace) else sliced).trim()}…"
    }
}
