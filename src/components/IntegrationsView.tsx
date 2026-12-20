import React, { useState } from 'react';
import {
  ArrowRight,
  Calculator,
  Calendar,
  CheckCircle2,
  CircleOff,
  Code2,
  Globe,
  Loader2,
  Mail,
  RefreshCw,
  Server,
  Table2,
  X,
} from 'lucide-react';
import type { IntegrationInfo, McpServerStatusView, NavPageId } from '../types/nexa';

function getToolIcon(id: string) {
  switch (id) {
    case 'gmail':
      return Mail;
    case 'sheets':
      return Table2;
    case 'calendar':
      return Calendar;
    case 'tavily':
      return Globe;
    case 'calculator':
      return Calculator;
    case 'code':
      return Code2;
    default:
      return Globe;
  }
}

function getToolPage(id: string): NavPageId | null {
  if (id === 'gmail') return 'gmail';
  if (id === 'sheets') return 'sheets';
  if (id === 'calendar') return 'calendar';
  if (id === 'tavily') return 'research';
  if (id === 'code') return 'code';
  return null;
}

interface IntegrationsViewProps {
  integrations: IntegrationInfo[];
  mcpServer: McpServerStatusView | null;
  onRefreshMcp: () => Promise<void>;
  onConnectMcp: (url: string) => Promise<void>;
  initialSelectedId?: string | null;
  onClearInitialSelected?: () => void;
  onOpenPage: (page: NavPageId) => void;
  onAskAgent: (prompt: string) => void;
}

export function IntegrationsView({
  integrations,
  mcpServer,
  onRefreshMcp,
  onConnectMcp,
  initialSelectedId,
  onClearInitialSelected,
  onOpenPage,
  onAskAgent,
}: IntegrationsViewProps) {
  const [filter, setFilter] = useState<string>('All');
  const [selectedId, setSelectedId] = useState<string | null>(initialSelectedId ?? null);
  const [calcExpr, setCalcExpr] = useState('250 * 45');
  const [calcResult, setCalcResult] = useState<string | null>(null);
  const [calcError, setCalcError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [showConnectForm, setShowConnectForm] = useState(false);
  const [mcpUrlInput, setMcpUrlInput] = useState('');
  const [mcpConnecting, setMcpConnecting] = useState(false);
  const [mcpError, setMcpError] = useState<string | null>(null);

  React.useEffect(() => {
    if (initialSelectedId) {
      setSelectedId(initialSelectedId);
      onClearInitialSelected?.();
    }
  }, [initialSelectedId, onClearInitialSelected]);

  const categories = ['All', 'Google Workspace', 'Search & Research', 'Compute & Dev'];
  const filtered =
    filter === 'All' ? integrations : integrations.filter((i) => i.category === filter);
  const selected = integrations.find((i) => i.id === selectedId) ?? null;

  const runQuickCalc = async (e: React.FormEvent) => {
    e.preventDefault();
    setCalcError(null);
    setCalcResult(null);
    try {
      const res = await fetch('/api/tools/calculate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ expression: calcExpr }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Invalid expression');
      setCalcResult(data.formatted);
    } catch (err) {
      setCalcError(err instanceof Error ? err.message : 'Calculation failed');
    }
  };

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            MCP Integrations
          </h2>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Inspect live built-in tools and configure Model Context Protocol servers for external services.
          </p>
        </div>

        <div className="flex items-center gap-1 rounded-lg bg-slate-200/70 dark:bg-slate-800/80 p-1 overflow-x-auto">
          {categories.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setFilter(cat)}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                filter === cat
                  ? 'bg-white dark:bg-[#0D1426] text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      {/* Live n8n MCP Server Panel */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1426] p-5 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="flex items-start gap-3.5 min-w-0">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-indigo-500/10 text-indigo-600 dark:text-indigo-400">
              <Server className="h-5 w-5" />
            </span>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                  n8n MCP Server
                </h3>
                <span className="text-slate-300 dark:text-slate-600" aria-hidden="true">·</span>
                {mcpServer?.connected ? (
                  <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-600 dark:text-emerald-400">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Connected
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-600 dark:text-amber-400">
                    <CircleOff className="h-3.5 w-3.5" />
                    {mcpServer?.configured ? 'Connection Error' : 'Not Configured'}
                  </span>
                )}
              </div>
              <p className="mt-1 font-mono text-xs text-slate-500 dark:text-slate-400 truncate">
                {mcpServer?.maskedUrl
                  ? `${mcpServer.maskedUrl} · ${mcpServer.serverName || 'MCP Server'} (${mcpServer.protocolVersion || 'Streamable HTTP'})`
                  : 'No external MCP Server URL configured yet.'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              disabled={refreshing}
              onClick={async () => {
                setRefreshing(true);
                setMcpError(null);
                try {
                  await onRefreshMcp();
                } catch (err) {
                  setMcpError(err instanceof Error ? err.message : 'Refresh failed.');
                } finally {
                  setRefreshing(false);
                }
              }}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-60 whitespace-nowrap shrink-0"
            >
              {refreshing ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <RefreshCw className="h-3.5 w-3.5" />
              )}
              Refresh Tools
            </button>
            <button
              type="button"
              onClick={() => setShowConnectForm((v) => !v)}
              className="rounded-lg bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-indigo-500 whitespace-nowrap shrink-0"
            >
              {showConnectForm ? 'Close' : mcpServer?.connected ? 'Update URL' : 'Connect URL'}
            </button>
          </div>
        </div>

        {mcpServer?.error && (
          <p className="text-xs text-rose-600 dark:text-rose-400">{mcpServer.error}</p>
        )}
        {mcpError && <p className="text-xs text-rose-600 dark:text-rose-400">{mcpError}</p>}

        {mcpServer?.tools && mcpServer.tools.length > 0 && (
          <div className="border-t border-slate-100 dark:border-slate-800 pt-3.5">
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400 mb-2">
              Discovered Tools ({mcpServer.tools.length})
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
              {mcpServer.tools.map((tool) => (
                <div
                  key={tool.name}
                  className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#070C17] px-3.5 py-2.5"
                >
                  <p className="font-mono text-xs font-semibold text-indigo-600 dark:text-indigo-400 truncate">
                    {tool.name}
                  </p>
                  <p className="mt-0.5 text-[11.5px] text-slate-500 dark:text-slate-400 truncate">
                    {tool.description || 'MCP executable tool'}
                  </p>
                </div>
              ))}
            </div>
          </div>
        )}

        {showConnectForm && (
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (!mcpUrlInput.trim()) return;
              setMcpConnecting(true);
              setMcpError(null);
              try {
                await onConnectMcp(mcpUrlInput.trim());
                setMcpUrlInput('');
                setShowConnectForm(false);
              } catch (err) {
                setMcpError(err instanceof Error ? err.message : 'Unable to connect.');
              } finally {
                setMcpConnecting(false);
              }
            }}
            className="border-t border-slate-100 dark:border-slate-800 pt-4 flex flex-col sm:flex-row gap-2.5"
          >
            <input
              type="url"
              required
              value={mcpUrlInput}
              onChange={(e) => setMcpUrlInput(e.target.value)}
              placeholder="https://your-instance.app.n8n.cloud/mcp/..."
              className="flex-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#070B14] px-3.5 py-2 font-mono text-xs text-slate-900 dark:text-white focus:border-indigo-500 focus:outline-none"
            />
            <button
              type="submit"
              disabled={mcpConnecting}
              className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-500 disabled:opacity-60 whitespace-nowrap shrink-0"
            >
              {mcpConnecting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              Test & Connect
            </button>
          </form>
        )}
      </section>

      {/* Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
        {filtered.map((item) => {
          const Icon = getToolIcon(item.id);
          const ready = item.status === 'connected' || item.status === 'builtin';
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setSelectedId(item.id)}
              className="group flex flex-col text-left rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1426] p-6 hover:border-indigo-400 dark:hover:border-indigo-500/70 transition-colors"
            >
              <div className="flex items-start justify-between gap-3 w-full">
                <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-indigo-500/10 text-indigo-600 dark:text-indigo-400">
                  <Icon className="h-5 w-5" />
                </span>
                <span
                  className={`inline-flex items-center gap-1.5 text-xs font-medium whitespace-nowrap shrink-0 ${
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

              <h3 className="mt-4 font-display text-base font-semibold text-slate-900 dark:text-white">
                {item.name}
              </h3>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                {item.category} · {item.transport}
              </p>

              <p className="mt-3 text-sm leading-relaxed text-slate-600 dark:text-slate-300 flex-1">
                {item.description}
              </p>

              <div className="mt-5 flex items-center justify-between border-t border-slate-100 dark:border-slate-800 pt-3.5 w-full text-xs">
                <span className="font-mono text-slate-500 dark:text-slate-400 tabular-nums">
                  {item.mcpTools.length} MCP {item.mcpTools.length === 1 ? 'tool' : 'tools'}
                </span>
                <span className="inline-flex items-center gap-1 font-medium text-indigo-600 dark:text-indigo-400 group-hover:translate-x-0.5 transition-transform">
                  Details
                  <ArrowRight className="h-3.5 w-3.5" />
                </span>
              </div>
            </button>
          );
        })}
      </div>

      {/* Integration Details Drawer */}
      {selected && (
        <div className="fixed inset-0 z-50 flex justify-end">
          <div
            className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs"
            onClick={() => setSelectedId(null)}
            aria-hidden="true"
          />
          <div className="relative z-10 flex h-full w-full max-w-lg flex-col bg-white dark:bg-[#0B1120] border-l border-slate-200 dark:border-slate-800 shadow-2xl">
            <div className="flex items-start justify-between gap-4 border-b border-slate-200 dark:border-slate-800 p-6">
              <div>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {selected.category} · {selected.transport}
                </p>
                <h3 className="mt-1 font-display text-xl font-bold text-slate-900 dark:text-white">
                  {selected.name}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setSelectedId(null)}
                aria-label="Close integration details"
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-6 space-y-6">
              <div className="flex items-center gap-2 text-sm font-medium">
                {selected.status === 'not_connected' ? (
                  <span className="inline-flex items-center gap-1.5 text-amber-600 dark:text-amber-400">
                    <CircleOff className="h-4 w-4" />
                    {selected.statusLabel}
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1.5 text-emerald-600 dark:text-emerald-400">
                    <CheckCircle2 className="h-4 w-4" />
                    {selected.statusLabel}
                  </span>
                )}
                <span className="text-slate-400">·</span>
                <span className="font-mono text-xs text-slate-500 dark:text-slate-400">
                  {selected.endpointPath}
                </span>
              </div>

              <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                {selected.description}
              </p>

              {selected.sampleNote && (
                <div className="rounded-lg border border-amber-300/70 dark:border-amber-700/60 bg-amber-50 dark:bg-amber-950/30 p-3.5 text-xs leading-relaxed text-amber-800 dark:text-amber-200">
                  {selected.sampleNote}
                </div>
              )}

              <div>
                <h4 className="font-display text-sm font-semibold text-slate-900 dark:text-white mb-2.5">
                  Capabilities
                </h4>
                <ul className="space-y-1.5 text-sm text-slate-600 dark:text-slate-300 list-disc pl-5">
                  {selected.capabilities.map((cap) => (
                    <li key={cap}>{cap}</li>
                  ))}
                </ul>
              </div>

              <div>
                <h4 className="font-display text-sm font-semibold text-slate-900 dark:text-white mb-2.5">
                  MCP Tool Schemas
                </h4>
                <div className="space-y-2.5">
                  {selected.mcpTools.map((t) => (
                    <div
                      key={t.name}
                      className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#070C17] p-3"
                    >
                      <p className="font-mono text-xs font-semibold text-indigo-600 dark:text-indigo-400">
                        {t.name}({t.parameters.join(', ')})
                      </p>
                      <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
                        {t.description}
                      </p>
                    </div>
                  ))}
                </div>
              </div>

              {selected.envVars.length > 0 && (
                <div>
                  <h4 className="font-display text-sm font-semibold text-slate-900 dark:text-white mb-2">
                    Required Environment Variables
                  </h4>
                  <div className="flex flex-wrap gap-2">
                    {selected.envVars.map((v) => (
                      <code
                        key={v}
                        className="rounded bg-slate-100 dark:bg-slate-800 px-2 py-1 font-mono text-xs text-slate-800 dark:text-slate-200"
                      >
                        {v}
                      </code>
                    ))}
                  </div>
                </div>
              )}

              <div>
                <h4 className="font-display text-sm font-semibold text-slate-900 dark:text-white mb-2.5">
                  Connection Instructions
                </h4>
                <ol className="space-y-2 text-xs leading-relaxed text-slate-600 dark:text-slate-300 list-decimal pl-5">
                  {selected.setupSteps.map((step) => (
                    <li key={step}>{step}</li>
                  ))}
                </ol>
              </div>

              {/* Interactive live tester for Calculator */}
              {selected.id === 'calculator' && (
                <div className="border-t border-slate-200 dark:border-slate-800 pt-4">
                  <h4 className="font-display text-sm font-semibold text-slate-900 dark:text-white mb-2.5">
                    Test Calculator Tool
                  </h4>
                  <form onSubmit={runQuickCalc} className="flex gap-2">
                    <input
                      type="text"
                      value={calcExpr}
                      onChange={(e) => setCalcExpr(e.target.value)}
                      className="flex-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#070B14] px-3 py-2 font-mono text-sm text-slate-900 dark:text-white focus:border-indigo-500 focus:outline-none"
                    />
                    <button
                      type="submit"
                      className="rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-500 whitespace-nowrap shrink-0"
                    >
                      Calculate
                    </button>
                  </form>
                  {calcResult && (
                    <p className="mt-2 font-mono text-sm text-emerald-600 dark:text-emerald-400 tabular-nums">
                      Result: {calcResult}
                    </p>
                  )}
                  {calcError && (
                    <p className="mt-2 text-xs text-rose-600 dark:text-rose-400">{calcError}</p>
                  )}
                </div>
              )}
            </div>

            <div className="flex items-center justify-end gap-2.5 border-t border-slate-200 dark:border-slate-800 p-4">
              {getToolPage(selected.id) && (
                <button
                  type="button"
                  onClick={() => {
                    const target = getToolPage(selected.id);
                    setSelectedId(null);
                    if (target) onOpenPage(target);
                  }}
                  className="rounded-lg border border-slate-300 dark:border-slate-700 px-4 py-2 text-xs font-semibold text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800"
                >
                  Open Workspace
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  const prompts: Record<string, string> = {
                    gmail: 'Summarize my unread Gmail messages.',
                    sheets: 'Read data from my Google Sheet.',
                    calendar: 'Create a meeting in Google Calendar tomorrow.',
                    tavily: 'Search the web for the latest AI trends.',
                    calculator: 'Calculate 250 multiplied by 45.',
                    code: 'Generate a Python script for data analysis.',
                  };
                  setSelectedId(null);
                  onAskAgent(prompts[selected.id] || `Use ${selected.name}.`);
                }}
                className="rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-500"
              >
                Try in AI Assistant
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
