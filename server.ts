import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import {
  ALLOWED_MODELS,
  ALLOWED_STYLES,
  buildSystemInstruction,
  classifyGeminiError,
  extractSourcesFromSteps,
  getGeminiClient,
  resolveSearchStatus,
} from './server/gemini.ts';
import {
  ALLOWED_MODES,
  OPENAI_IMAGES_EDIT_URL,
  OPENAI_IMAGES_GEN_URL,
  OPENAI_MODELS,
  OPENAI_REALTIME_SECRETS_URL,
  OPENAI_RESPONSES_URL,
  buildRemaxIdentityInstructions,
  buildVoiceInstructions,
  classifyOpenAiError,
  extractOpenAiSourcesFromResponse,
  getOpenAiApiKey,
  isOpenAiModel,
  normalizeMode,
  parseAndValidateImageBase64,
  resolveOpenAiImageModel,
  resolveOpenAiModelForMode,
  resolveOpenAiRealtimeModel,
  validateImageSize,
} from './server/openai.ts';
import { FREE_FIRST_LIMITS, SlidingWindowRateLimiter } from './server/rateLimit.ts';
import type {
  AllowedModel,
  IntelligenceMode,
  ResponseStyle,
  VoiceLanguage,
} from './src/types.ts';

const ALL_ALLOWED_MODELS: readonly AllowedModel[] = [
  ...OPENAI_MODELS,
  ...ALLOWED_MODELS,
];

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const MAX_MESSAGES = 40;
const MAX_MESSAGE_LENGTH = 12000;
const MAX_IMAGE_PROMPT_LENGTH = 2000;

const rateLimiter = new SlidingWindowRateLimiter();

interface IncomingMessage {
  role: 'user' | 'assistant';
  content: string;
}

function getClientKey(req: Request): string {
  const forwarded = req.headers['x-forwarded-for'];
  const firstIp =
    typeof forwarded === 'string'
      ? forwarded.split(',')[0]?.trim()
      : Array.isArray(forwarded)
        ? forwarded[0]?.trim()
        : '';
  return firstIp || req.ip || 'unknown';
}

function enforceRateLimit(
  req: Request,
  res: Response,
  bucket: 'chat' | 'research' | 'image' | 'voice'
): boolean {
  const rule = FREE_FIRST_LIMITS[bucket];
  const result = rateLimiter.check(`${bucket}:${getClientKey(req)}`, rule);
  res.setHeader('X-RateLimit-Remaining', String(result.remaining));
  if (!result.allowed) {
    res.setHeader('Retry-After', String(result.retryAfterSec));
    res.status(429).json({
      code: 'RATE_LIMIT',
      message: `Too many ${bucket} requests. Please wait ${result.retryAfterSec}s before trying again.`,
      retryable: true,
    });
    return false;
  }
  return true;
}

function validateMessages(raw: unknown): IncomingMessage[] | null {
  if (!Array.isArray(raw) || raw.length === 0 || raw.length > MAX_MESSAGES) {
    return null;
  }
  const result: IncomingMessage[] = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object') return null;
    const rec = item as Record<string, unknown>;
    if (rec.role !== 'user' && rec.role !== 'assistant') return null;
    if (typeof rec.content !== 'string') return null;
    const trimmed = rec.content.trim();
    if (!trimmed || trimmed.length > MAX_MESSAGE_LENGTH) return null;
    result.push({ role: rec.role, content: trimmed });
  }
  if (result[result.length - 1]?.role !== 'user') {
    return null;
  }
  return result;
}

function sendSseEvent(res: Response, event: string, data: unknown): void {
  res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function runOpenAiResponsesStream(params: {
  res: Response;
  openAiKey: string;
  messages: IncomingMessage[];
  modelId: string;
  style: ResponseStyle;
  mode: IntelligenceMode;
  webSearch: boolean;
  emitResearchProgress?: boolean;
}): Promise<void> {
  const {
    res,
    openAiKey,
    messages,
    modelId,
    style,
    mode,
    webSearch,
    emitResearchProgress,
  } = params;

  res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders?.();

  let clientDisconnected = false;
  const controller = new AbortController();
  let timedOut = false;
  res.on('close', () => {
    if (!res.writableEnded) {
      clientDisconnected = true;
      controller.abort();
    }
  });

  const effectiveSearch = webSearch || mode === 'research';
  const timeoutMs = mode === 'research' ? 75_000 : mode === 'think' ? 45_000 : effectiveSearch ? 25_000 : 30_000;
  const timeoutHandle = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, timeoutMs);

  const instructions = buildRemaxIdentityInstructions(style, mode, effectiveSearch);

  try {
    if (emitResearchProgress && !clientDisconnected) {
      sendSseEvent(res, 'status', {
        stage: 'planning',
        message: 'Planning research strategy and search queries…',
      });
    }

    const openAiInput =
      messages.length === 1
        ? messages[0].content
        : messages.map((msg) => ({
            role: msg.role,
            content: msg.content,
          }));

    const reasoningEffort =
      mode === 'research' ? 'high' : mode === 'think' ? 'medium' : 'low';

    const payload: Record<string, unknown> = {
      model: modelId,
      instructions,
      input: openAiInput,
      store: false,
      stream: true,
      reasoning: { effort: reasoningEffort },
      ...(effectiveSearch ? { tools: [{ type: 'web_search' }] } : {}),
    };

    const upstream = await fetch(OPENAI_RESPONSES_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${openAiKey}`,
      },
      body: JSON.stringify(payload),
      signal: controller.signal,
    });

    if (!upstream.ok) {
      let errMsg = `AI service returned HTTP ${upstream.status}`;
      try {
        const errJson = (await upstream.json()) as {
          error?: { message?: unknown };
        };
        if (typeof errJson?.error?.message === 'string' && errJson.error.message.trim()) {
          errMsg = errJson.error.message.trim();
        }
      } catch {
        // Keep generic message
      }
      const classified = classifyOpenAiError(upstream.status, errMsg, effectiveSearch);
      if (classified.code === 'RATE_LIMIT' || classified.code === 'SEARCH_UNAVAILABLE') {
        console.warn(`[REMAXai] OpenAI (${classified.code}):`, errMsg);
      } else {
        console.error(`[REMAXai] OpenAI error (${classified.code}):`, errMsg);
      }
      if (!clientDisconnected) {
        sendSseEvent(res, 'error', classified);
        res.end();
      }
      return;
    }

    if (!upstream.body) {
      throw new Error('Upstream response stream was empty.');
    }

    const reader = upstream.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';
    let fullText = '';
    let completedResponse: unknown = null;
    let sawErrorEvent = false;
    let announcedSearch = false;
    let announcedSynthesis = false;

    const processBlock = (block: string) => {
      const lines = block.split(/\r?\n/);
      let eventType = '';
      const dataLines: string[] = [];

      for (const line of lines) {
        if (line.startsWith('event:')) {
          eventType = line.slice(6).trim();
        } else if (line.startsWith('data:')) {
          dataLines.push(line.slice(5).trim());
        }
      }

      if (dataLines.length === 0) return;
      const rawData = dataLines.join('\n');
      if (rawData === '[DONE]') return;

      let parsed: Record<string, unknown>;
      try {
        parsed = JSON.parse(rawData) as Record<string, unknown>;
      } catch {
        return;
      }

      const type = typeof parsed.type === 'string' ? parsed.type : eventType;

      if (
        emitResearchProgress &&
        !announcedSearch &&
        (type.includes('web_search_call') || type.includes('searching'))
      ) {
        announcedSearch = true;
        sendSseEvent(res, 'status', {
          stage: 'searching',
          message: 'Searching verified web sources and comparing evidence…',
        });
      }

      if (type === 'response.output_text.delta' && typeof parsed.delta === 'string' && parsed.delta) {
        if (emitResearchProgress && !announcedSynthesis) {
          announcedSynthesis = true;
          sendSseEvent(res, 'status', {
            stage: 'synthesizing',
            message: 'Drafting structured research report with citations…',
          });
        }
        fullText += parsed.delta;
        sendSseEvent(res, 'delta', { text: parsed.delta });
      } else if (type === 'response.completed' && parsed.response) {
        completedResponse = parsed.response;
        const respObj = parsed.response as { output_text?: unknown };
        if (!fullText && typeof respObj.output_text === 'string' && respObj.output_text) {
          fullText = respObj.output_text;
          sendSseEvent(res, 'delta', { text: respObj.output_text });
        }
      } else if (type === 'response.failed' || type === 'error') {
        sawErrorEvent = true;
        const errObj =
          (parsed.response as { error?: { message?: unknown } } | undefined)?.error ??
          (parsed.error as { message?: unknown } | undefined);
        const msg =
          typeof errObj?.message === 'string'
            ? errObj.message
            : typeof parsed.message === 'string'
              ? parsed.message
              : 'Response stream reported an error.';
        const classified = classifyOpenAiError(undefined, msg, effectiveSearch);
        if (!clientDisconnected) {
          sendSseEvent(res, 'error', classified);
          res.end();
        }
      }
    };

    while (true) {
      const { done, value } = await reader.read();
      if (done || clientDisconnected || timedOut) break;
      buffer += decoder.decode(value, { stream: true });
      const parts = buffer.split(/\r?\n\r?\n/);
      buffer = parts.pop() ?? '';
      for (const part of parts) {
        if (part.trim()) processBlock(part);
        if (sawErrorEvent || clientDisconnected) break;
      }
      if (sawErrorEvent || clientDisconnected) break;
    }

    if (!sawErrorEvent && !clientDisconnected && !timedOut && buffer.trim()) {
      processBlock(buffer);
    }

    if (!sawErrorEvent && !clientDisconnected && !timedOut) {
      const sources = effectiveSearch
        ? extractOpenAiSourcesFromResponse(completedResponse, fullText)
        : [];
      const { searchStatus, searchMessage } = resolveSearchStatus(effectiveSearch, sources);
      sendSseEvent(res, 'done', {
        text: fullText,
        model: modelId,
        mode,
        sources,
        searchStatus,
        searchMessage,
      });
      res.end();
    }
  } catch (err) {
    if (clientDisconnected) return;
    const msg = timedOut
      ? mode === 'research'
        ? 'Deep research timed out. Try narrowing your research question.'
        : effectiveSearch
          ? 'Web search timed out.'
          : 'Request timed out.'
      : err instanceof Error
        ? err.message
        : String(err);
    const classified = classifyOpenAiError(undefined, msg, effectiveSearch);
    if (classified.code === 'RATE_LIMIT' || classified.code === 'SEARCH_UNAVAILABLE') {
      console.warn(`[REMAXai] OpenAI (${classified.code}):`, msg);
    } else {
      console.error(`[REMAXai] OpenAI error (${classified.code}):`, msg);
    }
    if (!clientDisconnected) {
      sendSseEvent(res, 'error', classified);
      res.end();
    }
  } finally {
    clearTimeout(timeoutHandle);
  }
}

async function startServer() {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);

  // Larger body parser scoped strictly to image editing uploads
  app.use('/api/images/edit', express.json({ limit: '10mb' }));
  app.use(express.json({ limit: '512kb' }));

  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });

  app.get('/api/health', (_req: Request, res: Response) => {
    const geminiKey = process.env.GEMINI_API_KEY?.trim();
    const geminiConfigured = Boolean(geminiKey && geminiKey !== 'MY_GEMINI_API_KEY');
    const openaiConfigured = Boolean(getOpenAiApiKey());

    res.json({
      ok: true,
      service: 'REMAXai',
      primaryProvider: openaiConfigured ? 'openai' : 'gemini',
      geminiConfigured,
      openaiConfigured,
      providers: {
        openai: openaiConfigured,
        gemini: geminiConfigured,
      },
      capabilities: {
        primaryProvider: openaiConfigured ? 'openai' : 'gemini',
        chat: openaiConfigured || geminiConfigured,
        quick: openaiConfigured || geminiConfigured,
        think: openaiConfigured || geminiConfigured,
        research: openaiConfigured,
        imageGeneration: openaiConfigured,
        imageEdit: openaiConfigured,
        voiceRealtime: openaiConfigured,
        geminiFallback: geminiConfigured,
      },
      modes: ALLOWED_MODES,
      models: ALL_ALLOWED_MODELS,
      limits: {
        chatPerMinute: FREE_FIRST_LIMITS.chat.maxRequests,
        researchPer5Min: FREE_FIRST_LIMITS.research.maxRequests,
        imagesPer10Min: FREE_FIRST_LIMITS.image.maxRequests,
        voicePer10Min: FREE_FIRST_LIMITS.voice.maxRequests,
      },
    });
  });

  app.post('/api/chat', async (req: Request, res: Response) => {
    if (!enforceRateLimit(req, res, 'chat')) return;

    const body = req.body as Record<string, unknown> | undefined;
    const messages = validateMessages(body?.messages);

    if (!messages) {
      res.status(400).json({
        code: 'INVALID_REQUEST',
        message: 'Please provide a valid non-empty conversation ending with a user message.',
        retryable: false,
      });
      return;
    }

    const mode = normalizeMode(body?.mode);
    const requestedStyle =
      typeof body?.style === 'string' && ALLOWED_STYLES.includes(body.style as ResponseStyle)
        ? (body.style as ResponseStyle)
        : 'balanced';
    const webSearch = Boolean(body?.webSearch) || mode === 'research';

    const requestedModel =
      typeof body?.model === 'string' && ALL_ALLOWED_MODELS.includes(body.model as AllowedModel)
        ? (body.model as AllowedModel)
        : undefined;

    const openAiKey = getOpenAiApiKey();
    const wantsOpenAi =
      requestedModel === undefined
        ? true
        : isOpenAiModel(requestedModel) || mode === 'research';

    if (wantsOpenAi) {
      if (!openAiKey) {
        // Explicit fallback to backup provider only for non-research chat if no OpenAI model was forced
        if (requestedModel === undefined && mode !== 'research' && getGeminiClient()) {
          // Fall through to backup path below
        } else {
          res.status(503).json({
            code: 'MISSING_API_KEY',
            message:
              'OPENAI_API_KEY is not configured on the server yet. Add your OpenAI API key in Settings > Secrets to enable full REMAXai intelligence, Deep Research, image generation, and voice.',
            retryable: false,
          });
          return;
        }
      } else {
        const modelId = resolveOpenAiModelForMode(mode, requestedModel);
        await runOpenAiResponsesStream({
          res,
          openAiKey,
          messages,
          modelId,
          style: requestedStyle,
          mode,
          webSearch,
          emitResearchProgress: mode === 'research',
        });
        return;
      }
    }

    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        code: 'MISSING_API_KEY',
        message:
          'No server AI key is configured yet. Add OPENAI_API_KEY (recommended) or GEMINI_API_KEY in Settings > Secrets.',
        retryable: false,
      });
      return;
    }

    const geminiModel: AllowedModel =
      requestedModel && !isOpenAiModel(requestedModel)
        ? requestedModel
        : mode === 'think'
          ? 'gemini-helium'
          : 'gemini-3.5-flash-lite';

    const systemInstruction = buildSystemInstruction(requestedStyle, webSearch);

    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders?.();

    let clientDisconnected = false;
    let activeController: AbortController | null = null;
    res.on('close', () => {
      if (!res.writableEnded) {
        clientDisconnected = true;
        activeController?.abort();
      }
    });

    const input =
      messages.length === 1
        ? messages[0].content
        : messages.map((msg) => ({
            type: msg.role === 'user' ? ('user_input' as const) : ('model_output' as const),
            content: [{ type: 'text' as const, text: msg.content }],
          }));

    const timeoutMs = webSearch ? 20000 : mode === 'think' ? 30000 : 25000;
    const maxAttempts = webSearch ? 1 : 2;
    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      let timeoutHandle: ReturnType<typeof setTimeout> | undefined;
      let timedOut = false;
      const controller = new AbortController();
      activeController = controller;

      try {
        const timeoutPromise = new Promise<never>((_, reject) => {
          timeoutHandle = setTimeout(() => {
            timedOut = true;
            controller.abort();
            reject(
              new Error(
                webSearch
                  ? 'Web search grounding timed out after 20 seconds'
                  : 'AI request timed out after 25 seconds'
              )
            );
          }, timeoutMs);
        });

        const createParams = {
          model: geminiModel,
          input,
          system_instruction: systemInstruction,
          ...(geminiModel === 'gemini-helium'
            ? { generation_config: { thinking_level: (webSearch ? 'minimal' : mode === 'think' ? 'medium' : 'low') as 'minimal' | 'low' | 'medium' } }
            : {}),
          ...(webSearch ? { tools: [{ type: 'google_search' as const }] } : {}),
          stream: true as const,
          store: false,
        };

        const stream = await Promise.race([
          ai.interactions.create(createParams, {
            maxRetries: webSearch ? 0 : 1,
            signal: controller.signal,
          }),
          timeoutPromise,
        ]);

        let fullText = '';
        let finalSteps: unknown = null;

        const consumeStream = (async () => {
          for await (const event of stream) {
            if (clientDisconnected || timedOut) break;
            if (event.event_type === 'step.delta' && event.delta?.type === 'text' && event.delta.text) {
              fullText += event.delta.text;
              sendSseEvent(res, 'delta', { text: event.delta.text });
            } else if (event.event_type === 'interaction.completed') {
              const interaction = event.interaction as {
                steps?: unknown;
                output_text?: string;
              } | undefined;
              if (interaction?.steps) finalSteps = interaction.steps;
              if (!fullText && interaction?.output_text) {
                fullText = interaction.output_text;
                sendSseEvent(res, 'delta', { text: interaction.output_text });
              }
            }
          }
        })();

        await Promise.race([consumeStream, timeoutPromise]);
        if (timeoutHandle) clearTimeout(timeoutHandle);

        if (!clientDisconnected && !timedOut) {
          const sources = webSearch ? extractSourcesFromSteps(finalSteps, fullText) : [];
          const { searchStatus, searchMessage } = resolveSearchStatus(webSearch, sources);

          sendSseEvent(res, 'done', {
            text: fullText,
            model: geminiModel,
            mode,
            sources,
            searchStatus,
            searchMessage,
          });
          res.end();
        }
        return;
      } catch (err) {
        if (timeoutHandle) clearTimeout(timeoutHandle);
        if (clientDisconnected) return;
        const classified = classifyGeminiError(err, webSearch);
        const shouldRetry =
          attempt < maxAttempts && !webSearch && classified.code === 'NETWORK_ERROR';
        if (shouldRetry && !clientDisconnected) {
          await sleep(450);
          continue;
        }
        const logMsg = err instanceof Error ? err.message : String(err);
        if (classified.code === 'RATE_LIMIT' || classified.code === 'SEARCH_UNAVAILABLE') {
          console.warn(`[REMAXai] /api/chat (${classified.code}):`, logMsg);
        } else {
          console.error(`[REMAXai] /api/chat error (${classified.code}):`, logMsg);
        }
        if (!clientDisconnected) {
          sendSseEvent(res, 'error', classified);
          res.end();
        }
        return;
      } finally {
        if (activeController === controller) {
          activeController = null;
        }
      }
    }
  });

  app.post('/api/research', async (req: Request, res: Response) => {
    if (!enforceRateLimit(req, res, 'research')) return;

    const body = req.body as Record<string, unknown> | undefined;
    const rawQuery = typeof body?.query === 'string' ? body.query.trim() : '';
    const messages = body?.messages ? validateMessages(body.messages) : null;
    const effectiveMessages: IncomingMessage[] | null =
      messages ?? (rawQuery && rawQuery.length <= MAX_MESSAGE_LENGTH ? [{ role: 'user', content: rawQuery }] : null);

    if (!effectiveMessages) {
      res.status(400).json({
        code: 'INVALID_REQUEST',
        message: 'Please enter a valid research question.',
        retryable: false,
      });
      return;
    }

    const openAiKey = getOpenAiApiKey();
    if (!openAiKey) {
      res.status(503).json({
        code: 'MISSING_API_KEY',
        message:
          'Deep Research requires OPENAI_API_KEY to be configured in Settings > Secrets.',
        retryable: false,
      });
      return;
    }

    const requestedStyle =
      typeof body?.style === 'string' && ALLOWED_STYLES.includes(body.style as ResponseStyle)
        ? (body.style as ResponseStyle)
        : 'detailed';

    await runOpenAiResponsesStream({
      res,
      openAiKey,
      messages: effectiveMessages,
      modelId: resolveOpenAiModelForMode('research'),
      style: requestedStyle,
      mode: 'research',
      webSearch: true,
      emitResearchProgress: true,
    });
  });

  app.post('/api/images/generate', async (req: Request, res: Response) => {
    if (!enforceRateLimit(req, res, 'image')) return;

    const body = req.body as Record<string, unknown> | undefined;
    const prompt = typeof body?.prompt === 'string' ? body.prompt.trim() : '';
    if (!prompt || prompt.length > MAX_IMAGE_PROMPT_LENGTH) {
      res.status(400).json({
        code: 'INVALID_REQUEST',
        message: 'Please provide an image description (1–2,000 characters).',
        retryable: false,
      });
      return;
    }

    const openAiKey = getOpenAiApiKey();
    if (!openAiKey) {
      res.status(503).json({
        code: 'MISSING_API_KEY',
        message:
          'Image generation requires OPENAI_API_KEY to be configured in Settings > Secrets. No placeholder image was created.',
        retryable: false,
      });
      return;
    }

    const size = validateImageSize(body?.size);
    const model = resolveOpenAiImageModel();
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 60_000);

    try {
      const upstream = await fetch(OPENAI_IMAGES_GEN_URL, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${openAiKey}`,
        },
        body: JSON.stringify({
          model,
          prompt,
          size,
          n: 1,
        }),
        signal: controller.signal,
      });

      const rawJson = (await upstream.json().catch(() => ({}))) as {
        data?: Array<{ b64_json?: string; url?: string }>;
        error?: { message?: string };
      };

      if (!upstream.ok) {
        const msg = rawJson?.error?.message || `Image generation returned HTTP ${upstream.status}`;
        const classified = classifyOpenAiError(upstream.status, msg, false);
        console.warn(`[REMAXai] /api/images/generate (${classified.code}):`, msg);
        res.status(classified.status).json(classified);
        return;
      }

      const item = rawJson.data?.[0];
      if (item?.b64_json && typeof item.b64_json === 'string') {
        res.json({
          dataUrl: `data:image/png;base64,${item.b64_json}`,
          mimeType: 'image/png',
          prompt,
          size,
        });
        return;
      }

      if (item?.url && typeof item.url === 'string' && /^https:\/\//.test(item.url)) {
        const imgResp = await fetch(item.url, { signal: controller.signal });
        if (!imgResp.ok) {
          throw new Error('Could not retrieve generated image.');
        }
        const buf = Buffer.from(await imgResp.arrayBuffer());
        const mime = imgResp.headers.get('content-type')?.split(';')[0] || 'image/png';
        res.json({
          dataUrl: `data:${mime};base64,${buf.toString('base64')}`,
          mimeType: mime,
          prompt,
          size,
        });
        return;
      }

      res.status(502).json({
        code: 'EMPTY_IMAGE',
        message: 'The image service did not return image data. Please try again.',
        retryable: true,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      const classified = classifyOpenAiError(undefined, msg, false);
      console.error(`[REMAXai] /api/images/generate (${classified.code}):`, msg);
      res.status(classified.status).json(classified);
    } finally {
      clearTimeout(timeout);
    }
  });

  app.post('/api/images/edit', async (req: Request, res: Response) => {
    if (!enforceRateLimit(req, res, 'image')) return;

    const body = req.body as Record<string, unknown> | undefined;
    const prompt = typeof body?.prompt === 'string' ? body.prompt.trim() : '';
    if (!prompt || prompt.length > MAX_IMAGE_PROMPT_LENGTH) {
      res.status(400).json({
        code: 'INVALID_REQUEST',
        message: 'Please describe how you want to edit the image (1–2,000 characters).',
        retryable: false,
      });
      return;
    }

    const parsedImage = parseAndValidateImageBase64(body?.imageDataUrl, body?.mimeType);
    if (!parsedImage) {
      res.status(400).json({
        code: 'INVALID_IMAGE',
        message: 'Please upload a valid PNG, JPEG, or WebP image under 6 MB.',
        retryable: false,
      });
      return;
    }

    const openAiKey = getOpenAiApiKey();
    if (!openAiKey) {
      res.status(503).json({
        code: 'MISSING_API_KEY',
        message:
          'Image editing requires OPENAI_API_KEY to be configured in Settings > Secrets. No placeholder image was created.',
        retryable: false,
      });
      return;
    }

    const size = validateImageSize(body?.size);
    const model = resolveOpenAiImageModel();
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 70_000);

    try {
      const form = new FormData();
      form.append('model', model);
      form.append('prompt', prompt);
      form.append('size', size);
      form.append(
        'image',
        new Blob([new Uint8Array(parsedImage.buffer)], { type: parsedImage.mimeType }),
        `source.${parsedImage.extension}`
      );

      const upstream = await fetch(OPENAI_IMAGES_EDIT_URL, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${openAiKey}`,
        },
        body: form,
        signal: controller.signal,
      });

      const rawJson = (await upstream.json().catch(() => ({}))) as {
        data?: Array<{ b64_json?: string; url?: string }>;
        error?: { message?: string };
      };

      if (!upstream.ok) {
        const msg = rawJson?.error?.message || `Image edit returned HTTP ${upstream.status}`;
        const classified = classifyOpenAiError(upstream.status, msg, false);
        console.warn(`[REMAXai] /api/images/edit (${classified.code}):`, msg);
        res.status(classified.status).json(classified);
        return;
      }

      const item = rawJson.data?.[0];
      if (item?.b64_json && typeof item.b64_json === 'string') {
        res.json({
          dataUrl: `data:image/png;base64,${item.b64_json}`,
          mimeType: 'image/png',
          prompt,
          size,
          edited: true,
        });
        return;
      }

      res.status(502).json({
        code: 'EMPTY_IMAGE',
        message: 'The image edit service did not return image data. Please try again.',
        retryable: true,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      const classified = classifyOpenAiError(undefined, msg, false);
      console.error(`[REMAXai] /api/images/edit (${classified.code}):`, msg);
      res.status(classified.status).json(classified);
    } finally {
      clearTimeout(timeout);
    }
  });

  app.post('/api/voice/session', async (req: Request, res: Response) => {
    if (!enforceRateLimit(req, res, 'voice')) return;

    const openAiKey = getOpenAiApiKey();
    if (!openAiKey) {
      res.status(503).json({
        code: 'MISSING_API_KEY',
        message:
          'Live voice conversation requires OPENAI_API_KEY to be configured in Settings > Secrets.',
        retryable: false,
      });
      return;
    }

    const body = req.body as Record<string, unknown> | undefined;
    const language: VoiceLanguage = body?.language === 'bn' ? 'bn' : 'en';
    const voice =
      typeof body?.voice === 'string' &&
      ['alloy', 'ash', 'ballad', 'coral', 'echo', 'sage', 'shimmer', 'verse'].includes(body.voice)
        ? body.voice
        : 'alloy';
    const model = resolveOpenAiRealtimeModel();
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 15_000);

    try {
      const upstream = await fetch(OPENAI_REALTIME_SECRETS_URL, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${openAiKey}`,
        },
        body: JSON.stringify({
          session: {
            type: 'realtime',
            model,
            instructions: buildVoiceInstructions(language),
            audio: {
              output: { voice },
            },
          },
        }),
        signal: controller.signal,
      });

      const rawJson = (await upstream.json().catch(() => ({}))) as {
        value?: string;
        expires_at?: number;
        client_secret?: { value?: string; expires_at?: number };
        error?: { message?: string };
      };

      if (!upstream.ok) {
        const msg = rawJson?.error?.message || `Voice session creation returned HTTP ${upstream.status}`;
        const classified = classifyOpenAiError(upstream.status, msg, false);
        console.warn(`[REMAXai] /api/voice/session (${classified.code}):`, msg);
        res.status(classified.status).json(classified);
        return;
      }

      const secretValue = rawJson.value || rawJson.client_secret?.value;
      const expiresAt = rawJson.expires_at || rawJson.client_secret?.expires_at || null;
      if (!secretValue) {
        res.status(502).json({
          code: 'VOICE_SESSION_ERROR',
          message: 'Voice session token was not returned by the server.',
          retryable: true,
        });
        return;
      }

      res.json({
        clientSecret: secretValue,
        expiresAt,
        model,
        language,
        voice,
        webrtcUrl: `https://api.openai.com/v1/realtime/calls`,
        websocketUrl: `wss://api.openai.com/v1/realtime?model=${encodeURIComponent(model)}`,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      const classified = classifyOpenAiError(undefined, msg, false);
      console.error(`[REMAXai] /api/voice/session (${classified.code}):`, msg);
      res.status(classified.status).json(classified);
    } finally {
      clearTimeout(timeout);
    }
  });

  app.get('/REMAXai-android-project.zip', (_req: Request, res: Response) => {
    const publicZip = path.join(__dirname, 'public', 'REMAXai-android-project.zip');
    const distZip = path.join(__dirname, 'dist', 'REMAXai-android-project.zip');
    const zipPath = fs.existsSync(publicZip) ? publicZip : distZip;
    if (!fs.existsSync(zipPath)) {
      res.status(404).send('Download archive not found.');
      return;
    }
    res.setHeader('Content-Type', 'application/zip');
    res.setHeader('Cache-Control', 'no-store');
    res.download(zipPath, 'REMAXai-android-project.zip');
  });

  app.use('/api', (_req: Request, res: Response) => {
    res.status(404).json({ code: 'NOT_FOUND', message: 'API endpoint not found.' });
  });

  const distPath = path.join(__dirname, 'dist');
  const hasDist = fs.existsSync(path.join(distPath, 'index.html'));
  const isProduction =
    process.env.NODE_ENV === 'production' ||
    (hasDist && process.env.NODE_ENV !== 'development');

  if (isProduction) {
    app.use(express.static(distPath));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`REMAXai server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start REMAXai server:', err);
  process.exit(1);
});
