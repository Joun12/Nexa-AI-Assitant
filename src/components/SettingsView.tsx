import React, { useState } from 'react';
import { CheckCircle2, CircleOff, Moon, Sun, Trash2 } from 'lucide-react';
import type {
  AiProviderPreference,
  AiProviderStatus,
  IntegrationInfo,
  McpServerStatusView,
} from '../types/nexa';
import { USER_AVATAR_URL } from '../data/initialState';

interface SettingsViewProps {
  profileName: string;
  profileEmail: string;
  onUpdateProfile: (name: string, email: string) => void;
  theme: 'dark' | 'light';
  onSetTheme: (theme: 'dark' | 'light') => void;
  aiConfigured: boolean;
  modelName: string;
  providerStatus: AiProviderStatus | null;
  providerPreference: AiProviderPreference;
  onSetProviderPreference: (pref: AiProviderPreference) => void;
  mcpServer: McpServerStatusView | null;
  integrations: IntegrationInfo[];
  onResetWorkspace: () => void;
}

export function SettingsView({
  profileName,
  profileEmail,
  onUpdateProfile,
  theme,
  onSetTheme,
  aiConfigured,
  modelName,
  providerStatus,
  providerPreference,
  onSetProviderPreference,
  mcpServer,
  integrations,
  onResetWorkspace,
}: SettingsViewProps) {
  const [nameDraft, setNameDraft] = useState(profileName);
  const [emailDraft, setEmailDraft] = useState(profileEmail);
  const [savedMsg, setSavedMsg] = useState(false);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    onUpdateProfile(nameDraft.trim() || 'Alex Morgan', emailDraft.trim() || profileEmail);
    setSavedMsg(true);
    setTimeout(() => setSavedMsg(false), 2000);
  };

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div>
        <h2 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
          Settings
        </h2>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
          Manage your workspace profile, visual theme, and inspect server-side integration readiness.
        </p>
      </div>

      {/* User Profile */}
      <form
        onSubmit={handleSave}
        className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1426] p-6 space-y-5"
      >
        <div className="flex items-center gap-4">
          <div className="h-14 w-14 overflow-hidden rounded-full border border-slate-200 dark:border-slate-700 bg-indigo-600">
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
          <div>
            <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">
              Workspace Profile
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Stored locally in your browser preferences.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="text-xs font-medium text-slate-600 dark:text-slate-400">
              Display Name
            </label>
            <input
              type="text"
              value={nameDraft}
              onChange={(e) => setNameDraft(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#070B14] px-3.5 py-2 text-sm text-slate-900 dark:text-white focus:border-indigo-500 focus:outline-none"
            />
          </div>
          <div>
            <label className="text-xs font-medium text-slate-600 dark:text-slate-400">
              Email Address
            </label>
            <input
              type="email"
              value={emailDraft}
              onChange={(e) => setEmailDraft(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#070B14] px-3.5 py-2 text-sm text-slate-900 dark:text-white focus:border-indigo-500 focus:outline-none"
            />
          </div>
        </div>

        <div className="flex items-center gap-3">
          <button
            type="submit"
            className="rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-500"
          >
            Save Profile
          </button>
          {savedMsg && (
            <span className="text-xs font-medium text-emerald-600 dark:text-emerald-400">
              Saved
            </span>
          )}
        </div>
      </form>

      {/* Appearance */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1426] p-6 space-y-4">
        <div>
          <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">
            Appearance
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Switch between Dark Navy and Light SaaS themes.
          </p>
        </div>

        <div className="grid grid-cols-2 gap-3 max-w-sm">
          <button
            type="button"
            onClick={() => onSetTheme('dark')}
            className={`flex items-center justify-center gap-2 rounded-lg border px-4 py-3 text-sm font-medium transition-colors ${
              theme === 'dark'
                ? 'border-indigo-500 bg-indigo-600/10 text-indigo-700 dark:text-indigo-300'
                : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
            }`}
          >
            <Moon className="h-4 w-4" />
            Dark Navy
          </button>
          <button
            type="button"
            onClick={() => onSetTheme('light')}
            className={`flex items-center justify-center gap-2 rounded-lg border px-4 py-3 text-sm font-medium transition-colors ${
              theme === 'light'
                ? 'border-indigo-500 bg-indigo-50 text-indigo-700 dark:text-indigo-300'
                : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
            }`}
          >
            <Sun className="h-4 w-4" />
            Light
          </button>
        </div>
      </section>

      {/* AI Engine & MCP Server Status */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1426] p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
          <div>
            <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">
              Server Engine & Connector Status
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Keys are managed strictly on the server via environment secrets (OPENAI_API_KEY or GEMINI_API_KEY).
            </p>
          </div>
          <div className="flex items-center gap-1 rounded-lg bg-slate-100 dark:bg-slate-800/80 p-1 shrink-0">
            {(['auto', 'openai', 'gemini'] as const).map((pref) => (
              <button
                key={pref}
                type="button"
                onClick={() => onSetProviderPreference(pref)}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  providerPreference === pref
                    ? 'bg-white dark:bg-[#0D1426] text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {pref === 'auto' ? 'Auto' : pref === 'openai' ? 'OpenAI' : 'Gemini'}
              </button>
            ))}
          </div>
        </div>

        <div className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
          <div className="flex items-center justify-between py-3">
            <div>
              <p className="font-medium text-slate-900 dark:text-white">
                OpenAI (ChatGPT)
              </p>
              <p className="font-mono text-xs text-slate-500 dark:text-slate-400">
                {providerStatus?.openaiModel || 'gpt-4o-mini'} · OPENAI_API_KEY
              </p>
            </div>
            <span
              className={`inline-flex items-center gap-1.5 text-xs font-medium ${
                providerStatus?.openaiConfigured
                  ? 'text-emerald-600 dark:text-emerald-400'
                  : 'text-amber-600 dark:text-amber-400'
              }`}
            >
              {providerStatus?.openaiConfigured ? (
                <CheckCircle2 className="h-4 w-4" />
              ) : (
                <CircleOff className="h-4 w-4" />
              )}
              {providerStatus?.openaiConfigured ? 'Configured on Server' : 'Add in Settings > Secrets'}
            </span>
          </div>

          <div className="flex items-center justify-between py-3">
            <div>
              <p className="font-medium text-slate-900 dark:text-white">Gemini AI Model</p>
              <p className="font-mono text-xs text-slate-500 dark:text-slate-400">
                {providerStatus?.geminiModel || modelName} · GEMINI_API_KEY
              </p>
            </div>
            <span
              className={`inline-flex items-center gap-1.5 text-xs font-medium ${
                providerStatus?.geminiConfigured ?? aiConfigured
                  ? 'text-emerald-600 dark:text-emerald-400'
                  : 'text-amber-600 dark:text-amber-400'
              }`}
            >
              {providerStatus?.geminiConfigured ?? aiConfigured ? (
                <CheckCircle2 className="h-4 w-4" />
              ) : (
                <CircleOff className="h-4 w-4" />
              )}
              {providerStatus?.geminiConfigured ?? aiConfigured
                ? 'Configured on Server'
                : 'Not Configured'}
            </span>
          </div>

          <div className="flex items-center justify-between py-3">
            <div>
              <p className="font-medium text-slate-900 dark:text-white">n8n MCP Server</p>
              <p className="font-mono text-xs text-slate-500 dark:text-slate-400">
                {mcpServer?.maskedUrl || 'N8N_MCP_SERVER_URL not set'}
              </p>
            </div>
            <span
              className={`inline-flex items-center gap-1.5 text-xs font-medium ${
                mcpServer?.connected
                  ? 'text-emerald-600 dark:text-emerald-400'
                  : 'text-amber-600 dark:text-amber-400'
              }`}
            >
              {mcpServer?.connected ? (
                <CheckCircle2 className="h-4 w-4" />
              ) : (
                <CircleOff className="h-4 w-4" />
              )}
              {mcpServer?.connected
                ? `Connected (${mcpServer.tools.length} tool${mcpServer.tools.length === 1 ? '' : 's'})`
                : 'Not Connected'}
            </span>
          </div>

          {integrations.map((item) => {
            const ready = item.status === 'connected' || item.status === 'builtin';
            return (
              <div key={item.id} className="flex items-center justify-between py-3">
                <div>
                  <p className="font-medium text-slate-900 dark:text-white">{item.name}</p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">{item.transport}</p>
                </div>
                <span
                  className={`inline-flex items-center gap-1.5 text-xs font-medium ${
                    ready
                      ? 'text-emerald-600 dark:text-emerald-400'
                      : 'text-amber-600 dark:text-amber-400'
                  }`}
                >
                  {ready ? (
                    <CheckCircle2 className="h-3.5 w-3.5" />
                  ) : (
                    <CircleOff className="h-3.5 w-3.5" />
                  )}
                  {item.statusLabel}
                </span>
              </div>
            );
          })}
        </div>
      </section>

      {/* Reset Local Data */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1426] p-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">
            Reset Local Workspace
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Clears locally saved conversations and restores default workflow templates.
          </p>
        </div>
        <button
          type="button"
          onClick={onResetWorkspace}
          className="inline-flex items-center gap-1.5 rounded-lg border border-rose-300 dark:border-rose-800 px-4 py-2 text-xs font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 whitespace-nowrap shrink-0"
        >
          <Trash2 className="h-3.5 w-3.5" />
          Reset Data
        </button>
      </section>
    </div>
  );
}
