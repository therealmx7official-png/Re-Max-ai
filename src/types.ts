export type MessageRole = 'user' | 'assistant';

export type SearchStatus = 'off' | 'used' | 'no_results' | 'unavailable';

export type AllowedModel = 'gemini-helium' | 'gemini-3.5-flash-lite';

export type ResponseStyle = 'balanced' | 'concise' | 'detailed' | 'technical';

export type AppView = 'chat' | 'explore' | 'settings' | 'subscription';

export interface WebSource {
  id: string;
  title: string;
  url: string;
  domain: string;
  snippet: string;
}

export interface ChatMessage {
  id: string;
  role: MessageRole;
  content: string;
  createdAt: number;
  model?: AllowedModel;
  webSearch?: boolean;
  sources?: WebSource[];
  searchStatus?: SearchStatus;
  searchMessage?: string;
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
}

export interface UserPreferences {
  model: AllowedModel;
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
}
