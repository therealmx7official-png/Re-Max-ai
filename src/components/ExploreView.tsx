import { ArrowUpRight, Globe } from 'lucide-react';
import { useState } from 'react';
import type { ExplorePrompt } from '../types';
import { EXPLORE_PROMPTS } from '../utils/chatLogic';

const CATEGORIES: Array<'All' | ExplorePrompt['category']> = [
  'All',
  'Research',
  'Coding',
  'Analysis',
  'Writing',
];

interface ExploreViewProps {
  onSelectPrompt: (prompt: string, webSearch: boolean) => void;
}

export function ExploreView({ onSelectPrompt }: ExploreViewProps) {
  const [selectedCategory, setSelectedCategory] = useState<'All' | ExplorePrompt['category']>('All');

  const items =
    selectedCategory === 'All'
      ? EXPLORE_PROMPTS
      : EXPLORE_PROMPTS.filter((p) => p.category === selectedCategory);

  return (
    <div className="flex-1 overflow-y-auto px-4 py-8 sm:px-8 sm:py-10">
      <div className="mx-auto max-w-4xl">
        <div className="max-w-2xl">
          <h1 className="font-display text-3xl font-bold tracking-tight text-[#F5F9F7]">
            Explore Prompts
          </h1>
          <p className="mt-2.5 text-[15px] leading-relaxed text-[#A1ACA4]">
            Launch real Gemini conversations from curated research, engineering, and planning starters. Cards marked with Web Research turn on live search grounding automatically.
          </p>
        </div>

        {/* Interactive filter bar */}
        <div
          role="tablist"
          aria-label="Filter prompt categories"
          className="mt-6 flex flex-wrap items-center gap-1.5 rounded-xl border border-[#27332B] bg-[#101512] p-1 w-fit"
        >
          {CATEGORIES.map((category) => {
            const active = selectedCategory === category;
            return (
              <button
                key={category}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setSelectedCategory(category)}
                className={`h-9 rounded-lg px-3.5 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  active
                    ? 'bg-[#B7FF45] text-[#090B0A]'
                    : 'text-[#A8B4AE] hover:bg-white/6 hover:text-[#F5F7F4]'
                }`}
              >
                {category}
              </button>
            );
          })}
        </div>

        {/* Prompt cards */}
        <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-2">
          {items.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectPrompt(item.prompt, item.recommendedSearch)}
              className="group flex flex-col justify-between rounded-2xl border border-[#27332B] bg-[#101512] p-5 text-left transition-all hover:border-[#B7FF45]/45 hover:bg-[#171D1A] cursor-pointer"
            >
              <div>
                <div className="flex items-center justify-between gap-2 text-xs text-[#7F8D86]">
                  <span className="flex items-center gap-2">
                    <span>{item.category}</span>
                    {item.recommendedSearch && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="inline-flex items-center gap-1 text-[#C8FF6B]">
                          <Globe className="h-3 w-3" aria-hidden="true" />
                          Web Research
                        </span>
                      </>
                    )}
                  </span>
                  <ArrowUpRight className="h-4 w-4 text-[#738077] transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-[#B7FF45]" />
                </div>

                <h2 className="mt-3 font-display text-lg font-semibold text-[#F5F7F4] group-hover:text-[#C8FF6B]">
                  {item.title}
                </h2>
                <p className="mt-1.5 text-sm leading-relaxed text-[#A1ACA4]">
                  {item.description}
                </p>
              </div>

              <p className="mt-4 border-t border-[#27332B] pt-3 text-xs leading-relaxed text-[#7F8D86] line-clamp-2">
                “{item.prompt}”
              </p>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
