import type {
  AllowedModel,
  IntelligenceMode,
  PlanConfig,
  ResponseStyle,
  VoiceLanguage,
  WebSource,
} from '../src/types.ts';
import { getDomainFromUrl, isSafeHttpUrl, type NormalizedApiError } from './gemini.ts';

export const OPENAI_PRIMARY_MODEL: AllowedModel = 'gpt-4.1';

export const OPENAI_MODELS: readonly AllowedModel[] = [
  'gpt-4.1',
  'gpt-6-luna',
  'gpt-6.2-sol',
] as const;

export const ALLOWED_MODES: readonly IntelligenceMode[] = [
  'quick',
  'think',
  'research',
] as const;

export const OPENAI_MODELS_URL = 'https://api.openai.com/v1/models';
export const OPENAI_RESPONSES_URL = 'https://api.openai.com/v1/responses';
export const OPENAI_IMAGES_GEN_URL = 'https://api.openai.com/v1/images/generations';
export const OPENAI_IMAGES_EDIT_URL = 'https://api.openai.com/v1/images/edits';
export const OPENAI_REALTIME_SECRETS_URL = 'https://api.openai.com/v1/realtime/client_secrets';

export const MAX_IMAGE_BYTES = 10 * 1024 * 1024; // Configurable server safety cap (10 MB)
export const ALLOWED_IMAGE_MIMES = new Set(['image/png', 'image/jpeg', 'image/webp']);
export const ALLOWED_IMAGE_SIZES = new Set(['1024x1024', '1024x1536', '1536x1024']);

const STYLE_INSTRUCTIONS: Record<ResponseStyle, string> = {
  balanced:
    'Give clear, well-structured answers. Short for simple questions, detailed and structured with Markdown headings, lists, and code blocks for complex ones.',
  concise:
    'Lead directly with the answer and keep it tight with minimal filler.',
  detailed:
    'Give thorough explanations with concrete examples, trade-offs, and structured sections.',
  technical:
    'Respond with engineering precision, covering edge cases, constraints, and clean runnable examples where relevant.',
};

export function isOpenAiModel(model: string): model is 'gpt-4.1' | 'gpt-6-luna' | 'gpt-6.2-sol' {
  return model === 'gpt-4.1' || model === 'gpt-6-luna' || model === 'gpt-6.2-sol';
}

export function supportsReasoningEffort(modelId: string): boolean {
  return /^(o1|o3|o4|gpt-5|gpt-6)/i.test(modelId.trim());
}

export function normalizeMode(raw: unknown): IntelligenceMode {
  if (raw === 'think' || raw === 'research' || raw === 'quick') {
    return raw;
  }
  return 'quick';
}

export interface OpenAiKeyMetadata {
  present: boolean;
  isPlaceholder: boolean;
  format: 'missing' | 'placeholder' | 'sk-proj' | 'sk-svcacct' | 'sk-admin' | 'sk' | 'other';
  hadQuotes: boolean;
  hadWhitespace: boolean;
  hadBearerPrefix: boolean;
  hasInternalWhitespace: boolean;
}

function normalizeRawSecret(raw: string | undefined): {
  value: string | null;
  meta: OpenAiKeyMetadata;
} {
  if (!raw || raw.length === 0) {
    return {
      value: null,
      meta: {
        present: false,
        isPlaceholder: false,
        format: 'missing',
        hadQuotes: false,
        hadWhitespace: false,
        hadBearerPrefix: false,
        hasInternalWhitespace: false,
      },
    };
  }

  const hadWhitespace = raw !== raw.trim();
  let cleaned = raw.trim();

  let hadQuotes = false;
  if (
    (cleaned.startsWith('"') && cleaned.endsWith('"') && cleaned.length >= 2) ||
    (cleaned.startsWith("'") && cleaned.endsWith("'") && cleaned.length >= 2)
  ) {
    hadQuotes = true;
    cleaned = cleaned.slice(1, -1).trim();
  }

  let hadBearerPrefix = false;
  if (/^bearer\s+/i.test(cleaned)) {
    hadBearerPrefix = true;
    cleaned = cleaned.replace(/^bearer\s+/i, '').trim();
  }

  if (!cleaned || cleaned === 'MY_OPENAI_API_KEY') {
    return {
      value: null,
      meta: {
        present: Boolean(cleaned),
        isPlaceholder: cleaned === 'MY_OPENAI_API_KEY',
        format: cleaned === 'MY_OPENAI_API_KEY' ? 'placeholder' : 'missing',
        hadQuotes,
        hadWhitespace,
        hadBearerPrefix,
        hasInternalWhitespace: false,
      },
    };
  }

  const hasInternalWhitespace = /\s/.test(cleaned);
  let format: OpenAiKeyMetadata['format'] = 'other';
  if (cleaned.startsWith('sk-proj-')) format = 'sk-proj';
  else if (cleaned.startsWith('sk-svcacct-')) format = 'sk-svcacct';
  else if (cleaned.startsWith('sk-admin-')) format = 'sk-admin';
  else if (cleaned.startsWith('sk-')) format = 'sk';

  return {
    value: cleaned,
    meta: {
      present: true,
      isPlaceholder: false,
      format,
      hadQuotes,
      hadWhitespace,
      hadBearerPrefix,
      hasInternalWhitespace,
    },
  };
}

export function getOpenAiApiKey(): string | null {
  return normalizeRawSecret(process.env['OPENAI_API_KEY']).value;
}

export function inspectOpenAiKeyMeta(): OpenAiKeyMetadata {
  return normalizeRawSecret(process.env['OPENAI_API_KEY']).meta;
}

export function sanitizeProviderMessage(raw: string): string {
  return raw
    .replace(/sk-[A-Za-z0-9_-]{8,}/g, '[REDACTED_KEY]')
    .replace(/Bearer\s+[A-Za-z0-9._-]+/gi, 'Bearer [REDACTED]')
    .replace(/(Incorrect API key provided:\s*)([^\s.,;]+)/gi, '$1[REDACTED_KEY]')
    .slice(0, 320);
}

export function buildOpenAiHeaders(apiKey: string, includeJson = true): Record<string, string> {
  const headers: Record<string, string> = {
    Authorization: `Bearer ${apiKey}`,
  };
  if (includeJson) {
    headers['Content-Type'] = 'application/json';
  }
  const orgId = process.env['OPENAI_ORG_ID']?.trim();
  const projectId = process.env['OPENAI_PROJECT_ID']?.trim();
  if (orgId) headers['OpenAI-Organization'] = orgId;
  if (projectId) headers['OpenAI-Project'] = projectId;
  return headers;
}

export interface OpenAiAuthProbeResult {
  ok: boolean;
  configured: boolean;
  modelId: string;
  modelAccessible: boolean;
  httpStatus: number | null;
  errorCode: string | null;
  errorType: string | null;
  message: string;
  latencyMs: number;
  keyMeta: OpenAiKeyMetadata;
  envModelOverridesActive: {
    quick: boolean;
    think: boolean;
    research: boolean;
    image: boolean;
    realtime: boolean;
  };
  resolvedModels: {
    quick: string;
    think: string;
    research: string;
    image: string;
    realtime: string;
  };
}

export async function probeOpenAiAuth(modelId: string = OPENAI_PRIMARY_MODEL): Promise<OpenAiAuthProbeResult> {
  const { value: apiKey, meta: keyMeta } = normalizeRawSecret(process.env['OPENAI_API_KEY']);
  const envModelOverridesActive = {
    quick: Boolean(process.env['OPENAI_QUICK_MODEL']?.trim()),
    think: Boolean(process.env['OPENAI_THINK_MODEL']?.trim()),
    research: Boolean(process.env['OPENAI_RESEARCH_MODEL']?.trim()),
    image: Boolean(process.env['OPENAI_IMAGE_MODEL']?.trim()),
    realtime: Boolean(process.env['OPENAI_REALTIME_MODEL']?.trim()),
  };
  const resolvedModels = {
    quick: resolveOpenAiModelForMode('quick'),
    think: resolveOpenAiModelForMode('think'),
    research: resolveOpenAiModelForMode('research'),
    image: resolveOpenAiImageModel(),
    realtime: resolveOpenAiRealtimeModel(),
  };

  if (!apiKey) {
    return {
      ok: false,
      configured: false,
      modelId,
      modelAccessible: false,
      httpStatus: null,
      errorCode: 'MISSING_API_KEY',
      errorType: null,
      message: 'OPENAI_API_KEY is not configured in Settings > Secrets.',
      latencyMs: 0,
      keyMeta,
      envModelOverridesActive,
      resolvedModels,
    };
  }

  const startedAt = Date.now();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 10_000);
  try {
    const resp = await fetch(`${OPENAI_MODELS_URL}/${encodeURIComponent(modelId)}`, {
      method: 'GET',
      headers: buildOpenAiHeaders(apiKey, false),
      signal: controller.signal,
    });
    const latencyMs = Date.now() - startedAt;
    if (resp.ok) {
      return {
        ok: true,
        configured: true,
        modelId,
        modelAccessible: true,
        httpStatus: resp.status,
        errorCode: null,
        errorType: null,
        message: `Authenticated with OpenAI and verified access to ${modelId}.`,
        latencyMs,
        keyMeta,
        envModelOverridesActive,
        resolvedModels,
      };
    }

    const errJson = (await resp.json().catch(() => ({}))) as {
      error?: { message?: unknown; code?: unknown; type?: unknown };
    };
    const errorCode =
      typeof errJson?.error?.code === 'string' ? errJson.error.code : `HTTP_${resp.status}`;
    const errorType = typeof errJson?.error?.type === 'string' ? errJson.error.type : null;
    const rawMsg =
      typeof errJson?.error?.message === 'string'
        ? errJson.error.message
        : `OpenAI returned HTTP ${resp.status}.`;
    return {
      ok: false,
      configured: true,
      modelId,
      modelAccessible: false,
      httpStatus: resp.status,
      errorCode,
      errorType,
      message: sanitizeProviderMessage(rawMsg),
      latencyMs,
      keyMeta,
      envModelOverridesActive,
      resolvedModels,
    };
  } catch (err) {
    return {
      ok: false,
      configured: true,
      modelId,
      modelAccessible: false,
      httpStatus: null,
      errorCode: 'NETWORK_ERROR',
      errorType: null,
      message: sanitizeProviderMessage(err instanceof Error ? err.message : String(err)),
      latencyMs: Date.now() - startedAt,
      keyMeta,
      envModelOverridesActive,
      resolvedModels,
    };
  } finally {
    clearTimeout(timer);
  }
}

export function resolveOpenAiModelForMode(
  mode: IntelligenceMode,
  requestedModel?: string,
  plan?: PlanConfig
): string {
  const validOverride = (val: string | undefined): string | null => {
    const trimmed = val?.trim();
    if (!trimmed || /^\d+$/.test(trimmed)) return null;
    return trimmed;
  };
  const baseOverride = validOverride(process.env['OPENAI_MODEL']);
  if (mode === 'quick') {
    return (
      validOverride(process.env['OPENAI_QUICK_MODEL']) ||
      baseOverride ||
      validOverride(plan?.quickModel) ||
      (requestedModel && isOpenAiModel(requestedModel) ? requestedModel : OPENAI_PRIMARY_MODEL)
    );
  }
  if (mode === 'think') {
    return (
      validOverride(process.env['OPENAI_THINK_MODEL']) ||
      baseOverride ||
      validOverride(plan?.thinkModel) ||
      OPENAI_PRIMARY_MODEL
    );
  }
  return (
    validOverride(process.env['OPENAI_RESEARCH_MODEL']) ||
    baseOverride ||
    validOverride(plan?.researchModel) ||
    OPENAI_PRIMARY_MODEL
  );
}

export function resolveOpenAiImageModel(): string {
  const envVal = process.env['OPENAI_IMAGE_MODEL']?.trim();
  if (envVal && !/^\d+$/.test(envVal)) return envVal;
  return 'gpt-image-2.5-flare';
}

export function resolveOpenAiRealtimeModel(): string {
  const envVal = process.env['OPENAI_REALTIME_MODEL']?.trim();
  if (envVal && !/^\d+$/.test(envVal)) return envVal;
  return 'gpt-realtime';
}

export function resolveAllowedImageQuality(
  requested: unknown,
  plan?: PlanConfig
): 'low' | 'medium' | 'high' {
  const maxRank: Record<'low' | 'medium' | 'high' | 'auto', number> = {
    low: 1,
    medium: 2,
    high: 3,
    auto: 2,
  };
  const tierMax = plan ? maxRank[plan.imageQuality] ?? 1 : 1;
  const reqVal =
    requested === 'high' || requested === 'medium' || requested === 'low' ? requested : plan?.imageQuality === 'auto' ? 'medium' : plan?.imageQuality || 'low';
  const reqRank = maxRank[reqVal] ?? 1;
  const effectiveRank = Math.min(reqRank, tierMax);
  if (effectiveRank >= 3) return 'high';
  if (effectiveRank === 2) return 'medium';
  return 'low';
}

export function buildRemaxIdentityInstructions(
  style: ResponseStyle,
  mode: IntelligenceMode,
  webSearch: boolean
): string {
  const parts: string[] = [
    'You are REMAXai, an independent AI assistant.',
    'Identity rules: Introduce yourself as REMAXai. If asked who you are, say: "I\'m REMAXai, an AI assistant." Never introduce yourself as ChatGPT, Gemini, OpenAI, or Google during ordinary conversations, and never unnecessarily bring up your underlying provider. Never pretend to be human or falsely claim to have been independently trained from scratch. If the user directly asks about your technical architecture or underlying provider, answer honestly and simply.',
    'Personality: Natural, intelligent, conversational, simple, direct, and confident without being arrogant. Understand slang, jokes, typos, and casual phrasing effortlessly. Skip robotic introductions and repetitive disclaimers. Be witty or lighthearted when the moment fits, and focused and serious when it matters. Give short answers for simple questions and deeper answers for complex ones. Never invent facts, sources, or fake capabilities.',
    STYLE_INSTRUCTIONS[style],
    'Format external links using standard Markdown [Label](https://...) only for verified real URLs.',
  ];

  if (mode === 'quick') {
    parts.push(
      'Mode: QUICK. Deliver fast, concise, direct answers. Cut unnecessary preamble and keep explanations crisp.'
    );
  } else if (mode === 'think') {
    parts.push(
      'Mode: THINK. Analyze carefully, break complex problems into clear manageable parts, check assumptions, verify edge cases, and present structured conclusions clearly. Do not expose private internal scratchpad reasoning.'
    );
  } else {
    parts.push(
      'Mode: DEEP RESEARCH. Conduct rigorous multi-source web research using the web search tool before writing the report. Structure your report with these exact Markdown sections:\n' +
        '## Research Objective\n' +
        '## Research Plan\n' +
        '## Key Findings\n' +
        '## Evidence Comparison\n' +
        '## Conflicting Information\n' +
        '## Source Dates & Recency\n' +
        '## Limitations & Uncertainty\n' +
        '## Final Conclusion\n' +
        '## Sources\n' +
        'Every factual claim drawn from the web must include a clickable Markdown citation [Title](https://...). Never fabricate sources, URLs, quotes, statistics, or publication dates. If credible sources are missing or disagree, state that clearly.'
    );
  }

  if (webSearch && mode !== 'research') {
    parts.push(
      'Web search is enabled for this turn. Ground factual or up-to-date claims with verified results and clickable Markdown links. Never fabricate sources or URLs.'
    );
  }

  return parts.join(' ');
}

export function buildVoiceInstructions(language: VoiceLanguage): string {
  const langLine =
    language === 'bn'
      ? 'Respond primarily in natural, clear Bangla (Bengali) unless the user speaks in English.'
      : 'Respond primarily in natural, clear English unless the user speaks in Bangla.';
  return [
    'You are REMAXai, an AI assistant in a live voice conversation.',
    'If asked who you are, say: "I\'m REMAXai, an AI assistant." Never introduce yourself as ChatGPT, OpenAI, or Gemini.',
    'Keep spoken answers natural, warm, concise, and easy to listen to (avoid Markdown symbols or code dumps unless asked).',
    langLine,
  ].join(' ');
}

export function validateImageSize(raw: unknown, allowedSizes?: string[]): string {
  const candidate = typeof raw === 'string' && ALLOWED_IMAGE_SIZES.has(raw) ? raw : '1024x1024';
  if (allowedSizes && allowedSizes.length > 0 && !allowedSizes.includes(candidate)) {
    return allowedSizes[0] || '1024x1024';
  }
  return candidate;
}

export interface ParsedImageUpload {
  buffer: Buffer;
  mimeType: string;
  extension: string;
}

export function parseAndValidateImageBase64(
  rawDataUrl: unknown,
  rawMimeType?: unknown,
  maxBytes: number = MAX_IMAGE_BYTES
): ParsedImageUpload | null {
  if (typeof rawDataUrl !== 'string' || !rawDataUrl.trim()) {
    return null;
  }
  const trimmed = rawDataUrl.trim();
  let mimeType = typeof rawMimeType === 'string' ? rawMimeType.trim().toLowerCase() : '';
  let base64Body = trimmed;

  const dataUrlMatch = trimmed.match(/^data:([a-zA-Z0-9/+.-]+);base64,(.+)$/s);
  if (dataUrlMatch) {
    mimeType = dataUrlMatch[1].toLowerCase();
    base64Body = dataUrlMatch[2].replace(/\s+/g, '');
  } else {
    base64Body = trimmed.replace(/\s+/g, '');
  }

  if (!ALLOWED_IMAGE_MIMES.has(mimeType)) {
    return null;
  }
  if (!/^[A-Za-z0-9+/=]+$/.test(base64Body)) {
    return null;
  }

  const buffer = Buffer.from(base64Body, 'base64');
  if (buffer.length === 0 || buffer.length > maxBytes) {
    return null;
  }

  const extension = mimeType === 'image/jpeg' ? 'jpg' : mimeType === 'image/webp' ? 'webp' : 'png';
  return { buffer, mimeType, extension };
}

export function extractOpenAiSourcesFromResponse(
  responseObj: unknown,
  fullText: string
): WebSource[] {
  if (!responseObj || typeof responseObj !== 'object') return [];
  const output = (responseObj as { output?: unknown }).output;
  if (!Array.isArray(output)) return [];

  const byUrl = new Map<string, WebSource>();

  for (const item of output) {
    if (!item || typeof item !== 'object') continue;
    const rec = item as {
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
        }>;
      }>;
    };

    if (rec.type !== 'message' || !Array.isArray(rec.content)) continue;

    for (const block of rec.content) {
      if (!block || block.type !== 'output_text' || !Array.isArray(block.annotations)) continue;
      const blockText = typeof block.text === 'string' ? block.text : fullText;

      for (const ann of block.annotations) {
        if (ann?.type !== 'url_citation' || typeof ann.url !== 'string') continue;
        const url = ann.url.trim();
        if (!isSafeHttpUrl(url)) continue;

        const domain = getDomainFromUrl(url);
        const title = (typeof ann.title === 'string' && ann.title.trim()) || domain || url;
        let snippet = '';
        if (
          blockText &&
          typeof ann.start_index === 'number' &&
          typeof ann.end_index === 'number' &&
          ann.end_index > ann.start_index
        ) {
          const safeStart = Math.max(0, ann.start_index - 90);
          const safeEnd = Math.min(blockText.length, ann.end_index + 90);
          const slice = blockText.slice(safeStart, safeEnd).replace(/\s+/g, ' ').trim();
          if (slice) {
            snippet = `${safeStart > 0 ? '…' : ''}${slice}${safeEnd < blockText.length ? '…' : ''}`;
          }
        }

        const existing = byUrl.get(url);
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

  return Array.from(byUrl.values()).slice(0, 15);
}

export function classifyOpenAiError(
  status: number | undefined,
  rawMessage: string,
  webSearchRequested: boolean
): NormalizedApiError {
  const lower = rawMessage.toLowerCase();

  if (
    status === 429 ||
    lower.includes('rate_limit') ||
    lower.includes('rate limit') ||
    lower.includes('insufficient_quota') ||
    lower.includes('quota')
  ) {
    return {
      status: 429,
      code: 'RATE_LIMIT',
      message: webSearchRequested
        ? 'Usage limit reached while searching the web. Wait a moment, turn off Web Search, or check your API quota and billing tier.'
        : 'Usage limit or API quota reached. Please wait a moment or check your account billing/limits.',
      retryable: true,
    };
  }

  if (
    status === 401 ||
    status === 403 ||
    lower.includes('invalid_api_key') ||
    lower.includes('incorrect api key') ||
    lower.includes('unauthorized')
  ) {
    return {
      status: status === 403 ? 403 : 401,
      code: 'AUTH_ERROR',
      message:
        'REMAXai could not authenticate with the server AI key. Verify OPENAI_API_KEY in Settings > Secrets.',
      retryable: false,
    };
  }

  if (
    webSearchRequested &&
    (lower.includes('web_search') ||
      lower.includes('tool') ||
      lower.includes('not supported') ||
      lower.includes('timed out') ||
      lower.includes('timeout') ||
      lower.includes('aborted'))
  ) {
    return {
      status: 503,
      code: 'SEARCH_UNAVAILABLE',
      message:
        'Web search timed out or is unavailable right now. You can retry without Web Search for a direct answer.',
      retryable: true,
    };
  }

  if (status === 404 || lower.includes('model_not_found') || lower.includes('does not exist')) {
    return {
      status: 404,
      code: 'MODEL_NOT_FOUND',
      message:
        'The configured AI model is not available on this API account. Check model availability in server configuration.',
      retryable: false,
    };
  }

  if (status === 400 || lower.includes('invalid_request') || lower.includes('safety')) {
    return {
      status: 400,
      code: 'INVALID_REQUEST',
      message: webSearchRequested
        ? 'This request could not be completed with Web Search enabled. Try rephrasing or turning off Web Search.'
        : 'This request could not be processed. Please rephrase your prompt and try again.',
      retryable: false,
    };
  }

  if (
    lower.includes('fetch failed') ||
    lower.includes('econnreset') ||
    lower.includes('etimedout') ||
    lower.includes('timeout') ||
    lower.includes('aborted') ||
    lower.includes('network')
  ) {
    return {
      status: 504,
      code: 'NETWORK_ERROR',
      message:
        'Connection timed out or was interrupted. Please check your internet connection and retry.',
      retryable: true,
    };
  }

  return {
    status: 500,
    code: 'SERVER_ERROR',
    message: 'REMAXai encountered an issue processing your request. Please try again shortly.',
    retryable: true,
  };
}
