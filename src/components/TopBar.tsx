import React from 'react';
import { Menu, Moon, Plus, Sun } from 'lucide-react';
import type { NavPageId } from '../types/nexa';

const PAGE_LABELS: Record<NavPageId, { title: string; section: string }> = {
  dashboard: { title: 'Dashboard', section: 'Workspace' },
  assistant: { title: 'AI Assistant', section: 'Workspace' },
  workflows: { title: 'Workflows', section: 'Workspace' },
  integrations: { title: 'MCP Integrations', section: 'Workspace' },
  gmail: { title: 'Gmail Assistant', section: 'Tools' },
  sheets: { title: 'Google Sheets', section: 'Tools' },
  calendar: { title: 'Google Calendar', section: 'Tools' },
  research: { title: 'Web Research', section: 'Tools' },
  code: { title: 'Code Assistant', section: 'Tools' },
  settings: { title: 'Settings', section: 'Account' },
};

interface TopBarProps {
  activePage: NavPageId;
  theme: 'dark' | 'light';
  onToggleTheme: () => void;
  onOpenMobileMenu: () => void;
  onNewChat: () => void;
}

export function TopBar({
  activePage,
  theme,
  onToggleTheme,
  onOpenMobileMenu,
  onNewChat,
}: TopBarProps) {
  const info = PAGE_LABELS[activePage];

  return (
    <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800/90 bg-white/90 dark:bg-[#070B14]/90 backdrop-blur-md px-4 sm:px-6 lg:px-8">
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          aria-label="Open navigation menu"
          className="lg:hidden inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300"
        >
          <Menu className="h-4.5 w-4.5" />
        </button>
        <div className="flex items-center gap-2 text-sm min-w-0">
          <span className="hidden sm:inline text-slate-500 dark:text-slate-400 whitespace-nowrap shrink-0">
            {info.section}
          </span>
          <span className="hidden sm:inline text-slate-300 dark:text-slate-600" aria-hidden="true">
            /
          </span>
          <h1 className="font-display text-[15px] font-semibold text-slate-900 dark:text-white truncate">
            {info.title}
          </h1>
        </div>
      </div>

      <div className="flex items-center gap-2.5 shrink-0">
        <button
          type="button"
          onClick={onToggleTheme}
          aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
          className="inline-flex h-9 items-center gap-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
        >
          {theme === 'dark' ? (
            <>
              <Sun className="h-3.5 w-3.5 text-amber-400" />
              <span className="hidden sm:inline">Light</span>
            </>
          ) : (
            <>
              <Moon className="h-3.5 w-3.5 text-indigo-600" />
              <span className="hidden sm:inline">Dark</span>
            </>
          )}
        </button>

        <button
          type="button"
          onClick={onNewChat}
          className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 text-xs font-semibold text-white hover:bg-indigo-500 transition-colors whitespace-nowrap shrink-0"
        >
          <Plus className="h-3.5 w-3.5" />
          <span>New Chat</span>
        </button>
      </div>
    </header>
  );
}
