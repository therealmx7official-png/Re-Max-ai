import type { BadgeId, PlanConfig, PlanId, SubscriptionStatus } from '../src/types.ts';

export const PLAN_ORDER: readonly PlanId[] = [
  'FREE',
  'TURBOPRO',
  'TURBOPRO_S06',
  'TURBOPRO_S07',
  'TURBOMAX',
  'TURBO_ULTRA',
] as const;

export const DEFAULT_PLANS: readonly PlanConfig[] = [
  {
    id: 'FREE',
    name: 'FREE',
    badgeLabel: 'FREE',
    badgeSymbol: '',
    priceBdt: 0,
    billingCycle: 'monthly',
    tagline: 'Everyday chat, quick answers, and starter Image Studio',
    modelTierLabel: 'Fast Core Model',
    quickModel: 'gpt-6-luna',
    thinkModel: 'gpt-6-luna',
    researchModel: 'gpt-6-luna',
    imageQuality: 'low',
    allowedImageSizes: ['1024x1024'],
    monthlyChatLimit: 120,
    monthlyResearchLimit: 3,
    monthlyImageLimit: 5,
    monthlyVoiceMinutes: 10,
    maxUploadMb: 4,
    contextLimitLabel: 'Standard context',
    priorityRouting: false,
    adSupported: true,
    active: true,
    sortOrder: 1,
    features: [
      'Quick & Think streaming chat',
      '3 Deep Research reports / month',
      '5 standard images / month (1024×1024)',
      'Basic image editing & prompt enhancer',
      '10 min live voice (English & বাংলা)',
      'Ad-supported free access (when ads enabled)',
    ],
  },
  {
    id: 'TURBOPRO',
    name: 'TURBOPRO',
    badgeLabel: 'TURBOPRO',
    badgeSymbol: '⚡',
    priceBdt: 200,
    billingCycle: 'monthly',
    tagline: 'Faster routing, stronger analysis, and ad-free chat',
    modelTierLabel: 'Enhanced Reasoning',
    quickModel: 'gpt-6-luna',
    thinkModel: 'gpt-6.2-sol',
    researchModel: 'gpt-6-luna',
    imageQuality: 'medium',
    allowedImageSizes: ['1024x1024', '1024x1536', '1536x1024'],
    monthlyChatLimit: 600,
    monthlyResearchLimit: 20,
    monthlyImageLimit: 30,
    monthlyVoiceMinutes: 45,
    maxUploadMb: 8,
    contextLimitLabel: 'Extended context',
    priorityRouting: false,
    adSupported: false,
    active: true,
    sortOrder: 2,
    features: [
      'Ad-free experience',
      'Upgraded Think reasoning model',
      '20 Deep Research reports / month',
      '30 medium-quality images (all aspect ratios)',
      'Image editing & history library',
      '45 min live voice (English & বাংলা)',
    ],
  },
  {
    id: 'TURBOPRO_S06',
    name: 'TURBOPRO S06',
    badgeLabel: 'S06',
    badgeSymbol: '💠',
    priceBdt: 450,
    billingCycle: 'monthly',
    tagline: 'Balanced creator & research tier with stronger synthesis',
    modelTierLabel: 'Series 06 Reasoning',
    quickModel: 'gpt-6-luna',
    thinkModel: 'gpt-6.2-sol',
    researchModel: 'gpt-6.2-sol',
    imageQuality: 'medium',
    allowedImageSizes: ['1024x1024', '1024x1536', '1536x1024'],
    monthlyChatLimit: 1200,
    monthlyResearchLimit: 45,
    monthlyImageLimit: 75,
    monthlyVoiceMinutes: 90,
    maxUploadMb: 12,
    contextLimitLabel: 'High context',
    priorityRouting: true,
    adSupported: false,
    active: true,
    sortOrder: 3,
    features: [
      'Flagship Deep Research synthesis model',
      '45 Deep Research reports / month',
      '75 medium-quality images / month',
      'Reference-image editing workflows',
      '90 min live voice / month',
      'Priority request routing',
    ],
  },
  {
    id: 'TURBOPRO_S07',
    name: 'TURBOPRO S07',
    badgeLabel: 'S07',
    badgeSymbol: '💎',
    priceBdt: 750,
    billingCycle: 'monthly',
    tagline: 'High-quality visuals and deep technical problem solving',
    modelTierLabel: 'Series 07 High-Precision',
    quickModel: 'gpt-6-luna',
    thinkModel: 'gpt-6.2-sol',
    researchModel: 'gpt-6.2-sol',
    imageQuality: 'high',
    allowedImageSizes: ['1024x1024', '1024x1536', '1536x1024'],
    monthlyChatLimit: 2500,
    monthlyResearchLimit: 90,
    monthlyImageLimit: 140,
    monthlyVoiceMinutes: 160,
    maxUploadMb: 16,
    contextLimitLabel: 'Extended high context',
    priorityRouting: true,
    adSupported: false,
    active: true,
    sortOrder: 4,
    features: [
      'High-quality Image Studio output unlocked',
      '140 high-quality images / month',
      '90 Deep Research reports / month',
      'Advanced file & code analysis',
      '160 min live voice / month',
      'Priority throughput',
    ],
  },
  {
    id: 'TURBOMAX',
    name: 'TURBOMAX',
    badgeLabel: 'TURBOMAX',
    badgeSymbol: '👑',
    priceBdt: 1200,
    billingCycle: 'monthly',
    tagline: 'Heavy daily builder capacity for teams and power users',
    modelTierLabel: 'Max Reasoning Capacity',
    quickModel: 'gpt-6.2-sol',
    thinkModel: 'gpt-6.2-sol',
    researchModel: 'gpt-6.2-sol',
    imageQuality: 'high',
    allowedImageSizes: ['1024x1024', '1024x1536', '1536x1024'],
    monthlyChatLimit: 6000,
    monthlyResearchLimit: 200,
    monthlyImageLimit: 300,
    monthlyVoiceMinutes: 320,
    maxUploadMb: 20,
    contextLimitLabel: 'Maximum supported context',
    priorityRouting: true,
    adSupported: false,
    active: true,
    sortOrder: 5,
    features: [
      'Flagship model on Quick, Think & Research',
      '300 high-quality images / month',
      '200 Deep Research reports / month',
      '320 min live voice / month',
      'Expanded file upload capacity',
      'Highest standard priority queue',
    ],
  },
  {
    id: 'TURBO_ULTRA',
    name: 'TURBO ULTRA',
    badgeLabel: 'TURBO ULTRA',
    badgeSymbol: '✦',
    priceBdt: 2000,
    billingCycle: 'monthly',
    tagline: 'Flagship capacity across every REMAXai studio & modality',
    modelTierLabel: 'Ultra Flagship Suite',
    quickModel: 'gpt-6.2-sol',
    thinkModel: 'gpt-6.2-sol',
    researchModel: 'gpt-6.2-sol',
    imageQuality: 'high',
    allowedImageSizes: ['1024x1024', '1024x1536', '1536x1024'],
    monthlyChatLimit: 15000,
    monthlyResearchLimit: 500,
    monthlyImageLimit: 650,
    monthlyVoiceMinutes: 700,
    maxUploadMb: 25,
    contextLimitLabel: 'Maximum supported context',
    priorityRouting: true,
    adSupported: false,
    active: true,
    sortOrder: 6,
    features: [
      'Flagship model across all modes',
      '650 high-quality images / month',
      '500 Deep Research reports / month',
      '700 min live voice / month',
      'Largest file-analysis allowance',
      'Top priority routing & early features',
    ],
  },
];

export function isValidPlanId(raw: unknown): raw is PlanId {
  return typeof raw === 'string' && (PLAN_ORDER as readonly string[]).includes(raw);
}

export function getEffectivePlanId(params: {
  isOwner: boolean;
  storedPlanId: PlanId;
  status: SubscriptionStatus;
  expiresAt: number | null;
  nowMs?: number;
}): { effectivePlanId: PlanId; effectiveBadge: BadgeId; effectiveStatus: SubscriptionStatus } {
  if (params.isOwner) {
    return {
      effectivePlanId: 'TURBO_ULTRA',
      effectiveBadge: 'OWNER',
      effectiveStatus: 'active',
    };
  }
  const now = params.nowMs ?? Date.now();
  if (params.storedPlanId === 'FREE') {
    return {
      effectivePlanId: 'FREE',
      effectiveBadge: 'FREE',
      effectiveStatus: 'active',
    };
  }
  if (params.status !== 'active') {
    return {
      effectivePlanId: 'FREE',
      effectiveBadge: 'FREE',
      effectiveStatus: params.status,
    };
  }
  if (params.expiresAt !== null && params.expiresAt <= now) {
    return {
      effectivePlanId: 'FREE',
      effectiveBadge: 'FREE',
      effectiveStatus: 'expired',
    };
  }
  return {
    effectivePlanId: params.storedPlanId,
    effectiveBadge: params.storedPlanId,
    effectiveStatus: 'active',
  };
}

export function estimateUsageCostUsd(params: {
  feature: 'chat' | 'research' | 'image_generate' | 'image_edit' | 'voice' | 'prompt_enhance';
  model: string;
  imageQuality?: string;
}): number {
  switch (params.feature) {
    case 'prompt_enhance':
      return 0.001;
    case 'chat':
      return params.model.includes('sol') || params.model.includes('helium') ? 0.006 : 0.0015;
    case 'research':
      return 0.035;
    case 'image_generate':
    case 'image_edit':
      if (params.imageQuality === 'high') return 0.08;
      if (params.imageQuality === 'medium') return 0.035;
      return 0.015;
    case 'voice':
      return 0.06;
    default:
      return 0.002;
  }
}

export function resolvePlanById(plans: readonly PlanConfig[], planId: PlanId): PlanConfig {
  return plans.find((p) => p.id === planId) ?? plans[0] ?? DEFAULT_PLANS[0];
}
