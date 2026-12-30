import {
  AlertTriangle,
  ArrowUp,
  Check,
  Copy,
  Download,
  ExternalLink,
  Globe,
  ImagePlus,
  Mic,
  Pencil,
  RefreshCw,
  Square,
} from 'lucide-react';
import { type FormEvent, type KeyboardEvent, useEffect, useRef, useState } from 'react';
import type {
  ChatConversation,
  ChatImageData,
  ChatMessage,
  IntelligenceMode,
} from '../types';
import {
  INTELLIGENCE_MODES,
  QUICK_STARTERS,
  getModeLabel,
  isValidExternalUrl,
} from '../utils/chatLogic';
import { MarkdownRenderer } from './MarkdownRenderer';
import { RemaxLogo } from './RemaxLogo';

interface ChatViewProps {
  conversation: ChatConversation | null;
  mode: IntelligenceMode;
  webSearchEnabled: boolean;
  isGenerating: boolean;
  streamingMessageId: string | null;
  apiKeyMissing: boolean;
  researchAvailable: boolean;
  onChangeMode: (mode: IntelligenceMode) => void;
  onToggleWebSearch: () => void;
  onOpenImageStudio: (editTarget?: ChatImageData | null) => void;
  onOpenVoice: () => void;
  onSendMessage: (text: string, overrideWebSearch?: boolean, overrideMode?: IntelligenceMode) => void;
  onStopGeneration: () => void;
  onRegenerate: (assistantMessageId: string, overrideWebSearch?: boolean) => void;
}

function MessageSources({ message }: { message: ChatMessage }) {
  const sources = (message.sources ?? []).filter((s) => isValidExternalUrl(s.url));

  if (!message.webSearch && sources.length === 0 && !message.searchMessage) {
    return null;
  }

  return (
    <div className="mt-4 space-y-2.5 border-t border-[#27332B] pt-3.5">
      <div className="flex flex-wrap items-center gap-2 text-xs text-[#A1ACA4]">
        <Globe
          className={`h-3.5 w-3.5 shrink-0 ${
            message.searchStatus === 'used'
              ? 'text-[#B7FF45]'
              : message.searchStatus === 'unavailable'
                ? 'text-amber-400'
                : 'text-[#7F8D86]'
          }`}
          aria-hidden="true"
        />
        <span>
          {message.searchMessage ||
            (sources.length > 0 ? `Sources (${sources.length})` : 'Web search enabled')}
        </span>
      </div>

      {sources.length > 0 && (
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {sources.map((src, idx) => (
            <a
              key={src.id || `${src.url}-${idx}`}
              href={src.url}
              target="_blank"
              rel="noopener noreferrer"
              className="group flex flex-col justify-between rounded-xl border border-[#27332B] bg-[#101512] p-3 transition-colors hover:border-[#B7FF45]/40 hover:bg-[#161C19]"
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <span className="line-clamp-1 text-[13px] font-medium text-[#E9F0EC] group-hover:text-[#C8FF6B]">
                    {src.title}
                  </span>
                  <ExternalLink className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#738077] group-hover:text-[#B7FF45]" />
                </div>
                {src.snippet && (
                  <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-[#A1ACA4]">
                    {src.snippet}
                  </p>
                )}
              </div>
              <span className="mt-2 truncate font-mono text-[11px] text-[#738077]">
                {src.domain || src.url}
              </span>
            </a>
          ))}
        </div>
      )}
    </div>
  );
}

export function ChatView({
  conversation,
  mode,
  webSearchEnabled,
  isGenerating,
  streamingMessageId,
  apiKeyMissing,
  researchAvailable,
  onChangeMode,
  onToggleWebSearch,
  onOpenImageStudio,
  onOpenVoice,
  onSendMessage,
  onStopGeneration,
  onRegenerate,
}: ChatViewProps) {
  const [input, setInput] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const bottomRef = useRef<HTMLDivElement>(null);

  const messages = conversation?.messages ?? [];

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages.length, isGenerating]);

  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 180)}px`;
  }, [input]);

  const handleSubmit = (e?: FormEvent) => {
    e?.preventDefault();
    const trimmed = input.trim();
    if (!trimmed || isGenerating) return;
    setInput('');
    onSendMessage(trimmed);
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSubmit();
    }
  };

  const handleCopy = async (msg: ChatMessage) => {
    try {
      await navigator.clipboard.writeText(msg.content);
      setCopiedId(msg.id);
      window.setTimeout(() => setCopiedId((curr) => (curr === msg.id ? null : curr)), 1800);
    } catch {
      setCopiedId(null);
    }
  };

  const handleDownloadImage = (image: ChatImageData) => {
    const a = document.createElement('a');
    a.href = image.dataUrl;
    a.download = `remaxai-image-${Date.now()}.png`;
    document.body.appendChild(a);
    a.click();
    a.remove();
  };

  const lastAssistantId = [...messages].reverse().find((m) => m.role === 'assistant')?.id;

  return (
    <div className="flex h-full min-h-0 flex-1 flex-col">
      {/* Scrollable chat transcript / empty welcome */}
      <div className="flex-1 overflow-y-auto px-4 sm:px-6">
        {messages.length === 0 ? (
          <div className="mx-auto flex min-h-full max-w-3xl flex-col items-center justify-center py-6 sm:py-16">
            <div className="mb-5 hidden sm:block">
              <RemaxLogo size="lg" markOnly />
            </div>
            <h1 className="text-center font-display text-3xl font-bold tracking-tight text-[#F5F9F7] sm:text-4xl">
              How can I help today?
            </h1>
            <p className="mt-3 max-w-xl text-center text-[15px] leading-relaxed text-[#A1ACA4]">
              REMAXai — your AI assistant for fast answers, careful thinking, cited deep research, images, and live voice.
            </p>

            {(apiKeyMissing || (mode === 'research' && !researchAvailable)) && (
              <div
                role="alert"
                className="mt-6 flex w-full max-w-xl items-start gap-3 rounded-xl border border-amber-500/30 bg-amber-500/10 p-3.5 text-left text-xs leading-relaxed text-amber-200"
              >
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
                <span>
                  {mode === 'research' && !researchAvailable
                    ? 'Deep Research requires OPENAI_API_KEY to be configured in Settings > Secrets on the server. Switch to Quick or Think for standard chat.'
                    : 'Server AI credentials are not configured yet. Add OPENAI_API_KEY in Settings > Secrets to enable full REMAXai capabilities.'}
                </span>
              </div>
            )}

            <div className="mt-9 grid w-full grid-cols-1 gap-3 sm:grid-cols-2">
              {QUICK_STARTERS.map((starter) => (
                <button
                  key={starter.title}
                  type="button"
                  onClick={() => onSendMessage(starter.prompt, starter.webSearch, starter.mode)}
                  disabled={isGenerating}
                  className="group flex flex-col justify-between rounded-2xl border border-[#27332B] bg-[#101512] p-4 text-left transition-all hover:border-[#B7FF45]/40 hover:bg-[#171D1A] cursor-pointer disabled:opacity-50"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-display text-[14.5px] font-semibold text-[#F5F7F4] group-hover:text-[#C8FF6B]">
                        {starter.title}
                      </span>
                      <span className="text-[11px] font-medium text-[#7F8D86]">
                        {getModeLabel(starter.mode)}
                      </span>
                    </div>
                    <p className="mt-1.5 text-xs leading-relaxed text-[#A1ACA4]">
                      {starter.prompt}
                    </p>
                  </div>
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div className="mx-auto w-full max-w-3xl space-y-6 py-6 pb-8">
            {messages.map((msg) => {
              const isUser = msg.role === 'user';
              const isStreaming = isGenerating && msg.id === streamingMessageId;
              const isWaitingFirstToken = isStreaming && !msg.content && !msg.error && !msg.image;

              if (isUser) {
                return (
                  <div key={msg.id} className="flex justify-end animate-fade-up">
                    <div className="max-w-[85%] sm:max-w-[78%] space-y-2 rounded-2xl rounded-br-md border border-[#27332B] bg-[#18201C] px-4 py-3 text-[15px] leading-relaxed text-[#F5F7F4] whitespace-pre-wrap break-words">
                      {msg.image && (
                        <img
                          src={msg.image.dataUrl}
                          alt="Uploaded reference"
                          className="max-h-56 rounded-xl border border-[#27332B] object-contain"
                        />
                      )}
                      {msg.content && <div>{msg.content}</div>}
                    </div>
                  </div>
                );
              }

              return (
                <div key={msg.id} className="flex items-start gap-3 animate-fade-up">
                  <div className="mt-0.5 shrink-0">
                    <RemaxLogo size="sm" markOnly />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="mb-1 flex items-center gap-2 text-xs text-[#7F8D86]">
                      <span className="font-display font-semibold text-[#E8EEEC]">REMAXai</span>
                      <span aria-hidden="true">·</span>
                      <span className="text-[11px]">{getModeLabel(msg.mode)}</span>
                      {msg.webSearch && msg.mode !== 'research' && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="text-[#C8FF6B]">Web</span>
                        </>
                      )}
                    </div>

                    {msg.error ? (
                      <div
                        role="alert"
                        className="rounded-2xl border border-red-500/25 bg-red-500/[0.07] p-4 text-sm text-red-100"
                      >
                        <div className="flex items-start gap-2.5">
                          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-red-400" />
                          <div className="space-y-2.5">
                            <p className="leading-relaxed">{msg.error.message}</p>
                            <div className="flex flex-wrap items-center gap-2">
                              {msg.error.retryable && (
                                <button
                                  type="button"
                                  onClick={() => onRegenerate(msg.id)}
                                  disabled={isGenerating}
                                  className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-red-400/30 bg-red-500/15 px-3 text-xs font-medium text-red-100 transition-colors hover:bg-red-500/25 cursor-pointer disabled:opacity-50"
                                >
                                  <RefreshCw className="h-3.5 w-3.5" />
                                  <span>Retry response</span>
                                </button>
                              )}
                              {(msg.error.code === 'SEARCH_UNAVAILABLE' ||
                                (msg.webSearch && msg.error.code === 'RATE_LIMIT')) && (
                                <button
                                  type="button"
                                  onClick={() => onRegenerate(msg.id, false)}
                                  disabled={isGenerating}
                                  className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#B7FF45]/35 bg-[#B7FF45]/12 px-3 text-xs font-medium text-[#DFFCE8] transition-colors hover:bg-[#B7FF45]/20 cursor-pointer disabled:opacity-50"
                                >
                                  <span>Retry without Web Search</span>
                                </button>
                              )}
                            </div>
                          </div>
                        </div>
                      </div>
                    ) : isWaitingFirstToken ? (
                      <div
                        className="inline-flex items-center gap-2 py-2 text-sm text-[#A1ACA4]"
                        aria-live="polite"
                      >
                        <span className="inline-flex items-center gap-1" aria-hidden="true">
                          <span className="typing-dot h-1.5 w-1.5 rounded-full bg-[#B7FF45]" />
                          <span className="typing-dot h-1.5 w-1.5 rounded-full bg-[#B7FF45]" />
                          <span className="typing-dot h-1.5 w-1.5 rounded-full bg-[#B7FF45]" />
                        </span>
                        <span>
                          {msg.researchStatus ||
                            (msg.mode === 'research'
                              ? 'Planning research report…'
                              : msg.mode === 'think'
                                ? 'Analyzing carefully…'
                                : msg.webSearch
                                  ? 'Searching the web…'
                                  : 'Thinking…')}
                        </span>
                      </div>
                    ) : (
                      <>
                        {msg.image && (
                          <div className="mb-3 overflow-hidden rounded-2xl border border-[#27332B] bg-[#101412] max-w-md">
                            <img
                              src={msg.image.dataUrl}
                              alt={msg.image.prompt}
                              className="w-full object-contain"
                            />
                            <div className="flex items-center justify-between gap-2 border-t border-[#27332B] px-3 py-2 text-xs text-[#A1ACA4]">
                              <span className="truncate">{msg.image.edited ? 'Edited image' : 'Generated image'}</span>
                              <div className="flex items-center gap-1.5 shrink-0">
                                <button
                                  type="button"
                                  onClick={() => onOpenImageStudio(msg.image)}
                                  className="inline-flex h-7 items-center gap-1 rounded-lg border border-[#27332B] px-2 text-[#E8EEEC] hover:bg-white/8 cursor-pointer"
                                >
                                  <Pencil className="h-3 w-3" />
                                  <span>Edit</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleDownloadImage(msg.image!)}
                                  className="inline-flex h-7 items-center gap-1 rounded-lg bg-[#B7FF45]/15 px-2 text-[#C8FF6B] hover:bg-[#B7FF45]/25 cursor-pointer"
                                >
                                  <Download className="h-3 w-3" />
                                  <span>Save</span>
                                </button>
                              </div>
                            </div>
                          </div>
                        )}
                        {msg.content && <MarkdownRenderer content={msg.content} />}
                        {isStreaming && (
                          <span
                            className="ml-0.5 inline-block h-4 w-1.5 translate-y-0.5 rounded-xs bg-[#B7FF45]/80"
                            aria-hidden="true"
                          />
                        )}
                      </>
                    )}

                    {!isStreaming && !msg.error && <MessageSources message={msg} />}

                    {!isStreaming && !msg.image && (
                      <div className="mt-2.5 flex items-center gap-1">
                        {!msg.error && msg.content && (
                          <button
                            type="button"
                            onClick={() => handleCopy(msg)}
                            aria-label="Copy response"
                            className="inline-flex h-8 items-center gap-1.5 rounded-lg px-2.5 text-xs text-[#A1ACA4] transition-colors hover:bg-white/6 hover:text-[#F5F7F4] cursor-pointer"
                          >
                            {copiedId === msg.id ? (
                              <>
                                <Check className="h-3.5 w-3.5 text-[#B7FF45]" />
                                <span className="text-[#C8FF6B]">Copied</span>
                              </>
                            ) : (
                              <>
                                <Copy className="h-3.5 w-3.5" />
                                <span>Copy</span>
                              </>
                            )}
                          </button>
                        )}
                        {msg.id === lastAssistantId && (
                          <button
                            type="button"
                            onClick={() => onRegenerate(msg.id)}
                            disabled={isGenerating}
                            aria-label="Regenerate response"
                            className="inline-flex h-8 items-center gap-1.5 rounded-lg px-2.5 text-xs text-[#A1ACA4] transition-colors hover:bg-white/6 hover:text-[#F5F7F4] cursor-pointer disabled:opacity-40"
                          >
                            <RefreshCw className="h-3.5 w-3.5" />
                            <span>Regenerate</span>
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
            <div ref={bottomRef} />
          </div>
        )}
      </div>

      {/* Bottom composer */}
      <div className="shrink-0 border-t border-white/6 bg-[#090B0A]/95 px-4 pt-3 pb-4 backdrop-blur-md sm:px-6">
        <form onSubmit={handleSubmit} className="mx-auto w-full max-w-3xl space-y-2.5">
          {/* Intelligence Mode selector */}
          <div className="flex items-center justify-between gap-2">
            <div
              className="inline-flex items-center rounded-xl border border-[#27332B] bg-[#101512] p-1"
              role="group"
              aria-label="Intelligence mode"
            >
              {INTELLIGENCE_MODES.map((m) => {
                const active = mode === m.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => onChangeMode(m.id)}
                    aria-pressed={active}
                    className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                      active
                        ? 'bg-[#B7FF45] text-[#090B0A]'
                        : 'text-[#A1ACA4] hover:text-[#F5F7F4]'
                    }`}
                  >
                    {m.shortLabel}
                  </button>
                );
              })}
            </div>
            <span className="hidden text-xs text-[#738077] sm:inline">
              {INTELLIGENCE_MODES.find((m) => m.id === mode)?.description}
            </span>
          </div>

          <div className="rounded-2xl border border-[#27332B] bg-[#101512] transition-colors focus-within:border-[#B7FF45]/50">
            <textarea
              ref={textareaRef}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder={
                mode === 'research'
                  ? 'Enter a question for Deep Research with verified citations…'
                  : mode === 'think'
                    ? 'Ask a complex question for careful step-by-step analysis…'
                    : 'Message REMAXai…'
              }
              aria-label="Message REMAXai"
              rows={1}
              className="max-h-[180px] min-h-[52px] w-full resize-none bg-transparent px-4 pt-3.5 pb-2 text-[15px] leading-relaxed text-[#F5F7F4] placeholder:text-[#738077] focus:outline-none"
            />

            <div className="flex items-center justify-between gap-2 px-3 pb-2.5">
              <div className="flex items-center gap-1.5">
                {mode !== 'research' && (
                  <button
                    type="button"
                    onClick={onToggleWebSearch}
                    aria-pressed={webSearchEnabled}
                    className={`inline-flex h-9 items-center gap-1.5 rounded-xl border px-3 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                      webSearchEnabled
                        ? 'border-[#B7FF45]/55 bg-[#B7FF45]/12 text-[#C8FF6B]'
                        : 'border-[#27332B] bg-[#181E1B] text-[#A1ACA4] hover:border-white/16 hover:text-[#F5F7F4]'
                    }`}
                  >
                    <Globe className="h-3.5 w-3.5" aria-hidden="true" />
                    <span className="hidden sm:inline">Web</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => onOpenImageStudio(null)}
                  disabled={isGenerating}
                  aria-label="Create or edit image"
                  title="Image Studio (generate or edit)"
                  className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-[#27332B] bg-[#181E1B] px-3 text-xs font-medium text-[#A1ACA4] transition-colors hover:border-white/16 hover:text-[#F5F7F4] cursor-pointer disabled:opacity-50"
                >
                  <ImagePlus className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Image</span>
                </button>

                <button
                  type="button"
                  onClick={onOpenVoice}
                  disabled={isGenerating}
                  aria-label="Start voice conversation"
                  title="Voice Conversation (English / Bangla)"
                  className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-[#27332B] bg-[#181E1B] px-3 text-xs font-medium text-[#A1ACA4] transition-colors hover:border-[#B7FF45]/40 hover:text-[#C8FF6B] cursor-pointer disabled:opacity-50"
                >
                  <Mic className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Voice</span>
                </button>
              </div>

              {isGenerating ? (
                <button
                  type="button"
                  onClick={onStopGeneration}
                  aria-label="Stop generating"
                  className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-white/10 text-[#F5F7F4] transition-colors hover:bg-white/18 cursor-pointer"
                >
                  <Square className="h-3.5 w-3.5 fill-current" />
                </button>
              ) : (
                <button
                  type="submit"
                  disabled={!input.trim()}
                  aria-label="Send message"
                  className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-[#B7FF45] text-[#090B0A] transition-colors hover:bg-[#C8FF6B] disabled:bg-white/8 disabled:text-[#738077] cursor-pointer disabled:cursor-not-allowed"
                >
                  <ArrowUp className="h-4.5 w-4.5 stroke-[2.5]" />
                </button>
              )}
            </div>
          </div>

          <p className="text-center text-[11px] text-[#738077]">
            I&apos;m an AI, and I can make mistakes. Please verify important information.
          </p>
        </form>
      </div>
    </div>
  );
}
