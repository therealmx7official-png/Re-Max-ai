package com.mx7.remaxai.ui

import android.app.Application
import androidx.lifecycle.AndroidViewModel
import androidx.lifecycle.viewModelScope
import com.mx7.remaxai.data.AppScreen
import com.mx7.remaxai.data.ChatConversation
import com.mx7.remaxai.data.ChatErrorInfo
import com.mx7.remaxai.data.ChatMessage
import com.mx7.remaxai.data.LocalStorage
import com.mx7.remaxai.data.MessageRole
import com.mx7.remaxai.data.PersistedAppState
import com.mx7.remaxai.data.RemaxApiClient
import com.mx7.remaxai.data.RemaxModel
import com.mx7.remaxai.data.ResponseStyle
import com.mx7.remaxai.data.SearchStatus
import com.mx7.remaxai.data.StreamEvent
import com.mx7.remaxai.data.UserPreferences
import com.mx7.remaxai.data.UserProfile
import com.mx7.remaxai.util.NetworkUtils
import kotlinx.coroutines.Job
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch
import java.util.UUID

enum class ConnectionState(val label: String) {
    CHECKING("Checking server…"),
    CONNECTED("Connected to REMAXai server"),
    KEY_MISSING("Server missing GEMINI_API_KEY"),
    UNREACHABLE("Server unreachable"),
    OFFLINE("Device offline")
}

data class RemaxUiState(
    val conversations: List<ChatConversation> = emptyList(),
    val activeChatId: String? = null,
    val preferences: UserPreferences = UserPreferences(),
    val currentScreen: AppScreen = AppScreen.CHAT,
    val searchQuery: String = "",
    val webSearchDraft: Boolean = false,
    val isGenerating: Boolean = false,
    val streamingMessageId: String? = null,
    val isOffline: Boolean = false,
    val serverKeyMissing: Boolean = false,
    val connectionState: ConnectionState = ConnectionState.CHECKING,
    val toastMessage: String? = null
) {
    val activeConversation: ChatConversation?
        get() = conversations.firstOrNull { it.id == activeChatId }

    val webSearchEnabled: Boolean
        get() = activeConversation?.webSearchEnabled ?: webSearchDraft

    val filteredConversations: List<ChatConversation>
        get() {
            val q = searchQuery.trim().lowercase()
            val sorted = conversations.sortedByDescending { it.updatedAt }
            if (q.isEmpty()) return sorted
            return sorted.filter { chat ->
                chat.title.lowercase().contains(q) ||
                    chat.messages.any { it.content.lowercase().contains(q) }
            }
        }
}

class RemaxViewModel(application: Application) : AndroidViewModel(application) {

    private val storage = LocalStorage(application)
    private val apiClient = RemaxApiClient()

    private val _uiState = MutableStateFlow(RemaxUiState())
    val uiState: StateFlow<RemaxUiState> = _uiState.asStateFlow()

    private var streamJob: Job? = null

    init {
        viewModelScope.launch {
            val loaded = storage.loadState()
            val offline = !NetworkUtils.isOnline(getApplication())
            _uiState.update {
                it.copy(
                    conversations = loaded.conversations,
                    activeChatId = loaded.activeChatId,
                    preferences = loaded.preferences,
                    webSearchDraft = loaded.preferences.defaultWebSearch,
                    isOffline = offline,
                    connectionState = if (offline) ConnectionState.OFFLINE else ConnectionState.CHECKING
                )
            }
            if (!offline) {
                testBackendConnection(showFeedback = false)
            }
        }
    }

    private fun persist() {
        val state = _uiState.value
        viewModelScope.launch {
            storage.saveState(
                PersistedAppState(
                    conversations = state.conversations,
                    activeChatId = state.activeChatId,
                    preferences = state.preferences
                )
            )
        }
    }

    fun refreshConnectivity() {
        testBackendConnection(showFeedback = false)
    }

    fun testBackendConnection(showFeedback: Boolean = true) {
        val offline = !NetworkUtils.isOnline(getApplication())
        if (offline) {
            _uiState.update {
                it.copy(
                    isOffline = true,
                    connectionState = ConnectionState.OFFLINE,
                    toastMessage = if (showFeedback) "No internet connection detected" else it.toastMessage
                )
            }
            return
        }
        _uiState.update { it.copy(isOffline = false, connectionState = ConnectionState.CHECKING) }
        viewModelScope.launch {
            val status = apiClient.checkHealthDetailed()
            _uiState.update {
                it.copy(
                    serverKeyMissing = status == "KEY_MISSING",
                    connectionState = when (status) {
                        "OK" -> ConnectionState.CONNECTED
                        "KEY_MISSING" -> ConnectionState.KEY_MISSING
                        else -> ConnectionState.UNREACHABLE
                    },
                    toastMessage = if (showFeedback) {
                        when (status) {
                            "OK" -> "Connected to REMAXai Gemini server"
                            "KEY_MISSING" -> "Server is online, but GEMINI_API_KEY is missing"
                            else -> "Could not reach REMAXai server"
                        }
                    } else it.toastMessage
                )
            }
        }
    }

    fun showToast(message: String) {
        _uiState.update { it.copy(toastMessage = message) }
    }

    fun consumeToast() {
        _uiState.update { it.copy(toastMessage = null) }
    }

    fun navigateTo(screen: AppScreen) {
        _uiState.update { it.copy(currentScreen = screen) }
    }

    fun updateSearchQuery(query: String) {
        _uiState.update { it.copy(searchQuery = query) }
    }

    fun startNewChat() {
        stopGeneration()
        _uiState.update {
            it.copy(
                activeChatId = null,
                webSearchDraft = it.preferences.defaultWebSearch,
                currentScreen = AppScreen.CHAT
            )
        }
        persist()
    }

    fun selectChat(chatId: String) {
        stopGeneration()
        _uiState.update {
            it.copy(activeChatId = chatId, currentScreen = AppScreen.CHAT)
        }
        persist()
    }

    fun renameChat(chatId: String, newTitle: String) {
        val cleaned = newTitle.replace(Regex("\\s+"), " ").trim()
        if (cleaned.isEmpty()) return
        _uiState.update { state ->
            state.copy(
                conversations = state.conversations.map { chat ->
                    if (chat.id == chatId) {
                        chat.copy(title = cleaned.take(80), updatedAt = System.currentTimeMillis())
                    } else {
                        chat
                    }
                }
            )
        }
        persist()
    }

    fun deleteChat(chatId: String) {
        val state = _uiState.value
        if (chatId == state.activeChatId) {
            stopGeneration()
        }
        _uiState.update { curr ->
            curr.copy(
                conversations = curr.conversations.filterNot { it.id == chatId },
                activeChatId = if (curr.activeChatId == chatId) null else curr.activeChatId
            )
        }
        persist()
    }

    fun clearAllHistory() {
        stopGeneration()
        _uiState.update {
            it.copy(
                conversations = emptyList(),
                activeChatId = null,
                toastMessage = "All local chats cleared"
            )
        }
        persist()
    }

    fun getExportJson(): String = storage.exportHistoryJson(_uiState.value.conversations)

    fun toggleWebSearch() {
        val activeId = _uiState.value.activeChatId
        if (activeId == null) {
            _uiState.update { it.copy(webSearchDraft = !it.webSearchDraft) }
        } else {
            _uiState.update { state ->
                state.copy(
                    conversations = state.conversations.map { chat ->
                        if (chat.id == activeId) chat.copy(webSearchEnabled = !chat.webSearchEnabled)
                        else chat
                    }
                )
            }
            persist()
        }
    }

    fun updateModel(model: RemaxModel) {
        _uiState.update { it.copy(preferences = it.preferences.copy(model = model)) }
        persist()
    }

    fun updateResponseStyle(style: ResponseStyle) {
        _uiState.update { it.copy(preferences = it.preferences.copy(responseStyle = style)) }
        persist()
    }

    fun updateDefaultWebSearch(enabled: Boolean) {
        _uiState.update { state ->
            state.copy(
                preferences = state.preferences.copy(defaultWebSearch = enabled),
                webSearchDraft = if (state.activeChatId == null) enabled else state.webSearchDraft
            )
        }
        persist()
    }

    fun updateProfile(displayName: String, email: String) {
        val cleanName = displayName.trim().ifEmpty { "REMAXai User" }.take(50)
        val cleanEmail = email.trim().take(120)
        _uiState.update {
            it.copy(
                preferences = it.preferences.copy(
                    profile = UserProfile(displayName = cleanName, email = cleanEmail)
                ),
                toastMessage = "Profile saved locally"
            )
        }
        persist()
    }

    fun joinWaitlist(email: String) {
        val clean = email.trim().lowercase()
        _uiState.update {
            it.copy(
                preferences = it.preferences.copy(
                    waitlistJoined = true,
                    waitlistEmail = clean
                )
            )
        }
        persist()
    }

    fun leaveWaitlist() {
        _uiState.update {
            it.copy(
                preferences = it.preferences.copy(waitlistJoined = false)
            )
        }
        persist()
    }

    fun stopGeneration() {
        apiClient.cancelActiveStream()
        streamJob?.cancel()
        streamJob = null
        _uiState.update { it.copy(isGenerating = false, streamingMessageId = null) }
    }

    fun sendMessage(rawText: String, overrideWebSearch: Boolean? = null) {
        val text = rawText.trim()
        if (text.isEmpty() || _uiState.value.isGenerating) return

        val state = _uiState.value
        val useWebSearch = overrideWebSearch ?: state.webSearchEnabled
        val userMsg = ChatMessage(
            id = "u_${UUID.randomUUID()}",
            role = MessageRole.USER,
            content = text
        )
        val assistantMsg = ChatMessage(
            id = "a_${UUID.randomUUID()}",
            role = MessageRole.ASSISTANT,
            content = "",
            model = state.preferences.model,
            webSearch = useWebSearch,
            searchStatus = if (useWebSearch) SearchStatus.NO_RESULTS else SearchStatus.OFF
        )

        val currentChat = state.activeConversation
        val targetChatId: String
        val historyForApi: List<ChatMessage>

        if (currentChat == null) {
            val newChat = ChatConversation(
                id = "chat_${UUID.randomUUID()}",
                title = NetworkUtils.deriveChatTitle(text),
                messages = listOf(userMsg, assistantMsg),
                webSearchEnabled = useWebSearch
            )
            targetChatId = newChat.id
            historyForApi = listOf(userMsg)
            _uiState.update {
                it.copy(
                    conversations = listOf(newChat) + it.conversations,
                    activeChatId = newChat.id,
                    currentScreen = AppScreen.CHAT
                )
            }
        } else {
            targetChatId = currentChat.id
            historyForApi = currentChat.messages + userMsg
            val nextTitle = if (currentChat.messages.isEmpty()) {
                NetworkUtils.deriveChatTitle(text)
            } else {
                currentChat.title
            }
            _uiState.update { curr ->
                curr.copy(
                    conversations = curr.conversations.map { chat ->
                        if (chat.id == targetChatId) {
                            chat.copy(
                                title = nextTitle,
                                webSearchEnabled = useWebSearch,
                                updatedAt = System.currentTimeMillis(),
                                messages = chat.messages + userMsg + assistantMsg
                            )
                        } else {
                            chat
                        }
                    },
                    currentScreen = AppScreen.CHAT
                )
            }
        }

        launchStream(targetChatId, assistantMsg.id, historyForApi, useWebSearch)
    }

    fun launchExplorePrompt(prompt: String, recommendedSearch: Boolean) {
        stopGeneration()
        _uiState.update { it.copy(activeChatId = null, webSearchDraft = recommendedSearch) }
        sendMessage(prompt, recommendedSearch)
    }

    fun regenerateResponse(assistantMessageId: String, overrideWebSearch: Boolean? = null) {
        val state = _uiState.value
        val active = state.activeConversation ?: return
        if (state.isGenerating) return

        val idx = active.messages.indexOfFirst { it.id == assistantMessageId }
        if (idx <= 0) return

        val historyBefore = active.messages.take(idx)
        val useWebSearch = overrideWebSearch ?: active.webSearchEnabled

        _uiState.update { curr ->
            curr.copy(
                conversations = curr.conversations.map { chat ->
                    if (chat.id != active.id) chat
                    else chat.copy(
                        webSearchEnabled = useWebSearch,
                        updatedAt = System.currentTimeMillis(),
                        messages = chat.messages.map { msg ->
                            if (msg.id == assistantMessageId) {
                                msg.copy(
                                    content = "",
                                    model = curr.preferences.model,
                                    webSearch = useWebSearch,
                                    sources = emptyList(),
                                    searchStatus = if (useWebSearch) SearchStatus.NO_RESULTS else SearchStatus.OFF,
                                    searchMessage = null,
                                    error = null,
                                    createdAt = System.currentTimeMillis()
                                )
                            } else {
                                msg
                            }
                        }
                    )
                }
            )
        }

        launchStream(active.id, assistantMessageId, historyBefore, useWebSearch)
    }

    private fun patchAssistant(
        chatId: String,
        messageId: String,
        transform: (ChatMessage) -> ChatMessage
    ) {
        _uiState.update { state ->
            state.copy(
                conversations = state.conversations.map { chat ->
                    if (chat.id != chatId) chat
                    else chat.copy(
                        updatedAt = System.currentTimeMillis(),
                        messages = chat.messages.map { msg ->
                            if (msg.id == messageId) transform(msg) else msg
                        }
                    )
                }
            )
        }
    }

    private fun launchStream(
        chatId: String,
        assistantMessageId: String,
        historyForApi: List<ChatMessage>,
        useWebSearch: Boolean
    ) {
        val online = NetworkUtils.isOnline(getApplication())
        _uiState.update { it.copy(isOffline = !online) }
        if (!online) {
            patchAssistant(chatId, assistantMessageId) {
                it.copy(
                    error = ChatErrorInfo(
                        code = "OFFLINE",
                        message = "You are offline. Reconnect to the internet and tap Retry.",
                        retryable = true
                    )
                )
            }
            persist()
            return
        }

        val prefs = _uiState.value.preferences
        _uiState.update {
            it.copy(isGenerating = true, streamingMessageId = assistantMessageId)
        }

        streamJob?.cancel()
        streamJob = viewModelScope.launch {
            var accumulated = ""
            apiClient.streamChat(
                history = historyForApi,
                model = prefs.model,
                style = prefs.responseStyle,
                webSearch = useWebSearch
            ) { event ->
                when (event) {
                    is StreamEvent.Delta -> {
                        accumulated += event.text
                        val snapshot = accumulated
                        patchAssistant(chatId, assistantMessageId) {
                            it.copy(content = snapshot)
                        }
                    }
                    is StreamEvent.Done -> {
                        patchAssistant(chatId, assistantMessageId) {
                            it.copy(
                                content = event.text,
                                sources = event.sources,
                                searchStatus = event.searchStatus,
                                searchMessage = event.searchMessage,
                                error = if (event.text.isBlank()) {
                                    ChatErrorInfo(
                                        code = "EMPTY_RESPONSE",
                                        message = "The model returned an empty reply. Please try regenerating.",
                                        retryable = true
                                    )
                                } else null
                            )
                        }
                        _uiState.update { it.copy(serverKeyMissing = false) }
                    }
                    is StreamEvent.Error -> {
                        if (event.error.code == "MISSING_API_KEY") {
                            _uiState.update { it.copy(serverKeyMissing = true) }
                        }
                        patchAssistant(chatId, assistantMessageId) {
                            it.copy(error = event.error)
                        }
                    }
                }
            }
            _uiState.update { curr ->
                if (curr.streamingMessageId == assistantMessageId) {
                    curr.copy(isGenerating = false, streamingMessageId = null)
                } else {
                    curr
                }
            }
            persist()
        }
    }

    override fun onCleared() {
        apiClient.cancelActiveStream()
        super.onCleared()
    }
}
