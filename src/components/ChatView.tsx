import {
  AlertTriangle,
  ArrowUp,
  Check,
  Copy,
  ExternalLink,
  Globe,
  RefreshCw,
  Square,
} from 'lucide-react';
import { type FormEvent, type KeyboardEvent, useEffect, useRef, useState } from 'react';
import type { AllowedModel, ChatConversation, ChatMessage } from '../types';
import { QUICK_STARTERS, isValidExternalUrl } from '../utils/chatLogic';
import { MarkdownRenderer } from './MarkdownRenderer';
import { RemaxLogo } from './RemaxLogo';

interface ChatViewProps {
  conversation: ChatConversation | null;
  model: AllowedModel;
  webSearchEnabled: boolean;
  isGenerating: boolean;
  streamingMessageId: string | null;
  apiKeyMissing: boolean;
  onToggleWebSearch: () => void;
  onSendMessage: (text: string, overrideWebSearch?: boolean) => void;
  onStopGeneration: () => void;
  onRegenerate: (assistantMessageId: string, overrideWebSearch?: boolean) => void;
}

function MessageSources({ message }: { message: ChatMessage }) {
  const sources = (message.sources ?? []).filter((s) => isValidExternalUrl(s.url));

  if (!message.webSearch && sources.length === 0 && !message.searchMessage) {
    return null;
  }

  return (
    <div className="mt-4 space-y-2.5 border-t border-white/8 pt-3.5">
      <div className="flex flex-wrap items-center gap-2 text-xs text-[#9AA7A0]">
        <Globe
          className={`h-3.5 w-3.5 shrink-0 ${
            message.searchStatus === 'used'
              ? 'text-[#22E56B]'
              : message.searchStatus === 'unavailable'
                ? 'text-amber-400'
                : 'text-[#7F8D86]'
          }`}
          aria-hidden="true"
        />
        <span>
          {message.searchMessage ||
            (sources.length > 0
              ? `Sources (${sources.length})`
              : 'Web search enabled')}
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
              className="group flex flex-col justify-between rounded-xl border border-white/8 bg-[#121614] p-3 transition-colors hover:border-[#22E56B]/40 hover:bg-[#161C19]"
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <span className="line-clamp-1 text-[13px] font-medium text-[#E9F0EC] group-hover:text-[#49F287]">
                    {src.title}
                  </span>
                  <ExternalLink className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#6E7B74] group-hover:text-[#22E56B]" />
                </div>
                {src.snippet && (
                  <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-[#8D9B93]">
                    {src.snippet}
                  </p>
                )}
              </div>
              <span className="mt-2 truncate font-mono text-[11px] text-[#6E7B74]">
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
  model,
  webSearchEnabled,
  isGenerating,
  streamingMessageId,
  apiKeyMissing,
  onToggleWebSearch,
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
              What should we solve today?
            </h1>
            <p className="mt-3 max-w-xl text-center text-[15px] leading-relaxed text-[#9AA7A0]">
              REMAXai pairs Gemini responses with optional live web research, multi-turn context, and local chat history.
            </p>

            {apiKeyMissing && (
              <div
                role="alert"
                className="mt-6 flex w-full max-w-xl items-start gap-3 rounded-xl border border-amber-500/30 bg-amber-500/10 p-3.5 text-left text-xs leading-relaxed text-amber-200"
              >
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
                <span>
                  Live AI responses require <span className="font-mono">GEMINI_API_KEY</span> to be set on the server (in Settings &gt; Secrets). Sending a message will explain how to connect it.
                </span>
              </div>
            )}

            <div className="mt-9 grid w-full grid-cols-1 gap-3 sm:grid-cols-2">
              {QUICK_STARTERS.map((starter) => (
                <button
                  key={starter.title}
                  type="button"
                  onClick={() => onSendMessage(starter.prompt, starter.webSearch)}
                  disabled={isGenerating}
                  className="group flex flex-col justify-between rounded-2xl border border-white/8 bg-[#121614] p-4 text-left transition-all hover:border-[#22E56B]/40 hover:bg-[#171D1A] cursor-pointer disabled:opacity-50"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-display text-[14.5px] font-semibold text-[#F1F5F3] group-hover:text-[#49F287]">
                        {starter.title}
                      </span>
                      {starter.webSearch && (
                        <Globe className="h-3.5 w-3.5 shrink-0 text-[#22E56B]" aria-label="Uses web search" />
                      )}
                    </div>
                    <p className="mt-1.5 text-xs leading-relaxed text-[#8D9B93]">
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
              const isWaitingFirstToken = isStreaming && !msg.content && !msg.error;

              if (isUser) {
                return (
                  <div key={msg.id} className="flex justify-end animate-fade-up">
                    <div className="max-w-[85%] sm:max-w-[78%] rounded-2xl rounded-br-md border border-white/8 bg-[#18201C] px-4 py-3 text-[15px] leading-relaxed text-[#F1F5F3] whitespace-pre-wrap break-words">
                      {msg.content}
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
                      <span className="font-mono text-[11px]">
                        {msg.model === 'gemini-3.5-flash-lite' ? 'Lite' : 'Helium'}
                      </span>
                      {msg.webSearch && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="text-[#49F287]">Web</span>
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
                                  className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#22E56B]/35 bg-[#22E56B]/12 px-3 text-xs font-medium text-[#DFFCE8] transition-colors hover:bg-[#22E56B]/20 cursor-pointer disabled:opacity-50"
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
                        className="inline-flex items-center gap-2 py-2 text-sm text-[#9AA7A0]"
                        aria-live="polite"
                      >
                        <span className="inline-flex items-center gap-1" aria-hidden="true">
                          <span className="typing-dot h-1.5 w-1.5 rounded-full bg-[#22E56B]" />
                          <span className="typing-dot h-1.5 w-1.5 rounded-full bg-[#22E56B]" />
                          <span className="typing-dot h-1.5 w-1.5 rounded-full bg-[#22E56B]" />
                        </span>
                        <span>
                          {msg.webSearch ? 'Searching the web & thinking…' : 'Thinking…'}
                        </span>
                      </div>
                    ) : (
                      <>
                        <MarkdownRenderer content={msg.content} />
                        {isStreaming && (
                          <span
                            className="ml-0.5 inline-block h-4 w-1.5 translate-y-0.5 rounded-xs bg-[#22E56B]/80"
                            aria-hidden="true"
                          />
                        )}
                      </>
                    )}

                    {!isStreaming && !msg.error && <MessageSources message={msg} />}

                    {!isStreaming && (
                      <div className="mt-2.5 flex items-center gap-1">
                        {!msg.error && msg.content && (
                          <button
                            type="button"
                            onClick={() => handleCopy(msg)}
                            aria-label="Copy response"
                            className="inline-flex h-8 items-center gap-1.5 rounded-lg px-2.5 text-xs text-[#8D9B93] transition-colors hover:bg-white/6 hover:text-[#F1F5F3] cursor-pointer"
                          >
                            {copiedId === msg.id ? (
                              <>
                                <Check className="h-3.5 w-3.5 text-[#22E56B]" />
                                <span className="text-[#49F287]">Copied</span>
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
                            className="inline-flex h-8 items-center gap-1.5 rounded-lg px-2.5 text-xs text-[#8D9B93] transition-colors hover:bg-white/6 hover:text-[#F1F5F3] cursor-pointer disabled:opacity-40"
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
      <div className="shrink-0 border-t border-white/6 bg-[#0A0C0B]/95 px-4 pt-3 pb-4 backdrop-blur-md sm:px-6">
        <form onSubmit={handleSubmit} className="mx-auto w-full max-w-3xl">
          <div className="rounded-2xl border border-white/10 bg-[#121614] transition-colors focus-within:border-[#22E56B]/50">
            <textarea
              ref={textareaRef}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder={
                webSearchEnabled
                  ? 'Ask REMAXai anything — live web search is on…'
                  : 'Message REMAXai…'
              }
              aria-label="Message REMAXai"
              rows={1}
              className="max-h-[180px] min-h-[52px] w-full resize-none bg-transparent px-4 pt-3.5 pb-2 text-[15px] leading-relaxed text-[#F1F5F3] placeholder:text-[#6E7B74] focus:outline-none"
            />

            <div className="flex items-center justify-between gap-2 px-3 pb-2.5">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={onToggleWebSearch}
                  aria-pressed={webSearchEnabled}
                  className={`inline-flex h-9 items-center gap-1.5 rounded-xl border px-3 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                    webSearchEnabled
                      ? 'border-[#22E56B]/55 bg-[#22E56B]/12 text-[#49F287]'
                      : 'border-white/8 bg-[#181E1B] text-[#9AA7A0] hover:border-white/16 hover:text-[#F1F5F3]'
                  }`}
                >
                  <Globe className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Web Search</span>
                </button>
                <span className="hidden text-xs text-[#6E7B74] sm:inline">
                  {model === 'gemini-3.5-flash-lite' ? 'Gemini Lite' : 'Gemini Helium'}
                </span>
              </div>

              {isGenerating ? (
                <button
                  type="button"
                  onClick={onStopGeneration}
                  aria-label="Stop generating"
                  className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-white/10 text-[#F1F5F3] transition-colors hover:bg-white/18 cursor-pointer"
                >
                  <Square className="h-3.5 w-3.5 fill-current" />
                </button>
              ) : (
                <button
                  type="submit"
                  disabled={!input.trim()}
                  aria-label="Send message"
                  className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-[#22E56B] text-[#06120A] transition-colors hover:bg-[#49F287] disabled:bg-white/8 disabled:text-[#6E7B74] cursor-pointer disabled:cursor-not-allowed"
                >
                  <ArrowUp className="h-4.5 w-4.5 stroke-[2.5]" />
                </button>
              )}
            </div>
          </div>

          <p className="mt-2 text-center text-[11px] text-[#6E7B74]">
            REMAXai runs on free-tier Gemini API limits and can make mistakes. Verify important information.
          </p>
        </form>
      </div>
    </div>
  );
}
