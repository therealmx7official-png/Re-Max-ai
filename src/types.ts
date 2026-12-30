export type MessageRole = 'user' | 'assistant';

export type SearchStatus = 'off' | 'used' | 'no_results' | 'unavailable';

export type IntelligenceMode = 'quick' | 'think' | 'research';

export type VoiceLanguage = 'en' | 'bn';

export type AllowedModel =
  | 'gemini-helium'
  | 'gemini-3.5-flash-lite'
  | 'gpt-6-luna'
  | 'gpt-6.2-sol';

export type ResponseStyle = 'balanced' | 'concise' | 'detailed' | 'technical';

export type AppView = 'chat' | 'explore' | 'settings' | 'subscription';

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
}
