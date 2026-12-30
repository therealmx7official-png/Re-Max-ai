import { ArrowRight, Globe, Search } from 'lucide-react';
import { type FormEvent, useState } from 'react';

interface ResearchStudioViewProps {
  researchAvailable: boolean;
  onLaunchResearch: (question: string) => void;
}

const STARTER_TOPICS = [
  'Compare leading EV solid-state battery breakthroughs announced in 2025–2026 with citations.',
  'Analyze mobile payment adoption trends in Bangladesh (bKash, Nagad, Rocket) with recent statistics.',
  'Evaluate open-weight vs closed AI model trade-offs for indie Android SaaS apps.',
  'Summarize major Kotlin Multiplatform and Jetpack Compose production changes this year.',
];

export function ResearchStudioView({
  researchAvailable,
  onLaunchResearch,
}: ResearchStudioViewProps) {
  const [question, setQuestion] = useState('');

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const cleaned = question.trim();
    if (!cleaned) return;
    onLaunchResearch(cleaned);
  };

  return (
    <div className="flex-1 overflow-y-auto px-4 py-6 sm:px-8 sm:py-10">
      <div className="mx-auto max-w-3xl space-y-7">
        <div className="space-y-2 border-b border-[#27332B] pb-5">
          <div className="inline-flex items-center gap-2 text-xs font-semibold text-[#63E6A2]">
            <Globe className="h-4 w-4" />
            <span>Deep Research Engine</span>
          </div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-[#F5F7F4] sm:text-3xl">
            Multi-source web research with verified citations
          </h1>
          <p className="text-sm text-[#A1ACA4]">
            REMAXai breaks down your question, searches multiple live sources, compares evidence,
            flags conflicting claims, and produces a structured report with clickable links.
          </p>
        </div>

        {!researchAvailable && (
          <div className="rounded-xl border border-[#FFC45B]/35 bg-[#FFC45B]/10 p-3.5 text-xs text-[#FFE5B0]">
            Deep Research requires a valid <code className="font-mono">OPENAI_API_KEY</code> in{' '}
            <strong>Settings &gt; Secrets</strong>. REMAXai never fabricates sources or citations.
          </div>
        )}

        <form
          onSubmit={handleSubmit}
          className="space-y-3 rounded-2xl border border-[#27332B] bg-[#101512] p-5"
        >
          <label htmlFor="research-query" className="block text-xs font-medium text-[#A1ACA4]">
            Research question
          </label>
          <textarea
            id="research-query"
            rows={4}
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder="Ask a complex question that deserves multiple verified sources, comparison tables, and clear limitations…"
            className="w-full resize-none rounded-xl border border-[#27332B] bg-[#090B0A] p-3.5 text-sm text-[#F5F7F4] placeholder:text-[#738077] focus:border-[#B7FF45]/60 focus:outline-none"
          />
          <button
            type="submit"
            disabled={!question.trim()}
            className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#B7FF45] text-sm font-semibold text-[#090B0A] hover:bg-[#C8FF6B] disabled:opacity-45 cursor-pointer"
          >
            <Search className="h-4 w-4" />
            <span>Start Deep Research Report</span>
          </button>
        </form>

        <div className="space-y-3">
          <h2 className="text-xs font-semibold tracking-wide text-[#A1ACA4] uppercase">
            Suggested Investigations
          </h2>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {STARTER_TOPICS.map((topic) => (
              <button
                key={topic}
                type="button"
                onClick={() => onLaunchResearch(topic)}
                className="flex flex-col justify-between gap-3 rounded-2xl border border-[#27332B] bg-[#101512] p-4 text-left text-xs leading-relaxed text-[#DCE4DE] transition-colors hover:border-[#63E6A2]/45 hover:bg-[#171F1A] cursor-pointer"
              >
                <span>{topic}</span>
                <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#63E6A2]">
                  Run report <ArrowRight className="h-3 w-3" />
                </span>
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
