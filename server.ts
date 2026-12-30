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
import type { AllowedModel, ResponseStyle } from './src/types.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const MAX_MESSAGES = 40;
const MAX_MESSAGE_LENGTH = 12000;

interface IncomingMessage {
  role: 'user' | 'assistant';
  content: string;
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

async function startServer() {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '512kb' }));

  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });

  app.get('/api/health', (_req: Request, res: Response) => {
    const apiKey = process.env.GEMINI_API_KEY?.trim();
    const configured = Boolean(apiKey && apiKey !== 'MY_GEMINI_API_KEY');
    res.json({
      ok: true,
      service: 'REMAXai',
      geminiConfigured: configured,
      models: ALLOWED_MODELS,
    });
  });

  app.post('/api/chat', async (req: Request, res: Response) => {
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

    const requestedModel =
      typeof body?.model === 'string' && ALLOWED_MODELS.includes(body.model as AllowedModel)
        ? (body.model as AllowedModel)
        : 'gemini-3.5-flash-lite';

    const requestedStyle =
      typeof body?.style === 'string' && ALLOWED_STYLES.includes(body.style as ResponseStyle)
        ? (body.style as ResponseStyle)
        : 'balanced';

    const webSearch = Boolean(body?.webSearch);

    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        code: 'MISSING_API_KEY',
        message:
          'GEMINI_API_KEY is not configured on the server yet. Add your Gemini API key in Settings > Secrets to enable live AI responses.',
        retryable: false,
      });
      return;
    }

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

    const systemInstruction = buildSystemInstruction(requestedStyle, webSearch);
    const input =
      messages.length === 1
        ? messages[0].content
        : messages.map((msg) => ({
            type: msg.role === 'user' ? ('user_input' as const) : ('model_output' as const),
            content: [{ type: 'text' as const, text: msg.content }],
          }));

    const timeoutMs = webSearch ? 20000 : 25000;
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
          model: requestedModel,
          input,
          system_instruction: systemInstruction,
          ...(requestedModel === 'gemini-helium'
            ? { generation_config: { thinking_level: (webSearch ? 'minimal' : 'low') as 'minimal' | 'low' } }
            : {}),
          ...(webSearch ? { tools: [{ type: 'google_search' as const }] } : {}),
          stream: true as const,
          store: false,
        };

        const requestOptions = {
          maxRetries: webSearch ? 0 : 1,
          signal: controller.signal,
        };

        const stream = await Promise.race([
          ai.interactions.create(createParams, requestOptions),
          timeoutPromise,
        ]);

        let fullText = '';
        let finalSteps: unknown = null;

        const consumeStream = (async () => {
          for await (const event of stream) {
            if (clientDisconnected || timedOut) {
              break;
            }
            if (event.event_type === 'step.delta' && event.delta?.type === 'text' && event.delta.text) {
              fullText += event.delta.text;
              sendSseEvent(res, 'delta', { text: event.delta.text });
            } else if (event.event_type === 'interaction.completed') {
              const interaction = event.interaction as {
                steps?: unknown;
                output_text?: string;
              } | undefined;
              if (interaction?.steps) {
                finalSteps = interaction.steps;
              }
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
            model: requestedModel,
            sources,
            searchStatus,
            searchMessage,
          });
          res.end();
        }
        return;
      } catch (err) {
        if (timeoutHandle) clearTimeout(timeoutHandle);
        if (clientDisconnected) {
          return;
        }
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
