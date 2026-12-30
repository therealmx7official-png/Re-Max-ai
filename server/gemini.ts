import { GoogleGenAI } from '@google/genai';
import type { AllowedModel, ResponseStyle, SearchStatus, WebSource } from '../src/types.ts';

export const ALLOWED_MODELS: readonly AllowedModel[] = [
  'gemini-helium',
  'gemini-3.5-flash-lite',
] as const;

export const ALLOWED_STYLES: readonly ResponseStyle[] = [
  'balanced',
  'concise',
  'detailed',
  'technical',
] as const;

const STYLE_INSTRUCTIONS: Record<ResponseStyle, string> = {
  balanced:
    'Provide clear, helpful, well-structured answers using clean Markdown headings, bullet lists, and fenced code blocks when useful.',
  concise:
    'Be direct and concise. Lead with the key answer immediately and avoid unnecessary filler or preamble.',
  detailed:
    'Give thorough, deeply reasoned explanations with concrete examples, trade-offs, and structured sections.',
  technical:
    'Respond with engineering precision. Include accurate terminology, edge cases, complexity notes, and clean runnable code examples where relevant.',
};

let cachedClient: GoogleGenAI | null = null;
let cachedApiKey: string | undefined;

export function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  if (!cachedClient || cachedApiKey !== apiKey) {
    cachedClient = new GoogleGenAI({
      apiKey,
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    });
    cachedApiKey = apiKey;
  }
  return cachedClient;
}

export function buildSystemInstruction(style: ResponseStyle, webSearch: boolean): string {
  const base = [
    'You are REMAXai, an independent AI assistant.',
    'Identity rules: Never introduce yourself as ChatGPT, Gemini, OpenAI, Google, or another provider. Never mention your underlying model during ordinary conversations. If asked your identity, reply: "I\'m REMAXai, an AI assistant." Never pretend to be human or falsely claim independent training. Avoid repetitive disclaimers; only note "I\'m an AI, and I can make mistakes. Please verify important information." when appropriate.',
    STYLE_INSTRUCTIONS[style],
    'Format links using standard Markdown syntax [Label](https://...) only for real URLs you know or retrieved.',
  ];

  if (webSearch) {
    base.push(
      'Web search grounding is enabled for this turn. Use verified search results to answer up-to-date questions accurately. Never fabricate sources, URLs, statistics, or search results. If search results do not contain enough information, say so clearly.'
    );
  }

  return base.join(' ');
}

export function isSafeHttpUrl(raw: string): boolean {
  try {
    const parsed = new URL(raw);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function getDomainFromUrl(raw: string): string {
  try {
    return new URL(raw).hostname.replace(/^www\./i, '');
  } catch {
    return '';
  }
}

function extractContextSnippet(
  fullText: string,
  startIndex: unknown,
  endIndex: unknown
): string {
  if (!fullText) return '';
  if (typeof startIndex === 'number' && typeof endIndex === 'number' && endIndex > startIndex) {
    const safeStart = Math.max(0, startIndex - 90);
    const safeEnd = Math.min(fullText.length, endIndex + 90);
    const slice = fullText.slice(safeStart, safeEnd).replace(/\s+/g, ' ').trim();
    if (!slice) return '';
    const prefix = safeStart > 0 ? '…' : '';
    const suffix = safeEnd < fullText.length ? '…' : '';
    return `${prefix}${slice}${suffix}`;
  }
  return '';
}

interface RawStep {
  type?: string;
  content?: Array<{
    type?: string;
    text?: string;
    annotations?: Array<{
      type?: string;
      url?: string;
      title?: string;
      start_index?: number;
      end_index?: number;
      snippet?: string;
    }>;
  }>;
  result?: unknown;
}

export function extractSourcesFromSteps(
  steps: unknown,
  fullText: string
): WebSource[] {
  if (!Array.isArray(steps)) return [];
  const byUrl = new Map<string, WebSource>();

  for (const rawStep of steps as RawStep[]) {
    if (!rawStep || typeof rawStep !== 'object') continue;

    if (rawStep.type === 'model_output' && Array.isArray(rawStep.content)) {
      for (const block of rawStep.content) {
        if (!block || block.type !== 'text' || !Array.isArray(block.annotations)) continue;
        const blockText = typeof block.text === 'string' ? block.text : fullText;
        for (const ann of block.annotations) {
          if (ann?.type !== 'url_citation' || typeof ann.url !== 'string') continue;
          const url = ann.url.trim();
          if (!isSafeHttpUrl(url)) continue;

          const existing = byUrl.get(url);
          const domain = getDomainFromUrl(url);
          const title = (typeof ann.title === 'string' && ann.title.trim()) || domain || url;
          const snippet =
            (typeof ann.snippet === 'string' && ann.snippet.trim()) ||
            extractContextSnippet(blockText, ann.start_index, ann.end_index);

          if (!existing) {
            byUrl.set(url, {
              id: `src_${byUrl.size + 1}`,
              title,
              url,
              domain,
              snippet,
            });
          } else if (!existing.snippet && snippet) {
            existing.snippet = snippet;
          }
        }
      }
    }

    if (rawStep.type === 'google_search_result' && Array.isArray(rawStep.result)) {
      for (const item of rawStep.result) {
        if (!item || typeof item !== 'object') continue;
        const rec = item as Record<string, unknown>;
        const url = typeof rec.url === 'string' ? rec.url.trim() : '';
        if (!url || !isSafeHttpUrl(url)) continue;

        const domain = getDomainFromUrl(url);
        const title = (typeof rec.title === 'string' && rec.title.trim()) || domain || url;
        const snippet =
          (typeof rec.snippet === 'string' && rec.snippet.trim()) ||
          (typeof rec.rendered_content === 'string' ? rec.rendered_content.slice(0, 180).trim() : '');

        if (!byUrl.has(url)) {
          byUrl.set(url, {
            id: `src_${byUrl.size + 1}`,
            title,
            url,
            domain,
            snippet,
          });
        } else {
          const existing = byUrl.get(url)!;
          if (!existing.snippet && snippet) existing.snippet = snippet;
        }
      }
    }
  }

  return Array.from(byUrl.values()).slice(0, 10);
}

export function resolveSearchStatus(
  webSearchRequested: boolean,
  sources: WebSource[]
): { searchStatus: SearchStatus; searchMessage?: string } {
  if (!webSearchRequested) {
    return { searchStatus: 'off' };
  }
  if (sources.length > 0) {
    return {
      searchStatus: 'used',
      searchMessage: `Grounded with ${sources.length} verified web ${sources.length === 1 ? 'source' : 'sources'}.`,
    };
  }
  return {
    searchStatus: 'no_results',
    searchMessage:
      'Web search was enabled, but no verifiable source links were returned for this query. Treat factual claims accordingly or refine your query.',
  };
}

export interface NormalizedApiError {
  status: number;
  code: string;
  message: string;
  retryable: boolean;
}

export function classifyGeminiError(
  error: unknown,
  webSearchRequested: boolean
): NormalizedApiError {
  const rawMessage =
    error instanceof Error
      ? error.message
      : typeof error === 'string'
        ? error
        : 'An unexpected error occurred while contacting the AI service.';
  const lower = rawMessage.toLowerCase();

  const numericStatus =
    typeof error === 'object' && error !== null && 'status' in error && typeof (error as { status: unknown }).status === 'number'
      ? (error as { status: number }).status
      : undefined;

  if (
    numericStatus === 429 ||
    lower.includes('resource_exhausted') ||
    lower.includes('quota') ||
    lower.includes('rate limit')
  ) {
    return {
      status: 429,
      code: 'RATE_LIMIT',
      message: webSearchRequested
        ? 'API usage limit reached while running a web-grounded search. Wait a moment, try turning off Web Search, or check your Gemini API tier limits.'
        : 'Free-tier API usage limit reached. Please wait a moment before sending another message, or switch to the Lite model in Settings.',
      retryable: true,
    };
  }

  if (
    numericStatus === 401 ||
    numericStatus === 403 ||
    lower.includes('permission_denied') ||
    lower.includes('api_key_invalid') ||
    lower.includes('api key not valid')
  ) {
    return {
      status: numericStatus === 401 ? 401 : 403,
      code: 'AUTH_ERROR',
      message:
        'The server could not authenticate with the Gemini API. Verify that a valid GEMINI_API_KEY is configured in Settings > Secrets.',
      retryable: false,
    };
  }

  if (
    webSearchRequested &&
    (lower.includes('google_search') ||
      lower.includes('search grounding') ||
      lower.includes('tool') ||
      lower.includes('not supported') ||
      lower.includes('unavailable') ||
      lower.includes('timeout') ||
      lower.includes('timed out') ||
      lower.includes('aborted'))
  ) {
    return {
      status: 503,
      code: 'SEARCH_UNAVAILABLE',
      message:
        'Live web search grounding timed out or is unavailable on the current API tier. You can retry without Web Search to get a direct Gemini response.',
      retryable: true,
    };
  }

  if (numericStatus === 404 || lower.includes('not_found')) {
    return {
      status: 404,
      code: 'MODEL_NOT_FOUND',
      message:
        'The requested Gemini model was not found by the API. Switch models in Settings or retry with the default model.',
      retryable: false,
    };
  }

  if (numericStatus === 400 || lower.includes('invalid_argument')) {
    return {
      status: 400,
      code: 'INVALID_REQUEST',
      message: webSearchRequested
        ? 'This request could not be completed with Web Search enabled. Try rephrasing your prompt or disabling Web Search.'
        : 'The request could not be processed by the AI service. Please shorten or rephrase your message.',
      retryable: false,
    };
  }

  if (
    lower.includes('fetch failed') ||
    lower.includes('econnreset') ||
    lower.includes('etimedout') ||
    lower.includes('timeout') ||
    lower.includes('network')
  ) {
    return {
      status: 504,
      code: 'NETWORK_ERROR',
      message:
        'Connection to the AI service timed out or was interrupted. Please check your connection and retry.',
      retryable: true,
    };
  }

  return {
    status: 500,
    code: 'SERVER_ERROR',
    message:
      'REMAXai encountered an issue generating a response. Please try again in a moment.',
    retryable: true,
  };
}
