import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { RemaxDatabase } from './server/db.ts';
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
  OFFICIAL_OWNER_GITHUB_LOGIN,
  SESSION_COOKIE_NAME,
  SESSION_TTL_MS,
  STATE_COOKIE_NAME,
  consumeOAuthState,
  createOAuthState,
  getRedirectUri,
  isAllowedRequestOrigin,
  isGitHubOAuthConfigured,
  parseCookies,
  renderOAuthCallbackHtml,
} from './server/oauthHelpers.ts';
import {
  ALLOWED_MODES,
  OPENAI_IMAGES_EDIT_URL,
  OPENAI_IMAGES_GEN_URL,
  OPENAI_MODELS,
  OPENAI_PRIMARY_MODEL,
  OPENAI_REALTIME_SECRETS_URL,
  OPENAI_RESPONSES_URL,
  buildOpenAiHeaders,
  buildRemaxIdentityInstructions,
  buildVoiceInstructions,
  classifyOpenAiError,
  extractOpenAiSourcesFromResponse,
  getOpenAiApiKey,
  isOpenAiModel,
  normalizeMode,
  parseAndValidateImageBase64,
  probeOpenAiAuth,
  resolveAllowedImageQuality,
  resolveOpenAiImageModel,
  resolveOpenAiModelForMode,
  resolveOpenAiRealtimeModel,
  sanitizeProviderMessage,
  supportsReasoningEffort,
  validateImageSize,
} from './server/openai.ts';
import { estimateUsageCostUsd, isValidPlanId, resolvePlanById } from './server/plans.ts';
import { FREE_FIRST_LIMITS, SlidingWindowRateLimiter } from './server/rateLimit.ts';
import type {
  AllowedModel,
  AuthUser,
  IntelligenceMode,
  PlanConfig,
  ResponseStyle,
  SubscriptionStatus,
  VoiceLanguage,
} from './src/types.ts';

const ALL_ALLOWED_MODELS: readonly AllowedModel[] = [...OPENAI_MODELS, ...ALLOWED_MODELS];

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env['PORT']) || 3000;
const MAX_MESSAGES = 40;
const MAX_MESSAGE_LENGTH = 16000;
const MAX_IMAGE_PROMPT_LENGTH = 2000;
const STARTED_AT = Date.now();

const BASE_COOKIE_OPTIONS = {
  httpOnly: true,
  secure: true,
  sameSite: 'none' as const,
  path: '/',
};

const STATE_COOKIE_BASE = {
  httpOnly: true,
  secure: true,
  sameSite: 'none' as const,
  path: '/auth/callback',
};

const rateLimiter = new SlidingWindowRateLimiter();
const db = new RemaxDatabase();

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

function getCurrentUser(req: Request): AuthUser | null {
  const cookies = parseCookies(req.headers.cookie);
  return db.getUserBySessionToken(cookies[SESSION_COOKIE_NAME]);
}

function getActivePlanForRequest(user: AuthUser | null): PlanConfig {
  const plans = db.listPlans();
  if (!user) return resolvePlanById(plans, 'FREE');
  return resolvePlanById(plans, user.planId);
}

function enforceRateLimit(
  req: Request,
  res: Response,
  bucket: 'chat' | 'research' | 'image' | 'voice',
  user: AuthUser | null
): boolean {
  // OWNER bypasses application-level rate/credit caps (real upstream limits still apply)
  if (user?.isOwner) {
    res.setHeader('X-RateLimit-Remaining', 'owner');
    return true;
  }
  const rule = FREE_FIRST_LIMITS[bucket];
  const result = rateLimiter.check(`${bucket}:${user?.id || getClientKey(req)}`, rule);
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

function enforceMonthlyPlanQuota(
  user: AuthUser | null,
  plan: PlanConfig,
  feature: 'chat' | 'research' | 'image' | 'voice',
  res: Response
): boolean {
  if (!user || user.isOwner) return true;
  if (feature === 'chat' && user.usage.chatsThisMonth >= plan.monthlyChatLimit) {
    res.status(429).json({
      code: 'PLAN_QUOTA_REACHED',
      message: `You reached your monthly ${plan.name} chat allowance (${plan.monthlyChatLimit}). Upgrade your plan for higher limits.`,
      retryable: false,
    });
    return false;
  }
  if (feature === 'research' && user.usage.researchThisMonth >= plan.monthlyResearchLimit) {
    res.status(429).json({
      code: 'PLAN_QUOTA_REACHED',
      message: `You reached your monthly ${plan.name} Deep Research allowance (${plan.monthlyResearchLimit}).`,
      retryable: false,
    });
    return false;
  }
  if (feature === 'image' && user.usage.imagesThisMonth >= plan.monthlyImageLimit) {
    res.status(429).json({
      code: 'PLAN_QUOTA_REACHED',
      message: `You reached your monthly ${plan.name} Image Studio allowance (${plan.monthlyImageLimit}).`,
      retryable: false,
    });
    return false;
  }
  return true;
}

function requireOriginForCookieMutation(req: Request, res: Response): boolean {
  if (!isAllowedRequestOrigin(req.headers.origin)) {
    res.status(403).json({
      code: 'FORBIDDEN_ORIGIN',
      message: 'Request origin is not authorized for this action.',
    });
    return false;
  }
  return true;
}

function requireOwner(req: Request, res: Response): AuthUser | null {
  const user = getCurrentUser(req);
  if (!user) {
    res.status(401).json({
      code: 'UNAUTHENTICATED',
      message: 'Sign in with GitHub to access OWNER tools.',
    });
    return null;
  }
  if (!user.isOwner) {
    res.status(403).json({
      code: 'FORBIDDEN_NOT_OWNER',
      message: 'Access restricted strictly to the verified REMAXai OWNER account.',
    });
    return null;
  }
  return user;
}

function validateMessages(raw: unknown): IncomingMessage[] | null {
  if (!Array.isArray(raw) || raw.length === 0 || raw.length > MAX_MESSAGES) {
    return null;
  }
  const result: IncomingMessage[] = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object') return null;
    const rec = item as Record<string, unknown>;
    if (rec['role'] !== 'user' && rec['role'] !== 'assistant') return null;
    if (typeof rec['content'] !== 'string') return null;
    const trimmed = rec['content'].trim();
    if (!trimmed || trimmed.length > MAX_MESSAGE_LENGTH) return null;
    result.push({ role: rec['role'], content: trimmed });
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
  user: AuthUser | null;
  messages: IncomingMessage[];
  modelId: string;
  style: ResponseStyle;
  mode: IntelligenceMode;
  webSearch: boolean;
  emitResearchProgress?: boolean;
}): Promise<void> {
  const { res, openAiKey, user, messages, modelId, style, mode, webSearch, emitResearchProgress } =
    params;

  const startedAt = Date.now();
  const feature = mode === 'research' ? 'research' : 'chat';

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
  const timeoutMs =
    mode === 'research' ? 75_000 : mode === 'think' ? 45_000 : effectiveSearch ? 25_000 : 30_000;
  const timeoutHandle = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, timeoutMs);

  const instructions = buildRemaxIdentityInstructions(style, mode, effectiveSearch);

  try {
    if (emitResearchProgress && !clientDisconnected) {
      sendSseEvent(res, 'status', {
        stage: 'planning',
        message: 'Breaking down question and planning verified searches…',
      });
    }

    const openAiInput =
      messages.length === 1
        ? messages[0].content
        : messages.map((msg) => ({ role: msg.role, content: msg.content }));

    const reasoningEffort = mode === 'research' ? 'high' : mode === 'think' ? 'medium' : 'low';

    const requestBody: Record<string, unknown> = {
      model: modelId,
      instructions,
      input: openAiInput,
      store: false,
      stream: true,
    };
    if (supportsReasoningEffort(modelId)) {
      requestBody['reasoning'] = { effort: reasoningEffort };
    }
    if (effectiveSearch) {
      requestBody['tools'] = [{ type: 'web_search' }];
    }

    const upstream = await fetch(OPENAI_RESPONSES_URL, {
      method: 'POST',
      headers: buildOpenAiHeaders(openAiKey),
      body: JSON.stringify(requestBody),
      signal: controller.signal,
    });

    if (!upstream.ok) {
      let errMsg = `AI service returned HTTP ${upstream.status}`;
      let errCode = `HTTP_${upstream.status}`;
      let errType: string | null = null;
      try {
        const errJson = (await upstream.json()) as {
          error?: { message?: unknown; code?: unknown; type?: unknown };
        };
        if (typeof errJson?.error?.message === 'string' && errJson.error.message.trim()) {
          errMsg = errJson.error.message.trim();
        }
        if (typeof errJson?.error?.code === 'string') errCode = errJson.error.code;
        if (typeof errJson?.error?.type === 'string') errType = errJson.error.type;
      } catch {
        // Keep generic message
      }
      console.warn('[REMAXai] OpenAI upstream error:', {
        status: upstream.status,
        code: errCode,
        type: errType,
        model: modelId,
        mode,
        message: sanitizeProviderMessage(errMsg),
      });
      const classified = classifyOpenAiError(upstream.status, errMsg, effectiveSearch);
      db.recordUsage({
        userId: user?.id ?? null,
        feature,
        mode,
        model: modelId,
        estimatedCostUsd: 0,
        status: 'error',
        latencyMs: Date.now() - startedAt,
        errorCode: classified.code,
      });
      if (!clientDisconnected) {
        sendSseEvent(res, 'error', classified);
        res.end();
      }
      return;
    }

    if (!upstream.body) throw new Error('Upstream response stream was empty.');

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
        if (line.startsWith('event:')) eventType = line.slice(6).trim();
        else if (line.startsWith('data:')) dataLines.push(line.slice(5).trim());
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

      const type = typeof parsed['type'] === 'string' ? (parsed['type'] as string) : eventType;

      if (
        emitResearchProgress &&
        !announcedSearch &&
        (type.includes('web_search_call') || type.includes('searching'))
      ) {
        announcedSearch = true;
        sendSseEvent(res, 'status', {
          stage: 'searching',
          message: 'Searching verified sources and comparing evidence…',
        });
      }

      if (
        type === 'response.output_text.delta' &&
        typeof parsed['delta'] === 'string' &&
        parsed['delta']
      ) {
        if (emitResearchProgress && !announcedSynthesis) {
          announcedSynthesis = true;
          sendSseEvent(res, 'status', {
            stage: 'synthesizing',
            message: 'Drafting structured research report with citations…',
          });
        }
        fullText += parsed['delta'];
        sendSseEvent(res, 'delta', { text: parsed['delta'] });
      } else if (type === 'response.completed' && parsed['response']) {
        completedResponse = parsed['response'];
        const respObj = parsed['response'] as { output_text?: unknown };
        if (!fullText && typeof respObj.output_text === 'string' && respObj.output_text) {
          fullText = respObj.output_text;
          sendSseEvent(res, 'delta', { text: respObj.output_text });
        }
      } else if (type === 'response.failed' || type === 'error') {
        sawErrorEvent = true;
        const errObj =
          (parsed['response'] as { error?: { message?: unknown } } | undefined)?.error ??
          (parsed['error'] as { message?: unknown } | undefined);
        const msg =
          typeof errObj?.message === 'string'
            ? errObj.message
            : typeof parsed['message'] === 'string'
              ? (parsed['message'] as string)
              : 'Response stream reported an error.';
        const classified = classifyOpenAiError(undefined, msg, effectiveSearch);
        db.recordUsage({
          userId: user?.id ?? null,
          feature,
          mode,
          model: modelId,
          estimatedCostUsd: 0,
          status: 'error',
          latencyMs: Date.now() - startedAt,
          errorCode: classified.code,
        });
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
      db.recordUsage({
        userId: user?.id ?? null,
        feature,
        mode,
        model: modelId,
        estimatedCostUsd: estimateUsageCostUsd({ feature, model: modelId }),
        status: 'ok',
        latencyMs: Date.now() - startedAt,
      });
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
    db.recordUsage({
      userId: user?.id ?? null,
      feature,
      mode,
      model: modelId,
      estimatedCostUsd: 0,
      status: 'error',
      latencyMs: Date.now() - startedAt,
      errorCode: classified.code,
    });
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

  // Larger JSON body limit scoped strictly to image editing uploads
  app.use('/api/images/edit', express.json({ limit: '16mb' }));
  app.use(express.json({ limit: '512kb' }));

  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });

  // ---------------------------------------------------------------------------
  // HEALTH & CAPABILITIES
  // ---------------------------------------------------------------------------
  app.get('/api/health', (_req: Request, res: Response) => {
    const geminiKey = process.env['GEMINI_API_KEY']?.trim();
    const geminiConfigured = Boolean(geminiKey && geminiKey !== 'MY_GEMINI_API_KEY');
    const openaiConfigured = Boolean(getOpenAiApiKey());
    const githubOAuthConfigured = isGitHubOAuthConfigured();

    res.json({
      ok: true,
      service: 'REMAXai',
      primaryProvider: openaiConfigured ? 'openai' : 'gemini',
      primaryModel: OPENAI_PRIMARY_MODEL,
      geminiConfigured,
      openaiConfigured,
      githubOAuthConfigured,
      officialOwnerLogin: OFFICIAL_OWNER_GITHUB_LOGIN,
      providers: {
        openai: openaiConfigured,
        gemini: geminiConfigured,
        githubOAuth: githubOAuthConfigured,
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
        githubOAuth: githubOAuthConfigured,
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

  // Safe, secret-free OpenAI authentication & gpt-4.1 access check
  app.get('/api/health/openai', async (req: Request, res: Response) => {
    const check = rateLimiter.check(`health-openai:${getClientKey(req)}`, {
      windowMs: 60_000,
      maxRequests: 12,
    });
    if (!check.allowed) {
      res.status(429).json({ ok: false, errorCode: 'RATE_LIMIT', message: 'Wait a moment before retrying.' });
      return;
    }
    const probe = await probeOpenAiAuth(OPENAI_PRIMARY_MODEL);
    res.setHeader('Cache-Control', 'no-store');
    res.status(probe.ok ? 200 : probe.configured ? 200 : 503).json(probe);
  });

  // ---------------------------------------------------------------------------
  // GITHUB OAUTH 2.0 (Pop-up Flow + Immutable Numeric ID OWNER Verification)
  // ---------------------------------------------------------------------------
  app.get('/api/auth/url', (_req: Request, res: Response) => {
    const clientId = process.env['GITHUB_CLIENT_ID']?.trim();
    if (!clientId || !isGitHubOAuthConfigured()) {
      res.status(503).json({
        code: 'OAUTH_NOT_CONFIGURED',
        message:
          'GitHub OAuth is not configured yet. Add GITHUB_CLIENT_ID and GITHUB_CLIENT_SECRET in Settings > Secrets.',
      });
      return;
    }

    const { state, nonce } = createOAuthState();
    res.cookie(STATE_COOKIE_NAME, nonce, {
      ...STATE_COOKIE_BASE,
      maxAge: 10 * 60 * 1000,
    });

    const params = new URLSearchParams({
      client_id: clientId,
      redirect_uri: getRedirectUri('/auth/callback'),
      scope: 'read:user',
      state,
    });
    res.json({ url: `https://github.com/login/oauth/authorize?${params.toString()}` });
  });

  app.get(['/auth/callback', '/auth/callback/'], async (req: Request, res: Response) => {
    const cookies = parseCookies(req.headers.cookie);
    const error = typeof req.query['error'] === 'string' ? req.query['error'] : undefined;
    const code = typeof req.query['code'] === 'string' ? req.query['code'] : undefined;
    const state = typeof req.query['state'] === 'string' ? req.query['state'] : undefined;
    const stateNonce = cookies[STATE_COOKIE_NAME];

    res.clearCookie(STATE_COOKIE_NAME, STATE_COOKIE_BASE);

    if (error || !code || !consumeOAuthState(state, stateNonce)) {
      res
        .status(400)
        .type('html')
        .send(renderOAuthCallbackHtml(false, error || 'Invalid or expired sign-in state'));
      return;
    }

    try {
      const tokenResp = await fetch('https://github.com/login/oauth/access_token', {
        method: 'POST',
        headers: {
          Accept: 'application/json',
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        body: new URLSearchParams({
          client_id: process.env['GITHUB_CLIENT_ID'] || '',
          client_secret: process.env['GITHUB_CLIENT_SECRET'] || '',
          code,
          redirect_uri: getRedirectUri('/auth/callback'),
        }),
      });

      const tokenData = (await tokenResp.json()) as { access_token?: string; error?: string };
      if (!tokenResp.ok || !tokenData.access_token) {
        throw new Error(tokenData.error || 'GitHub token exchange failed');
      }

      const ghUserResp = await fetch('https://api.github.com/user', {
        headers: {
          Accept: 'application/vnd.github+json',
          Authorization: `Bearer ${tokenData.access_token}`,
          'User-Agent': 'REMAXai-Server',
        },
      });
      if (!ghUserResp.ok) {
        throw new Error('Could not verify GitHub account profile');
      }

      const ghUser = (await ghUserResp.json()) as {
        id?: number;
        login?: string;
        name?: string | null;
        avatar_url?: string | null;
      };

      if (typeof ghUser.id !== 'number' || typeof ghUser.login !== 'string') {
        throw new Error('Incomplete GitHub identity returned');
      }

      const savedUser = db.upsertGithubUser({
        githubId: ghUser.id,
        githubLogin: ghUser.login,
        displayName: ghUser.name?.trim() || ghUser.login,
        avatarUrl: ghUser.avatar_url || null,
      });

      const sessionToken = db.createSession(savedUser.id);
      res.cookie(SESSION_COOKIE_NAME, sessionToken, {
        ...BASE_COOKIE_OPTIONS,
        maxAge: SESSION_TTL_MS,
      });

      db.recordAuditLog(
        savedUser,
        savedUser.isOwner ? 'owner_oauth_signin' : 'user_oauth_signin',
        savedUser.id,
        `Verified GitHub ID ${savedUser.githubId}`
      );

      res.type('html').send(renderOAuthCallbackHtml(true));
    } catch (err) {
      console.error('[REMAXai] OAuth callback error:', err);
      // Avoid 502/503/504 because preview reverse proxies intercept them with warmup HTML.
      res
        .status(500)
        .type('html')
        .send(renderOAuthCallbackHtml(false, 'GitHub sign-in could not be completed.'));
    }
  });

  app.get('/api/auth/me', (req: Request, res: Response) => {
    const user = getCurrentUser(req);
    res.json({
      authenticated: Boolean(user),
      user,
      githubOAuthConfigured: isGitHubOAuthConfigured(),
    });
  });

  app.post('/api/auth/logout', (req: Request, res: Response) => {
    if (!requireOriginForCookieMutation(req, res)) return;
    const cookies = parseCookies(req.headers.cookie);
    db.deleteSession(cookies[SESSION_COOKIE_NAME]);
    res.clearCookie(SESSION_COOKIE_NAME, BASE_COOKIE_OPTIONS);
    res.json({ ok: true });
  });

  // ---------------------------------------------------------------------------
  // PLANS & SUBSCRIPTIONS (Never activates paid plans without verified payment)
  // ---------------------------------------------------------------------------
  app.get('/api/plans', (_req: Request, res: Response) => {
    res.json({
      currency: 'BDT',
      paymentsActive: false,
      plans: db.listPlans(),
    });
  });

  app.post('/api/subscriptions/request', (req: Request, res: Response) => {
    if (!requireOriginForCookieMutation(req, res)) return;
    const user = getCurrentUser(req);
    if (!user) {
      res.status(401).json({
        code: 'UNAUTHENTICATED',
        message: 'Sign in with GitHub to request a subscription plan.',
      });
      return;
    }
    const body = req.body as Record<string, unknown> | undefined;
    const planId = body?.['planId'];
    if (!isValidPlanId(planId) || planId === 'FREE') {
      res.status(400).json({ code: 'INVALID_PLAN', message: 'Select a valid paid subscription tier.' });
      return;
    }
    if (user.isOwner) {
      res.json({
        ok: true,
        message: 'Your verified OWNER account already has every tier unlocked at no subscription charge.',
      });
      return;
    }
    const plan = resolvePlanById(db.listPlans(), planId);
    const payment = db.recordPendingPayment({
      userId: user.id,
      planId,
      amountBdt: plan.priceBdt,
      provider: 'manual_verification_pending',
      referenceCode:
        typeof body?.['referenceCode'] === 'string' ? body['referenceCode'].trim().slice(0, 64) : null,
    });
    res.status(202).json({
      ok: true,
      payment,
      message:
        'Plan request saved as pending. Paid plans are only activated after payment verification (automated gateways are not live yet).',
    });
  });

  // ---------------------------------------------------------------------------
  // AI CHAT & DEEP RESEARCH
  // ---------------------------------------------------------------------------
  app.post('/api/chat', async (req: Request, res: Response) => {
    const user = getCurrentUser(req);
    const plan = getActivePlanForRequest(user);
    if (!enforceRateLimit(req, res, 'chat', user)) return;
    if (!enforceMonthlyPlanQuota(user, plan, 'chat', res)) return;

    const body = req.body as Record<string, unknown> | undefined;
    const messages = validateMessages(body?.['messages']);
    if (!messages) {
      res.status(400).json({
        code: 'INVALID_REQUEST',
        message: 'Please provide a valid non-empty conversation ending with a user message.',
        retryable: false,
      });
      return;
    }

    const mode = normalizeMode(body?.['mode']);
    const requestedStyle =
      typeof body?.['style'] === 'string' && ALLOWED_STYLES.includes(body['style'] as ResponseStyle)
        ? (body['style'] as ResponseStyle)
        : 'balanced';
    const webSearch = Boolean(body?.['webSearch']) || mode === 'research';
    const requestedModel =
      typeof body?.['model'] === 'string' && ALL_ALLOWED_MODELS.includes(body['model'] as AllowedModel)
        ? (body['model'] as AllowedModel)
        : undefined;

    const openAiKey = getOpenAiApiKey();
    const wantsOpenAi =
      requestedModel === undefined ? true : isOpenAiModel(requestedModel) || mode === 'research';

    if (wantsOpenAi) {
      if (!openAiKey) {
        if (requestedModel === undefined && mode !== 'research' && getGeminiClient()) {
          // Graceful backup fallback below
        } else {
          res.status(503).json({
            code: 'MISSING_API_KEY',
            message:
              'OPENAI_API_KEY is not configured on the server yet. Add your OpenAI API key in Settings > Secrets to enable full REMAXai intelligence, Deep Research, Image Studio, and voice.',
            retryable: false,
          });
          return;
        }
      } else {
        const modelId = resolveOpenAiModelForMode(mode, requestedModel, plan);
        await runOpenAiResponsesStream({
          res,
          openAiKey,
          user,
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

    const startedAt = Date.now();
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
            ? {
                generation_config: {
                  thinking_level: (webSearch ? 'minimal' : mode === 'think' ? 'medium' : 'low') as
                    | 'minimal'
                    | 'low'
                    | 'medium',
                },
              }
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
              const interaction = event.interaction as
                | { steps?: unknown; output_text?: string }
                | undefined;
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
          db.recordUsage({
            userId: user?.id ?? null,
            feature: 'chat',
            mode,
            model: geminiModel,
            estimatedCostUsd: estimateUsageCostUsd({ feature: 'chat', model: geminiModel }),
            status: 'ok',
            latencyMs: Date.now() - startedAt,
          });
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
        if (attempt < maxAttempts && !webSearch && classified.code === 'NETWORK_ERROR') {
          await sleep(450);
          continue;
        }
        db.recordUsage({
          userId: user?.id ?? null,
          feature: 'chat',
          mode,
          model: geminiModel,
          estimatedCostUsd: 0,
          status: 'error',
          latencyMs: Date.now() - startedAt,
          errorCode: classified.code,
        });
        if (!clientDisconnected) {
          sendSseEvent(res, 'error', classified);
          res.end();
        }
        return;
      } finally {
        if (activeController === controller) activeController = null;
      }
    }
  });

  app.post('/api/research', async (req: Request, res: Response) => {
    const user = getCurrentUser(req);
    const plan = getActivePlanForRequest(user);
    if (!enforceRateLimit(req, res, 'research', user)) return;
    if (!enforceMonthlyPlanQuota(user, plan, 'research', res)) return;

    const body = req.body as Record<string, unknown> | undefined;
    const rawQuery = typeof body?.['query'] === 'string' ? body['query'].trim() : '';
    const messages = body?.['messages'] ? validateMessages(body['messages']) : null;
    const effectiveMessages: IncomingMessage[] | null =
      messages ??
      (rawQuery && rawQuery.length <= MAX_MESSAGE_LENGTH ? [{ role: 'user', content: rawQuery }] : null);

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
        message: 'Deep Research requires a valid OPENAI_API_KEY configured in Settings > Secrets.',
        retryable: false,
      });
      return;
    }

    const requestedStyle =
      typeof body?.['style'] === 'string' && ALLOWED_STYLES.includes(body['style'] as ResponseStyle)
        ? (body['style'] as ResponseStyle)
        : 'detailed';

    await runOpenAiResponsesStream({
      res,
      openAiKey,
      user,
      messages: effectiveMessages,
      modelId: resolveOpenAiModelForMode('research', undefined, plan),
      style: requestedStyle,
      mode: 'research',
      webSearch: true,
      emitResearchProgress: true,
    });
  });

  // ---------------------------------------------------------------------------
  // IMAGE STUDIO (Generate, Edit, Prompt Enhancer, Persistent History & Files)
  // ---------------------------------------------------------------------------
  app.get('/api/images/history', (req: Request, res: Response) => {
    const user = getCurrentUser(req);
    res.json({
      items: db.listImageHistory(user?.id ?? null, 30),
    });
  });

  app.get('/api/images/file/:id', (req: Request, res: Response) => {
    const imageId = String(req.params['id'] || '');
    const user = getCurrentUser(req);
    const found = db.getImageFileForServing(imageId, user);
    if (!found) {
      res.status(404).json({ code: 'NOT_FOUND', message: 'Image not found.' });
      return;
    }
    res.setHeader('Content-Type', found.mimeType);
    res.setHeader('Cache-Control', 'private, max-age=86400');
    res.sendFile(found.filePath);
  });

  app.post('/api/images/enhance', async (req: Request, res: Response) => {
    const user = getCurrentUser(req);
    if (!enforceRateLimit(req, res, 'image', user)) return;

    const body = req.body as Record<string, unknown> | undefined;
    const prompt = typeof body?.['prompt'] === 'string' ? body['prompt'].trim() : '';
    if (!prompt || prompt.length > 1000) {
      res.status(400).json({
        code: 'INVALID_REQUEST',
        message: 'Enter a prompt (1–1,000 characters) to enhance.',
      });
      return;
    }

    const openAiKey = getOpenAiApiKey();
    if (!openAiKey) {
      res.status(503).json({
        code: 'MISSING_API_KEY',
        message: 'Prompt enhancer requires a valid OPENAI_API_KEY in Settings > Secrets.',
      });
      return;
    }

    const startedAt = Date.now();
    try {
      const upstream = await fetch(OPENAI_RESPONSES_URL, {
        method: 'POST',
        headers: buildOpenAiHeaders(openAiKey),
        body: JSON.stringify({
          model: resolveOpenAiModelForMode('quick'),
          store: false,
          instructions:
            'Rewrite the user image idea into one crisp, vivid, production-quality image generation prompt (lighting, composition, lens/medium, textures, atmosphere). Keep under 120 words. Return only the enhanced prompt text with no quotes or preamble.',
          input: prompt,
        }),
      });
      const json = (await upstream.json().catch(() => ({}))) as {
        output_text?: string;
        output?: Array<{ content?: Array<{ text?: string }> }>;
        error?: { message?: string };
      };
      if (!upstream.ok) {
        const classified = classifyOpenAiError(
          upstream.status,
          json?.error?.message || `HTTP ${upstream.status}`,
          false
        );
        db.recordUsage({
          userId: user?.id ?? null,
          feature: 'prompt_enhance',
          model: resolveOpenAiModelForMode('quick'),
          estimatedCostUsd: 0,
          status: 'error',
          latencyMs: Date.now() - startedAt,
          errorCode: classified.code,
        });
        res.status(classified.status).json(classified);
        return;
      }

      const enhanced =
        json.output_text?.trim() ||
        json.output?.[0]?.content?.[0]?.text?.trim() ||
        '';
      if (!enhanced) {
        res.status(502).json({ code: 'EMPTY_ENHANCEMENT', message: 'Could not enhance prompt.' });
        return;
      }

      db.recordUsage({
        userId: user?.id ?? null,
        feature: 'prompt_enhance',
        model: resolveOpenAiModelForMode('quick'),
        estimatedCostUsd: estimateUsageCostUsd({
          feature: 'prompt_enhance',
          model: resolveOpenAiModelForMode('quick'),
        }),
        status: 'ok',
        latencyMs: Date.now() - startedAt,
      });

      res.json({ enhancedPrompt: enhanced });
    } catch (err) {
      const classified = classifyOpenAiError(
        undefined,
        err instanceof Error ? err.message : String(err),
        false
      );
      res.status(classified.status).json(classified);
    }
  });

  app.post('/api/images/generate', async (req: Request, res: Response) => {
    const user = getCurrentUser(req);
    const plan = getActivePlanForRequest(user);
    if (!enforceRateLimit(req, res, 'image', user)) return;
    if (!enforceMonthlyPlanQuota(user, plan, 'image', res)) return;

    const body = req.body as Record<string, unknown> | undefined;
    const prompt = typeof body?.['prompt'] === 'string' ? body['prompt'].trim() : '';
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
          'Image generation requires a valid OPENAI_API_KEY in Settings > Secrets. No placeholder image was created.',
        retryable: false,
      });
      return;
    }

    const startedAt = Date.now();
    const size = validateImageSize(body?.['size'], plan.allowedImageSizes);
    const quality = resolveAllowedImageQuality(body?.['quality'], plan);
    const model = resolveOpenAiImageModel();
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 65_000);

    try {
      const upstream = await fetch(OPENAI_IMAGES_GEN_URL, {
        method: 'POST',
        headers: buildOpenAiHeaders(openAiKey),
        body: JSON.stringify({ model, prompt, size, quality, n: 1 }),
        signal: controller.signal,
      });

      const rawJson = (await upstream.json().catch(() => ({}))) as {
        data?: Array<{ b64_json?: string; url?: string }>;
        error?: { message?: string };
      };

      if (!upstream.ok) {
        const msg = rawJson?.error?.message || `Image generation returned HTTP ${upstream.status}`;
        const classified = classifyOpenAiError(upstream.status, msg, false);
        db.recordUsage({
          userId: user?.id ?? null,
          feature: 'image_generate',
          model,
          estimatedCostUsd: 0,
          status: 'error',
          latencyMs: Date.now() - startedAt,
          errorCode: classified.code,
        });
        res.status(classified.status).json(classified);
        return;
      }

      const item = rawJson.data?.[0];
      let imageBuffer: Buffer | null = null;
      let mimeType = 'image/png';

      if (item?.b64_json && typeof item.b64_json === 'string') {
        imageBuffer = Buffer.from(item.b64_json, 'base64');
      } else if (item?.url && typeof item.url === 'string' && /^https:\/\//.test(item.url)) {
        const imgResp = await fetch(item.url, { signal: controller.signal });
        if (!imgResp.ok) throw new Error('Could not retrieve generated image.');
        mimeType = imgResp.headers.get('content-type')?.split(';')[0] || 'image/png';
        imageBuffer = Buffer.from(await imgResp.arrayBuffer());
      }

      if (!imageBuffer || imageBuffer.length === 0) {
        res.status(502).json({
          code: 'EMPTY_IMAGE',
          message: 'The image service did not return image data. Please try again.',
          retryable: true,
        });
        return;
      }

      const saved = db.saveGeneratedImage({
        userId: user?.id ?? null,
        prompt,
        size,
        quality,
        model,
        edited: false,
        mimeType,
        buffer: imageBuffer,
      });

      db.recordUsage({
        userId: user?.id ?? null,
        feature: 'image_generate',
        model,
        estimatedCostUsd: estimateUsageCostUsd({
          feature: 'image_generate',
          model,
          imageQuality: quality,
        }),
        status: 'ok',
        latencyMs: Date.now() - startedAt,
      });

      res.json({
        dataUrl: `data:${mimeType};base64,${imageBuffer.toString('base64')}`,
        imageUrl: saved.imageUrl,
        historyId: saved.id,
        mimeType,
        prompt,
        size,
        quality,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      const classified = classifyOpenAiError(undefined, msg, false);
      db.recordUsage({
        userId: user?.id ?? null,
        feature: 'image_generate',
        model,
        estimatedCostUsd: 0,
        status: 'error',
        latencyMs: Date.now() - startedAt,
        errorCode: classified.code,
      });
      res.status(classified.status).json(classified);
    } finally {
      clearTimeout(timeout);
    }
  });

  app.post('/api/images/edit', async (req: Request, res: Response) => {
    const user = getCurrentUser(req);
    const plan = getActivePlanForRequest(user);
    if (!enforceRateLimit(req, res, 'image', user)) return;
    if (!enforceMonthlyPlanQuota(user, plan, 'image', res)) return;

    const body = req.body as Record<string, unknown> | undefined;
    const prompt = typeof body?.['prompt'] === 'string' ? body['prompt'].trim() : '';
    if (!prompt || prompt.length > MAX_IMAGE_PROMPT_LENGTH) {
      res.status(400).json({
        code: 'INVALID_REQUEST',
        message: 'Please describe how you want to edit the image (1–2,000 characters).',
        retryable: false,
      });
      return;
    }

    const maxBytes = Math.min(plan.maxUploadMb, 10) * 1024 * 1024;
    const parsedImage = parseAndValidateImageBase64(body?.['imageDataUrl'], body?.['mimeType'], maxBytes);
    if (!parsedImage) {
      res.status(400).json({
        code: 'INVALID_IMAGE',
        message: `Please upload a valid PNG, JPEG, or WebP image under ${Math.min(plan.maxUploadMb, 10)} MB.`,
        retryable: false,
      });
      return;
    }

    const openAiKey = getOpenAiApiKey();
    if (!openAiKey) {
      res.status(503).json({
        code: 'MISSING_API_KEY',
        message:
          'Image editing requires a valid OPENAI_API_KEY in Settings > Secrets. No placeholder image was created.',
        retryable: false,
      });
      return;
    }

    const startedAt = Date.now();
    const size = validateImageSize(body?.['size'], plan.allowedImageSizes);
    const quality = resolveAllowedImageQuality(body?.['quality'], plan);
    const model = resolveOpenAiImageModel();
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 70_000);

    try {
      const form = new FormData();
      form.append('model', model);
      form.append('prompt', prompt);
      form.append('size', size);
      form.append('quality', quality);
      form.append(
        'image',
        new Blob([new Uint8Array(parsedImage.buffer)], { type: parsedImage.mimeType }),
        `source.${parsedImage.extension}`
      );

      const upstream = await fetch(OPENAI_IMAGES_EDIT_URL, {
        method: 'POST',
        headers: buildOpenAiHeaders(openAiKey, false),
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
        db.recordUsage({
          userId: user?.id ?? null,
          feature: 'image_edit',
          model,
          estimatedCostUsd: 0,
          status: 'error',
          latencyMs: Date.now() - startedAt,
          errorCode: classified.code,
        });
        res.status(classified.status).json(classified);
        return;
      }

      const item = rawJson.data?.[0];
      if (!item?.b64_json || typeof item.b64_json !== 'string') {
        res.status(502).json({
          code: 'EMPTY_IMAGE',
          message: 'The image edit service did not return image data. Please try again.',
          retryable: true,
        });
        return;
      }

      const imageBuffer = Buffer.from(item.b64_json, 'base64');
      const saved = db.saveGeneratedImage({
        userId: user?.id ?? null,
        prompt,
        size,
        quality,
        model,
        edited: true,
        mimeType: 'image/png',
        buffer: imageBuffer,
      });

      db.recordUsage({
        userId: user?.id ?? null,
        feature: 'image_edit',
        model,
        estimatedCostUsd: estimateUsageCostUsd({
          feature: 'image_edit',
          model,
          imageQuality: quality,
        }),
        status: 'ok',
        latencyMs: Date.now() - startedAt,
      });

      res.json({
        dataUrl: `data:image/png;base64,${item.b64_json}`,
        imageUrl: saved.imageUrl,
        historyId: saved.id,
        mimeType: 'image/png',
        prompt,
        size,
        quality,
        edited: true,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      const classified = classifyOpenAiError(undefined, msg, false);
      db.recordUsage({
        userId: user?.id ?? null,
        feature: 'image_edit',
        model,
        estimatedCostUsd: 0,
        status: 'error',
        latencyMs: Date.now() - startedAt,
        errorCode: classified.code,
      });
      res.status(classified.status).json(classified);
    } finally {
      clearTimeout(timeout);
    }
  });

  // ---------------------------------------------------------------------------
  // REALTIME VOICE SESSION (Ephemeral Client Secret — Key Never Exposed)
  // ---------------------------------------------------------------------------
  app.post('/api/voice/session', async (req: Request, res: Response) => {
    const user = getCurrentUser(req);
    if (!enforceRateLimit(req, res, 'voice', user)) return;

    const openAiKey = getOpenAiApiKey();
    if (!openAiKey) {
      res.status(503).json({
        code: 'MISSING_API_KEY',
        message: 'Live voice conversation requires a valid OPENAI_API_KEY in Settings > Secrets.',
        retryable: false,
      });
      return;
    }

    const startedAt = Date.now();
    const body = req.body as Record<string, unknown> | undefined;
    const language: VoiceLanguage = body?.['language'] === 'bn' ? 'bn' : 'en';
    const rawVoice = body?.['voice'];
    const voice =
      typeof rawVoice === 'string' &&
      ['alloy', 'ash', 'ballad', 'coral', 'echo', 'sage', 'shimmer', 'verse'].includes(rawVoice)
        ? rawVoice
        : 'alloy';
    const model = resolveOpenAiRealtimeModel();
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 15_000);

    try {
      const upstream = await fetch(OPENAI_REALTIME_SECRETS_URL, {
        method: 'POST',
        headers: buildOpenAiHeaders(openAiKey),
        body: JSON.stringify({
          session: {
            type: 'realtime',
            model,
            instructions: buildVoiceInstructions(language),
            audio: { output: { voice } },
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
        const msg =
          rawJson?.error?.message || `Voice session creation returned HTTP ${upstream.status}`;
        const classified = classifyOpenAiError(upstream.status, msg, false);
        db.recordUsage({
          userId: user?.id ?? null,
          feature: 'voice',
          model,
          estimatedCostUsd: 0,
          status: 'error',
          latencyMs: Date.now() - startedAt,
          errorCode: classified.code,
        });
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

      db.recordUsage({
        userId: user?.id ?? null,
        feature: 'voice',
        model,
        estimatedCostUsd: estimateUsageCostUsd({ feature: 'voice', model }),
        status: 'ok',
        latencyMs: Date.now() - startedAt,
      });

      res.json({
        clientSecret: secretValue,
        expiresAt,
        model,
        language,
        voice,
        webrtcUrl: 'https://api.openai.com/v1/realtime/calls',
        websocketUrl: `wss://api.openai.com/v1/realtime?model=${encodeURIComponent(model)}`,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      const classified = classifyOpenAiError(undefined, msg, false);
      db.recordUsage({
        userId: user?.id ?? null,
        feature: 'voice',
        model,
        estimatedCostUsd: 0,
        status: 'error',
        latencyMs: Date.now() - startedAt,
        errorCode: classified.code,
      });
      res.status(classified.status).json(classified);
    } finally {
      clearTimeout(timeout);
    }
  });

  // ---------------------------------------------------------------------------
  // OWNER-ONLY ADMIN DASHBOARD API (Strict Server-Side Verification)
  // ---------------------------------------------------------------------------
  app.get('/api/admin/overview', (req: Request, res: Response) => {
    const owner = requireOwner(req, res);
    if (!owner) return;

    const geminiKey = process.env['GEMINI_API_KEY']?.trim();
    const overview = db.getAdminOverview({
      openaiConfigured: Boolean(getOpenAiApiKey()),
      geminiConfigured: Boolean(geminiKey && geminiKey !== 'MY_GEMINI_API_KEY'),
      githubOAuthConfigured: isGitHubOAuthConfigured(),
      databaseEngine: 'SQLite (node:sqlite)',
      uptimeSec: Math.round((Date.now() - STARTED_AT) / 1000),
      nodeVersion: process.version,
    });
    res.json(overview);
  });

  app.post('/api/admin/subscriptions/grant', (req: Request, res: Response) => {
    if (!requireOriginForCookieMutation(req, res)) return;
    const owner = requireOwner(req, res);
    if (!owner) return;

    const body = req.body as Record<string, unknown> | undefined;
    const targetUserId = typeof body?.['targetUserId'] === 'string' ? body['targetUserId'] : '';
    const planId = body?.['planId'];
    const rawStatus = body?.['status'];
    const status: SubscriptionStatus =
      rawStatus === 'revoked' || rawStatus === 'expired' || rawStatus === 'pending'
        ? rawStatus
        : 'active';
    const durationDays =
      typeof body?.['durationDays'] === 'number' && Number.isFinite(body['durationDays'])
        ? body['durationDays']
        : 30;

    if (!targetUserId || !isValidPlanId(planId)) {
      res.status(400).json({ code: 'INVALID_REQUEST', message: 'Valid target user and plan are required.' });
      return;
    }

    try {
      const updated = db.grantOrRevokeSubscription({
        actor: owner,
        targetUserId,
        planId,
        status,
        durationDays,
      });
      if (!updated) {
        res.status(404).json({ code: 'USER_NOT_FOUND', message: 'Target user not found.' });
        return;
      }
      res.json({ ok: true, user: updated });
    } catch (err) {
      res.status(400).json({
        code: 'ACTION_REJECTED',
        message: err instanceof Error ? err.message : 'Unable to update subscription.',
      });
    }
  });

  app.patch('/api/admin/plans/:planId', (req: Request, res: Response) => {
    if (!requireOriginForCookieMutation(req, res)) return;
    const owner = requireOwner(req, res);
    if (!owner) return;

    const planId = req.params['planId'];
    if (!isValidPlanId(planId)) {
      res.status(400).json({ code: 'INVALID_PLAN', message: 'Invalid subscription plan ID.' });
      return;
    }

    const body = (req.body || {}) as Partial<PlanConfig>;
    const updated = db.updatePlanConfig(owner, planId, {
      priceBdt: body.priceBdt,
      monthlyChatLimit: body.monthlyChatLimit,
      monthlyResearchLimit: body.monthlyResearchLimit,
      monthlyImageLimit: body.monthlyImageLimit,
      monthlyVoiceMinutes: body.monthlyVoiceMinutes,
      imageQuality: body.imageQuality,
      quickModel: body.quickModel,
      thinkModel: body.thinkModel,
      researchModel: body.researchModel,
      active: body.active,
    });
    if (!updated) {
      res.status(404).json({ code: 'PLAN_NOT_FOUND', message: 'Plan not found.' });
      return;
    }
    res.json({ ok: true, plan: updated });
  });

  // ---------------------------------------------------------------------------
  // DOWNLOADABLE NATIVE ANDROID + CI SOURCE ARCHIVE
  // ---------------------------------------------------------------------------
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
    process.env['NODE_ENV'] === 'production' ||
    (hasDist && process.env['NODE_ENV'] !== 'development');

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
