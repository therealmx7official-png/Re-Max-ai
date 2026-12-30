import {
  Check,
  Compass,
  Crown,
  Globe,
  Image as ImageIcon,
  MessageSquare,
  Mic,
  Pencil,
  Plus,
  Search,
  Settings,
  ShieldCheck,
  Trash2,
  User,
  X,
} from 'lucide-react';
import { useState } from 'react';
import type { AppView, AuthUser, ChatConversation } from '../types';
import { filterConversations, formatRelativeTime } from '../utils/chatLogic';
import { RemaxLogo } from './RemaxLogo';
import { TierBadge } from './TierBadge';

interface SidebarProps {
  conversations: ChatConversation[];
  activeChatId: string | null;
  activeView: AppView;
  user: AuthUser | null;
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
  user,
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

  const commitEdit = (chatId: string) => {
    if (editingTitle.trim()) onRenameChat(chatId, editingTitle);
    setEditingId(null);
    setEditingTitle('');
  };

  const handleNav = (view: AppView) => {
    onNavigate(view);
    onCloseMobile();
  };

  const navItems: Array<{ view: AppView; label: string; icon: React.ReactNode }> = [
    { view: 'images', label: 'Image Studio', icon: <ImageIcon className="h-4 w-4 shrink-0" /> },
    { view: 'research', label: 'Deep Research', icon: <Globe className="h-4 w-4 shrink-0" /> },
    { view: 'voice', label: 'Voice', icon: <Mic className="h-4 w-4 shrink-0" /> },
    { view: 'explore', label: 'Explore', icon: <Compass className="h-4 w-4 shrink-0" /> },
    { view: 'subscriptions', label: 'Plans', icon: <Crown className="h-4 w-4 shrink-0" /> },
    { view: 'profile', label: 'Profile', icon: <User className="h-4 w-4 shrink-0" /> },
    { view: 'settings', label: 'Settings', icon: <Settings className="h-4 w-4 shrink-0" /> },
  ];

  const sidebarContent = (
    <div className="flex h-full w-full flex-col border-r border-[#27332B] bg-[#101512]">
      {/* Brand Header */}
      <div className="flex items-center justify-between px-4 pt-4 pb-3">
        <button
          type="button"
          onClick={() => handleNav('chat')}
          aria-label="REMAXai home"
          className="cursor-pointer rounded-lg"
        >
          <RemaxLogo size="md" />
        </button>
        <button
          type="button"
          onClick={onCloseMobile}
          aria-label="Close sidebar"
          className="inline-flex h-10 w-10 items-center justify-center rounded-lg text-[#A1ACA4] hover:bg-white/5 hover:text-[#F5F7F4] lg:hidden cursor-pointer"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      {/* Primary Action + Search */}
      <div className="space-y-2.5 px-3 pb-3">
        <button
          type="button"
          onClick={() => {
            onNewChat();
            onCloseMobile();
          }}
          className="flex h-10 w-full items-center justify-center gap-2 rounded-xl bg-[#B7FF45] px-4 text-sm font-semibold text-[#090B0A] transition-colors hover:bg-[#C8FF6B] cursor-pointer whitespace-nowrap"
        >
          <Plus className="h-4 w-4 stroke-[2.5]" />
          <span>New Chat</span>
        </button>

        <div className="relative">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#738077]"
            aria-hidden="true"
          />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search chats"
            aria-label="Search chats"
            className="h-9 w-full rounded-xl border border-[#27332B] bg-[#090B0A] pl-9 pr-3 text-xs text-[#F5F7F4] placeholder:text-[#738077] focus:border-[#B7FF45]/50 focus:outline-none"
          />
        </div>
      </div>

      {/* Main Navigation */}
      <nav aria-label="Main navigation" className="space-y-0.5 border-b border-[#27332B] px-3 pb-3">
        {navItems.map((item) => {
          const active = activeView === item.view;
          return (
            <button
              key={item.view}
              type="button"
              onClick={() => handleNav(item.view)}
              className={`flex h-9 w-full items-center gap-2.5 rounded-xl px-3 text-[13px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
                active
                  ? 'bg-[#171F1A] text-[#F5F7F4] border border-[#27332B]'
                  : 'text-[#A1ACA4] hover:bg-[#171F1A]/60 hover:text-[#F5F7F4]'
              }`}
            >
              <span className={active ? 'text-[#B7FF45]' : 'text-[#738077]'}>{item.icon}</span>
              <span>{item.label}</span>
            </button>
          );
        })}

        {user?.isOwner && (
          <button
            type="button"
            onClick={() => handleNav('admin')}
            className={`flex h-9 w-full items-center gap-2.5 rounded-xl px-3 text-[13px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
              activeView === 'admin'
                ? 'bg-[#B7FF45]/15 text-[#B7FF45] border border-[#B7FF45]/40'
                : 'text-[#B7FF45]/90 hover:bg-[#B7FF45]/10'
            }`}
          >
            <ShieldCheck className="h-4 w-4 shrink-0" />
            <span>OWNER Admin</span>
          </button>
        )}
      </nav>

      {/* Recent Chats */}
      <div className="flex-1 overflow-y-auto px-3 py-3">
        <div className="mb-2 flex items-center justify-between px-2">
          <span className="text-[11px] font-medium text-[#738077]">Recent Chats</span>
          {filtered.length > 0 && (
            <span className="text-[11px] text-[#738077] tabular-nums">{filtered.length}</span>
          )}
        </div>

        {filtered.length === 0 ? (
          <div className="px-2 py-6 text-center text-xs text-[#738077]">
            {searchQuery.trim()
              ? 'No chats match your search.'
              : 'Your conversations will appear here.'}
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
                      ? 'bg-[#171F1A] text-[#F5F7F4]'
                      : 'text-[#BAC6BF] hover:bg-white/5 hover:text-[#F5F7F4]'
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
                          if (e.key === 'Escape') {
                            setEditingId(null);
                            setEditingTitle('');
                          }
                        }}
                        autoFocus
                        aria-label="New chat title"
                        className="h-7 min-w-0 flex-1 rounded-lg border border-[#B7FF45]/60 bg-[#090B0A] px-2 text-xs text-[#F5F7F4] focus:outline-none"
                      />
                      <button
                        type="submit"
                        aria-label="Save chat title"
                        className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-[#B7FF45]/15 text-[#B7FF45] cursor-pointer"
                      >
                        <Check className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingId(null)}
                        aria-label="Cancel rename"
                        className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-[#A1ACA4] cursor-pointer"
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
                        className="flex min-w-0 flex-1 items-start gap-2 px-2.5 py-2 text-left cursor-pointer"
                      >
                        <MessageSquare
                          className={`mt-0.5 h-3.5 w-3.5 shrink-0 ${
                            isActive ? 'text-[#B7FF45]' : 'text-[#738077]'
                          }`}
                        />
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-[12.5px] font-medium leading-tight">
                            {chat.title}
                          </span>
                          <span className="mt-0.5 block text-[10.5px] text-[#738077] tabular-nums">
                            {formatRelativeTime(chat.updatedAt)}
                          </span>
                        </span>
                      </button>

                      <div className="flex shrink-0 items-center pr-1 sm:hidden sm:group-hover:flex">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingId(chat.id);
                            setEditingTitle(chat.title);
                          }}
                          aria-label={`Rename ${chat.title}`}
                          className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-[#A1ACA4] hover:text-[#F5F7F4] cursor-pointer"
                        >
                          <Pencil className="h-3 w-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteChat(chat.id)}
                          aria-label={`Delete ${chat.title}`}
                          className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-[#A1ACA4] hover:text-[#FF626C] cursor-pointer"
                        >
                          <Trash2 className="h-3 w-3" />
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

      {/* Account Badge Footer */}
      <div className="space-y-2.5 border-t border-[#27332B] p-3">
        <button
          type="button"
          onClick={() => handleNav(user ? 'profile' : 'subscriptions')}
          className="flex w-full items-center gap-2.5 rounded-xl border border-[#27332B] bg-[#171F1A] px-3 py-2 text-left transition-colors hover:border-[#B7FF45]/45 cursor-pointer"
        >
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#090B0A] text-xs font-bold text-[#B7FF45]">
            {user ? user.displayName.slice(0, 1).toUpperCase() : <Crown className="h-4 w-4" />}
          </span>
          <span className="min-w-0 flex-1 space-y-0.5">
            <span className="block truncate text-xs font-semibold text-[#F5F7F4]">
              {user ? user.displayName : 'Upgrade & Plans'}
            </span>
            <TierBadge badge={user ? user.effectiveBadge : 'FREE'} compact />
          </span>
        </button>

        <p className="px-1 text-center text-[10.5px] text-[#738077]">
          Made By Mx7 Devlopments inc.
        </p>
      </div>
    </div>
  );

  return (
    <>
      <aside className="sticky top-0 hidden h-screen lg:flex lg:w-[272px] lg:shrink-0 lg:flex-col">
        {sidebarContent}
      </aside>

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
            className="fixed inset-0 bg-black/75 backdrop-blur-xs cursor-pointer"
          />
          <div className="relative z-10 h-full w-[min(86vw,296px)] animate-fade-up">
            {sidebarContent}
          </div>
        </div>
      )}
    </>
  );
}
