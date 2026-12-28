package com.mx7.remaxai.data

import android.content.Context
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import kotlinx.serialization.encodeToString
import kotlinx.serialization.json.Json
import java.io.File

class LocalStorage(context: Context) {

    private val stateFile = File(context.applicationContext.filesDir, "remaxai_state_v2.json")

    private val json = Json {
        ignoreUnknownKeys = true
        encodeDefaults = true
        prettyPrint = false
    }

    suspend fun loadState(): PersistedAppState = withContext(Dispatchers.IO) {
        if (!stateFile.exists()) return@withContext PersistedAppState()
        return@withContext try {
            val raw = stateFile.readText(Charsets.UTF_8)
            json.decodeFromString<PersistedAppState>(raw)
        } catch (_: Exception) {
            PersistedAppState()
        }
    }

    suspend fun saveState(state: PersistedAppState) = withContext(Dispatchers.IO) {
        try {
            val encoded = json.encodeToString(state)
            val tmpFile = File(stateFile.parentFile, "${stateFile.name}.tmp")
            tmpFile.writeText(encoded, Charsets.UTF_8)
            if (!tmpFile.renameTo(stateFile)) {
                stateFile.writeText(encoded, Charsets.UTF_8)
                tmpFile.delete()
            }
        } catch (_: Exception) {
            // Ignore disk write issues without crashing UI
        }
    }

    fun exportHistoryJson(conversations: List<ChatConversation>): String {
        val pretty = Json {
            encodeDefaults = true
            prettyPrint = true
        }
        return pretty.encodeToString(conversations)
    }
}
