import type { BadgeId } from '../types';

interface TierBadgeProps {
  badge: BadgeId;
  compact?: boolean;
}

const BADGE_STYLES: Record<
  BadgeId,
  { label: string; symbol: string; className: string }
> = {
  FREE: {
    label: 'FREE',
    symbol: '',
    className: 'border-[#27332B] bg-[#101512] text-[#A1ACA4]',
  },
  TURBOPRO: {
    label: 'TURBOPRO',
    symbol: '⚡',
    className: 'border-[#B7FF45]/45 bg-[#B7FF45]/10 text-[#B7FF45]',
  },
  TURBOPRO_S06: {
    label: 'S06',
    symbol: '💠',
    className: 'border-[#63E6A2]/50 bg-[#63E6A2]/12 text-[#63E6A2]',
  },
  TURBOPRO_S07: {
    label: 'S07',
    symbol: '💎',
    className: 'border-[#5CE1FF]/45 bg-[#5CE1FF]/10 text-[#9CEBFF]',
  },
  TURBOMAX: {
    label: 'TURBOMAX',
    symbol: '👑',
    className: 'border-[#FFC45B]/55 bg-[#FFC45B]/12 text-[#FFD98A]',
  },
  TURBO_ULTRA: {
    label: 'TURBO ULTRA',
    symbol: '✦',
    className:
      'animate-badge-sheen border-[#B7FF45]/60 bg-gradient-to-r from-[#B7FF45]/18 via-[#63E6A2]/16 to-[#B7FF45]/18 text-[#E4FF9E]',
  },
  OWNER: {
    label: 'REMAXai OWNER',
    symbol: '👑',
    className:
      'animate-badge-sheen border-[#B7FF45]/75 bg-gradient-to-r from-[#1A2612] via-[#26381A] to-[#1A2612] text-[#B7FF45]',
  },
};

export function TierBadge({ badge, compact = false }: TierBadgeProps) {
  const cfg = BADGE_STYLES[badge] ?? BADGE_STYLES.FREE;
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-md border font-display font-semibold tracking-wide whitespace-nowrap select-none ${
        compact ? 'px-1.5 py-0.5 text-[10px]' : 'px-2 py-0.5 text-[11px]'
      } ${cfg.className}`}
    >
      {cfg.symbol && <span aria-hidden="true">{cfg.symbol}</span>}
      <span>{cfg.label}</span>
    </span>
  );
}
