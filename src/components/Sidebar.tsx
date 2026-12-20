import React from 'react';
import {
  Blocks,
  Bot,
  Calendar,
  Code2,
  GitBranch,
  Globe,
  LayoutDashboard,
  Mail,
  Settings,
  Table2,
  X,
} from 'lucide-react';
import type { NavPageId } from '../types/nexa';
import { USER_AVATAR_URL } from '../data/initialState';

interface NavItem {
  id: NavPageId;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  group: 'Core' | 'Tools' | 'System';
}

const NAV_ITEMS: NavItem[] = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard, group: 'Core' },
  { id: 'assistant', label: 'AI Assistant', icon: Bot, group: 'Core' },
  { id: 'workflows', label: 'Workflows', icon: GitBranch, group: 'Core' },
  { id: 'integrations', label: 'MCP Integrations', icon: Blocks, group: 'Core' },
  { id: 'gmail', label: 'Gmail Assistant', icon: Mail, group: 'Tools' },
  { id: 'sheets', label: 'Google Sheets', icon: Table2, group: 'Tools' },
  { id: 'calendar', label: 'Google Calendar', icon: Calendar, group: 'Tools' },
  { id: 'research', label: 'Web Research', icon: Globe, group: 'Tools' },
  { id: 'code', label: 'Code Assistant', icon: Code2, group: 'Tools' },
  { id: 'settings', label: 'Settings', icon: Settings, group: 'System' },
];

export function NexaLogoMark({ className = 'h-7 w-7' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 32 32"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="nexaMarkGrad" x1="0" y1="0" x2="32" y2="32" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#4F46E5" />
          <stop offset="100%" stopColor="#7C3AED" />
        </linearGradient>
      </defs>
      <rect width="32" height="32" rx="8" fill="url(#nexaMarkGrad)" />
      <path
        d="M9.5 22.5V9.5L16 17.5L22.5 9.5V22.5"
        stroke="white"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="22.5" cy="9.5" r="2" fill="#93C5FD" />
    </svg>
  );
}

interface SidebarProps {
  activePage: NavPageId;
  onSelectPage: (page: NavPageId) => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  profileName: string;
  profileEmail: string;
}

export function Sidebar({
  activePage,
  onSelectPage,
  mobileOpen,
  onCloseMobile,
  profileName,
  profileEmail,
}: SidebarProps) {
  const groups: Array<'Core' | 'Tools' | 'System'> = ['Core', 'Tools', 'System'];

  const handleClick = (id: NavPageId) => {
    onSelectPage(id);
    onCloseMobile();
  };

  const navContent = (
    <div className="flex h-full flex-col bg-white dark:bg-[#0B1120] border-r border-slate-200 dark:border-slate-800/90">
      <div className="flex h-16 items-center justify-between px-5 border-b border-slate-200 dark:border-slate-800/90">
        <button
          type="button"
          onClick={() => handleClick('dashboard')}
          className="flex items-center gap-2.5 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 rounded-lg"
        >
          <NexaLogoMark className="h-7 w-7 shrink-0" />
          <span className="font-display text-[17px] font-bold tracking-tight text-slate-900 dark:text-white whitespace-nowrap shrink-0">
            Nexa AI
          </span>
        </button>
        <button
          type="button"
          onClick={onCloseMobile}
          aria-label="Close navigation menu"
          className="lg:hidden rounded-lg p-1.5 text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-5" aria-label="Main navigation">
        {groups.map((group) => (
          <div key={group}>
            <div className="px-3 pb-1.5 text-[11px] font-medium text-slate-500 dark:text-slate-500">
              {group === 'Core' ? 'Workspace' : group === 'Tools' ? 'Connected Tools' : 'Account'}
            </div>
            <ul className="space-y-0.5">
              {NAV_ITEMS.filter((item) => item.group === group).map((item) => {
                const Icon = item.icon;
                const active = activePage === item.id;
                return (
                  <li key={item.id}>
                    <button
                      type="button"
                      onClick={() => handleClick(item.id)}
                      className={`flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-[13.5px] font-medium transition-colors whitespace-nowrap shrink-0 ${
                        active
                          ? 'bg-indigo-600 text-white'
                          : 'text-slate-700 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800/70 dark:hover:text-white'
                      }`}
                    >
                      <Icon
                        className={`h-4 w-4 shrink-0 ${
                          active ? 'text-white' : 'text-slate-500 dark:text-slate-400'
                        }`}
                      />
                      <span className="truncate">{item.label}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>

      <div className="border-t border-slate-200 dark:border-slate-800/90 p-3">
        <button
          type="button"
          onClick={() => handleClick('settings')}
          className="flex w-full items-center gap-3 rounded-lg p-2 text-left hover:bg-slate-100 dark:hover:bg-slate-800/60 transition-colors"
        >
          <div className="h-9 w-9 shrink-0 overflow-hidden rounded-full border border-slate-200 dark:border-slate-700 bg-gradient-to-br from-indigo-600 to-purple-600 flex items-center justify-center text-white text-xs font-semibold">
            <img
              src={USER_AVATAR_URL}
              alt={profileName}
              referrerPolicy="no-referrer"
              className="h-full w-full object-cover"
              onError={(e) => {
                e.currentTarget.style.display = 'none';
              }}
            />
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-[13px] font-semibold text-slate-900 dark:text-white">
              {profileName}
            </p>
            <p className="truncate text-[11.5px] text-slate-500 dark:text-slate-400">
              {profileEmail}
            </p>
          </div>
        </button>
      </div>
    </div>
  );

  return (
    <>
      <aside className="hidden lg:block lg:w-64 lg:shrink-0 h-screen sticky top-0">
        {navContent}
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside className="relative z-10 w-72 max-w-[85vw] h-full">{navContent}</aside>
        </div>
      )}
    </>
  );
}
