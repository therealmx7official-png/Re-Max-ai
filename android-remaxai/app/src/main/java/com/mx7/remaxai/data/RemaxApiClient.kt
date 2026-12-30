package com.mx7.remaxai.data

import com.mx7.remaxai.BuildConfig
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import kotlinx.serialization.Serializable
import kotlinx.serialization.encodeToString
import kotlinx.serialization.json.Json
import kotlinx.serialization.json.JsonArray
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.booleanOrNull
import kotlinx.serialization.json.contentOrNull
import kotlinx.serialization.json.jsonObject
import kotlinx.serialization.json.jsonPrimitive
import okhttp3.Call
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.RequestBody.Companion.toRequestBody
import java.io.IOException
import java.net.SocketTimeoutException
import java.net.UnknownHostException
import java.util.concurrent.TimeUnit

@Serializable
private data class ApiMessagePayload(
    val role: String,
    val content: String
)

@Serializable
private data class ChatRequestPayload(
    val messages: List<ApiMessagePayload>,
    val mode: String,
    val style: String,
    val webSearch: Boolean
)

@Serializable
private data class ImageGenPayload(
    val prompt: String,
    val size: String
)

@Serializable
private data class ImageEditPayload(
    val prompt: String,
    val imageDataUrl: String,
    val mimeType: String,
    val size: String
)

@Serializable
private data class VoiceSessionPayload(
    val language: String,
    val voice: String = "alloy"
)

sealed interface StreamEvent {
    data class Status(val stage: String, val message: String) : StreamEvent
    data class Delta(val text: String) : StreamEvent
    data class Done(
        val text: String,
        val model: String,
        val sources: List<WebSource>,
        val searchStatus: SearchStatus,
        val searchMessage: String?
    ) : StreamEvent
    data class Error(val error: ChatErrorInfo) : StreamEvent
}

data class HealthCheckResult(
    val status: String,
    val capabilities: ServerCapabilities = ServerCapabilities()
)

class RemaxApiClient(
    private val baseUrl: String = BuildConfig.API_BASE_URL.trimEnd('/')
) {
    private val json = Json { ignoreUnknownKeys = true }
    private val jsonMediaType = "application/json; charset=utf-8".toMediaType()

    private val client = OkHttpClient.Builder()
        .connectTimeout(15, TimeUnit.SECONDS)
        .readTimeout(90, TimeUnit.SECONDS)
        .writeTimeout(30, TimeUnit.SECONDS)
        .build()

    @Volatile
    private var activeCall: Call? = null

    fun cancelActiveStream() {
        activeCall?.cancel()
        activeCall = null
    }

    suspend fun checkHealthDetailed(): HealthCheckResult = withContext(Dispatchers.IO) {
        try {
            val request = Request.Builder()
                .url("$baseUrl/api/health")
                .get()
                .build()
            client.newCall(request).execute().use { response ->
                if (!response.isSuccessful) {
                    return@withContext HealthCheckResult("UNREACHABLE")
                }
                val body = response.body?.string().orEmpty()
                val obj = json.parseToJsonElement(body).jsonObject
                val openaiConfigured = obj["openaiConfigured"]?.jsonPrimitive?.booleanOrNull == true
                val geminiConfigured = obj["geminiConfigured"]?.jsonPrimitive?.booleanOrNull == true
                val capObj = obj["capabilities"] as? JsonObject
                val capabilities = ServerCapabilities(
                    chat = capObj?.get("chat")?.jsonPrimitive?.booleanOrNull ?: (openaiConfigured || geminiConfigured),
                    research = capObj?.get("research")?.jsonPrimitive?.booleanOrNull ?: openaiConfigured,
                    imageGeneration = capObj?.get("imageGeneration")?.jsonPrimitive?.booleanOrNull ?: openaiConfigured,
                    imageEdit = capObj?.get("imageEdit")?.jsonPrimitive?.booleanOrNull ?: openaiConfigured,
                    voiceRealtime = capObj?.get("voiceRealtime")?.jsonPrimitive?.booleanOrNull ?: openaiConfigured,
                    openaiConfigured = openaiConfigured,
                    geminiConfigured = geminiConfigured
                )
                val status = when {
                    openaiConfigured || geminiConfigured -> "OK"
                    else -> "KEY_MISSING"
                }
                HealthCheckResult(status = status, capabilities = capabilities)
            }
        } catch (_: Exception) {
            HealthCheckResult("UNREACHABLE")
        }
    }

    suspend fun generateImage(
        prompt: String,
        size: String = "1024x1024"
    ): Result<ChatImageData> = withContext(Dispatchers.IO) {
        try {
            val bodyJson = json.encodeToString(ImageGenPayload(prompt = prompt, size = size))
            val request = Request.Builder()
                .url("$baseUrl/api/images/generate")
                .post(bodyJson.toRequestBody(jsonMediaType))
                .build()
            client.newCall(request).execute().use { response ->
                val raw = response.body?.string().orEmpty()
                if (!response.isSuccessful) {
                    val err = parseHttpError(response.code, raw)
                    return@withContext Result.failure(IOException(err.message))
                }
                val obj = json.parseToJsonElement(raw).jsonObject
                val dataUrl = obj["dataUrl"]?.jsonPrimitive?.contentOrNull
                val mime = obj["mimeType"]?.jsonPrimitive?.contentOrNull ?: "image/png"
                if (dataUrl.isNullOrBlank()) {
                    return@withContext Result.failure(IOException("No image data returned by server."))
                }
                Result.success(
                    ChatImageData(
                        dataUrl = dataUrl,
                        mimeType = mime,
                        prompt = prompt,
                        edited = false
                    )
                )
            }
        } catch (e: Exception) {
            Result.failure(IOException(e.message ?: "Unable to generate image right now."))
        }
    }

    suspend fun editImage(
        prompt: String,
        imageDataUrl: String,
        mimeType: String,
        size: String = "1024x1024"
    ): Result<ChatImageData> = withContext(Dispatchers.IO) {
        try {
            val bodyJson = json.encodeToString(
                ImageEditPayload(
                    prompt = prompt,
                    imageDataUrl = imageDataUrl,
                    mimeType = mimeType,
                    size = size
                )
            )
            val request = Request.Builder()
                .url("$baseUrl/api/images/edit")
                .post(bodyJson.toRequestBody(jsonMediaType))
                .build()
            client.newCall(request).execute().use { response ->
                val raw = response.body?.string().orEmpty()
                if (!response.isSuccessful) {
                    val err = parseHttpError(response.code, raw)
                    return@withContext Result.failure(IOException(err.message))
                }
                val obj = json.parseToJsonElement(raw).jsonObject
                val dataUrl = obj["dataUrl"]?.jsonPrimitive?.contentOrNull
                val mime = obj["mimeType"]?.jsonPrimitive?.contentOrNull ?: "image/png"
                if (dataUrl.isNullOrBlank()) {
                    return@withContext Result.failure(IOException("No edited image returned by server."))
                }
                Result.success(
                    ChatImageData(
                        dataUrl = dataUrl,
                        mimeType = mime,
                        prompt = prompt,
                        edited = true
                    )
                )
            }
        } catch (e: Exception) {
            Result.failure(IOException(e.message ?: "Unable to edit image right now."))
        }
    }

    suspend fun createVoiceSession(
        language: VoiceLanguage
    ): Result<VoiceSessionInfo> = withContext(Dispatchers.IO) {
        try {
            val bodyJson = json.encodeToString(VoiceSessionPayload(language = language.apiValue))
            val request = Request.Builder()
                .url("$baseUrl/api/voice/session")
                .post(bodyJson.toRequestBody(jsonMediaType))
                .build()
            client.newCall(request).execute().use { response ->
                val raw = response.body?.string().orEmpty()
                if (!response.isSuccessful) {
                    val err = parseHttpError(response.code, raw)
                    return@withContext Result.failure(IOException(err.message))
                }
                val obj = json.parseToJsonElement(raw).jsonObject
                val secret = obj["clientSecret"]?.jsonPrimitive?.contentOrNull
                val wsUrl = obj["websocketUrl"]?.jsonPrimitive?.contentOrNull
                val model = obj["model"]?.jsonPrimitive?.contentOrNull ?: "gpt-realtime"
                if (secret.isNullOrBlank() || wsUrl.isNullOrBlank()) {
                    return@withContext Result.failure(IOException("Voice session credentials unavailable."))
                }
                Result.success(
                    VoiceSessionInfo(
                        clientSecret = secret,
                        websocketUrl = wsUrl,
                        model = model,
                        language = language.apiValue,
                        voice = obj["voice"]?.jsonPrimitive?.contentOrNull ?: "alloy"
                    )
                )
            }
        } catch (e: Exception) {
            Result.failure(IOException(e.message ?: "Could not start voice session."))
        }
    }

    suspend fun streamChat(
        history: List<ChatMessage>,
        mode: IntelligenceMode,
        style: ResponseStyle,
        webSearch: Boolean,
        onEvent: (StreamEvent) -> Unit
    ) = withContext(Dispatchers.IO) {
        val payloadMessages = history
            .filter { it.error == null && it.content.isNotBlank() }
            .takeLast(30)
            .map {
                ApiMessagePayload(
                    role = it.role.apiValue,
                    content = it.content.trim().take(12_000)
                )
            }
            .dropLastWhile { it.role != "user" }

        if (payloadMessages.isEmpty()) {
            onEvent(
                StreamEvent.Error(
                    ChatErrorInfo(
                        code = "INVALID_REQUEST",
                        message = "Please enter a message before sending.",
                        retryable = false
                    )
                )
            )
            return@withContext
        }

        val endpoint = if (mode == IntelligenceMode.DEEP_RESEARCH) {
            "$baseUrl/api/research"
        } else {
            "$baseUrl/api/chat"
        }

        val requestJson = json.encodeToString(
            ChatRequestPayload(
                messages = payloadMessages,
                mode = mode.apiValue,
                style = style.apiValue,
                webSearch = webSearch || mode == IntelligenceMode.DEEP_RESEARCH
            )
        )

        val request = Request.Builder()
            .url(endpoint)
            .post(requestJson.toRequestBody(jsonMediaType))
            .header("Accept", "text/event-stream")
            .header("Cache-Control", "no-cache")
            .build()

        val call = client.newCall(request)
        activeCall = call

        try {
            call.execute().use { response ->
                if (!response.isSuccessful) {
                    val errorBody = response.body?.string().orEmpty()
                    val parsedError = parseHttpError(response.code, errorBody)
                    onEvent(StreamEvent.Error(parsedError))
                    return@withContext
                }

                val source = response.body?.source()
                    ?: throw IOException("Empty server response stream.")

                var eventName = "message"
                val dataBuffer = StringBuilder()
                var sawTerminal = false
                var accumulated = ""

                fun flushEvent() {
                    if (dataBuffer.isEmpty()) return
                    val rawData = dataBuffer.toString().trim()
                    dataBuffer.clear()
                    val currentEvent = eventName
                    eventName = "message"

                    val obj = try {
                        json.parseToJsonElement(rawData).jsonObject
                    } catch (_: Exception) {
                        return
                    }

                    when (currentEvent) {
                        "status" -> {
                            val stage = obj["stage"]?.jsonPrimitive?.contentOrNull.orEmpty()
                            val msg = obj["message"]?.jsonPrimitive?.contentOrNull.orEmpty()
                            if (msg.isNotEmpty()) {
                                onEvent(StreamEvent.Status(stage, msg))
                            }
                        }
                        "delta" -> {
                            val chunk = obj["text"]?.jsonPrimitive?.contentOrNull.orEmpty()
                            if (chunk.isNotEmpty()) {
                                accumulated += chunk
                                onEvent(StreamEvent.Delta(chunk))
                            }
                        }
                        "done" -> {
                            sawTerminal = true
                            val finalText = obj["text"]?.jsonPrimitive?.contentOrNull
                                ?.takeIf { it.isNotEmpty() } ?: accumulated
                            val sources = parseSources(obj["sources"] as? JsonArray)
                            val searchStatus = SearchStatus.fromApi(
                                obj["searchStatus"]?.jsonPrimitive?.contentOrNull
                            )
                            val searchMsg = obj["searchMessage"]?.jsonPrimitive?.contentOrNull
                            onEvent(
                                StreamEvent.Done(
                                    text = finalText,
                                    model = obj["model"]?.jsonPrimitive?.contentOrNull.orEmpty(),
                                    sources = sources,
                                    searchStatus = searchStatus,
                                    searchMessage = searchMsg
                                )
                            )
                        }
                        "error" -> {
                            sawTerminal = true
                            onEvent(
                                StreamEvent.Error(
                                    ChatErrorInfo(
                                        code = obj["code"]?.jsonPrimitive?.contentOrNull ?: "SERVER_ERROR",
                                        message = obj["message"]?.jsonPrimitive?.contentOrNull
                                            ?: "REMAXai could not complete that response.",
                                        retryable = obj["retryable"]?.jsonPrimitive?.booleanOrNull ?: true
                                    )
                                )
                            )
                        }
                    }
                }

                while (!call.isCanceled()) {
                    val line = source.readUtf8Line() ?: break
                    when {
                        line.isEmpty() -> flushEvent()
                        line.startsWith("event:") -> eventName = line.removePrefix("event:").trim()
                        line.startsWith("data:") -> {
                            if (dataBuffer.isNotEmpty()) dataBuffer.append('\n')
                            dataBuffer.append(line.removePrefix("data:").trim())
                        }
                    }
                }
                flushEvent()

                if (!sawTerminal && accumulated.isEmpty() && !call.isCanceled()) {
                    onEvent(
                        StreamEvent.Error(
                            ChatErrorInfo(
                                code = "INCOMPLETE_STREAM",
                                message = "The response stream ended unexpectedly. Please retry.",
                                retryable = true
                            )
                        )
                    )
                }
            }
        } catch (e: IOException) {
            if (call.isCanceled()) return@withContext
            val errorInfo = when (e) {
                is UnknownHostException -> ChatErrorInfo(
                    code = "OFFLINE",
                    message = "You appear to be offline. Check your internet connection and retry.",
                    retryable = true
                )
                is SocketTimeoutException -> ChatErrorInfo(
                    code = if (webSearch || mode == IntelligenceMode.DEEP_RESEARCH) "SEARCH_UNAVAILABLE" else "NETWORK_ERROR",
                    message = if (webSearch || mode == IntelligenceMode.DEEP_RESEARCH) {
                        "Research or web search timed out. Try narrowing your prompt or retrying without Web Search."
                    } else {
                        "Connection to REMAXai timed out. Please try again."
                    },
                    retryable = true
                )
                else -> ChatErrorInfo(
                    code = "NETWORK_ERROR",
                    message = "Network error while contacting REMAXai. Please check your connection and retry.",
                    retryable = true
                )
            }
            onEvent(StreamEvent.Error(errorInfo))
        } finally {
            if (activeCall === call) activeCall = null
        }
    }

    private fun parseHttpError(statusCode: Int, rawBody: String): ChatErrorInfo {
        return try {
            val obj: JsonObject = json.parseToJsonElement(rawBody).jsonObject
            ChatErrorInfo(
                code = obj["code"]?.jsonPrimitive?.contentOrNull ?: "HTTP_$statusCode",
                message = obj["message"]?.jsonPrimitive?.contentOrNull
                    ?: "Server returned HTTP $statusCode. Please retry shortly.",
                retryable = obj["retryable"]?.jsonPrimitive?.booleanOrNull ?: (statusCode >= 500 || statusCode == 429)
            )
        } catch (_: Exception) {
            ChatErrorInfo(
                code = "HTTP_$statusCode",
                message = when (statusCode) {
                    429 -> "Usage limit reached. Please wait a moment and try again."
                    503 -> "This feature is unavailable on the server right now. Check server configuration."
                    else -> "Unable to reach REMAXai (HTTP $statusCode). Please retry."
                },
                retryable = statusCode >= 500 || statusCode == 429
            )
        }
    }

    private fun parseSources(array: JsonArray?): List<WebSource> {
        if (array == null) return emptyList()
        return array.mapNotNull { elem ->
            val obj = elem as? JsonObject ?: return@mapNotNull null
            val url = obj["url"]?.jsonPrimitive?.contentOrNull?.trim().orEmpty()
            if (!url.startsWith("https://") && !url.startsWith("http://")) {
                return@mapNotNull null
            }
            WebSource(
                id = obj["id"]?.jsonPrimitive?.contentOrNull.orEmpty(),
                title = obj["title"]?.jsonPrimitive?.contentOrNull ?: url,
                url = url,
                domain = obj["domain"]?.jsonPrimitive?.contentOrNull.orEmpty(),
                snippet = obj["snippet"]?.jsonPrimitive?.contentOrNull.orEmpty()
            )
        }
    }
}
