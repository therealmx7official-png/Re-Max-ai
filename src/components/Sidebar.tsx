import {
  Check,
  Compass,
  MessageSquare,
  Pencil,
  Plus,
  Search,
  Settings,
  Trash2,
  X,
  Zap,
} from 'lucide-react';
import { useState } from 'react';
import type { AppView, ChatConversation } from '../types';
import { filterConversations, formatRelativeTime } from '../utils/chatLogic';
import { RemaxLogo } from './RemaxLogo';

interface SidebarProps {
  conversations: ChatConversation[];
  activeChatId: string | null;
  activeView: AppView;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  onSelectChat: (chatId: string) => void;
  onNewChat: () => void;
  onRenameChat: (chatId: string, newTitle: string) => void;
  onDeleteChat: (chatId: string) => void;
  onNavigate: (view: AppView) => void;
}

export function Sidebar({
  conversations,
  activeChatId,
  activeView,
  mobileOpen,
  onCloseMobile,
  onSelectChat,
  onNewChat,
  onRenameChat,
  onDeleteChat,
  onNavigate,
}: SidebarProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingTitle, setEditingTitle] = useState('');

  const filtered = filterConversations(conversations, searchQuery);

  const startEditing = (chat: ChatConversation) => {
    setEditingId(chat.id);
    setEditingTitle(chat.title);
  };

  const commitEdit = (chatId: string) => {
    if (editingTitle.trim()) {
      onRenameChat(chatId, editingTitle);
    }
    setEditingId(null);
    setEditingTitle('');
  };

  const cancelEdit = () => {
    setEditingId(null);
    setEditingTitle('');
  };

  const handleNav = (view: AppView) => {
    onNavigate(view);
    onCloseMobile();
  };

  const sidebarContent = (
    <div className="flex h-full w-full flex-col bg-[#0D100F] border-r border-white/8">
      {/* Brand header */}
      <div className="flex items-center justify-between px-4 pt-4 pb-3">
        <button
          type="button"
          onClick={() => handleNav('chat')}
          aria-label="REMAXai home"
          className="cursor-pointer rounded-lg focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#22E56B]"
        >
          <RemaxLogo size="md" />
        </button>
        <button
          type="button"
          onClick={onCloseMobile}
          aria-label="Close sidebar"
          className="inline-flex h-10 w-10 items-center justify-center rounded-lg text-[#9AA7A0] hover:bg-white/6 hover:text-[#F1F5F3] lg:hidden cursor-pointer"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      {/* Primary action + Search */}
      <div className="space-y-2.5 px-3 pb-3">
        <button
          type="button"
          onClick={() => {
            onNewChat();
            onCloseMobile();
          }}
          className="flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#22E56B] px-4 text-sm font-semibold text-[#06120A] transition-colors hover:bg-[#49F287] cursor-pointer whitespace-nowrap"
        >
          <Plus className="h-4 w-4 stroke-[2.5]" />
          <span>New Chat</span>
        </button>

        <div className="relative">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6E7B74]"
            aria-hidden="true"
          />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search chats"
            aria-label="Search chats"
            className="h-10 w-full rounded-xl border border-white/8 bg-[#141917] pl-9 pr-3 text-sm text-[#F1F5F3] placeholder:text-[#6E7B74] transition-colors focus:border-[#22E56B]/50 focus:outline-none"
          />
        </div>
      </div>

      {/* Primary navigation */}
      <nav aria-label="Main navigation" className="space-y-0.5 px-3 pb-3 border-b border-white/8">
        <button
          type="button"
          onClick={() => handleNav('explore')}
          className={`flex h-10 w-full items-center gap-2.5 rounded-xl px-3 text-sm font-medium transition-colors cursor-pointer whitespace-nowrap ${
            activeView === 'explore'
              ? 'bg-[#1A221E] text-[#F1F5F3]'
              : 'text-[#A8B4AE] hover:bg-white/5 hover:text-[#F1F5F3]'
          }`}
        >
          <Compass
            className={`h-4 w-4 shrink-0 ${activeView === 'explore' ? 'text-[#22E56B]' : 'text-[#7F8D86]'}`}
          />
          <span>Explore</span>
        </button>
        <button
          type="button"
          onClick={() => handleNav('settings')}
          className={`flex h-10 w-full items-center gap-2.5 rounded-xl px-3 text-sm font-medium transition-colors cursor-pointer whitespace-nowrap ${
            activeView === 'settings'
              ? 'bg-[#1A221E] text-[#F1F5F3]'
              : 'text-[#A8B4AE] hover:bg-white/5 hover:text-[#F1F5F3]'
          }`}
        >
          <Settings
            className={`h-4 w-4 shrink-0 ${activeView === 'settings' ? 'text-[#22E56B]' : 'text-[#7F8D86]'}`}
          />
          <span>Settings</span>
        </button>
      </nav>

      {/* Recent Chats */}
      <div className="flex-1 overflow-y-auto px-3 py-3">
        <div className="mb-2 flex items-center justify-between px-2">
          <span className="text-xs font-medium text-[#7F8D86]">Recent Chats</span>
          {filtered.length > 0 && (
            <span className="text-xs text-[#6E7B74] tabular-nums">{filtered.length}</span>
          )}
        </div>

        {filtered.length === 0 ? (
          <div className="px-2 py-6 text-center text-xs text-[#6E7B74]">
            {searchQuery.trim()
              ? 'No chats match your search.'
              : 'Start a conversation and your history will appear here.'}
          </div>
        ) : (
          <ul className="space-y-1">
            {filtered.map((chat) => {
              const isActive = activeView === 'chat' && chat.id === activeChatId;
              const isEditing = editingId === chat.id;

              return (
                <li
                  key={chat.id}
                  className={`group relative flex items-center rounded-xl transition-colors ${
                    isActive
                      ? 'bg-[#161D19] text-[#F1F5F3]'
                      : 'text-[#BAC6BF] hover:bg-white/5 hover:text-[#F1F5F3]'
                  }`}
                >
                  {isEditing ? (
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        commitEdit(chat.id);
                      }}
                      className="flex w-full items-center gap-1 p-1.5"
                    >
                      <input
                        type="text"
                        value={editingTitle}
                        onChange={(e) => setEditingTitle(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Escape') cancelEdit();
                        }}
                        aria-label="New chat title"
                        autoFocus
                        className="h-8 min-w-0 flex-1 rounded-lg border border-[#22E56B]/60 bg-[#0A0C0B] px-2 text-xs text-[#F1F5F3] focus:outline-none"
                      />
                      <button
                        type="submit"
                        aria-label="Save chat title"
                        className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#22E56B]/15 text-[#22E56B] hover:bg-[#22E56B]/25 cursor-pointer"
                      >
                        <Check className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={cancelEdit}
                        aria-label="Cancel rename"
                        className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-[#9AA7A0] hover:bg-white/8 cursor-pointer"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </form>
                  ) : (
                    <>
                      <button
                        type="button"
                        onClick={() => {
                          onSelectChat(chat.id);
                          onCloseMobile();
                        }}
                        className="flex min-w-0 flex-1 items-start gap-2.5 px-2.5 py-2.5 text-left cursor-pointer"
                      >
                        <MessageSquare
                          className={`mt-0.5 h-3.5 w-3.5 shrink-0 ${
                            isActive ? 'text-[#22E56B]' : 'text-[#6E7B74]'
                          }`}
                          aria-hidden="true"
                        />
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-[13px] font-medium leading-tight">
                            {chat.title}
                          </span>
                          <span className="mt-1 block text-[11px] text-[#6E7B74] tabular-nums">
                            {formatRelativeTime(chat.updatedAt)}
                            {chat.messages.length > 0 && ` · ${chat.messages.length} msgs`}
                          </span>
                        </span>
                      </button>

                      <div className="flex shrink-0 items-center pr-1.5 sm:absolute sm:right-1.5 sm:top-1/2 sm:-translate-y-1/2 sm:rounded-lg sm:bg-[#161D19]/95 sm:pl-1 sm:pr-0.5 sm:hidden sm:group-hover:flex sm:group-focus-within:flex">
                        <button
                          type="button"
                          onClick={() => startEditing(chat)}
                          aria-label={`Rename chat "${chat.title}"`}
                          className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[#8D9B93] hover:bg-white/10 hover:text-[#F1F5F3] cursor-pointer"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteChat(chat.id)}
                          aria-label={`Delete chat "${chat.title}"`}
                          className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[#8D9B93] hover:bg-red-500/15 hover:text-red-300 cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </div>

      {/* Bottom upgrade + brand attribution */}
      <div className="border-t border-white/8 p-3 space-y-2.5">
        <button
          type="button"
          onClick={() => handleNav('subscription')}
          className={`flex w-full items-center gap-3 rounded-xl border px-3 py-2.5 text-left transition-colors cursor-pointer ${
            activeView === 'subscription'
              ? 'border-[#22E56B]/60 bg-[#22E56B]/12'
              : 'border-white/10 bg-[#141917] hover:border-[#22E56B]/40 hover:bg-[#19211D]'
          }`}
        >
          <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#22E56B]/15 text-[#22E56B]">
            <Zap className="h-4 w-4" aria-hidden="true" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block truncate text-[13px] font-semibold text-[#F1F5F3]">
              Upgrade to TURBO PRO
            </span>
            <span className="block text-[11px] text-[#9AA7A0] tabular-nums">
              Planned · ৳200/month
            </span>
          </span>
        </button>

        <p className="px-1 text-center text-[11px] text-[#6E7B74]">
          Made By Mx7 Devlopments inc.
        </p>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop sidebar */}
      <aside className="hidden lg:flex lg:w-[272px] lg:shrink-0 lg:flex-col h-screen sticky top-0">
        {sidebarContent}
      </aside>

      {/* Mobile slide-over drawer */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-50 flex lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="REMAXai navigation sidebar"
        >
          <button
            type="button"
            aria-label="Dismiss sidebar overlay"
            onClick={onCloseMobile}
            className="fixed inset-0 bg-black/70 backdrop-blur-xs cursor-pointer"
          />
          <div className="relative z-10 h-full w-[min(86vw,300px)] animate-fade-up">
            {sidebarContent}
          </div>
        </div>
      )}
    </>
  );
}
