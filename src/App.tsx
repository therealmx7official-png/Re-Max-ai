import { Menu, Plus } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AdminDashboardView } from './components/AdminDashboardView';
import { ChatView } from './components/ChatView';
import { ExploreView } from './components/ExploreView';
import { ImageModal } from './components/ImageModal';
import { ImageStudioView } from './components/ImageStudioView';
import { ProfileView } from './components/ProfileView';
import { RemaxLogo } from './components/RemaxLogo';
import { ResearchStudioView } from './components/ResearchStudioView';
import { SettingsView } from './components/SettingsView';
import { Sidebar } from './components/Sidebar';
import { SubscriptionView } from './components/SubscriptionView';
import { TierBadge } from './components/TierBadge';
import { VoicePanel } from './components/VoicePanel';
import { VoiceStudioView } from './components/VoiceStudioView';
import type {
  AppView,
  AuthUser,
  ChatConversation,
  ChatImageData,
  ChatMessage,
  IntelligenceMode,
  PlanConfig,
  SearchStatus,
  ServerCapabilities,
  UserPreferences,
  VoiceLanguage,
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
    return {
      ...DEFAULT_PREFERENCES,
      ...parsed,
      mode:
        parsed.mode === 'think' || parsed.mode === 'research' || parsed.mode === 'quick'
          ? parsed.mode
          : DEFAULT_PREFERENCES.mode,
      voiceLanguage: parsed.voiceLanguage === 'bn' ? 'bn' : 'en',
    };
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
  const [modeDraft, setModeDraft] = useState<IntelligenceMode>(
    () => loadStoredPreferences().mode
  );
  const [isGenerating, setIsGenerating] = useState(false);
  const [streamingMessageId, setStreamingMessageId] = useState<string | null>(null);
  const [capabilities, setCapabilities] = useState<ServerCapabilities | null>(null);
  const [plans, setPlans] = useState<PlanConfig[]>([]);
  const [user, setUser] = useState<AuthUser | null>(null);
  const [imageModalOpen, setImageModalOpen] = useState(false);
  const [imageEditTarget, setImageEditTarget] = useState<ChatImageData | null>(null);
  const [imageBusy, setImageBusy] = useState(false);
  const [voiceOpen, setVoiceOpen] = useState(false);

  const abortRef = useRef<AbortController | null>(null);

  const refreshAuth = useCallback(async () => {
    try {
      const res = await fetch('/api/auth/me', { credentials: 'include' });
      if (!res.ok) return;
      const data = (await res.json()) as { user?: AuthUser | null };
      setUser(data.user ?? null);
    } catch {
      // Ignore offline auth check
    }
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.conversations, JSON.stringify(conversations));
    } catch {
      // Ignore quota errors
    }
  }, [conversations]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.preferences, JSON.stringify(preferences));
    } catch {
      // Ignore quota errors
    }
  }, [preferences]);

  useEffect(() => {
    try {
      if (activeChatId) localStorage.setItem(STORAGE_KEYS.activeChatId, activeChatId);
      else localStorage.removeItem(STORAGE_KEYS.activeChatId);
    } catch {
      // Ignore quota errors
    }
  }, [activeChatId]);

  useEffect(() => {
    let mounted = true;
    fetch('/api/health')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (mounted && data?.capabilities) {
          setCapabilities(data.capabilities as ServerCapabilities);
        }
      })
      .catch(() => {});

    fetch('/api/plans')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (mounted && Array.isArray(data?.plans)) setPlans(data.plans as PlanConfig[]);
      })
      .catch(() => {});

    void refreshAuth();
    return () => {
      mounted = false;
    };
  }, [refreshAuth]);

  const activePlan = useMemo<PlanConfig | null>(() => {
    if (plans.length === 0) return null;
    if (!user) return plans.find((p) => p.id === 'FREE') ?? plans[0];
    return plans.find((p) => p.id === user.planId) ?? plans[0];
  }, [plans, user]);

  const activeConversation = useMemo(
    () => conversations.find((c) => c.id === activeChatId) ?? null,
    [conversations, activeChatId]
  );

  const webSearchEnabled = activeConversation ? activeConversation.webSearchEnabled : webSearchDraft;
  const activeMode: IntelligenceMode = activeConversation?.mode ?? modeDraft;
  const apiKeyMissing = capabilities !== null && !capabilities.chat;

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
    setModeDraft(preferences.mode);
    setActiveView('chat');
  }, [preferences.defaultWebSearch, preferences.mode, stopGeneration]);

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
          chat.id === activeChatId ? { ...chat, webSearchEnabled: !chat.webSearchEnabled } : chat
        )
      );
    } else {
      setWebSearchDraft((curr) => !curr);
    }
  }, [activeChatId]);

  const handleChangeMode = useCallback(
    (nextMode: IntelligenceMode) => {
      if (activeChatId) {
        setConversations((prev) =>
          prev.map((chat) =>
            chat.id === activeChatId
              ? {
                  ...chat,
                  mode: nextMode,
                  webSearchEnabled: nextMode === 'research' ? true : chat.webSearchEnabled,
                }
              : chat
          )
        );
      } else {
        setModeDraft(nextMode);
        if (nextMode === 'research') setWebSearchDraft(true);
      }
    },
    [activeChatId]
  );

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
      useWebSearch: boolean,
      useMode: IntelligenceMode
    ) => {
      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;
      setIsGenerating(true);
      setStreamingMessageId(assistantMsgId);

      try {
        const endpoint = useMode === 'research' ? '/api/research' : '/api/chat';
        const response = await fetch(endpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'include',
          body: JSON.stringify({
            messages: buildApiPayloadMessages(historyForApi),
            mode: useMode,
            style: preferences.responseStyle,
            webSearch: useWebSearch || useMode === 'research',
          }),
          signal: controller.signal,
        });

        if (!response.ok) {
          let errPayload: { code?: string; message?: string; retryable?: boolean } = {};
          try {
            errPayload = await response.json();
          } catch {
            // Non-JSON body
          }
          patchAssistantMessage(chatId, assistantMsgId, (msg) => ({
            ...msg,
            content: '',
            error: {
              code: errPayload.code || 'HTTP_ERROR',
              message: errPayload.message || 'Unable to reach REMAXai right now.',
              retryable: errPayload.retryable ?? response.status >= 500,
            },
          }));
          return;
        }

        if (!response.body) throw new Error('Streaming response body unavailable.');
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
            if (line.startsWith('event:')) eventType = line.slice(6).trim();
            else if (line.startsWith('data:')) dataLines.push(line.slice(5).trim());
          }
          if (dataLines.length === 0) return;
          let payload: Record<string, unknown>;
          try {
            payload = JSON.parse(dataLines.join('\n'));
          } catch {
            return;
          }

          if (eventType === 'status' && typeof payload['message'] === 'string') {
            patchAssistantMessage(chatId, assistantMsgId, (msg) => ({
              ...msg,
              researchStatus: payload['message'] as string,
            }));
          } else if (eventType === 'delta' && typeof payload['text'] === 'string') {
            accumulated += payload['text'];
            patchAssistantMessage(chatId, assistantMsgId, (msg) => ({ ...msg, content: accumulated }));
          } else if (eventType === 'done') {
            sawTerminalEvent = true;
            const finalText =
              typeof payload['text'] === 'string' && payload['text'].length > 0
                ? (payload['text'] as string)
                : accumulated;
            const sources = Array.isArray(payload['sources'])
              ? (payload['sources'] as WebSource[])
              : [];
            patchAssistantMessage(chatId, assistantMsgId, (msg) => ({
              ...msg,
              content: finalText,
              sources,
              searchStatus:
                (payload['searchStatus'] as SearchStatus) ||
                (useWebSearch || useMode === 'research' ? 'no_results' : 'off'),
              searchMessage:
                typeof payload['searchMessage'] === 'string'
                  ? (payload['searchMessage'] as string)
                  : undefined,
              researchStatus: undefined,
              error: finalText
                ? undefined
                : { code: 'EMPTY_RESPONSE', message: 'No response was returned.', retryable: true },
            }));
            void refreshAuth();
          } else if (eventType === 'error') {
            sawTerminalEvent = true;
            patchAssistantMessage(chatId, assistantMsgId, (msg) => ({
              ...msg,
              error: {
                code: typeof payload['code'] === 'string' ? (payload['code'] as string) : 'SERVER_ERROR',
                message:
                  typeof payload['message'] === 'string'
                    ? (payload['message'] as string)
                    : 'REMAXai could not complete that response.',
                retryable: Boolean(payload['retryable']),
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
          for (const part of parts) if (part.trim()) processBlock(part);
        }
        if (buffer.trim()) processBlock(buffer);
        if (!sawTerminalEvent && !accumulated && !controller.signal.aborted) {
          patchAssistantMessage(chatId, assistantMsgId, (msg) => ({
            ...msg,
            error: {
              code: 'INCOMPLETE_STREAM',
              message: 'The response stream ended unexpectedly.',
              retryable: true,
            },
          }));
        }
      } catch (err) {
        if (controller.signal.aborted) return;
        patchAssistantMessage(chatId, assistantMsgId, (msg) => ({
          ...msg,
          error: {
            code: 'NETWORK_ERROR',
            message:
              err instanceof Error ? `Network error: ${err.message}` : 'Unable to connect.',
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
    [patchAssistantMessage, preferences.responseStyle, refreshAuth]
  );

  const handleSendMessage = useCallback(
    (text: string, overrideWebSearch?: boolean, overrideMode?: IntelligenceMode) => {
      const cleaned = text.trim();
      if (!cleaned || isGenerating) return;
      const useMode = overrideMode ?? activeMode;
      const useWebSearch =
        useMode === 'research' ? true : overrideWebSearch !== undefined ? overrideWebSearch : webSearchEnabled;

      const userMsg = createMessage('user', cleaned, { mode: useMode });
      const assistantMsg = createMessage('assistant', '', {
        mode: useMode,
        webSearch: useWebSearch,
        searchStatus: useWebSearch ? 'no_results' : 'off',
      });

      if (!activeConversation) {
        const created = createConversation(useWebSearch, useMode);
        created.title = deriveChatTitle(cleaned);
        created.messages = [userMsg, assistantMsg];
        setConversations((prev) => [created, ...prev]);
        setActiveChatId(created.id);
        setActiveView('chat');
        void streamCompletion(created.id, assistantMsg.id, [userMsg], useWebSearch, useMode);
        return;
      }

      const historyBeforeSend = [...activeConversation.messages, userMsg];
      const chatId = activeConversation.id;
      const nextTitle =
        activeConversation.messages.length === 0 ? deriveChatTitle(cleaned) : activeConversation.title;

      setConversations((prev) =>
        prev.map((chat) =>
          chat.id === chatId
            ? {
                ...chat,
                title: nextTitle,
                mode: useMode,
                webSearchEnabled: useWebSearch,
                updatedAt: Date.now(),
                messages: [...chat.messages, userMsg, assistantMsg],
              }
            : chat
        )
      );
      setActiveView('chat');
      void streamCompletion(chatId, assistantMsg.id, historyBeforeSend, useWebSearch, useMode);
    },
    [activeConversation, activeMode, isGenerating, streamCompletion, webSearchEnabled]
  );

  const handleRegenerate = useCallback(
    (assistantMessageId: string, overrideWebSearch?: boolean) => {
      if (!activeConversation || isGenerating) return;
      const idx = activeConversation.messages.findIndex((m) => m.id === assistantMessageId);
      if (idx <= 0) return;
      const historyBeforeAssistant = activeConversation.messages.slice(0, idx);
      const useMode = activeConversation.mode ?? activeMode;
      const useWebSearch =
        overrideWebSearch !== undefined
          ? overrideWebSearch
          : useMode === 'research'
            ? true
            : activeConversation.webSearchEnabled;
      const nextMode: IntelligenceMode =
        overrideWebSearch === false && useMode === 'research' ? 'think' : useMode;

      patchAssistantMessage(activeConversation.id, assistantMessageId, (msg) => ({
        ...msg,
        content: '',
        mode: nextMode,
        webSearch: useWebSearch,
        sources: [],
        error: undefined,
        researchStatus: undefined,
        createdAt: Date.now(),
      }));
      void streamCompletion(activeConversation.id, assistantMessageId, historyBeforeAssistant, useWebSearch, nextMode);
    },
    [activeConversation, activeMode, isGenerating, patchAssistantMessage, streamCompletion]
  );

  const appendImageExchange = useCallback(
    (prompt: string, image: ChatImageData, sourceImage?: ChatImageData) => {
      const userMsg = createMessage('user', prompt, { image: sourceImage });
      const assistantMsg = createMessage(
        'assistant',
        image.edited ? `Edited image: ${prompt}` : `Generated image: ${prompt}`,
        { image, mode: 'quick' }
      );
      if (!activeConversation) {
        const created = createConversation(false, 'quick');
        created.title = deriveChatTitle(prompt);
        created.messages = [userMsg, assistantMsg];
        setConversations((prev) => [created, ...prev]);
        setActiveChatId(created.id);
      } else {
        const chatId = activeConversation.id;
        setConversations((prev) =>
          prev.map((chat) =>
            chat.id === chatId
              ? { ...chat, updatedAt: Date.now(), messages: [...chat.messages, userMsg, assistantMsg] }
              : chat
          )
        );
      }
      setActiveView('chat');
    },
    [activeConversation]
  );

  const handleGenerateImageDetailed = useCallback(
    async (prompt: string, size: string, quality = 'low'): Promise<{ dataUrl?: string; error?: string }> => {
      setImageBusy(true);
      try {
        const res = await fetch('/api/images/generate', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'include',
          body: JSON.stringify({ prompt, size, quality }),
        });
        const data = (await res.json().catch(() => ({}))) as {
          dataUrl?: string;
          mimeType?: string;
          message?: string;
        };
        if (!res.ok || !data.dataUrl) {
          return { error: data.message || 'Image generation failed.' };
        }
        void refreshAuth();
        return { dataUrl: data.dataUrl };
      } catch {
        return { error: 'Network error while generating image.' };
      } finally {
        setImageBusy(false);
      }
    },
    [refreshAuth]
  );

  const handleEditImageDetailed = useCallback(
    async (
      prompt: string,
      imageDataUrl: string,
      mimeType: string,
      size: string,
      quality = 'low'
    ): Promise<{ dataUrl?: string; error?: string }> => {
      setImageBusy(true);
      try {
        const res = await fetch('/api/images/edit', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'include',
          body: JSON.stringify({ prompt, imageDataUrl, mimeType, size, quality }),
        });
        const data = (await res.json().catch(() => ({}))) as {
          dataUrl?: string;
          message?: string;
        };
        if (!res.ok || !data.dataUrl) {
          return { error: data.message || 'Image editing failed.' };
        }
        void refreshAuth();
        return { dataUrl: data.dataUrl };
      } catch {
        return { error: 'Network error while editing image.' };
      } finally {
        setImageBusy(false);
      }
    },
    [refreshAuth]
  );

  const handleSelectExplorePrompt = useCallback(
    (prompt: string, recommendedSearch: boolean) => {
      stopGeneration();
      const useMode: IntelligenceMode = recommendedSearch ? 'research' : 'think';
      const newChat = createConversation(recommendedSearch, useMode);
      newChat.title = deriveChatTitle(prompt);
      const userMsg = createMessage('user', prompt, { mode: useMode });
      const assistantMsg = createMessage('assistant', '', {
        mode: useMode,
        webSearch: recommendedSearch,
        searchStatus: recommendedSearch ? 'no_results' : 'off',
      });
      newChat.messages = [userMsg, assistantMsg];
      setConversations((prev) => [newChat, ...prev]);
      setActiveChatId(newChat.id);
      setActiveView('chat');
      void streamCompletion(newChat.id, assistantMsg.id, [userMsg], recommendedSearch, useMode);
    },
    [stopGeneration, streamCompletion]
  );

  const handleUpdatePreferences = useCallback(
    (patch: Partial<UserPreferences>) => {
      setPreferences((prev) => ({ ...prev, ...patch }));
      if (patch.defaultWebSearch !== undefined && !activeChatId) setWebSearchDraft(patch.defaultWebSearch);
      if (patch.mode !== undefined && !activeChatId) setModeDraft(patch.mode);
    },
    [activeChatId]
  );

  const mobileTitle: Record<AppView, string> = {
    chat: activeConversation?.title || 'REMAXai',
    images: 'Image Studio',
    research: 'Deep Research',
    voice: 'Live Voice',
    explore: 'Explore',
    subscriptions: 'Plans',
    profile: 'Profile',
    settings: 'Settings',
    admin: 'OWNER Admin',
  };

  return (
    <div className="flex h-dvh w-full overflow-hidden bg-[#090B0A] text-[#F5F7F4]">
      <Sidebar
        conversations={conversations}
        activeChatId={activeChatId}
        activeView={activeView}
        user={user}
        mobileOpen={mobileSidebarOpen}
        onCloseMobile={() => setMobileSidebarOpen(false)}
        onSelectChat={handleSelectChat}
        onNewChat={handleNewChat}
        onRenameChat={handleRenameChat}
        onDeleteChat={handleDeleteChat}
        onNavigate={setActiveView}
      />

      <div className="flex h-full min-w-0 flex-1 flex-col">
        <header className="flex h-14 shrink-0 items-center justify-between border-b border-[#27332B] bg-[#101512]/95 px-3 backdrop-blur-md lg:hidden">
          <button
            type="button"
            onClick={() => setMobileSidebarOpen(true)}
            aria-label="Open navigation menu"
            className="inline-flex h-10 w-10 items-center justify-center rounded-xl text-[#F5F7F4] hover:bg-white/5 cursor-pointer"
          >
            <Menu className="h-5 w-5" />
          </button>

          <button
            type="button"
            onClick={() => setActiveView('chat')}
            className="min-w-0 truncate px-2 text-sm font-semibold text-[#F5F7F4] cursor-pointer"
          >
            {activeView === 'chat' && !activeConversation ? <RemaxLogo size="sm" /> : mobileTitle[activeView]}
          </button>

          <button
            type="button"
            onClick={handleNewChat}
            aria-label="New chat"
            className="inline-flex h-10 w-10 items-center justify-center rounded-xl text-[#B7FF45] hover:bg-[#B7FF45]/12 cursor-pointer"
          >
            <Plus className="h-5 w-5" />
          </button>
        </header>

        {activeView === 'chat' && activeConversation && (
          <div className="hidden h-14 shrink-0 items-center justify-between border-b border-[#27332B] bg-[#090B0A]/90 px-6 backdrop-blur-md lg:flex">
            <div className="flex min-w-0 items-center gap-3">
              <h2 className="max-w-xl truncate font-display text-[15px] font-semibold text-[#F5F7F4]">
                {activeConversation.title}
              </h2>
              {user && <TierBadge badge={user.effectiveBadge} compact />}
            </div>
            <span className="shrink-0 whitespace-nowrap text-xs text-[#A1ACA4] tabular-nums">
              {activeConversation.messages.length} messages
            </span>
          </div>
        )}

        <main className="flex min-h-0 flex-1 flex-col">
          {activeView === 'chat' && (
            <ChatView
              conversation={activeConversation}
              mode={activeMode}
              webSearchEnabled={webSearchEnabled}
              isGenerating={isGenerating}
              streamingMessageId={streamingMessageId}
              apiKeyMissing={apiKeyMissing}
              researchAvailable={capabilities?.research ?? true}
              onChangeMode={handleChangeMode}
              onToggleWebSearch={handleToggleWebSearch}
              onOpenImageStudio={(target) => {
                setImageEditTarget(target ?? null);
                setImageModalOpen(true);
              }}
              onOpenVoice={() => setVoiceOpen(true)}
              onSendMessage={handleSendMessage}
              onStopGeneration={stopGeneration}
              onRegenerate={handleRegenerate}
            />
          )}
          {activeView === 'images' && (
            <ImageStudioView
              user={user}
              activePlan={activePlan}
              imagesAvailable={capabilities?.imageGeneration ?? false}
              onGenerate={handleGenerateImageDetailed}
              onEdit={handleEditImageDetailed}
              onOpenSubscriptions={() => setActiveView('subscriptions')}
            />
          )}
          {activeView === 'research' && (
            <ResearchStudioView
              researchAvailable={capabilities?.research ?? false}
              onLaunchResearch={(q) => handleSendMessage(q, true, 'research')}
            />
          )}
          {activeView === 'voice' && (
            <VoiceStudioView
              language={preferences.voiceLanguage}
              voiceAvailable={capabilities?.voiceRealtime ?? false}
              onChangeLanguage={(lang) => handleUpdatePreferences({ voiceLanguage: lang })}
              onLaunchLiveVoice={() => setVoiceOpen(true)}
            />
          )}
          {activeView === 'explore' && <ExploreView onSelectPrompt={handleSelectExplorePrompt} />}
          {activeView === 'subscriptions' && (
            <SubscriptionView
              plans={plans}
              user={user}
              onBackToChat={() => setActiveView('chat')}
              onOpenProfile={() => setActiveView('profile')}
            />
          )}
          {activeView === 'profile' && (
            <ProfileView
              user={user}
              activePlan={activePlan}
              githubOAuthConfigured={capabilities?.githubOAuth ?? false}
              onRefreshAuth={refreshAuth}
              onOpenAdmin={() => setActiveView('admin')}
              onOpenSubscriptions={() => setActiveView('subscriptions')}
            />
          )}
          {activeView === 'settings' && (
            <SettingsView
              preferences={preferences}
              conversations={conversations}
              capabilities={capabilities}
              onUpdatePreferences={handleUpdatePreferences}
              onClearAllHistory={() => {
                stopGeneration();
                setConversations([]);
                setActiveChatId(null);
              }}
              onOpenSubscription={() => setActiveView('subscriptions')}
            />
          )}
          {activeView === 'admin' && <AdminDashboardView />}
        </main>
      </div>

      <ImageModal
        open={imageModalOpen}
        initialEditImage={imageEditTarget}
        imagesAvailable={capabilities?.imageGeneration ?? false}
        isBusy={imageBusy}
        onClose={() => setImageModalOpen(false)}
        onGenerate={async (prompt, size) => {
          const res = await handleGenerateImageDetailed(prompt, size, activePlan?.imageQuality === 'auto' ? 'medium' : activePlan?.imageQuality || 'low');
          if (res.dataUrl) {
            appendImageExchange(prompt, {
              dataUrl: res.dataUrl,
              mimeType: 'image/png',
              prompt,
              edited: false,
            });
            return null;
          }
          return res.error || 'Image generation failed.';
        }}
        onEdit={async (prompt, imageDataUrl, mimeType, size) => {
          const res = await handleEditImageDetailed(prompt, imageDataUrl, mimeType, size, activePlan?.imageQuality === 'auto' ? 'medium' : activePlan?.imageQuality || 'low');
          if (res.dataUrl) {
            appendImageExchange(
              prompt,
              { dataUrl: res.dataUrl, mimeType: 'image/png', prompt, edited: true },
              { dataUrl: imageDataUrl, mimeType, prompt: 'Original image' }
            );
            return null;
          }
          return res.error || 'Image editing failed.';
        }}
      />

      <VoicePanel
        open={voiceOpen}
        language={preferences.voiceLanguage}
        voiceAvailable={capabilities?.voiceRealtime ?? false}
        onChangeLanguage={(lang: VoiceLanguage) => handleUpdatePreferences({ voiceLanguage: lang })}
        onClose={() => setVoiceOpen(false)}
      />
    </div>
  );
}
