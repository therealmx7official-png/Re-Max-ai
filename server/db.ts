import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import type {
  AdminOverview,
  AdminUserRecord,
  AuditLogEntry,
  AuthUser,
  ImageHistoryItem,
  PaymentRecord,
  PlanConfig,
  PlanId,
  SubscriptionStatus,
  UsageSummary,
} from '../src/types.ts';
import { DEFAULT_PLANS, getEffectivePlanId, isValidPlanId } from './plans.ts';
import { SESSION_TTL_MS, isAuthorizedOwnerByGithubId, sha256Hex } from './oauthHelpers.ts';

export class RemaxDatabase {
  private readonly db: DatabaseSync;
  private readonly imageDir: string;
  private readonly dbPath: string;

  constructor(options?: { dbPath?: string; imageDir?: string }) {
    this.dbPath = options?.dbPath || process.env['REMAXAI_DB_PATH'] || path.resolve('data', 'remaxai.sqlite');
    this.imageDir =
      options?.imageDir || process.env['REMAXAI_IMAGE_DIR'] || path.resolve('data', 'generated_images');

    if (this.dbPath !== ':memory:') {
      fs.mkdirSync(path.dirname(this.dbPath), { recursive: true });
    }
    fs.mkdirSync(this.imageDir, { recursive: true });

    this.db = new DatabaseSync(this.dbPath);
    this.db.exec('PRAGMA foreign_keys = ON;');
    if (this.dbPath !== ':memory:') {
      this.db.exec('PRAGMA journal_mode = WAL;');
    }
    this.migrate();
    this.seedDefaultPlans();
  }

  private migrate(): void {
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS schema_migrations (
        version INTEGER PRIMARY KEY,
        applied_at INTEGER NOT NULL
      );
    `);

    const applied = new Set<number>(
      (this.db.prepare('SELECT version FROM schema_migrations').all() as Array<{ version: number }>).map(
        (r) => r.version
      )
    );

    if (!applied.has(1)) {
      this.db.exec(`
        CREATE TABLE IF NOT EXISTS users (
          id TEXT PRIMARY KEY,
          github_id INTEGER UNIQUE NOT NULL,
          github_login TEXT NOT NULL,
          display_name TEXT NOT NULL,
          avatar_url TEXT,
          is_owner INTEGER NOT NULL DEFAULT 0,
          created_at INTEGER NOT NULL,
          last_seen_at INTEGER NOT NULL
        );

        CREATE TABLE IF NOT EXISTS sessions (
          token_hash TEXT PRIMARY KEY,
          user_id TEXT NOT NULL,
          expires_at INTEGER NOT NULL,
          created_at INTEGER NOT NULL,
          FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
        );

        CREATE TABLE IF NOT EXISTS plan_configs (
          id TEXT PRIMARY KEY,
          name TEXT NOT NULL,
          badge_label TEXT NOT NULL,
          badge_symbol TEXT NOT NULL,
          price_bdt INTEGER NOT NULL,
          billing_cycle TEXT NOT NULL DEFAULT 'monthly',
          tagline TEXT NOT NULL,
          model_tier_label TEXT NOT NULL,
          quick_model TEXT NOT NULL,
          think_model TEXT NOT NULL,
          research_model TEXT NOT NULL,
          image_quality TEXT NOT NULL,
          allowed_image_sizes_json TEXT NOT NULL,
          monthly_chat_limit INTEGER NOT NULL,
          monthly_research_limit INTEGER NOT NULL,
          monthly_image_limit INTEGER NOT NULL,
          monthly_voice_minutes INTEGER NOT NULL,
          max_upload_mb INTEGER NOT NULL,
          context_limit_label TEXT NOT NULL,
          priority_routing INTEGER NOT NULL DEFAULT 0,
          ad_supported INTEGER NOT NULL DEFAULT 0,
          active INTEGER NOT NULL DEFAULT 1,
          sort_order INTEGER NOT NULL,
          features_json TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS subscriptions (
          user_id TEXT PRIMARY KEY,
          plan_id TEXT NOT NULL,
          status TEXT NOT NULL,
          started_at INTEGER NOT NULL,
          expires_at INTEGER,
          granted_by TEXT,
          source TEXT NOT NULL DEFAULT 'default',
          updated_at INTEGER NOT NULL,
          FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
          FOREIGN KEY (plan_id) REFERENCES plan_configs(id)
        );

        CREATE TABLE IF NOT EXISTS usage_events (
          id TEXT PRIMARY KEY,
          user_id TEXT,
          feature TEXT NOT NULL,
          mode TEXT,
          model TEXT NOT NULL,
          estimated_cost_usd REAL NOT NULL DEFAULT 0,
          status TEXT NOT NULL,
          latency_ms INTEGER NOT NULL DEFAULT 0,
          error_code TEXT,
          created_at INTEGER NOT NULL
        );
        CREATE INDEX IF NOT EXISTS idx_usage_created ON usage_events(created_at DESC);
        CREATE INDEX IF NOT EXISTS idx_usage_user_created ON usage_events(user_id, created_at DESC);

        CREATE TABLE IF NOT EXISTS image_history (
          id TEXT PRIMARY KEY,
          user_id TEXT,
          prompt TEXT NOT NULL,
          size TEXT NOT NULL,
          quality TEXT NOT NULL,
          model TEXT NOT NULL,
          edited INTEGER NOT NULL DEFAULT 0,
          mime_type TEXT NOT NULL,
          file_name TEXT NOT NULL,
          created_at INTEGER NOT NULL
        );
        CREATE INDEX IF NOT EXISTS idx_img_user_created ON image_history(user_id, created_at DESC);

        CREATE TABLE IF NOT EXISTS payment_records (
          id TEXT PRIMARY KEY,
          user_id TEXT NOT NULL,
          plan_id TEXT NOT NULL,
          amount_bdt INTEGER NOT NULL,
          currency TEXT NOT NULL DEFAULT 'BDT',
          provider TEXT NOT NULL,
          status TEXT NOT NULL,
          reference_code TEXT,
          created_at INTEGER NOT NULL,
          verified_at INTEGER,
          FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
        );

        CREATE TABLE IF NOT EXISTS audit_logs (
          id TEXT PRIMARY KEY,
          actor_github_id INTEGER NOT NULL,
          actor_login TEXT NOT NULL,
          action TEXT NOT NULL,
          target_user_id TEXT,
          details TEXT NOT NULL,
          created_at INTEGER NOT NULL
        );
        CREATE INDEX IF NOT EXISTS idx_audit_created ON audit_logs(created_at DESC);
      `);
      this.db
        .prepare('INSERT INTO schema_migrations (version, applied_at) VALUES (?, ?)')
        .run(1, Date.now());
    }

    if (!applied.has(2)) {
      this.db.exec(`
        UPDATE plan_configs
        SET quick_model = 'gpt-4.1'
        WHERE quick_model IN ('gpt-6-luna', 'gpt-6.2-sol') OR quick_model GLOB '[0-9]*';

        UPDATE plan_configs
        SET think_model = 'gpt-4.1'
        WHERE think_model IN ('gpt-6-luna', 'gpt-6.2-sol') OR think_model GLOB '[0-9]*';

        UPDATE plan_configs
        SET research_model = 'gpt-4.1'
        WHERE research_model IN ('gpt-6-luna', 'gpt-6.2-sol') OR research_model GLOB '[0-9]*';
      `);
      this.db
        .prepare('INSERT INTO schema_migrations (version, applied_at) VALUES (?, ?)')
        .run(2, Date.now());
    }
  }

  private seedDefaultPlans(): void {
    const stmt = this.db.prepare(`
      INSERT OR IGNORE INTO plan_configs (
        id, name, badge_label, badge_symbol, price_bdt, billing_cycle, tagline,
        model_tier_label, quick_model, think_model, research_model, image_quality,
        allowed_image_sizes_json, monthly_chat_limit, monthly_research_limit,
        monthly_image_limit, monthly_voice_minutes, max_upload_mb, context_limit_label,
        priority_routing, ad_supported, active, sort_order, features_json
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    for (const p of DEFAULT_PLANS) {
      stmt.run(
        p.id,
        p.name,
        p.badgeLabel,
        p.badgeSymbol,
        p.priceBdt,
        p.billingCycle,
        p.tagline,
        p.modelTierLabel,
        p.quickModel,
        p.thinkModel,
        p.researchModel,
        p.imageQuality,
        JSON.stringify(p.allowedImageSizes),
        p.monthlyChatLimit,
        p.monthlyResearchLimit,
        p.monthlyImageLimit,
        p.monthlyVoiceMinutes,
        p.maxUploadMb,
        p.contextLimitLabel,
        p.priorityRouting ? 1 : 0,
        p.adSupported ? 1 : 0,
        p.active ? 1 : 0,
        p.sortOrder,
        JSON.stringify(p.features)
      );
    }
  }

  private rowToPlan(r: Record<string, unknown>): PlanConfig {
    return {
      id: r['id'] as PlanId,
      name: String(r['name']),
      badgeLabel: String(r['badge_label']),
      badgeSymbol: String(r['badge_symbol']),
      priceBdt: Number(r['price_bdt']),
      billingCycle: 'monthly',
      tagline: String(r['tagline']),
      modelTierLabel: String(r['model_tier_label']),
      quickModel: String(r['quick_model']),
      thinkModel: String(r['think_model']),
      researchModel: String(r['research_model']),
      imageQuality: (r['image_quality'] as PlanConfig['imageQuality']) || 'low',
      allowedImageSizes: JSON.parse(String(r['allowed_image_sizes_json'] || '["1024x1024"]')) as string[],
      monthlyChatLimit: Number(r['monthly_chat_limit']),
      monthlyResearchLimit: Number(r['monthly_research_limit']),
      monthlyImageLimit: Number(r['monthly_image_limit']),
      monthlyVoiceMinutes: Number(r['monthly_voice_minutes']),
      maxUploadMb: Number(r['max_upload_mb']),
      contextLimitLabel: String(r['context_limit_label']),
      priorityRouting: Boolean(r['priority_routing']),
      adSupported: Boolean(r['ad_supported']),
      active: Boolean(r['active']),
      sortOrder: Number(r['sort_order']),
      features: JSON.parse(String(r['features_json'] || '[]')) as string[],
    };
  }

  listPlans(): PlanConfig[] {
    const rows = this.db
      .prepare('SELECT * FROM plan_configs ORDER BY sort_order ASC')
      .all() as Array<Record<string, unknown>>;
    return rows.map((r) => this.rowToPlan(r));
  }

  updatePlanConfig(
    actor: AuthUser,
    planId: PlanId,
    patch: Partial<
      Pick<
        PlanConfig,
        | 'priceBdt'
        | 'monthlyChatLimit'
        | 'monthlyResearchLimit'
        | 'monthlyImageLimit'
        | 'monthlyVoiceMinutes'
        | 'imageQuality'
        | 'quickModel'
        | 'thinkModel'
        | 'researchModel'
        | 'active'
      >
    >
  ): PlanConfig | null {
    const existing = this.db
      .prepare('SELECT * FROM plan_configs WHERE id = ?')
      .get(planId) as Record<string, unknown> | undefined;
    if (!existing) return null;

    const nextPrice =
      typeof patch.priceBdt === 'number' && Number.isFinite(patch.priceBdt) && patch.priceBdt >= 0
        ? Math.round(patch.priceBdt)
        : Number(existing['price_bdt']);
    const nextChat =
      typeof patch.monthlyChatLimit === 'number' && patch.monthlyChatLimit >= 0
        ? Math.round(patch.monthlyChatLimit)
        : Number(existing['monthly_chat_limit']);
    const nextResearch =
      typeof patch.monthlyResearchLimit === 'number' && patch.monthlyResearchLimit >= 0
        ? Math.round(patch.monthlyResearchLimit)
        : Number(existing['monthly_research_limit']);
    const nextImage =
      typeof patch.monthlyImageLimit === 'number' && patch.monthlyImageLimit >= 0
        ? Math.round(patch.monthlyImageLimit)
        : Number(existing['monthly_image_limit']);
    const nextVoice =
      typeof patch.monthlyVoiceMinutes === 'number' && patch.monthlyVoiceMinutes >= 0
        ? Math.round(patch.monthlyVoiceMinutes)
        : Number(existing['monthly_voice_minutes']);
    const nextQuality =
      patch.imageQuality && ['low', 'medium', 'high', 'auto'].includes(patch.imageQuality)
        ? patch.imageQuality
        : String(existing['image_quality']);
    const nextQuick =
      typeof patch.quickModel === 'string' && patch.quickModel.trim()
        ? patch.quickModel.trim().slice(0, 64)
        : String(existing['quick_model']);
    const nextThink =
      typeof patch.thinkModel === 'string' && patch.thinkModel.trim()
        ? patch.thinkModel.trim().slice(0, 64)
        : String(existing['think_model']);
    const nextResearchModel =
      typeof patch.researchModel === 'string' && patch.researchModel.trim()
        ? patch.researchModel.trim().slice(0, 64)
        : String(existing['research_model']);
    const nextActive = typeof patch.active === 'boolean' ? (patch.active ? 1 : 0) : Number(existing['active']);

    this.db
      .prepare(`
        UPDATE plan_configs
        SET price_bdt = ?, monthly_chat_limit = ?, monthly_research_limit = ?,
            monthly_image_limit = ?, monthly_voice_minutes = ?, image_quality = ?,
            quick_model = ?, think_model = ?, research_model = ?, active = ?
        WHERE id = ?
      `)
      .run(
        nextPrice,
        nextChat,
        nextResearch,
        nextImage,
        nextVoice,
        nextQuality,
        nextQuick,
        nextThink,
        nextResearchModel,
        nextActive,
        planId
      );

    this.recordAuditLog(actor, 'plan_config_updated', null, `Updated ${planId} (৳${nextPrice}/mo, ${nextImage} imgs)`);
    const updated = this.db
      .prepare('SELECT * FROM plan_configs WHERE id = ?')
      .get(planId) as Record<string, unknown>;
    return this.rowToPlan(updated);
  }

  upsertGithubUser(profile: {
    githubId: number;
    githubLogin: string;
    displayName: string;
    avatarUrl: string | null;
  }): AuthUser {
    const now = Date.now();
    const isOwner = isAuthorizedOwnerByGithubId(profile.githubId);

    const existing = this.db
      .prepare('SELECT id FROM users WHERE github_id = ?')
      .get(profile.githubId) as { id: string } | undefined;

    let userId: string;
    if (existing) {
      userId = existing.id;
      this.db
        .prepare(`
          UPDATE users
          SET github_login = ?, display_name = ?, avatar_url = ?, is_owner = ?, last_seen_at = ?
          WHERE id = ?
        `)
        .run(
          profile.githubLogin.slice(0, 100),
          profile.displayName.slice(0, 120),
          profile.avatarUrl ? profile.avatarUrl.slice(0, 500) : null,
          isOwner ? 1 : 0,
          now,
          userId
        );
    } else {
      userId = `usr_${crypto.randomUUID()}`;
      this.db
        .prepare(`
          INSERT INTO users (id, github_id, github_login, display_name, avatar_url, is_owner, created_at, last_seen_at)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?)
        `)
        .run(
          userId,
          profile.githubId,
          profile.githubLogin.slice(0, 100),
          profile.displayName.slice(0, 120),
          profile.avatarUrl ? profile.avatarUrl.slice(0, 500) : null,
          isOwner ? 1 : 0,
          now,
          now
        );

      this.db
        .prepare(`
          INSERT INTO subscriptions (user_id, plan_id, status, started_at, expires_at, granted_by, source, updated_at)
          VALUES (?, ?, 'active', ?, NULL, ?, ?, ?)
        `)
        .run(
          userId,
          isOwner ? 'TURBO_ULTRA' : 'FREE',
          now,
          isOwner ? 'system:owner_lock' : null,
          isOwner ? 'owner_verified' : 'default',
          now
        );
    }

    if (isOwner) {
      this.db
        .prepare(`
          INSERT INTO subscriptions (user_id, plan_id, status, started_at, expires_at, granted_by, source, updated_at)
          VALUES (?, 'TURBO_ULTRA', 'active', ?, NULL, 'system:owner_lock', 'owner_verified', ?)
          ON CONFLICT(user_id) DO UPDATE SET
            plan_id = 'TURBO_ULTRA',
            status = 'active',
            expires_at = NULL,
            source = 'owner_verified',
            updated_at = excluded.updated_at
        `)
        .run(userId, now, now);
    }

    const user = this.getUserById(userId);
    if (!user) {
      throw new Error('Failed to load user profile after OAuth upsert.');
    }
    return user;
  }

  createSession(userId: string): string {
    const now = Date.now();
    this.db.prepare('DELETE FROM sessions WHERE expires_at <= ?').run(now);
    const rawToken = crypto.randomBytes(32).toString('hex');
    const tokenHash = sha256Hex(rawToken);
    this.db
      .prepare('INSERT INTO sessions (token_hash, user_id, expires_at, created_at) VALUES (?, ?, ?, ?)')
      .run(tokenHash, userId, now + SESSION_TTL_MS, now);
    return rawToken;
  }

  getUserBySessionToken(rawToken: string | undefined): AuthUser | null {
    if (!rawToken || rawToken.length < 32) return null;
    const tokenHash = sha256Hex(rawToken);
    const now = Date.now();
    const row = this.db
      .prepare('SELECT user_id, expires_at FROM sessions WHERE token_hash = ?')
      .get(tokenHash) as { user_id: string; expires_at: number } | undefined;

    if (!row) return null;
    if (row.expires_at <= now) {
      this.db.prepare('DELETE FROM sessions WHERE token_hash = ?').run(tokenHash);
      return null;
    }

    this.db.prepare('UPDATE users SET last_seen_at = ? WHERE id = ?').run(now, row.user_id);
    return this.getUserById(row.user_id);
  }

  deleteSession(rawToken: string | undefined): void {
    if (!rawToken) return;
    this.db.prepare('DELETE FROM sessions WHERE token_hash = ?').run(sha256Hex(rawToken));
  }

  getUserUsageThisMonth(userId: string): UsageSummary {
    const now = new Date();
    const monthStart = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1);
    const rows = this.db
      .prepare(`
        SELECT feature, COUNT(*) as cnt, COALESCE(SUM(estimated_cost_usd), 0) as cost
        FROM usage_events
        WHERE user_id = ? AND created_at >= ? AND status = 'ok'
        GROUP BY feature
      `)
      .all(userId, monthStart) as Array<{ feature: string; cnt: number; cost: number }>;

    const summary: UsageSummary = {
      chatsThisMonth: 0,
      researchThisMonth: 0,
      imagesThisMonth: 0,
      voiceSessionsThisMonth: 0,
      estimatedCostUsdThisMonth: 0,
    };

    for (const r of rows) {
      summary.estimatedCostUsdThisMonth += Number(r.cost || 0);
      if (r.feature === 'chat') summary.chatsThisMonth += Number(r.cnt);
      else if (r.feature === 'research') summary.researchThisMonth += Number(r.cnt);
      else if (r.feature === 'image_generate' || r.feature === 'image_edit') {
        summary.imagesThisMonth += Number(r.cnt);
      } else if (r.feature === 'voice') summary.voiceSessionsThisMonth += Number(r.cnt);
    }

    return summary;
  }

  getUserById(userId: string): AuthUser | null {
    const row = this.db
      .prepare(`
        SELECT u.*, s.plan_id, s.status as sub_status, s.expires_at as sub_expires_at, s.source as sub_source
        FROM users u
        LEFT JOIN subscriptions s ON s.user_id = u.id
        WHERE u.id = ?
      `)
      .get(userId) as Record<string, unknown> | undefined;

    if (!row) return null;

    const isOwner = Boolean(row['is_owner']) && isAuthorizedOwnerByGithubId(Number(row['github_id']));
    const storedPlanId: PlanId = isValidPlanId(row['plan_id']) ? row['plan_id'] : 'FREE';
    const storedStatus = (String(row['sub_status'] || 'active') as SubscriptionStatus);
    const expiresAt =
      typeof row['sub_expires_at'] === 'number' ? row['sub_expires_at'] : null;

    const { effectivePlanId, effectiveBadge, effectiveStatus } = getEffectivePlanId({
      isOwner,
      storedPlanId,
      status: storedStatus,
      expiresAt,
    });

    // Persist expired downgrade lazily
    if (!isOwner && storedPlanId !== 'FREE' && storedStatus === 'active' && effectiveStatus === 'expired') {
      this.db
        .prepare("UPDATE subscriptions SET status = 'expired', updated_at = ? WHERE user_id = ?")
        .run(Date.now(), userId);
    }

    return {
      id: String(row['id']),
      githubId: Number(row['github_id']),
      githubLogin: String(row['github_login']),
      displayName: String(row['display_name']),
      avatarUrl: row['avatar_url'] ? String(row['avatar_url']) : null,
      isOwner,
      planId: effectivePlanId,
      effectiveBadge,
      subscriptionStatus: effectiveStatus,
      subscriptionExpiresAt: expiresAt,
      subscriptionSource: String(row['sub_source'] || 'default'),
      createdAt: Number(row['created_at']),
      lastSeenAt: Number(row['last_seen_at']),
      usage: this.getUserUsageThisMonth(userId),
    };
  }

  grantOrRevokeSubscription(params: {
    actor: AuthUser;
    targetUserId: string;
    planId: PlanId;
    status: SubscriptionStatus;
    durationDays?: number | null;
  }): AuthUser | null {
    const target = this.getUserById(params.targetUserId);
    if (!target) return null;
    if (target.isOwner) {
      throw new Error('Cannot downgrade or revoke the verified OWNER account.');
    }

    const now = Date.now();
    const expiresAt =
      params.planId === 'FREE' || params.status !== 'active'
        ? null
        : params.durationDays && params.durationDays > 0
          ? now + params.durationDays * 24 * 60 * 60 * 1000
          : now + 30 * 24 * 60 * 60 * 1000;

    this.db
      .prepare(`
        INSERT INTO subscriptions (user_id, plan_id, status, started_at, expires_at, granted_by, source, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, 'owner_grant', ?)
        ON CONFLICT(user_id) DO UPDATE SET
          plan_id = excluded.plan_id,
          status = excluded.status,
          started_at = excluded.started_at,
          expires_at = excluded.expires_at,
          granted_by = excluded.granted_by,
          source = 'owner_grant',
          updated_at = excluded.updated_at
      `)
      .run(
        params.targetUserId,
        params.planId,
        params.status,
        now,
        expiresAt,
        params.actor.githubLogin,
        now
      );

    this.recordAuditLog(
      params.actor,
      params.status === 'revoked' ? 'subscription_revoked' : 'subscription_granted',
      params.targetUserId,
      `Set ${target.githubLogin} to ${params.planId} (${params.status})`
    );

    return this.getUserById(params.targetUserId);
  }

  recordUsage(params: {
    userId: string | null;
    feature: 'chat' | 'research' | 'image_generate' | 'image_edit' | 'voice' | 'prompt_enhance';
    mode?: string | null;
    model: string;
    estimatedCostUsd: number;
    status: 'ok' | 'error';
    latencyMs: number;
    errorCode?: string | null;
  }): void {
    this.db
      .prepare(`
        INSERT INTO usage_events (id, user_id, feature, mode, model, estimated_cost_usd, status, latency_ms, error_code, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `)
      .run(
        `usg_${crypto.randomUUID()}`,
        params.userId,
        params.feature,
        params.mode ?? null,
        params.model.slice(0, 80),
        Math.max(0, params.estimatedCostUsd),
        params.status,
        Math.max(0, Math.round(params.latencyMs)),
        params.errorCode ? params.errorCode.slice(0, 64) : null,
        Date.now()
      );
  }

  saveGeneratedImage(params: {
    userId: string | null;
    prompt: string;
    size: string;
    quality: string;
    model: string;
    edited: boolean;
    mimeType: string;
    buffer: Buffer;
  }): ImageHistoryItem {
    const id = `img_${crypto.randomUUID()}`;
    const ext = params.mimeType === 'image/jpeg' ? 'jpg' : params.mimeType === 'image/webp' ? 'webp' : 'png';
    const fileName = `${id}.${ext}`;
    const resolved = path.resolve(this.imageDir, fileName);
    const base = path.resolve(this.imageDir) + path.sep;
    if (!resolved.startsWith(base)) {
      throw new Error('Invalid image storage path.');
    }

    fs.writeFileSync(resolved, params.buffer);
    const createdAt = Date.now();
    this.db
      .prepare(`
        INSERT INTO image_history (id, user_id, prompt, size, quality, model, edited, mime_type, file_name, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `)
      .run(
        id,
        params.userId,
        params.prompt.slice(0, 2000),
        params.size,
        params.quality,
        params.model.slice(0, 80),
        params.edited ? 1 : 0,
        params.mimeType,
        fileName,
        createdAt
      );

    return {
      id,
      prompt: params.prompt.slice(0, 2000),
      size: params.size,
      quality: params.quality,
      model: params.model,
      edited: params.edited,
      mimeType: params.mimeType,
      imageUrl: `/api/images/file/${id}`,
      createdAt,
    };
  }

  getImageFileForServing(imageId: string, requester: AuthUser | null): { filePath: string; mimeType: string } | null {
    if (!/^img_[0-9a-f-]{36}$/.test(imageId)) return null;
    const row = this.db
      .prepare('SELECT user_id, file_name, mime_type FROM image_history WHERE id = ?')
      .get(imageId) as { user_id: string | null; file_name: string; mime_type: string } | undefined;
    if (!row) return null;

    // Allow access to own images, unowned preview images, or OWNER
    if (row.user_id && (!requester || (requester.id !== row.user_id && !requester.isOwner))) {
      return null;
    }

    const filePath = path.resolve(this.imageDir, path.basename(row.file_name));
    const base = path.resolve(this.imageDir) + path.sep;
    if (!filePath.startsWith(base) || !fs.existsSync(filePath)) return null;
    return { filePath, mimeType: row.mime_type };
  }

  listImageHistory(userId: string | null, limit = 24): ImageHistoryItem[] {
    const safeLimit = Math.min(Math.max(1, Math.round(limit)), 60);
    const rows = userId
      ? (this.db
          .prepare('SELECT * FROM image_history WHERE user_id = ? ORDER BY created_at DESC LIMIT ?')
          .all(userId, safeLimit) as Array<Record<string, unknown>>)
      : (this.db
          .prepare('SELECT * FROM image_history WHERE user_id IS NULL ORDER BY created_at DESC LIMIT ?')
          .all(safeLimit) as Array<Record<string, unknown>>);

    return rows.map((r) => ({
      id: String(r['id']),
      prompt: String(r['prompt']),
      size: String(r['size']),
      quality: String(r['quality']),
      model: String(r['model']),
      edited: Boolean(r['edited']),
      mimeType: String(r['mime_type']),
      imageUrl: `/api/images/file/${String(r['id'])}`,
      createdAt: Number(r['created_at']),
    }));
  }

  recordAuditLog(
    actor: Pick<AuthUser, 'githubId' | 'githubLogin'>,
    action: string,
    targetUserId: string | null,
    details: string
  ): void {
    this.db
      .prepare(`
        INSERT INTO audit_logs (id, actor_github_id, actor_login, action, target_user_id, details, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?)
      `)
      .run(
        `aud_${crypto.randomUUID()}`,
        actor.githubId,
        actor.githubLogin.slice(0, 100),
        action.slice(0, 80),
        targetUserId,
        details.slice(0, 500),
        Date.now()
      );
  }

  recordPendingPayment(params: {
    userId: string;
    planId: PlanId;
    amountBdt: number;
    provider: string;
    referenceCode?: string | null;
  }): PaymentRecord {
    const id = `pay_${crypto.randomUUID()}`;
    const createdAt = Date.now();
    this.db
      .prepare(`
        INSERT INTO payment_records (id, user_id, plan_id, amount_bdt, currency, provider, status, reference_code, created_at, verified_at)
        VALUES (?, ?, ?, ?, 'BDT', ?, 'pending', ?, ?, NULL)
      `)
      .run(id, params.userId, params.planId, params.amountBdt, params.provider, params.referenceCode ?? null, createdAt);
    return {
      id,
      userId: params.userId,
      planId: params.planId,
      amountBdt: params.amountBdt,
      currency: 'BDT',
      provider: params.provider,
      status: 'pending',
      referenceCode: params.referenceCode ?? null,
      createdAt,
      verifiedAt: null,
    };
  }

  getAdminOverview(health: AdminOverview['health']): AdminOverview {
    const now = Date.now();
    const d7 = now - 7 * 24 * 60 * 60 * 1000;
    const d30 = now - 30 * 24 * 60 * 60 * 1000;
    const monthStart = Date.UTC(new Date().getUTCFullYear(), new Date().getUTCMonth(), 1);

    const totalUsers = Number(
      (this.db.prepare('SELECT COUNT(*) as c FROM users').get() as { c: number }).c
    );
    const activeUsers7d = Number(
      (this.db.prepare('SELECT COUNT(*) as c FROM users WHERE last_seen_at >= ?').get(d7) as { c: number }).c
    );
    const newUsers7d = Number(
      (this.db.prepare('SELECT COUNT(*) as c FROM users WHERE created_at >= ?').get(d7) as { c: number }).c
    );
    const premiumSubscribers = Number(
      (
        this.db
          .prepare(
            "SELECT COUNT(*) as c FROM subscriptions WHERE plan_id != 'FREE' AND status = 'active' AND (expires_at IS NULL OR expires_at > ?)"
          )
          .get(now) as { c: number }
      ).c
    );
    const verifiedRevenueBdt = Number(
      (
        this.db
          .prepare("SELECT COALESCE(SUM(amount_bdt), 0) as s FROM payment_records WHERE status = 'verified'")
          .get() as { s: number }
      ).s
    );
    const imagesGeneratedTotal = Number(
      (this.db.prepare('SELECT COUNT(*) as c FROM image_history').get() as { c: number }).c
    );
    const imagesGenerated30d = Number(
      (
        this.db.prepare('SELECT COUNT(*) as c FROM image_history WHERE created_at >= ?').get(d30) as {
          c: number;
        }
      ).c
    );
    const usageTotals = this.db
      .prepare(
        'SELECT COUNT(*) as cnt, COALESCE(SUM(estimated_cost_usd), 0) as spend FROM usage_events WHERE created_at >= ?'
      )
      .get(d30) as { cnt: number; spend: number };
    const errors30d = Number(
      (
        this.db
          .prepare("SELECT COUNT(*) as c FROM usage_events WHERE created_at >= ? AND status = 'error'")
          .get(d30) as { c: number }
      ).c
    );

    const distributionRows = this.db
      .prepare('SELECT plan_id, COUNT(*) as cnt FROM subscriptions GROUP BY plan_id')
      .all() as Array<{ plan_id: PlanId; cnt: number }>;

    const modelRows = this.db
      .prepare(`
        SELECT model, COUNT(*) as cnt, COALESCE(SUM(estimated_cost_usd), 0) as cost
        FROM usage_events
        WHERE created_at >= ?
        GROUP BY model
        ORDER BY cnt DESC
        LIMIT 12
      `)
      .all(d30) as Array<{ model: string; cnt: number; cost: number }>;

    const errorRows = this.db
      .prepare(`
        SELECT id, feature, model, COALESCE(error_code, 'ERROR') as error_code, latency_ms, created_at
        FROM usage_events
        WHERE status = 'error'
        ORDER BY created_at DESC
        LIMIT 25
      `)
      .all() as Array<{
      id: string;
      feature: string;
      model: string;
      error_code: string;
      latency_ms: number;
      created_at: number;
    }>;

    const paymentRows = this.db
      .prepare(`
        SELECT p.*, u.github_login
        FROM payment_records p
        LEFT JOIN users u ON u.id = p.user_id
        ORDER BY p.created_at DESC
        LIMIT 25
      `)
      .all() as Array<Record<string, unknown>>;

    const userRows = this.db
      .prepare(`
        SELECT u.*, s.plan_id, s.status as sub_status, s.expires_at as sub_expires_at, s.source as sub_source,
               COALESCE((SELECT COUNT(*) FROM usage_events ue WHERE ue.user_id = u.id AND ue.created_at >= ?), 0) as usage_cnt,
               COALESCE((SELECT COUNT(*) FROM image_history ih WHERE ih.user_id = u.id AND ih.created_at >= ?), 0) as img_cnt,
               COALESCE((SELECT SUM(ue.estimated_cost_usd) FROM usage_events ue WHERE ue.user_id = u.id AND ue.created_at >= ?), 0) as est_cost
        FROM users u
        LEFT JOIN subscriptions s ON s.user_id = u.id
        ORDER BY u.last_seen_at DESC
        LIMIT 100
      `)
      .all(monthStart, monthStart, monthStart) as Array<Record<string, unknown>>;

    const auditRows = this.db
      .prepare('SELECT * FROM audit_logs ORDER BY created_at DESC LIMIT 40')
      .all() as Array<Record<string, unknown>>;

    const users: AdminUserRecord[] = userRows.map((r) => ({
      id: String(r['id']),
      githubId: Number(r['github_id']),
      githubLogin: String(r['github_login']),
      displayName: String(r['display_name']),
      avatarUrl: r['avatar_url'] ? String(r['avatar_url']) : null,
      isOwner: Boolean(r['is_owner']),
      planId: isValidPlanId(r['plan_id']) ? r['plan_id'] : 'FREE',
      subscriptionStatus: String(r['sub_status'] || 'active') as SubscriptionStatus,
      subscriptionExpiresAt: typeof r['sub_expires_at'] === 'number' ? r['sub_expires_at'] : null,
      subscriptionSource: String(r['sub_source'] || 'default'),
      usageThisMonth: Number(r['usage_cnt']),
      imagesThisMonth: Number(r['img_cnt']),
      estimatedCostUsd: Number(r['est_cost']),
      createdAt: Number(r['created_at']),
      lastSeenAt: Number(r['last_seen_at']),
    }));

    const recentPayments: PaymentRecord[] = paymentRows.map((r) => ({
      id: String(r['id']),
      userId: String(r['user_id']),
      githubLogin: r['github_login'] ? String(r['github_login']) : undefined,
      planId: isValidPlanId(r['plan_id']) ? r['plan_id'] : 'FREE',
      amountBdt: Number(r['amount_bdt']),
      currency: String(r['currency']),
      provider: String(r['provider']),
      status: String(r['status']) as PaymentRecord['status'],
      referenceCode: r['reference_code'] ? String(r['reference_code']) : null,
      createdAt: Number(r['created_at']),
      verifiedAt: typeof r['verified_at'] === 'number' ? r['verified_at'] : null,
    }));

    const auditLogs: AuditLogEntry[] = auditRows.map((r) => ({
      id: String(r['id']),
      actorGithubId: Number(r['actor_github_id']),
      actorLogin: String(r['actor_login']),
      action: String(r['action']),
      targetUserId: r['target_user_id'] ? String(r['target_user_id']) : null,
      details: String(r['details']),
      createdAt: Number(r['created_at']),
    }));

    return {
      totals: {
        totalUsers,
        activeUsers7d,
        newUsers7d,
        premiumSubscribers,
        verifiedRevenueBdt,
        imagesGeneratedTotal,
        imagesGenerated30d,
        aiRequests30d: Number(usageTotals.cnt),
        estimatedSpendUsd30d: Number(usageTotals.spend),
        errors30d,
      },
      subscriptionDistribution: distributionRows.map((d) => ({
        planId: isValidPlanId(d.plan_id) ? d.plan_id : 'FREE',
        count: Number(d.cnt),
      })),
      modelUsage: modelRows.map((m) => ({
        model: m.model,
        count: Number(m.cnt),
        estimatedCostUsd: Number(m.cost),
      })),
      recentErrors: errorRows.map((e) => ({
        id: e.id,
        feature: e.feature,
        model: e.model,
        errorCode: e.error_code,
        latencyMs: Number(e.latency_ms),
        createdAt: Number(e.created_at),
      })),
      recentPayments,
      users,
      plans: this.listPlans(),
      auditLogs,
      health,
    };
  }

  close(): void {
    this.db.close();
  }
}
