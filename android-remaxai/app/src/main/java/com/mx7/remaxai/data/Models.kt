package com.mx7.remaxai.data

import kotlinx.serialization.Serializable

@Serializable
enum class MessageRole(val apiValue: String) {
    USER("user"),
    ASSISTANT("assistant")
}

@Serializable
enum class SearchStatus(val apiValue: String) {
    OFF("off"),
    USED("used"),
    NO_RESULTS("no_results"),
    UNAVAILABLE("unavailable");

    companion object {
        fun fromApi(raw: String?): SearchStatus = when (raw) {
            "used" -> USED
            "no_results" -> NO_RESULTS
            "unavailable" -> UNAVAILABLE
            else -> OFF
        }
    }
}

@Serializable
enum class IntelligenceMode(
    val apiValue: String,
    val label: String,
    val shortLabel: String,
    val description: String
) {
    QUICK(
        apiValue = "quick",
        label = "Quick",
        shortLabel = "Quick",
        description = "Fast, concise answers with minimal filler."
    ),
    THINK(
        apiValue = "think",
        label = "Think",
        shortLabel = "Think",
        description = "Careful step-by-step analysis for complex tasks."
    ),
    DEEP_RESEARCH(
        apiValue = "research",
        label = "Deep Research",
        shortLabel = "Research",
        description = "Multi-source web research report with clickable citations."
    )
}

@Serializable
enum class VoiceLanguage(
    val apiValue: String,
    val label: String
) {
    ENGLISH("en", "English"),
    BANGLA("bn", "বাংলা (Bangla)")
}

@Serializable
enum class RemaxModel(
    val apiId: String,
    val displayName: String,
    val shortName: String,
    val tierLabel: String,
    val description: String
) {
    FLASH_LITE(
        apiId = "gpt-6-luna",
        displayName = "Fast",
        shortName = "Fast",
        tierLabel = "Balanced speed",
        description = "Fast streaming replies and low resource usage."
    ),
    HELIUM(
        apiId = "gpt-6.2-sol",
        displayName = "Advanced",
        shortName = "Advanced",
        tierLabel = "Deeper analysis",
        description = "Stronger reasoning for complex technical problems."
    )
}

@Serializable
enum class ResponseStyle(
    val apiValue: String,
    val label: String,
    val description: String
) {
    BALANCED("balanced", "Balanced", "Clear structure with headings and examples."),
    CONCISE("concise", "Concise", "Direct answers with minimal filler."),
    DETAILED("detailed", "Detailed", "Thorough explanations and trade-offs."),
    TECHNICAL("technical", "Technical", "Engineering precision and edge cases.")
}

enum class AppScreen {
    CHAT,
    EXPLORE,
    SETTINGS,
    SUBSCRIPTION
}

@Serializable
data class WebSource(
    val id: String = "",
    val title: String = "",
    val url: String = "",
    val domain: String = "",
    val snippet: String = ""
)

@Serializable
data class ChatImageData(
    val dataUrl: String,
    val mimeType: String = "image/png",
    val prompt: String = "",
    val edited: Boolean = false
)

@Serializable
data class ServerCapabilities(
    val chat: Boolean = false,
    val research: Boolean = false,
    val imageGeneration: Boolean = false,
    val imageEdit: Boolean = false,
    val voiceRealtime: Boolean = false,
    val openaiConfigured: Boolean = false,
    val geminiConfigured: Boolean = false
)

@Serializable
data class VoiceSessionInfo(
    val clientSecret: String,
    val websocketUrl: String,
    val model: String,
    val language: String,
    val voice: String = "alloy"
)

@Serializable
data class ChatErrorInfo(
    val code: String = "SERVER_ERROR",
    val message: String = "",
    val retryable: Boolean = true
)

@Serializable
data class ChatMessage(
    val id: String,
    val role: MessageRole,
    val content: String = "",
    val createdAt: Long = System.currentTimeMillis(),
    val model: RemaxModel = RemaxModel.FLASH_LITE,
    val mode: IntelligenceMode = IntelligenceMode.QUICK,
    val webSearch: Boolean = false,
    val sources: List<WebSource> = emptyList(),
    val searchStatus: SearchStatus = SearchStatus.OFF,
    val searchMessage: String? = null,
    val researchStatus: String? = null,
    val image: ChatImageData? = null,
    val error: ChatErrorInfo? = null
)

@Serializable
data class ChatConversation(
    val id: String,
    val title: String = "New Chat",
    val createdAt: Long = System.currentTimeMillis(),
    val updatedAt: Long = System.currentTimeMillis(),
    val messages: List<ChatMessage> = emptyList(),
    val webSearchEnabled: Boolean = false,
    val mode: IntelligenceMode = IntelligenceMode.QUICK
)

@Serializable
data class UserProfile(
    val displayName: String = "REMAXai User",
    val email: String = ""
)

@Serializable
data class UserPreferences(
    val model: RemaxModel = RemaxModel.FLASH_LITE,
    val mode: IntelligenceMode = IntelligenceMode.QUICK,
    val voiceLanguage: VoiceLanguage = VoiceLanguage.ENGLISH,
    val responseStyle: ResponseStyle = ResponseStyle.BALANCED,
    val defaultWebSearch: Boolean = false,
    val waitlistJoined: Boolean = false,
    val waitlistEmail: String = "",
    val profile: UserProfile = UserProfile()
)

@Serializable
data class PersistedAppState(
    val conversations: List<ChatConversation> = emptyList(),
    val activeChatId: String? = null,
    val preferences: UserPreferences = UserPreferences()
)

data class ExplorePrompt(
    val id: String,
    val category: String,
    val title: String,
    val description: String,
    val prompt: String,
    val recommendedSearch: Boolean
)

val EXPLORE_PROMPTS = listOf(
    ExplorePrompt(
        id = "exp-1",
        category = "Research",
        title = "Latest AI Model Benchmarks",
        description = "Compare recent model releases with verified web citations and dates.",
        prompt = "Summarize the most notable AI model releases and benchmarks recently with verified sources, dates, and conflicting claims.",
        recommendedSearch = true
    ),
    ExplorePrompt(
        id = "exp-2",
        category = "Coding",
        title = "Kotlin Coroutines Flow Patterns",
        description = "Learn clean StateFlow and cancellation patterns for Jetpack Compose.",
        prompt = "Explain best practices for handling StateFlow, cancellation, and error states in Kotlin + Jetpack Compose with a concise code example.",
        recommendedSearch = false
    ),
    ExplorePrompt(
        id = "exp-3",
        category = "Analysis",
        title = "Free-Tier Cloud Architecture",
        description = "Plan a lean full-stack MVP with genuinely free-tier services and clear limits.",
        prompt = "Outline a practical free-tier app architecture (Android, backend API, database, hosting) and highlight which limits trigger paid billing.",
        recommendedSearch = true
    ),
    ExplorePrompt(
        id = "exp-4",
        category = "Writing",
        title = "Tighten Technical Docs",
        description = "Turn messy notes into clear README sections and onboarding steps.",
        prompt = "Create a concise README template for a Kotlin Jetpack Compose Android app with build, signing, and setup sections.",
        recommendedSearch = false
    ),
    ExplorePrompt(
        id = "exp-5",
        category = "Research",
        title = "Android Performance Tips",
        description = "Find high-impact Compose recomposition and startup speed optimizations.",
        prompt = "What are the most effective Jetpack Compose performance optimizations for smooth scrolling and fast cold starts? Include official references.",
        recommendedSearch = true
    ),
    ExplorePrompt(
        id = "exp-6",
        category = "Coding",
        title = "SQL vs Document Databases",
        description = "Compare relational modeling against document storage for mobile apps.",
        prompt = "Compare PostgreSQL vs Firestore for a multi-user mobile SaaS workspace with trade-offs and query examples.",
        recommendedSearch = false
    )
)

data class QuickStarter(
    val title: String,
    val prompt: String,
    val webSearch: Boolean,
    val mode: IntelligenceMode = IntelligenceMode.QUICK
)

val QUICK_STARTERS = listOf(
    QuickStarter(
        title = "Research a current topic",
        prompt = "What are the biggest developer and Android platform updates recently?",
        webSearch = true,
        mode = IntelligenceMode.DEEP_RESEARCH
    ),
    QuickStarter(
        title = "Write clean Kotlin",
        prompt = "Write a reusable Jetpack Compose debounced search bar with clean state handling.",
        webSearch = false,
        mode = IntelligenceMode.QUICK
    ),
    QuickStarter(
        title = "Break down a concept",
        prompt = "Compare SSE vs WebSockets vs WebRTC for real-time AI assistant apps.",
        webSearch = false,
        mode = IntelligenceMode.THINK
    ),
    QuickStarter(
        title = "Plan an MVP launch",
        prompt = "Create a focused 4-week launch checklist for an indie Android SaaS app on a small budget.",
        webSearch = false,
        mode = IntelligenceMode.THINK
    )
)
