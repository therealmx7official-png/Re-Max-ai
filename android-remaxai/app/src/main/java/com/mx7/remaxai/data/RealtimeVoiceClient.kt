package com.mx7.remaxai.data

import android.annotation.SuppressLint
import android.media.AudioAttributes
import android.media.AudioFormat
import android.media.AudioRecord
import android.media.AudioTrack
import android.media.MediaRecorder
import android.util.Base64
import kotlinx.serialization.json.Json
import kotlinx.serialization.json.buildJsonObject
import kotlinx.serialization.json.contentOrNull
import kotlinx.serialization.json.jsonObject
import kotlinx.serialization.json.jsonPrimitive
import kotlinx.serialization.json.put
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.Response
import okhttp3.WebSocket
import okhttp3.WebSocketListener
import java.util.concurrent.TimeUnit
import java.util.concurrent.atomic.AtomicBoolean

enum class VoiceState(val label: String) {
    IDLE("Ready to talk"),
    CONNECTING("Connecting voice session…"),
    LISTENING("Listening…"),
    SPEAKING("REMAXai is speaking…"),
    ERROR("Voice unavailable")
}

/**
 * Pure OkHttp WebSocket + native AudioRecord/AudioTrack PCM16 24kHz realtime voice client.
 * Uses only short-lived server-issued ephemeral client secrets — never embeds permanent API keys.
 */
class RealtimeVoiceClient(
    private val onState: (VoiceState, String?) -> Unit,
    private val onUserTranscript: (String) -> Unit,
    private val onAssistantTranscriptDelta: (String, Boolean) -> Unit
) {
    private val json = Json { ignoreUnknownKeys = true }
    private val client = OkHttpClient.Builder()
        .readTimeout(0, TimeUnit.MILLISECONDS)
        .connectTimeout(15, TimeUnit.SECONDS)
        .build()

    private val running = AtomicBoolean(false)
    private var webSocket: WebSocket? = null
    private var recorder: AudioRecord? = null
    private var player: AudioTrack? = null
    private var recordThread: Thread? = null

    private val sampleRate = 24_000

    fun start(session: VoiceSessionInfo) {
        stop()
        running.set(true)
        onState(VoiceState.CONNECTING, null)

        val request = Request.Builder()
            .url(session.websocketUrl)
            .header("Authorization", "Bearer ${session.clientSecret}")
            .build()

        webSocket = client.newWebSocket(request, object : WebSocketListener() {
            override fun onOpen(webSocket: WebSocket, response: Response) {
                if (!running.get()) {
                    webSocket.close(1000, "Stopped")
                    return
                }
                startAudioPipeline(webSocket)
            }

            override fun onMessage(webSocket: WebSocket, text: String) {
                if (!running.get()) return
                handleServerEvent(text)
            }

            override fun onFailure(webSocket: WebSocket, t: Throwable, response: Response?) {
                if (!running.get()) return
                stop()
                onState(
                    VoiceState.ERROR,
                    t.message ?: "Live audio connection failed."
                )
            }

            override fun onClosed(webSocket: WebSocket, code: Int, reason: String) {
                if (running.getAndSet(false)) {
                    releaseAudio()
                    onState(VoiceState.IDLE, null)
                }
            }
        })
    }

    fun interrupt() {
        val ws = webSocket ?: return
        try {
            ws.send(buildJsonObject { put("type", "response.cancel") }.toString())
            ws.send(buildJsonObject { put("type", "output_audio_buffer.clear") }.toString())
            player?.pause()
            player?.flush()
            player?.play()
            onState(VoiceState.LISTENING, null)
        } catch (_: Exception) {
            // Ignore transient interrupt failures
        }
    }

    fun stop() {
        running.set(false)
        try {
            webSocket?.close(1000, "User stopped")
        } catch (_: Exception) {
        }
        webSocket = null
        releaseAudio()
        onState(VoiceState.IDLE, null)
    }

    private fun handleServerEvent(raw: String) {
        val obj = try {
            json.parseToJsonElement(raw).jsonObject
        } catch (_: Exception) {
            return
        }
        when (obj["type"]?.jsonPrimitive?.contentOrNull) {
            "response.audio.delta" -> {
                val b64 = obj["delta"]?.jsonPrimitive?.contentOrNull ?: return
                val bytes = try {
                    Base64.decode(b64, Base64.DEFAULT)
                } catch (_: Exception) {
                    return
                }
                onState(VoiceState.SPEAKING, null)
                player?.write(bytes, 0, bytes.size)
            }
            "response.audio.done", "response.done" -> {
                onState(VoiceState.LISTENING, null)
            }
            "response.created" -> {
                onAssistantTranscriptDelta("", true)
            }
            "response.audio_transcript.delta" -> {
                val delta = obj["delta"]?.jsonPrimitive?.contentOrNull.orEmpty()
                if (delta.isNotEmpty()) {
                    onAssistantTranscriptDelta(delta, false)
                }
            }
            "conversation.item.input_audio_transcription.completed" -> {
                val transcript = obj["transcript"]?.jsonPrimitive?.contentOrNull.orEmpty()
                if (transcript.isNotBlank()) {
                    onUserTranscript(transcript)
                }
            }
            "error" -> {
                val errMsg = obj["error"]?.jsonObject?.get("message")?.jsonPrimitive?.contentOrNull
                    ?: "Voice session reported an error."
                stop()
                onState(VoiceState.ERROR, errMsg)
            }
        }
    }

    @SuppressLint("MissingPermission")
    private fun startAudioPipeline(ws: WebSocket) {
        try {
            val minOutBuf = AudioTrack.getMinBufferSize(
                sampleRate,
                AudioFormat.CHANNEL_OUT_MONO,
                AudioFormat.ENCODING_PCM_16BIT
            ).coerceAtLeast(4096)

            val track = AudioTrack.Builder()
                .setAudioAttributes(
                    AudioAttributes.Builder()
                        .setUsage(AudioAttributes.USAGE_VOICE_COMMUNICATION)
                        .setContentType(AudioAttributes.CONTENT_TYPE_SPEECH)
                        .build()
                )
                .setAudioFormat(
                    AudioFormat.Builder()
                        .setEncoding(AudioFormat.ENCODING_PCM_16BIT)
                        .setSampleRate(sampleRate)
                        .setChannelMask(AudioFormat.CHANNEL_OUT_MONO)
                        .build()
                )
                .setBufferSizeInBytes(minOutBuf)
                .setTransferMode(AudioTrack.MODE_STREAM)
                .build()
            track.play()
            player = track

            val minInBuf = AudioRecord.getMinBufferSize(
                sampleRate,
                AudioFormat.CHANNEL_IN_MONO,
                AudioFormat.ENCODING_PCM_16BIT
            ).coerceAtLeast(4096)

            val rec = AudioRecord(
                MediaRecorder.AudioSource.VOICE_COMMUNICATION,
                sampleRate,
                AudioFormat.CHANNEL_IN_MONO,
                AudioFormat.ENCODING_PCM_16BIT,
                minInBuf
            )
            if (rec.state != AudioRecord.STATE_INITIALIZED) {
                rec.release()
                stop()
                onState(VoiceState.ERROR, "Microphone could not be initialized on this device.")
                return
            }
            rec.startRecording()
            recorder = rec
            onState(VoiceState.LISTENING, null)

            recordThread = Thread {
                val chunk = ByteArray(minInBuf)
                while (running.get()) {
                    val read = rec.read(chunk, 0, chunk.size)
                    if (read > 0) {
                        val b64 = Base64.encodeToString(chunk, 0, read, Base64.NO_WRAP)
                        val payload = buildJsonObject {
                            put("type", "input_audio_buffer.append")
                            put("audio", b64)
                        }.toString()
                        ws.send(payload)
                    }
                }
            }.apply {
                isDaemon = true
                start()
            }
        } catch (e: Exception) {
            stop()
            onState(VoiceState.ERROR, e.message ?: "Unable to start audio capture.")
        }
    }

    private fun releaseAudio() {
        try {
            recorder?.stop()
        } catch (_: Exception) {
        }
        try {
            recorder?.release()
        } catch (_: Exception) {
        }
        recorder = null
        recordThread = null

        try {
            player?.stop()
        } catch (_: Exception) {
        }
        try {
            player?.release()
        } catch (_: Exception) {
        }
        player = null
    }
}
