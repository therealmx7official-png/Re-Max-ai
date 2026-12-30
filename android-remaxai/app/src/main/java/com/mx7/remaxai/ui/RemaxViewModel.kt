package com.mx7.remaxai.ui

import android.app.Application
import androidx.lifecycle.AndroidViewModel
import androidx.lifecycle.viewModelScope
import com.mx7.remaxai.data.AppScreen
import com.mx7.remaxai.data.ChatConversation
import com.mx7.remaxai.data.ChatErrorInfo
import com.mx7.remaxai.data.ChatImageData
import com.mx7.remaxai.data.ChatMessage
import com.mx7.remaxai.data.IntelligenceMode
import com.mx7.remaxai.data.LocalStorage
import com.mx7.remaxai.data.MessageRole
import com.mx7.remaxai.data.PersistedAppState
import com.mx7.remaxai.data.RealtimeVoiceClient
import com.mx7.remaxai.data.RemaxApiClient
import com.mx7.remaxai.data.RemaxModel
import com.mx7.remaxai.data.ResponseStyle
import com.mx7.remaxai.data.SearchStatus
import com.mx7.remaxai.data.ServerCapabilities
import com.mx7.remaxai.data.StreamEvent
import com.mx7.remaxai.data.UserPreferences
import com.mx7.remaxai.data.UserProfile
import com.mx7.remaxai.data.VoiceLanguage
import com.mx7.remaxai.data.VoiceState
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
    KEY_MISSING("Server missing AI API key"),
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
    val modeDraft: IntelligenceMode = IntelligenceMode.QUICK,
    val isGenerating: Boolean = false,
    val streamingMessageId: String? = null,
    val isOffline: Boolean = false,
    val serverKeyMissing: Boolean = false,
    val capabilities: ServerCapabilities = ServerCapabilities(),
    val connectionState: ConnectionState = ConnectionState.CHECKING,
    val imageBusy: Boolean = false,
    val voiceState: VoiceState = VoiceState.IDLE,
    val voiceError: String? = null,
    val voiceUserTranscript: String = "",
    val voiceAssistantTranscript: String = "",
    val toastMessage: String? = null
) {
    val activeConversation: ChatConversation?
        get() = conversations.firstOrNull { it.id == activeChatId }

    val webSearchEnabled: Boolean
        get() = activeConversation?.webSearchEnabled ?: webSearchDraft

    val activeMode: IntelligenceMode
        get() = activeConversation?.mode ?: modeDraft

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

    private val voiceClient = RealtimeVoiceClient(
        onState = { nextState, err ->
            _uiState.update {
                it.copy(
                    voiceState = nextState,
                    voiceError = err
                )
            }
        },
        onUserTranscript = { text ->
            _uiState.update { it.copy(voiceUserTranscript = text) }
        },
        onAssistantTranscriptDelta = { delta, reset ->
            _uiState.update { curr ->
                val next = if (reset) "" else curr.voiceAssistantTranscript + delta
                curr.copy(voiceAssistantTranscript = next)
            }
        }
    )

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
                    modeDraft = loaded.preferences.mode,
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
            val result = apiClient.checkHealthDetailed()
            _uiState.update {
                it.copy(
                    serverKeyMissing = result.status == "KEY_MISSING",
                    capabilities = result.capabilities,
                    connectionState = when (result.status) {
                        "OK" -> ConnectionState.CONNECTED
                        "KEY_MISSING" -> ConnectionState.KEY_MISSING
                        else -> ConnectionState.UNREACHABLE
                    },
                    toastMessage = if (showFeedback) {
                        when (result.status) {
                            "OK" -> "Connected to REMAXai server"
                            "KEY_MISSING" -> "Server is online, but OPENAI_API_KEY is missing"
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
                modeDraft = it.preferences.mode,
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

    fun setMode(mode: IntelligenceMode) {
        val activeId = _uiState.value.activeChatId
        if (activeId == null) {
            _uiState.update {
                it.copy(
                    modeDraft = mode,
                    webSearchDraft = if (mode == IntelligenceMode.DEEP_RESEARCH) true else it.webSearchDraft
                )
            }
        } else {
            _uiState.update { state ->
                state.copy(
                    conversations = state.conversations.map { chat ->
                        if (chat.id == activeId) {
                            chat.copy(
                                mode = mode,
                                webSearchEnabled = if (mode == IntelligenceMode.DEEP_RESEARCH) true else chat.webSearchEnabled
                            )
                        } else chat
                    }
                )
            }
            persist()
        }
    }

    fun updateDefaultMode(mode: IntelligenceMode) {
        _uiState.update { state ->
            state.copy(
                preferences = state.preferences.copy(mode = mode),
                modeDraft = if (state.activeChatId == null) mode else state.modeDraft
            )
        }
        persist()
    }

    fun updateVoiceLanguage(language: VoiceLanguage) {
        _uiState.update {
            it.copy(preferences = it.preferences.copy(voiceLanguage = language))
        }
        persist()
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

    fun startVoiceSession() {
        val language = _uiState.value.preferences.voiceLanguage
        _uiState.update {
            it.copy(
                voiceState = VoiceState.CONNECTING,
                voiceError = null,
                voiceUserTranscript = "",
                voiceAssistantTranscript = ""
            )
        }
        viewModelScope.launch {
            val res = apiClient.createVoiceSession(language)
            res.onSuccess { session ->
                voiceClient.start(session)
            }.onFailure { err ->
                _uiState.update {
                    it.copy(
                        voiceState = VoiceState.ERROR,
                        voiceError = err.message ?: "Voice session unavailable."
                    )
                }
            }
        }
    }

    fun interruptVoice() {
        voiceClient.interrupt()
    }

    fun stopVoiceSession() {
        voiceClient.stop()
        _uiState.update {
            it.copy(voiceState = VoiceState.IDLE, voiceError = null)
        }
    }

    fun generateImage(
        prompt: String,
        size: String,
        onResult: (String?) -> Unit
    ) {
        val clean = prompt.trim()
        if (clean.isEmpty()) {
            onResult("Please describe the image you want to generate.")
            return
        }
        _uiState.update { it.copy(imageBusy = true) }
        viewModelScope.launch {
            val result = apiClient.generateImage(clean, size)
            _uiState.update { it.copy(imageBusy = false) }
            result.onSuccess { image ->
                appendImageExchange(clean, image, null)
                onResult(null)
            }.onFailure { err ->
                onResult(err.message ?: "Image generation failed.")
            }
        }
    }

    fun editImage(
        prompt: String,
        sourceDataUrl: String,
        mimeType: String,
        size: String,
        onResult: (String?) -> Unit
    ) {
        val clean = prompt.trim()
        if (clean.isEmpty()) {
            onResult("Please describe the edit you want.")
            return
        }
        _uiState.update { it.copy(imageBusy = true) }
        viewModelScope.launch {
            val result = apiClient.editImage(clean, sourceDataUrl, mimeType, size)
            _uiState.update { it.copy(imageBusy = false) }
            result.onSuccess { edited ->
                appendImageExchange(
                    clean,
                    edited,
                    ChatImageData(dataUrl = sourceDataUrl, mimeType = mimeType, prompt = "Original")
                )
                onResult(null)
            }.onFailure { err ->
                onResult(err.message ?: "Image edit failed.")
            }
        }
    }

    private fun appendImageExchange(
        prompt: String,
        resultImage: ChatImageData,
        sourceImage: ChatImageData?
    ) {
        val userMsg = ChatMessage(
            id = "u_${UUID.randomUUID()}",
            role = MessageRole.USER,
            content = prompt,
            image = sourceImage
        )
        val assistantMsg = ChatMessage(
            id = "a_${UUID.randomUUID()}",
            role = MessageRole.ASSISTANT,
            content = if (resultImage.edited) "Edited image: $prompt" else "Generated image: $prompt",
            image = resultImage,
            mode = IntelligenceMode.QUICK
        )
        val active = _uiState.value.activeConversation
        if (active == null) {
            val created = ChatConversation(
                id = "chat_${UUID.randomUUID()}",
                title = NetworkUtils.deriveChatTitle(prompt),
                messages = listOf(userMsg, assistantMsg),
                mode = IntelligenceMode.QUICK
            )
            _uiState.update {
                it.copy(
                    conversations = listOf(created) + it.conversations,
                    activeChatId = created.id,
                    currentScreen = AppScreen.CHAT
                )
            }
        } else {
            _uiState.update { state ->
                state.copy(
                    conversations = state.conversations.map { chat ->
                        if (chat.id == active.id) {
                            chat.copy(
                                updatedAt = System.currentTimeMillis(),
                                messages = chat.messages + userMsg + assistantMsg
                            )
                        } else chat
                    },
                    currentScreen = AppScreen.CHAT
                )
            }
        }
        persist()
    }

    fun sendMessage(
        rawText: String,
        overrideWebSearch: Boolean? = null,
        overrideMode: IntelligenceMode? = null
    ) {
        val text = rawText.trim()
        if (text.isEmpty() || _uiState.value.isGenerating) return

        val state = _uiState.value
        val useMode = overrideMode ?: state.activeMode
        val useWebSearch = if (useMode == IntelligenceMode.DEEP_RESEARCH) {
            true
        } else {
            overrideWebSearch ?: state.webSearchEnabled
        }

        val userMsg = ChatMessage(
            id = "u_${UUID.randomUUID()}",
            role = MessageRole.USER,
            content = text,
            mode = useMode
        )
        val assistantMsg = ChatMessage(
            id = "a_${UUID.randomUUID()}",
            role = MessageRole.ASSISTANT,
            content = "",
            model = state.preferences.model,
            mode = useMode,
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
                webSearchEnabled = useWebSearch,
                mode = useMode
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
                                mode = useMode,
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

        launchStream(targetChatId, assistantMsg.id, historyForApi, useWebSearch, useMode)
    }

    fun launchExplorePrompt(prompt: String, recommendedSearch: Boolean) {
        stopGeneration()
        val mode = if (recommendedSearch) IntelligenceMode.DEEP_RESEARCH else IntelligenceMode.THINK
        _uiState.update { it.copy(activeChatId = null, webSearchDraft = recommendedSearch, modeDraft = mode) }
        sendMessage(prompt, recommendedSearch, mode)
    }

    fun regenerateResponse(assistantMessageId: String, overrideWebSearch: Boolean? = null) {
        val state = _uiState.value
        val active = state.activeConversation ?: return
        if (state.isGenerating) return

        val idx = active.messages.indexOfFirst { it.id == assistantMessageId }
        if (idx <= 0) return

        val historyBefore = active.messages.take(idx)
        val currentMode = active.mode
        val nextMode = if (overrideWebSearch == false && currentMode == IntelligenceMode.DEEP_RESEARCH) {
            IntelligenceMode.THINK
        } else {
            currentMode
        }
        val useWebSearch = if (nextMode == IntelligenceMode.DEEP_RESEARCH) {
            true
        } else {
            overrideWebSearch ?: active.webSearchEnabled
        }

        _uiState.update { curr ->
            curr.copy(
                conversations = curr.conversations.map { chat ->
                    if (chat.id != active.id) chat
                    else chat.copy(
                        mode = nextMode,
                        webSearchEnabled = useWebSearch,
                        updatedAt = System.currentTimeMillis(),
                        messages = chat.messages.map { msg ->
                            if (msg.id == assistantMessageId) {
                                msg.copy(
                                    content = "",
                                    mode = nextMode,
                                    webSearch = useWebSearch,
                                    sources = emptyList(),
                                    searchStatus = if (useWebSearch) SearchStatus.NO_RESULTS else SearchStatus.OFF,
                                    searchMessage = null,
                                    researchStatus = null,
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

        launchStream(active.id, assistantMessageId, historyBefore, useWebSearch, nextMode)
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
        useWebSearch: Boolean,
        useMode: IntelligenceMode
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
                mode = useMode,
                style = prefs.responseStyle,
                webSearch = useWebSearch
            ) { event ->
                when (event) {
                    is StreamEvent.Status -> {
                        patchAssistant(chatId, assistantMessageId) {
                            it.copy(researchStatus = event.message)
                        }
                    }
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
                                researchStatus = null,
                                error = if (event.text.isBlank()) {
                                    ChatErrorInfo(
                                        code = "EMPTY_RESPONSE",
                                        message = "No reply was returned. Please try regenerating.",
                                        retryable = true
                                    )
                                } else null
                            )
                        }
                        _uiState.update { it.copy(serverKeyMissing = false) }
                    }
                    is StreamEvent.Error -> {
                        if (event.error.code == "MISSING_API_KEY" || event.error.code == "AUTH_ERROR") {
                            _uiState.update { it.copy(serverKeyMissing = true) }
                        }
                        patchAssistant(chatId, assistantMessageId) {
                            it.copy(error = event.error, researchStatus = null)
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
        voiceClient.stop()
        super.onCleared()
    }
}
