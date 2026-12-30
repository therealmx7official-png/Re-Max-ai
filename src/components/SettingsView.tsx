import { Check, Download, Globe, Info, Trash2 } from 'lucide-react';
import { useState } from 'react';
import type {
  ChatConversation,
  IntelligenceMode,
  ResponseStyle,
  ServerCapabilities,
  UserPreferences,
  VoiceLanguage,
} from '../types';
import { INTELLIGENCE_MODES, exportConversationsToJson } from '../utils/chatLogic';

interface SettingsViewProps {
  preferences: UserPreferences;
  conversations: ChatConversation[];
  capabilities: ServerCapabilities | null;
  onUpdatePreferences: (patch: Partial<UserPreferences>) => void;
  onClearAllHistory: () => void;
  onOpenSubscription: () => void;
}

const STYLE_OPTIONS: Array<{
  id: ResponseStyle;
  label: string;
  description: string;
}> = [
  { id: 'balanced', label: 'Balanced', description: 'Clear structure with headings and examples.' },
  { id: 'concise', label: 'Concise', description: 'Direct answers with minimal filler.' },
  { id: 'detailed', label: 'Detailed', description: 'In-depth explanations and trade-offs.' },
  { id: 'technical', label: 'Technical', description: 'Engineering precision and edge cases.' },
];

export function SettingsView({
  preferences,
  conversations,
  capabilities,
  onUpdatePreferences,
  onClearAllHistory,
  onOpenSubscription,
}: SettingsViewProps) {
  const [confirmClear, setConfirmClear] = useState(false);
  const [exported, setExported] = useState(false);

  const handleExport = () => {
    const json = exportConversationsToJson(conversations);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `remaxai-history-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    setExported(true);
    window.setTimeout(() => setExported(false), 2000);
  };

  return (
    <div className="flex-1 overflow-y-auto px-4 py-8 sm:px-8 sm:py-10">
      <div className="mx-auto max-w-3xl space-y-8">
        <div>
          <h1 className="font-display text-3xl font-bold tracking-tight text-[#F5F9F7]">
            Settings
          </h1>
          <p className="mt-2 text-[15px] text-[#A1ACA4]">
            Customize your default intelligence mode, voice language, response style, and local chat history.
          </p>
        </div>

        {/* Intelligence Mode Selection */}
        <section className="space-y-3 border-t border-[#27332B] pt-6">
          <div>
            <h2 className="font-display text-lg font-semibold text-[#F5F7F4]">
              Default Intelligence Mode
            </h2>
            <p className="mt-1 text-sm text-[#A1ACA4]">
              You can switch modes anytime directly above the chat composer.
            </p>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            {INTELLIGENCE_MODES.map((m) => {
              const selected = preferences.mode === m.id;
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => onUpdatePreferences({ mode: m.id as IntelligenceMode })}
                  aria-pressed={selected}
                  className={`flex flex-col rounded-2xl border p-4 text-left transition-colors cursor-pointer ${
                    selected
                      ? 'border-[#B7FF45]/60 bg-[#B7FF45]/8'
                      : 'border-[#27332B] bg-[#101512] hover:border-white/16'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-display text-[15px] font-semibold text-[#F5F7F4]">
                      {m.label}
                    </span>
                    {selected && <Check className="h-4 w-4 text-[#B7FF45]" />}
                  </div>
                  <p className="mt-2 text-xs leading-relaxed text-[#A1ACA4]">
                    {m.description}
                  </p>
                </button>
              );
            })}
          </div>
        </section>

        {/* Voice Language */}
        <section className="space-y-3 border-t border-[#27332B] pt-6">
          <div>
            <h2 className="font-display text-lg font-semibold text-[#F5F7F4]">
              Voice Language
            </h2>
            <p className="mt-1 text-sm text-[#A1ACA4]">
              Default spoken language for live voice conversations.
            </p>
          </div>
          <div className="grid grid-cols-2 gap-3 max-w-md">
            {([
              { id: 'en', label: 'English' },
              { id: 'bn', label: 'বাংলা (Bangla)' },
            ] as Array<{ id: VoiceLanguage; label: string }>).map((lang) => {
              const selected = preferences.voiceLanguage === lang.id;
              return (
                <button
                  key={lang.id}
                  type="button"
                  onClick={() => onUpdatePreferences({ voiceLanguage: lang.id })}
                  aria-pressed={selected}
                  className={`flex items-center justify-between rounded-xl border px-4 py-3 text-sm font-medium transition-colors cursor-pointer ${
                    selected
                      ? 'border-[#B7FF45]/60 bg-[#B7FF45]/8 text-[#F5F7F4]'
                      : 'border-[#27332B] bg-[#101512] text-[#A1ACA4] hover:border-white/16'
                  }`}
                >
                  <span>{lang.label}</span>
                  {selected && <Check className="h-4 w-4 text-[#B7FF45]" />}
                </button>
              );
            })}
          </div>
        </section>

        {/* Response Style */}
        <section className="space-y-3 border-t border-[#27332B] pt-6">
          <div>
            <h2 className="font-display text-lg font-semibold text-[#F5F7F4]">
              Response Style
            </h2>
            <p className="mt-1 text-sm text-[#A1ACA4]">
              Adjust how REMAXai structures written answers across conversations.
            </p>
          </div>
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            {STYLE_OPTIONS.map((style) => {
              const selected = preferences.responseStyle === style.id;
              return (
                <button
                  key={style.id}
                  type="button"
                  onClick={() => onUpdatePreferences({ responseStyle: style.id })}
                  aria-pressed={selected}
                  className={`flex items-start justify-between gap-3 rounded-xl border px-4 py-3 text-left transition-colors cursor-pointer ${
                    selected
                      ? 'border-[#B7FF45]/60 bg-[#B7FF45]/8'
                      : 'border-[#27332B] bg-[#101512] hover:border-white/16'
                  }`}
                >
                  <div>
                    <span className="block text-sm font-medium text-[#F5F7F4]">
                      {style.label}
                    </span>
                    <span className="mt-0.5 block text-xs text-[#A1ACA4]">
                      {style.description}
                    </span>
                  </div>
                  {selected && <Check className="mt-0.5 h-4 w-4 shrink-0 text-[#B7FF45]" />}
                </button>
              );
            })}
          </div>
        </section>

        {/* Web Research Default */}
        <section className="border-t border-[#27332B] pt-6">
          <div className="flex items-center justify-between gap-4 rounded-2xl border border-[#27332B] bg-[#101512] p-4">
            <div className="flex items-start gap-3">
              <Globe className="mt-0.5 h-5 w-5 shrink-0 text-[#B7FF45]" />
              <div>
                <h2 className="text-sm font-semibold text-[#F5F7F4]">
                  Enable Web Search by default for new chats
                </h2>
                <p className="mt-1 text-xs leading-relaxed text-[#A1ACA4]">
                  Deep Research always runs multi-source web verification when explicitly selected.
                </p>
              </div>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={preferences.defaultWebSearch}
              aria-label="Enable Web Search by default for new chats"
              onClick={() =>
                onUpdatePreferences({ defaultWebSearch: !preferences.defaultWebSearch })
              }
              className={`relative h-7 w-12 shrink-0 rounded-full border transition-colors cursor-pointer ${
                preferences.defaultWebSearch
                  ? 'border-[#B7FF45] bg-[#B7FF45]'
                  : 'border-white/15 bg-[#1B221E]'
              }`}
            >
              <span
                className={`block h-5 w-5 rounded-full transition-transform ${
                  preferences.defaultWebSearch
                    ? 'translate-x-5.5 bg-[#090B0A]'
                    : 'translate-x-1 bg-[#A1ACA4]'
                }`}
              />
            </button>
          </div>
        </section>

        {/* Capabilities & Cost Control */}
        <section className="border-t border-[#27332B] pt-6">
          <div className="rounded-2xl border border-[#27332B] bg-[#101512] p-5 space-y-3">
            <div className="flex items-center gap-2 text-[#F5F7F4]">
              <Info className="h-4 w-4 text-[#B7FF45]" />
              <h2 className="font-display text-[15px] font-semibold">
                Feature Availability &amp; Free-First Limits
              </h2>
            </div>
            {capabilities && (
              <div className="grid grid-cols-2 gap-2 text-xs sm:grid-cols-3">
                {[
                  { label: 'Quick & Think Chat', ok: capabilities.chat },
                  { label: 'Deep Research', ok: capabilities.research },
                  { label: 'Image Generation', ok: capabilities.imageGeneration },
                  { label: 'Image Editing', ok: capabilities.imageEdit },
                  { label: 'Realtime Voice', ok: capabilities.voiceRealtime },
                ].map((item) => (
                  <div
                    key={item.label}
                    className="rounded-lg border border-[#27332B] bg-[#0C0F0E] px-3 py-2"
                  >
                    <div className="font-medium text-[#E8EEEC]">{item.label}</div>
                    <div className={item.ok ? 'text-[#C8FF6B]' : 'text-amber-300'}>
                      {item.ok ? 'Ready' : 'Needs OPENAI_API_KEY'}
                    </div>
                  </div>
                ))}
              </div>
            )}
            <p className="text-xs leading-relaxed text-[#A1ACA4]">
              All permanent API credentials remain exclusively on the backend server—never stored in your browser or Android APK. Rate limits protect usage from accidental spikes; paid billing is never activated automatically.
            </p>
            <button
              type="button"
              onClick={onOpenSubscription}
              className="text-xs font-medium text-[#C8FF6B] hover:underline cursor-pointer"
            >
              View planned TURBO PRO details (৳200/month) →
            </button>
          </div>
        </section>

        {/* Local Data Controls */}
        <section className="space-y-3 border-t border-[#27332B] pt-6 pb-8">
          <div>
            <h2 className="font-display text-lg font-semibold text-[#F5F7F4]">
              Local Data &amp; History
            </h2>
            <p className="mt-1 text-sm text-[#A1ACA4] tabular-nums">
              {conversations.length} saved {conversations.length === 1 ? 'chat' : 'chats'} stored locally in this browser.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={handleExport}
              disabled={conversations.length === 0}
              className="inline-flex h-10 items-center gap-2 rounded-xl border border-[#27332B] bg-[#171F1A] px-4 text-sm font-medium text-[#F5F7F4] transition-colors hover:bg-[#1C2320] disabled:opacity-40 cursor-pointer"
            >
              {exported ? <Check className="h-4 w-4 text-[#B7FF45]" /> : <Download className="h-4 w-4" />}
              <span>{exported ? 'Exported JSON' : 'Export History'}</span>
            </button>

            {!confirmClear ? (
              <button
                type="button"
                onClick={() => setConfirmClear(true)}
                disabled={conversations.length === 0}
                className="inline-flex h-10 items-center gap-2 rounded-xl border border-red-500/25 bg-red-500/8 px-4 text-sm font-medium text-red-200 transition-colors hover:bg-red-500/15 disabled:opacity-40 cursor-pointer"
              >
                <Trash2 className="h-4 w-4" />
                <span>Clear All Chats</span>
              </button>
            ) : (
              <div className="flex items-center gap-2 rounded-xl border border-red-500/35 bg-red-500/10 px-3 py-1.5">
                <span className="text-xs text-red-100">Delete all local chats?</span>
                <button
                  type="button"
                  onClick={() => {
                    onClearAllHistory();
                    setConfirmClear(false);
                  }}
                  className="rounded-lg bg-red-500 px-2.5 py-1 text-xs font-semibold text-white hover:bg-red-400 cursor-pointer"
                >
                  Confirm
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmClear(false)}
                  className="rounded-lg px-2 py-1 text-xs text-[#C6D1CB] hover:bg-white/10 cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
