import { Menu, Plus } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ChatView } from './components/ChatView';
import { ExploreView } from './components/ExploreView';
import { RemaxLogo } from './components/RemaxLogo';
import { SettingsView } from './components/SettingsView';
import { Sidebar } from './components/Sidebar';
import { SubscriptionView } from './components/SubscriptionView';
import type {
  AppView,
  ChatConversation,
  ChatMessage,
  SearchStatus,
  UserPreferences,
  WebSource,
} from './types';
import {
  DEFAULT_PREFERENCES,
  STORAGE_KEYS,
  buildApiPayloadMessages,
  createConversation,
  createMessage,
  deleteConversation,
  deriveChatTitle,
  renameConversation,
} from './utils/chatLogic';

function loadStoredConversations(): ChatConversation[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.conversations);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function loadStoredPreferences(): UserPreferences {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.preferences);
    if (!raw) return DEFAULT_PREFERENCES;
    const parsed = JSON.parse(raw) as Partial<UserPreferences>;
    return { ...DEFAULT_PREFERENCES, ...parsed };
  } catch {
    return DEFAULT_PREFERENCES;
  }
}

export default function App() {
  const [conversations, setConversations] = useState<ChatConversation[]>(() =>
    loadStoredConversations()
  );
  const [preferences, setPreferences] = useState<UserPreferences>(() =>
    loadStoredPreferences()
  );
  const [activeChatId, setActiveChatId] = useState<string | null>(() => {
    try {
      return localStorage.getItem(STORAGE_KEYS.activeChatId);
    } catch {
      return null;
    }
  });
  const [activeView, setActiveView] = useState<AppView>('chat');
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [webSearchDraft, setWebSearchDraft] = useState<boolean>(
    () => loadStoredPreferences().defaultWebSearch
  );
  const [isGenerating, setIsGenerating] = useState(false);
  const [streamingMessageId, setStreamingMessageId] = useState<string | null>(null);
  const [apiKeyMissing, setApiKeyMissing] = useState(false);

  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.conversations, JSON.stringify(conversations));
    } catch {
      // Ignore storage quota issues silently
    }
  }, [conversations]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.preferences, JSON.stringify(preferences));
    } catch {
      // Ignore storage quota issues silently
    }
  }, [preferences]);

  useEffect(() => {
    try {
      if (activeChatId) {
        localStorage.setItem(STORAGE_KEYS.activeChatId, activeChatId);
      } else {
        localStorage.removeItem(STORAGE_KEYS.activeChatId);
      }
    } catch {
      // Ignore storage quota issues silently
    }
  }, [activeChatId]);

  useEffect(() => {
    let mounted = true;
    fetch('/api/health')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (mounted && data && data.geminiConfigured === false) {
          setApiKeyMissing(true);
        }
      })
      .catch(() => {
        // Ignore offline health probe failure on initial boot
      });
    return () => {
      mounted = false;
    };
  }, []);

  const activeConversation = useMemo(
    () => conversations.find((c) => c.id === activeChatId) ?? null,
    [conversations, activeChatId]
  );

  const webSearchEnabled = activeConversation
    ? activeConversation.webSearchEnabled
    : webSearchDraft;

  const stopGeneration = useCallback(() => {
    if (abortRef.current) {
      abortRef.current.abort();
      abortRef.current = null;
    }
    setIsGenerating(false);
    setStreamingMessageId(null);
  }, []);

  const handleNewChat = useCallback(() => {
    stopGeneration();
    setActiveChatId(null);
    setWebSearchDraft(preferences.defaultWebSearch);
    setActiveView('chat');
  }, [preferences.defaultWebSearch, stopGeneration]);

  const handleSelectChat = useCallback(
    (chatId: string) => {
      stopGeneration();
      setActiveChatId(chatId);
      setActiveView('chat');
    },
    [stopGeneration]
  );

  const handleRenameChat = useCallback((chatId: string, newTitle: string) => {
    setConversations((prev) => renameConversation(prev, chatId, newTitle));
  }, []);

  const handleDeleteChat = useCallback(
    (chatId: string) => {
      if (chatId === activeChatId) {
        stopGeneration();
        setActiveChatId(null);
      }
      setConversations((prev) => deleteConversation(prev, chatId));
    },
    [activeChatId, stopGeneration]
  );

  const handleToggleWebSearch = useCallback(() => {
    if (activeChatId) {
      setConversations((prev) =>
        prev.map((chat) =>
          chat.id === activeChatId
            ? { ...chat, webSearchEnabled: !chat.webSearchEnabled }
            : chat
        )
      );
    } else {
      setWebSearchDraft((curr) => !curr);
    }
  }, [activeChatId]);

  const patchAssistantMessage = useCallback(
    (chatId: string, messageId: string, updater: (msg: ChatMessage) => ChatMessage) => {
      setConversations((prev) =>
        prev.map((chat) =>
          chat.id !== chatId
            ? chat
            : {
                ...chat,
                updatedAt: Date.now(),
                messages: chat.messages.map((m) => (m.id === messageId ? updater(m) : m)),
              }
        )
      );
    },
    []
  );

  const streamCompletion = useCallback(
    async (
      chatId: string,
      assistantMsgId: string,
      historyForApi: ChatMessage[],
      useWebSearch: boolean
    ) => {
      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;

      setIsGenerating(true);
      setStreamingMessageId(assistantMsgId);

      try {
        const response = await fetch('/api/chat', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            messages: buildApiPayloadMessages(historyForApi),
            model: preferences.model,
            style: preferences.responseStyle,
            webSearch: useWebSearch,
          }),
          signal: controller.signal,
        });

        if (!response.ok) {
          let errPayload: { code?: string; message?: string; retryable?: boolean } = {};
          try {
            errPayload = await response.json();
          } catch {
            // Non-JSON error body
          }
          if (errPayload.code === 'MISSING_API_KEY') {
            setApiKeyMissing(true);
          }
          patchAssistantMessage(chatId, assistantMsgId, (msg) => ({
            ...msg,
            content: '',
            error: {
              code: errPayload.code || 'HTTP_ERROR',
              message:
                errPayload.message ||
                'Unable to reach the AI service right now. Please try again shortly.',
              retryable: errPayload.retryable ?? response.status >= 500,
            },
          }));
          return;
        }

        if (!response.body) {
          throw new Error('Streaming response body is unavailable.');
        }

        const reader = response.body.getReader();
        const decoder = new TextDecoder();
        let buffer = '';
        let accumulated = '';
        let sawTerminalEvent = false;

        const processBlock = (block: string) => {
          const lines = block.split('\n');
          let eventType = 'message';
          const dataLines: string[] = [];

          for (const rawLine of lines) {
            const line = rawLine.trimEnd();
            if (line.startsWith('event:')) {
              eventType = line.slice(6).trim();
            } else if (line.startsWith('data:')) {
              dataLines.push(line.slice(5).trim());
            }
          }

          if (dataLines.length === 0) return;
          const payloadStr = dataLines.join('\n');
          let payload: Record<string, unknown>;
          try {
            payload = JSON.parse(payloadStr);
          } catch {
            return;
          }

          if (eventType === 'delta' && typeof payload.text === 'string') {
            accumulated += payload.text;
            patchAssistantMessage(chatId, assistantMsgId, (msg) => ({
              ...msg,
              content: accumulated,
            }));
          } else if (eventType === 'done') {
            sawTerminalEvent = true;
            const finalText =
              typeof payload.text === 'string' && payload.text.length > 0
                ? payload.text
                : accumulated;
            const sources = Array.isArray(payload.sources)
              ? (payload.sources as WebSource[])
              : [];
            const searchStatus =
              (payload.searchStatus as SearchStatus) || (useWebSearch ? 'no_results' : 'off');
            const searchMessage =
              typeof payload.searchMessage === 'string' ? payload.searchMessage : undefined;

            patchAssistantMessage(chatId, assistantMsgId, (msg) => ({
              ...msg,
              content: finalText,
              sources,
              searchStatus,
              searchMessage,
              error: finalText
                ? undefined
                : {
                    code: 'EMPTY_RESPONSE',
                    message: 'The model returned an empty response. Please try regenerating.',
                    retryable: true,
                  },
            }));
            setApiKeyMissing(false);
          } else if (eventType === 'error') {
            sawTerminalEvent = true;
            patchAssistantMessage(chatId, assistantMsgId, (msg) => ({
              ...msg,
              error: {
                code: typeof payload.code === 'string' ? payload.code : 'SERVER_ERROR',
                message:
                  typeof payload.message === 'string'
                    ? payload.message
                    : 'REMAXai could not complete that response. Please retry.',
                retryable: Boolean(payload.retryable),
              },
            }));
          }
        };

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          const parts = buffer.split('\n\n');
          buffer = parts.pop() ?? '';
          for (const part of parts) {
            if (part.trim()) processBlock(part);
          }
        }

        if (buffer.trim()) {
          processBlock(buffer);
        }

        if (!sawTerminalEvent && !accumulated && !controller.signal.aborted) {
          patchAssistantMessage(chatId, assistantMsgId, (msg) => ({
            ...msg,
            error: {
              code: 'INCOMPLETE_STREAM',
              message: 'The response stream ended unexpectedly. Please try again.',
              retryable: true,
            },
          }));
        }
      } catch (err) {
        if (controller.signal.aborted) {
          return;
        }
        patchAssistantMessage(chatId, assistantMsgId, (msg) => ({
          ...msg,
          error: {
            code: 'NETWORK_ERROR',
            message:
              err instanceof Error && err.message
                ? `Network error: ${err.message}`
                : 'Unable to connect to the REMAXai server. Check your connection and retry.',
            retryable: true,
          },
        }));
      } finally {
        if (abortRef.current === controller) {
          abortRef.current = null;
          setIsGenerating(false);
          setStreamingMessageId(null);
        }
      }
    },
    [patchAssistantMessage, preferences.model, preferences.responseStyle]
  );

  const handleSendMessage = useCallback(
    (text: string, overrideWebSearch?: boolean) => {
      const cleaned = text.trim();
      if (!cleaned || isGenerating) return;

      let targetChat = activeConversation;
      const useWebSearch =
        overrideWebSearch !== undefined ? overrideWebSearch : webSearchEnabled;

      const userMsg = createMessage('user', cleaned);
      const assistantMsg = createMessage('assistant', '', {
        model: preferences.model,
        webSearch: useWebSearch,
        searchStatus: useWebSearch ? 'no_results' : 'off',
      });

      if (!targetChat) {
        targetChat = createConversation(useWebSearch);
        targetChat.title = deriveChatTitle(cleaned);
        targetChat.messages = [userMsg, assistantMsg];
        const created = targetChat;
        setConversations((prev) => [created, ...prev]);
        setActiveChatId(created.id);
        setActiveView('chat');
        void streamCompletion(created.id, assistantMsg.id, [userMsg], useWebSearch);
        return;
      }

      const historyBeforeSend = [...targetChat.messages, userMsg];
      const nextTitle =
        targetChat.messages.length === 0 ? deriveChatTitle(cleaned) : targetChat.title;
      const chatId = targetChat.id;

      setConversations((prev) =>
        prev.map((chat) =>
          chat.id === chatId
            ? {
                ...chat,
                title: nextTitle,
                webSearchEnabled: useWebSearch,
                updatedAt: Date.now(),
                messages: [...chat.messages, userMsg, assistantMsg],
              }
            : chat
        )
      );
      setActiveView('chat');
      void streamCompletion(chatId, assistantMsg.id, historyBeforeSend, useWebSearch);
    },
    [
      activeConversation,
      isGenerating,
      preferences.model,
      streamCompletion,
      webSearchEnabled,
    ]
  );

  const handleRegenerate = useCallback(
    (assistantMessageId: string, overrideWebSearch?: boolean) => {
      if (!activeConversation || isGenerating) return;
      const idx = activeConversation.messages.findIndex((m) => m.id === assistantMessageId);
      if (idx <= 0) return;

      const historyBeforeAssistant = activeConversation.messages.slice(0, idx);
      const useWebSearch =
        overrideWebSearch !== undefined
          ? overrideWebSearch
          : activeConversation.webSearchEnabled;

      if (overrideWebSearch !== undefined) {
        setConversations((prev) =>
          prev.map((chat) =>
            chat.id === activeConversation.id
              ? { ...chat, webSearchEnabled: overrideWebSearch }
              : chat
          )
        );
      }

      patchAssistantMessage(activeConversation.id, assistantMessageId, (msg) => ({
        ...msg,
        content: '',
        model: preferences.model,
        webSearch: useWebSearch,
        sources: [],
        searchStatus: useWebSearch ? 'no_results' : 'off',
        searchMessage: undefined,
        error: undefined,
        createdAt: Date.now(),
      }));

      void streamCompletion(
        activeConversation.id,
        assistantMessageId,
        historyBeforeAssistant,
        useWebSearch
      );
    },
    [
      activeConversation,
      isGenerating,
      patchAssistantMessage,
      preferences.model,
      streamCompletion,
    ]
  );

  const handleSelectExplorePrompt = useCallback(
    (prompt: string, recommendedSearch: boolean) => {
      stopGeneration();
      const newChat = createConversation(recommendedSearch);
      newChat.title = deriveChatTitle(prompt);
      const userMsg = createMessage('user', prompt);
      const assistantMsg = createMessage('assistant', '', {
        model: preferences.model,
        webSearch: recommendedSearch,
        searchStatus: recommendedSearch ? 'no_results' : 'off',
      });
      newChat.messages = [userMsg, assistantMsg];

      setConversations((prev) => [newChat, ...prev]);
      setActiveChatId(newChat.id);
      setActiveView('chat');
      void streamCompletion(newChat.id, assistantMsg.id, [userMsg], recommendedSearch);
    },
    [preferences.model, stopGeneration, streamCompletion]
  );

  const handleUpdatePreferences = useCallback((patch: Partial<UserPreferences>) => {
    setPreferences((prev) => ({ ...prev, ...patch }));
    if (patch.defaultWebSearch !== undefined && !activeChatId) {
      setWebSearchDraft(patch.defaultWebSearch);
    }
  }, [activeChatId]);

  const handleClearAllHistory = useCallback(() => {
    stopGeneration();
    setConversations([]);
    setActiveChatId(null);
  }, [stopGeneration]);

  const mobileTitle =
    activeView === 'explore'
      ? 'Explore'
      : activeView === 'settings'
        ? 'Settings'
        : activeView === 'subscription'
          ? 'TURBO PRO'
          : activeConversation?.title || 'REMAXai';

  return (
    <div className="flex h-dvh w-full overflow-hidden bg-[#0A0C0B] text-[#F1F5F3]">
      <Sidebar
        conversations={conversations}
        activeChatId={activeChatId}
        activeView={activeView}
        mobileOpen={mobileSidebarOpen}
        onCloseMobile={() => setMobileSidebarOpen(false)}
        onSelectChat={handleSelectChat}
        onNewChat={handleNewChat}
        onRenameChat={handleRenameChat}
        onDeleteChat={handleDeleteChat}
        onNavigate={setActiveView}
      />

      <div className="flex min-w-0 flex-1 flex-col h-full">
        {/* Compact mobile top bar (hidden on desktop) */}
        <header className="flex h-14 shrink-0 items-center justify-between border-b border-white/8 bg-[#0D100F]/95 px-3 backdrop-blur-md lg:hidden">
          <button
            type="button"
            onClick={() => setMobileSidebarOpen(true)}
            aria-label="Open navigation menu"
            className="inline-flex h-11 w-11 items-center justify-center rounded-xl text-[#D0DBD5] hover:bg-white/6 cursor-pointer"
          >
            <Menu className="h-5 w-5" />
          </button>

          <button
            type="button"
            onClick={() => setActiveView('chat')}
            className="min-w-0 truncate px-2 text-sm font-semibold text-[#F1F5F3] cursor-pointer"
          >
            {activeView === 'chat' && !activeConversation ? (
              <RemaxLogo size="sm" />
            ) : (
              mobileTitle
            )}
          </button>

          <button
            type="button"
            onClick={handleNewChat}
            aria-label="New chat"
            className="inline-flex h-11 w-11 items-center justify-center rounded-xl text-[#22E56B] hover:bg-[#22E56B]/12 cursor-pointer"
          >
            <Plus className="h-5 w-5" />
          </button>
        </header>

        {/* Desktop subtle context bar for active chat */}
        {activeView === 'chat' && activeConversation && (
          <div className="hidden h-14 shrink-0 items-center justify-between border-b border-white/6 bg-[#0A0C0B]/85 px-6 backdrop-blur-md lg:flex">
            <h2 className="truncate font-display text-[15px] font-semibold text-[#E9F0EC] max-w-xl">
              {activeConversation.title}
            </h2>
            <span className="text-xs text-[#7F8D86] whitespace-nowrap shrink-0 tabular-nums">
              {activeConversation.messages.length} messages
            </span>
          </div>
        )}

        <main className="flex min-h-0 flex-1 flex-col">
          {activeView === 'chat' && (
            <ChatView
              conversation={activeConversation}
              model={preferences.model}
              webSearchEnabled={webSearchEnabled}
              isGenerating={isGenerating}
              streamingMessageId={streamingMessageId}
              apiKeyMissing={apiKeyMissing}
              onToggleWebSearch={handleToggleWebSearch}
              onSendMessage={handleSendMessage}
              onStopGeneration={stopGeneration}
              onRegenerate={handleRegenerate}
            />
          )}
          {activeView === 'explore' && (
            <ExploreView onSelectPrompt={handleSelectExplorePrompt} />
          )}
          {activeView === 'settings' && (
            <SettingsView
              preferences={preferences}
              conversations={conversations}
              onUpdatePreferences={handleUpdatePreferences}
              onClearAllHistory={handleClearAllHistory}
              onOpenSubscription={() => setActiveView('subscription')}
            />
          )}
          {activeView === 'subscription' && (
            <SubscriptionView
              preferences={preferences}
              onUpdatePreferences={handleUpdatePreferences}
              onBackToChat={() => setActiveView('chat')}
            />
          )}
        </main>
      </div>
    </div>
  );
}
