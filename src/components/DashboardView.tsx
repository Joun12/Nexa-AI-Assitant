import React from 'react';
import {
  ArrowRight,
  Blocks,
  Bot,
  CheckCircle2,
  CircleOff,
  GitBranch,
  MessageSquare,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type {
  ConversationThread,
  IntegrationInfo,
  NavPageId,
  UsageRecord,
  WorkflowDefinition,
} from '../types/nexa';
import { ARCHITECTURE_CHAIN, WORKFLOW_BACKDROP_URL } from '../data/initialState';

interface DashboardViewProps {
  conversations: ConversationThread[];
  integrations: IntegrationInfo[];
  workflows: WorkflowDefinition[];
  usageData: UsageRecord[];
  aiConfigured: boolean;
  totalAgentRuns: number;
  theme: 'dark' | 'light';
  onNavigate: (page: NavPageId) => void;
  onSelectConversation: (id: string) => void;
  onSelectIntegration: (id: string) => void;
}

export function DashboardView({
  conversations,
  integrations,
  workflows,
  usageData,
  aiConfigured,
  totalAgentRuns,
  theme,
  onNavigate,
  onSelectConversation,
  onSelectIntegration,
}: DashboardViewProps) {
  const readyCount = integrations.filter(
    (i) => i.status === 'connected' || i.status === 'builtin'
  ).length;
  const externalPendingCount = integrations.filter((i) => i.status === 'not_connected').length;
  const activeWorkflows = workflows.filter((w) => w.active).length;

  const isDark = theme === 'dark';

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      {/* Executive Welcome Hero */}
      <section className="relative overflow-hidden rounded-xl border border-slate-200 dark:border-slate-800 bg-[#0A1122] text-white">
        <img
          src={WORKFLOW_BACKDROP_URL}
          alt="Abstract layered workflow pathways"
          referrerPolicy="no-referrer"
          className="absolute inset-0 h-full w-full object-cover opacity-55"
          onError={(e) => {
            e.currentTarget.style.display = 'none';
          }}
        />
        <div
          className="absolute inset-0 bg-gradient-to-r from-[#070B14]/95 via-[#0B1224]/85 to-[#1E1B4B]/60"
          aria-hidden="true"
        />
        <div className="relative z-10 flex flex-col gap-6 p-6 sm:p-8 lg:flex-row lg:items-center lg:justify-between">
          <div className="max-w-2xl space-y-3">
            <p className="text-xs font-medium text-indigo-300">
              Nexa AI · Automation Workspace
            </p>
            <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-balance">
              One intelligent agent connected to your MCP tools.
            </h2>
            <p className="text-sm sm:text-[15px] leading-relaxed text-slate-300 max-w-xl">
              Route natural-language requests to deterministic math, live web research, code
              generation, and Google Workspace MCP connectors from a single command center.
            </p>
            <p className="text-xs text-slate-400">
              {aiConfigured
                ? 'AI engine ready (OpenAI / Gemini) · Live n8n MCP connector synced'
                : 'No AI key detected · Add OPENAI_API_KEY or GEMINI_API_KEY in Settings > Secrets'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => onNavigate('assistant')}
              className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-500 transition-colors whitespace-nowrap shrink-0"
            >
              <Bot className="h-4 w-4" />
              <span>Open AI Assistant</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      </section>

      {/* 4-Column KPI Row */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1426] p-5">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Total Agent Runs
          </p>
          <p className="mt-2 font-mono text-2xl font-semibold text-slate-900 dark:text-white tabular-nums">
            {totalAgentRuns}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Sample baseline · updates live
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1426] p-5">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Active Tools Ready
          </p>
          <p className="mt-2 font-mono text-2xl font-semibold text-slate-900 dark:text-white tabular-nums">
            {readyCount} / {integrations.length}
          </p>
          <p className="mt-1 text-xs text-emerald-600 dark:text-emerald-400">
            Calculator · Search · Code
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1426] p-5">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Awaiting MCP Setup
          </p>
          <p className="mt-2 font-mono text-2xl font-semibold text-slate-900 dark:text-white tabular-nums">
            {externalPendingCount}
          </p>
          <p className="mt-1 text-xs text-amber-600 dark:text-amber-400">
            Gmail · Sheets · Calendar
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1426] p-5">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Workflow Automation
          </p>
          <p className="mt-2 font-mono text-2xl font-semibold text-slate-900 dark:text-white tabular-nums">
            {activeWorkflows} / {workflows.length}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Visual pipelines configured
          </p>
        </div>
      </section>

      {/* Usage Chart + Architecture Flow */}
      <section className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        <div className="xl:col-span-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1426] p-6">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 mb-5">
            <div>
              <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                Usage Statistics
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Agent runs and MCP tool calls across the last 7 days · preview baseline
              </p>
            </div>
            <div className="flex items-center gap-4 text-xs text-slate-600 dark:text-slate-400">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-indigo-500" aria-hidden="true" />
                Agent runs
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-purple-500" aria-hidden="true" />
                Tool calls
              </span>
            </div>
          </div>

          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={usageData} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
                <defs>
                  <linearGradient id="nexaRunsGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#6366F1" stopOpacity={0.32} />
                    <stop offset="95%" stopColor="#6366F1" stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="nexaToolsGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#A855F7" stopOpacity={0.28} />
                    <stop offset="95%" stopColor="#A855F7" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid
                  strokeDasharray="3 3"
                  stroke={isDark ? '#1E293B' : '#E2E8F0'}
                  vertical={false}
                />
                <XAxis
                  dataKey="day"
                  stroke={isDark ? '#94A3B8' : '#64748B'}
                  fontSize={12}
                  tickLine={false}
                  axisLine={false}
                />
                <YAxis
                  stroke={isDark ? '#94A3B8' : '#64748B'}
                  fontSize={12}
                  tickLine={false}
                  axisLine={false}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: isDark ? '#0F172A' : '#FFFFFF',
                    borderColor: isDark ? '#334155' : '#E2E8F0',
                    borderRadius: 8,
                    fontSize: 12,
                    color: isDark ? '#F1F5F9' : '#0F172A',
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="toolCalls"
                  name="Tool calls"
                  stroke="#A855F7"
                  strokeWidth={2}
                  fill="url(#nexaToolsGrad)"
                />
                <Area
                  type="monotone"
                  dataKey="agentRuns"
                  name="Agent runs"
                  stroke="#6366F1"
                  strokeWidth={2}
                  fill="url(#nexaRunsGrad)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Workflow Automation Status */}
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1426] p-6 flex flex-col">
          <div className="flex items-center justify-between gap-2 mb-4">
            <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">
              Workflows
            </h3>
            <button
              type="button"
              onClick={() => onNavigate('workflows')}
              className="text-xs font-medium text-indigo-600 dark:text-indigo-400 hover:underline whitespace-nowrap shrink-0"
            >
              Open builder
            </button>
          </div>

          <div className="space-y-3 flex-1">
            {workflows.map((wf) => (
              <div
                key={wf.id}
                className="flex flex-col gap-1.5 border-b border-slate-100 dark:border-slate-800 pb-3 last:border-b-0 last:pb-0"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-2 text-sm font-medium text-slate-900 dark:text-white truncate">
                    <GitBranch className="h-3.5 w-3.5 text-indigo-500 shrink-0" />
                    <span className="truncate">{wf.name}</span>
                  </span>
                  <span
                    className={`text-xs font-medium shrink-0 ${
                      wf.active
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : 'text-slate-500 dark:text-slate-400'
                    }`}
                  >
                    {wf.active ? 'Active' : 'Draft'}
                  </span>
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400 line-clamp-2">
                  {wf.description}
                </p>
                <p className="text-[11px] font-mono text-slate-500 dark:text-slate-500 tabular-nums">
                  {wf.nodes.length} nodes · {wf.edges.length} connections · Last run: {wf.lastRunAt || 'Never'}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* AI Agent Architecture Strip */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1426] p-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 mb-4">
          <div>
            <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">
              Agent Execution Architecture
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Conceptual request flow executed for every prompt inside the AI Assistant
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('workflows')}
            className="text-xs font-medium text-indigo-600 dark:text-indigo-400 hover:underline whitespace-nowrap shrink-0 self-start sm:self-auto"
          >
            Inspect visual graph
          </button>
        </div>

        <div className="flex items-stretch gap-2 overflow-x-auto pb-2">
          {ARCHITECTURE_CHAIN.map((step, idx) => (
            <React.Fragment key={step.label}>
              <div className="min-w-[116px] flex-1 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#11192E] px-3 py-2.5 text-center">
                <p className="text-xs font-semibold text-slate-900 dark:text-white whitespace-nowrap">
                  {step.label}
                </p>
                <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400 whitespace-nowrap">
                  {step.note}
                </p>
              </div>
              {idx < ARCHITECTURE_CHAIN.length - 1 && (
                <div className="flex items-center shrink-0 text-slate-400 dark:text-slate-600">
                  <ArrowRight className="h-3.5 w-3.5" />
                </div>
              )}
            </React.Fragment>
          ))}
        </div>
      </section>

      {/* Recent Conversations + Integrations Overview */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1426] p-6">
          <div className="flex items-center justify-between gap-2 mb-4">
            <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">
              Recent Conversations
            </h3>
            <button
              type="button"
              onClick={() => onNavigate('assistant')}
              className="text-xs font-medium text-indigo-600 dark:text-indigo-400 hover:underline whitespace-nowrap shrink-0"
            >
              View chat
            </button>
          </div>
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {conversations.slice(0, 5).map((conv) => (
              <button
                key={conv.id}
                type="button"
                onClick={() => onSelectConversation(conv.id)}
                className="flex w-full items-center justify-between gap-3 py-3 text-left hover:bg-slate-50 dark:hover:bg-slate-800/40 px-2 -mx-2 rounded-lg transition-colors"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <MessageSquare className="h-4 w-4 text-indigo-500 shrink-0" />
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-slate-900 dark:text-white">
                      {conv.title}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                      {conv.messages.length} messages · {conv.updatedAt}
                    </p>
                  </div>
                </div>
                <ArrowRight className="h-4 w-4 text-slate-400 shrink-0" />
              </button>
            ))}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1426] p-6">
          <div className="flex items-center justify-between gap-2 mb-4">
            <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">
              Connected Integrations
            </h3>
            <button
              type="button"
              onClick={() => onNavigate('integrations')}
              className="text-xs font-medium text-indigo-600 dark:text-indigo-400 hover:underline whitespace-nowrap shrink-0"
            >
              Manage all
            </button>
          </div>
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {integrations.map((tool) => {
              const ready = tool.status === 'connected' || tool.status === 'builtin';
              return (
                <button
                  key={tool.id}
                  type="button"
                  onClick={() => onSelectIntegration(tool.id)}
                  className="flex w-full items-center justify-between gap-3 py-3 text-left hover:bg-slate-50 dark:hover:bg-slate-800/40 px-2 -mx-2 rounded-lg transition-colors"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <Blocks className="h-4 w-4 text-purple-500 shrink-0" />
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-slate-900 dark:text-white">
                        {tool.name}
                      </p>
                      <p className="truncate text-xs text-slate-500 dark:text-slate-400">
                        {tool.category} · {tool.transport}
                      </p>
                    </div>
                  </div>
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
                    {tool.statusLabel}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </section>
    </div>
  );
}
