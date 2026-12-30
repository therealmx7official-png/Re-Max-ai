import type {
  ChatConversation,
  ChatMessage,
  ExplorePrompt,
  IntelligenceMode,
  UserPreferences,
  WebSource,
} from '../types';

export const STORAGE_KEYS = {
  conversations: 'remaxai_conversations_v1',
  preferences: 'remaxai_preferences_v1',
  activeChatId: 'remaxai_active_chat_id_v1',
} as const;

export const DEFAULT_PREFERENCES: UserPreferences = {
  model: 'gpt-4.1',
  mode: 'quick',
  voiceLanguage: 'en',
  responseStyle: 'balanced',
  defaultWebSearch: false,
  waitlistJoined: false,
  waitlistEmail: '',
};

export const INTELLIGENCE_MODES: Array<{
  id: IntelligenceMode;
  label: string;
  shortLabel: string;
  description: string;
}> = [
  {
    id: 'quick',
    label: 'Quick',
    shortLabel: 'Quick',
    description: 'Fast, concise answers with minimal filler.',
  },
  {
    id: 'think',
    label: 'Think',
    shortLabel: 'Think',
    description: 'Careful analysis that breaks complex questions into clear steps.',
  },
  {
    id: 'research',
    label: 'Deep Research',
    shortLabel: 'Research',
    description: 'Multi-source web research producing a structured report with clickable citations.',
  },
];

export function getModeLabel(mode?: IntelligenceMode): string {
  switch (mode) {
    case 'think':
      return 'Think';
    case 'research':
      return 'Deep Research';
    case 'quick':
    default:
      return 'Quick';
  }
}

export function getModeShortLabel(mode?: IntelligenceMode): string {
  switch (mode) {
    case 'think':
      return 'Think';
    case 'research':
      return 'Research';
    case 'quick':
    default:
      return 'Quick';
  }
}

export function isOpenAiModelId(model?: string): boolean {
  return model === 'gpt-4.1' || model === 'gpt-6-luna' || model === 'gpt-6.2-sol';
}

export function getModelLabel(model?: string): string {
  switch (model) {
    case 'gemini-helium':
      return 'Reasoning';
    case 'gpt-4.1':
      return 'GPT-4.1';
    case 'gpt-6-luna':
      return 'Fast';
    case 'gpt-6.2-sol':
      return 'Advanced';
    case 'gemini-3.5-flash-lite':
    default:
      return 'Standard';
  }
}

export function getModelShortLabel(model?: string): string {
  return getModelLabel(model);
}

export const EXPLORE_PROMPTS: ExplorePrompt[] = [
  {
    id: 'exp-1',
    category: 'Research',
    title: 'Latest AI Model Benchmarks',
    description: 'Compare recent open-weight and hosted model announcements with verified web citations.',
    prompt: 'Summarize the most notable AI model releases and benchmarks from the past few months with verified sources, dates, and conflicting claims.',
    recommendedSearch: true,
    recommendedMode: 'research',
  },
  {
    id: 'exp-2',
    category: 'Coding',
    title: 'Debug Async Race Conditions',
    description: 'Learn reliable AbortController and request sequencing patterns for React apps.',
    prompt: 'Explain how to prevent stale async race conditions in React data fetching using AbortController, with a clean TypeScript example.',
    recommendedSearch: false,
    recommendedMode: 'think',
  },
  {
    id: 'exp-3',
    category: 'Analysis',
    title: 'Free-Tier Cloud Stack Guide',
    description: 'Plan a lean full-stack MVP using genuinely free-tier services and clear upgrade thresholds.',
    prompt: 'Outline a practical free-tier web app architecture (frontend, backend, database, hosting) and clearly highlight which limits trigger paid billing.',
    recommendedSearch: true,
    recommendedMode: 'research',
  },
  {
    id: 'exp-4',
    category: 'Writing',
    title: 'Tighten Technical Docs',
    description: 'Convert messy engineering notes into crisp README sections and onboarding guides.',
    prompt: 'Give me a reusable README template for a full-stack TypeScript app with concise sections for setup, environment variables, and scripts.',
    recommendedSearch: false,
    recommendedMode: 'quick',
  },
  {
    id: 'exp-5',
    category: 'Research',
    title: 'Web Performance Checklist',
    description: 'Identify the highest-leverage Core Web Vitals fixes for content-heavy web apps.',
    prompt: 'What are the most effective Core Web Vitals optimizations for LCP and INP in modern React applications? Include authoritative references.',
    recommendedSearch: true,
    recommendedMode: 'research',
  },
  {
    id: 'exp-6',
    category: 'Coding',
    title: 'SQL vs Document Schema Design',
    description: 'Compare relational normalization against document modeling with concrete trade-offs.',
    prompt: 'Compare PostgreSQL relational schema design vs Firestore document modeling for a multi-user SaaS workspace. Highlight query patterns and trade-offs.',
    recommendedSearch: false,
    recommendedMode: 'think',
  },
];

export const QUICK_STARTERS = [
  {
    title: 'Research a current topic',
    prompt: 'What are the biggest developer and mobile platform updates recently?',
    webSearch: true,
    mode: 'research' as IntelligenceMode,
  },
  {
    title: 'Write clean TypeScript',
    prompt: 'Write a reusable React hook for debounced search input with full TypeScript types.',
    webSearch: false,
    mode: 'quick' as IntelligenceMode,
  },
  {
    title: 'Break down a complex problem',
    prompt: 'Compare Server-Sent Events (SSE) vs WebSockets vs WebRTC for real-time assistant apps.',
    webSearch: false,
    mode: 'think' as IntelligenceMode,
  },
  {
    title: 'Plan a project roadmap',
    prompt: 'Create a focused 4-week launch checklist for an indie mobile SaaS app on a small budget.',
    webSearch: false,
    mode: 'think' as IntelligenceMode,
  },
];

export function createId(prefix = 'id'): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

export function deriveChatTitle(firstMessage: string): string {
  const cleaned = firstMessage.replace(/\s+/g, ' ').trim();
  if (!cleaned) return 'New Chat';
  if (cleaned.length <= 44) return cleaned;
  const sliced = cleaned.slice(0, 44);
  const lastSpace = sliced.lastIndexOf(' ');
  return `${(lastSpace > 20 ? sliced.slice(0, lastSpace) : sliced).trim()}…`;
}

export function createConversation(
  webSearchEnabled = false,
  mode: IntelligenceMode = 'quick'
): ChatConversation {
  const now = Date.now();
  return {
    id: createId('chat'),
    title: 'New Chat',
    createdAt: now,
    updatedAt: now,
    messages: [],
    webSearchEnabled,
    mode,
  };
}

export function createMessage(
  role: ChatMessage['role'],
  content: string,
  extra?: Partial<Omit<ChatMessage, 'id' | 'role' | 'content' | 'createdAt'>>
): ChatMessage {
  return {
    id: createId(role === 'user' ? 'msg_u' : 'msg_a'),
    role,
    content,
    createdAt: Date.now(),
    ...extra,
  };
}

export function renameConversation(
  conversations: ChatConversation[],
  chatId: string,
  newTitle: string
): ChatConversation[] {
  const trimmed = newTitle.replace(/\s+/g, ' ').trim();
  if (!trimmed) return conversations;
  return conversations.map((chat) =>
    chat.id === chatId ? { ...chat, title: trimmed.slice(0, 80), updatedAt: Date.now() } : chat
  );
}

export function deleteConversation(
  conversations: ChatConversation[],
  chatId: string
): ChatConversation[] {
  return conversations.filter((chat) => chat.id !== chatId);
}

export function filterConversations(
  conversations: ChatConversation[],
  query: string
): ChatConversation[] {
  const q = query.trim().toLowerCase();
  if (!q) {
    return [...conversations].sort((a, b) => b.updatedAt - a.updatedAt);
  }
  return conversations
    .filter((chat) => {
      if (chat.title.toLowerCase().includes(q)) return true;
      return chat.messages.some((m) => m.content.toLowerCase().includes(q));
    })
    .sort((a, b) => b.updatedAt - a.updatedAt);
}

export function isValidExternalUrl(raw: string): boolean {
  try {
    const parsed = new URL(raw);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function sanitizeEmail(raw: string): string {
  return raw.trim().toLowerCase();
}

export function isValidEmail(raw: string): boolean {
  const email = sanitizeEmail(raw);
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email);
}

export function formatRelativeTime(timestamp: number, now = Date.now()): string {
  const diffSec = Math.max(0, Math.floor((now - timestamp) / 1000));
  if (diffSec < 60) return 'Just now';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHour = Math.floor(diffMin / 60);
  if (diffHour < 24) return `${diffHour}h ago`;
  const diffDay = Math.floor(diffHour / 24);
  if (diffDay === 1) return 'Yesterday';
  if (diffDay < 7) return `${diffDay}d ago`;
  return new Date(timestamp).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
  });
}

export function deduplicateSources(sources: WebSource[]): WebSource[] {
  const seen = new Set<string>();
  const out: WebSource[] = [];
  for (const src of sources) {
    if (!isValidExternalUrl(src.url) || seen.has(src.url)) continue;
    seen.add(src.url);
    out.push(src);
  }
  return out;
}

export type MarkdownBlock =
  | { type: 'code'; language: string; content: string }
  | { type: 'heading'; level: 1 | 2 | 3; text: string }
  | { type: 'ul'; items: string[] }
  | { type: 'ol'; items: string[] }
  | { type: 'blockquote'; text: string }
  | { type: 'hr' }
  | { type: 'paragraph'; text: string };

export function parseMarkdownBlocks(markdown: string): MarkdownBlock[] {
  const lines = markdown.replace(/\r\n/g, '\n').split('\n');
  const blocks: MarkdownBlock[] = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];

    const fenceMatch = line.match(/^```([\w-]*)\s*$/);
    if (fenceMatch) {
      const language = fenceMatch[1] || 'text';
      const codeLines: string[] = [];
      i++;
      while (i < lines.length && !lines[i].match(/^```\s*$/)) {
        codeLines.push(lines[i]);
        i++;
      }
      if (i < lines.length) i++;
      blocks.push({ type: 'code', language, content: codeLines.join('\n') });
      continue;
    }

    if (!line.trim()) {
      i++;
      continue;
    }

    if (/^(\-{3,}|\*{3,}|_{3,})$/.test(line.trim())) {
      blocks.push({ type: 'hr' });
      i++;
      continue;
    }

    const headingMatch = line.match(/^(#{1,3})\s+(.+)$/);
    if (headingMatch) {
      blocks.push({
        type: 'heading',
        level: headingMatch[1].length as 1 | 2 | 3,
        text: headingMatch[2].trim(),
      });
      i++;
      continue;
    }

    if (line.match(/^>\s?/)) {
      const quoteLines: string[] = [];
      while (i < lines.length && lines[i].match(/^>\s?/)) {
        quoteLines.push(lines[i].replace(/^>\s?/, ''));
        i++;
      }
      blocks.push({ type: 'blockquote', text: quoteLines.join(' ').trim() });
      continue;
    }

    if (line.match(/^\s*[-*]\s+/)) {
      const items: string[] = [];
      while (i < lines.length && lines[i].match(/^\s*[-*]\s+/)) {
        items.push(lines[i].replace(/^\s*[-*]\s+/, '').trim());
        i++;
      }
      blocks.push({ type: 'ul', items });
      continue;
    }

    if (line.match(/^\s*\d+\.\s+/)) {
      const items: string[] = [];
      while (i < lines.length && lines[i].match(/^\s*\d+\.\s+/)) {
        items.push(lines[i].replace(/^\s*\d+\.\s+/, '').trim());
        i++;
      }
      blocks.push({ type: 'ol', items });
      continue;
    }

    const paraLines: string[] = [];
    while (
      i < lines.length &&
      lines[i].trim() &&
      !lines[i].match(/^```/) &&
      !lines[i].match(/^#{1,3}\s+/) &&
      !lines[i].match(/^\s*[-*]\s+/) &&
      !lines[i].match(/^\s*\d+\.\s+/) &&
      !lines[i].match(/^>\s?/) &&
      !lines[i].match(/^(\-{3,}|\*{3,}|_{3,})$/)
    ) {
      paraLines.push(lines[i]);
      i++;
    }
    if (paraLines.length > 0) {
      blocks.push({ type: 'paragraph', text: paraLines.join('\n') });
    }
  }

  return blocks;
}

export function buildApiPayloadMessages(
  messages: ChatMessage[]
): Array<{ role: 'user' | 'assistant'; content: string }> {
  return messages
    .filter((m) => !m.error && m.content.trim().length > 0)
    .slice(-30)
    .map((m) => ({
      role: m.role,
      content: m.content.trim(),
    }));
}

export function exportConversationsToJson(conversations: ChatConversation[]): string {
  return JSON.stringify(
    {
      app: 'REMAXai',
      exportedAt: new Date().toISOString(),
      conversations,
    },
    null,
    2
  );
}
