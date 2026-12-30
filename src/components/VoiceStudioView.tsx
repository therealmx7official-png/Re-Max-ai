import { Mic, Shield } from 'lucide-react';
import type { VoiceLanguage } from '../types';

interface VoiceStudioViewProps {
  language: VoiceLanguage;
  voiceAvailable: boolean;
  onChangeLanguage: (lang: VoiceLanguage) => void;
  onLaunchLiveVoice: () => void;
}

export function VoiceStudioView({
  language,
  voiceAvailable,
  onChangeLanguage,
  onLaunchLiveVoice,
}: VoiceStudioViewProps) {
  return (
    <div className="flex flex-1 flex-col items-center justify-center px-4 py-10">
      <div className="w-full max-w-xl space-y-6 rounded-3xl border border-[#27332B] bg-[#101512] p-8 text-center">
        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl border border-[#B7FF45]/45 bg-[#B7FF45]/10 text-[#B7FF45]">
          <Mic className="h-8 w-8" />
        </div>

        <div className="space-y-2">
          <h1 className="font-display text-2xl font-bold text-[#F5F7F4] sm:text-3xl">
            REMAXai Live Voice
          </h1>
          <p className="text-sm text-[#A1ACA4]">
            Two-way spoken conversation with live transcription, instant interruption, and natural
            English or Bangla (বাংলা) support.
          </p>
        </div>

        <div className="mx-auto grid max-w-xs grid-cols-2 gap-1 rounded-xl border border-[#27332B] bg-[#090B0A] p-1">
          <button
            type="button"
            onClick={() => onChangeLanguage('en')}
            className={`h-9 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
              language === 'en'
                ? 'bg-[#B7FF45] text-[#090B0A]'
                : 'text-[#A1ACA4] hover:text-[#F5F7F4]'
            }`}
          >
            English
          </button>
          <button
            type="button"
            onClick={() => onChangeLanguage('bn')}
            className={`h-9 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
              language === 'bn'
                ? 'bg-[#B7FF45] text-[#090B0A]'
                : 'text-[#A1ACA4] hover:text-[#F5F7F4]'
            }`}
          >
            বাংলা (Bangla)
          </button>
        </div>

        {!voiceAvailable && (
          <p className="rounded-xl border border-[#FFC45B]/35 bg-[#FFC45B]/10 p-3 text-xs text-[#FFE5B0]">
            Live voice requires a valid <code className="font-mono">OPENAI_API_KEY</code> in{' '}
            <strong>Settings &gt; Secrets</strong>.
          </p>
        )}

        <button
          type="button"
          onClick={onLaunchLiveVoice}
          className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#B7FF45] text-sm font-semibold text-[#090B0A] hover:bg-[#C8FF6B] cursor-pointer"
        >
          <Mic className="h-4 w-4" />
          <span>Start Live Voice Session</span>
        </button>

        <p className="flex items-center justify-center gap-1.5 text-[11px] text-[#A1ACA4]">
          <Shield className="h-3.5 w-3.5 text-[#63E6A2]" />
          <span>Uses short-lived ephemeral tokens — permanent API keys never leave the server.</span>
        </p>
      </div>
    </div>
  );
}
