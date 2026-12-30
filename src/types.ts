export type MessageRole = 'user' | 'assistant';

export type SearchStatus = 'off' | 'used' | 'no_results' | 'unavailable';

export type IntelligenceMode = 'quick' | 'think' | 'research';

export type VoiceLanguage = 'en' | 'bn';

export type AllowedModel =
  | 'gpt-4.1'
  | 'gemini-helium'
  | 'gemini-3.5-flash-lite'
  | 'gpt-6-luna'
  | 'gpt-6.2-sol';

export type ResponseStyle = 'balanced' | 'concise' | 'detailed' | 'technical';

export type PlanId =
  | 'FREE'
  | 'TURBOPRO'
  | 'TURBOPRO_S06'
  | 'TURBOPRO_S07'
  | 'TURBOMAX'
  | 'TURBO_ULTRA';

export type BadgeId = PlanId | 'OWNER';

export type SubscriptionStatus = 'active' | 'expired' | 'revoked' | 'pending';

export type AppView =
  | 'chat'
  | 'images'
  | 'research'
  | 'voice'
  | 'explore'
  | 'subscriptions'
  | 'profile'
  | 'settings'
  | 'admin';

export interface WebSource {
  id: string;
  title: string;
  url: string;
  domain: string;
  snippet: string;
}

export interface ChatImageData {
  dataUrl: string;
  mimeType: string;
  prompt: string;
  edited?: boolean;
  quality?: string;
  size?: string;
  historyId?: string;
}

export interface ChatAttachment {
  name: string;
  mimeType: string;
  textContent: string;
  sizeBytes: number;
}

export interface ChatMessage {
  id: string;
  role: MessageRole;
  content: string;
  createdAt: number;
  model?: AllowedModel;
  mode?: IntelligenceMode;
  webSearch?: boolean;
  sources?: WebSource[];
  searchStatus?: SearchStatus;
  searchMessage?: string;
  researchStatus?: string;
  image?: ChatImageData;
  attachments?: ChatAttachment[];
  error?: {
    code: string;
    message: string;
    retryable: boolean;
  };
}

export interface ChatConversation {
  id: string;
  title: string;
  createdAt: number;
  updatedAt: number;
  messages: ChatMessage[];
  webSearchEnabled: boolean;
  mode?: IntelligenceMode;
}

export interface UserPreferences {
  model: AllowedModel;
  mode: IntelligenceMode;
  voiceLanguage: VoiceLanguage;
  responseStyle: ResponseStyle;
  defaultWebSearch: boolean;
  waitlistJoined: boolean;
  waitlistEmail: string;
}

export interface ExplorePrompt {
  id: string;
  category: 'Research' | 'Coding' | 'Writing' | 'Analysis';
  title: string;
  description: string;
  prompt: string;
  recommendedSearch: boolean;
  recommendedMode?: IntelligenceMode;
}

export interface ServerCapabilities {
  primaryProvider: 'openai' | 'gemini';
  chat: boolean;
  quick: boolean;
  think: boolean;
  research: boolean;
  imageGeneration: boolean;
  imageEdit: boolean;
  voiceRealtime: boolean;
  geminiFallback: boolean;
  githubOAuth: boolean;
}

export interface PlanConfig {
  id: PlanId;
  name: string;
  badgeLabel: string;
  badgeSymbol: string;
  priceBdt: number;
  billingCycle: 'monthly';
  tagline: string;
  modelTierLabel: string;
  quickModel: string;
  thinkModel: string;
  researchModel: string;
  imageQuality: 'low' | 'medium' | 'high' | 'auto';
  allowedImageSizes: string[];
  monthlyChatLimit: number;
  monthlyResearchLimit: number;
  monthlyImageLimit: number;
  monthlyVoiceMinutes: number;
  maxUploadMb: number;
  contextLimitLabel: string;
  priorityRouting: boolean;
  adSupported: boolean;
  active: boolean;
  sortOrder: number;
  features: string[];
}

export interface UsageSummary {
  chatsThisMonth: number;
  researchThisMonth: number;
  imagesThisMonth: number;
  voiceSessionsThisMonth: number;
  estimatedCostUsdThisMonth: number;
}

export interface AuthUser {
  id: string;
  githubId: number;
  githubLogin: string;
  displayName: string;
  avatarUrl: string | null;
  isOwner: boolean;
  planId: PlanId;
  effectiveBadge: BadgeId;
  subscriptionStatus: SubscriptionStatus;
  subscriptionExpiresAt: number | null;
  subscriptionSource: string;
  createdAt: number;
  lastSeenAt: number;
  usage: UsageSummary;
}

export interface ImageHistoryItem {
  id: string;
  prompt: string;
  size: string;
  quality: string;
  model: string;
  edited: boolean;
  mimeType: string;
  imageUrl: string;
  createdAt: number;
}

export interface PaymentRecord {
  id: string;
  userId: string;
  githubLogin?: string;
  planId: PlanId;
  amountBdt: number;
  currency: string;
  provider: string;
  status: 'pending' | 'verified' | 'failed' | 'refunded';
  referenceCode: string | null;
  createdAt: number;
  verifiedAt: number | null;
}

export interface AuditLogEntry {
  id: string;
  actorGithubId: number;
  actorLogin: string;
  action: string;
  targetUserId: string | null;
  details: string;
  createdAt: number;
}

export interface AdminUserRecord {
  id: string;
  githubId: number;
  githubLogin: string;
  displayName: string;
  avatarUrl: string | null;
  isOwner: boolean;
  planId: PlanId;
  subscriptionStatus: SubscriptionStatus;
  subscriptionExpiresAt: number | null;
  subscriptionSource: string;
  usageThisMonth: number;
  imagesThisMonth: number;
  estimatedCostUsd: number;
  createdAt: number;
  lastSeenAt: number;
}

export interface AdminOverview {
  totals: {
    totalUsers: number;
    activeUsers7d: number;
    newUsers7d: number;
    premiumSubscribers: number;
    verifiedRevenueBdt: number;
    imagesGeneratedTotal: number;
    imagesGenerated30d: number;
    aiRequests30d: number;
    estimatedSpendUsd30d: number;
    errors30d: number;
  };
  subscriptionDistribution: Array<{ planId: PlanId; count: number }>;
  modelUsage: Array<{ model: string; count: number; estimatedCostUsd: number }>;
  recentErrors: Array<{
    id: string;
    feature: string;
    model: string;
    errorCode: string;
    latencyMs: number;
    createdAt: number;
  }>;
  recentPayments: PaymentRecord[];
  users: AdminUserRecord[];
  plans: PlanConfig[];
  auditLogs: AuditLogEntry[];
  health: {
    openaiConfigured: boolean;
    geminiConfigured: boolean;
    githubOAuthConfigured: boolean;
    databaseEngine: string;
    uptimeSec: number;
    nodeVersion: string;
  };
}
