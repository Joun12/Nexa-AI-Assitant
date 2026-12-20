import { useCallback, useEffect, useState } from 'react';
import type {
  AiProviderPreference,
  AiProviderStatus,
  ChatMessage,
  ConversationThread,
  IntegrationInfo,
  McpServerStatusView,
  NavPageId,
  UsageRecord,
  WorkflowDefinition,
} from './types/nexa';
import {
  INITIAL_CONVERSATIONS,
  INITIAL_USAGE_DATA,
  INITIAL_WORKFLOWS,
} from './data/initialState';
import { Sidebar } from './components/Sidebar';
import { TopBar } from './components/TopBar';
import { DashboardView } from './components/DashboardView';
import { AssistantView } from './components/AssistantView';
import { WorkflowsView } from './components/WorkflowsView';
import { IntegrationsView } from './components/IntegrationsView';
import { CalendarView, GmailView, SheetsView } from './components/WorkspaceViews';
import { CodeView, ResearchView } from './components/ResearchCodeViews';
import { SettingsView } from './components/SettingsView';

const STORAGE_KEYS = {
  theme: 'nexa_theme',
  conversations: 'nexa_conversations_v1',
  workflows: 'nexa_workflows_v1',
  profile: 'nexa_profile_v1',
  runs: 'nexa_agent_runs_v1',
  provider: 'nexa_ai_provider_v1',
};

function readStored<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function nowTime(): string {
  return new Date().toLocaleTimeString('en-US', {
    hour: '2-digit',
    minute: '2-digit',
  });
}

export default function App() {
  const [activePage, setActivePage] = useState<NavPageId>('dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [theme, setTheme] = useState<'dark' | 'light'>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.theme);
      return saved === 'light' ? 'light' : 'dark';
    } catch {
      return 'dark';
    }
  });

  const [profile, setProfile] = useState<{ name: string; email: string }>(() =>
    readStored(STORAGE_KEYS.profile, {
      name: 'Alex Morgan',
      email: 'leverjoni063@gmail.com',
    })
  );

  const [conversations, setConversations] = useState<ConversationThread[]>(() =>
    readStored(STORAGE_KEYS.conversations, INITIAL_CONVERSATIONS)
  );
  const [activeConversationId, setActiveConversationId] = useState<string>(
    () => readStored(STORAGE_KEYS.conversations, INITIAL_CONVERSATIONS)[0]?.id || 'conv-welcome'
  );
  const [isSending, setIsSending] = useState(false);

  const [workflows, setWorkflows] = useState<WorkflowDefinition[]>(() =>
    readStored(STORAGE_KEYS.workflows, INITIAL_WORKFLOWS)
  );

  const [usageData, setUsageData] = useState<UsageRecord[]>(INITIAL_USAGE_DATA);
  const [totalAgentRuns, setTotalAgentRuns] = useState<number>(() =>
    readStored(STORAGE_KEYS.runs, 352)
  );

  const [integrations, setIntegrations] = useState<IntegrationInfo[]>([]);
  const [mcpServer, setMcpServer] = useState<McpServerStatusView | null>(null);
  const [providerStatus, setProviderStatus] = useState<AiProviderStatus | null>(null);
  const [providerPreference, setProviderPreference] = useState<AiProviderPreference>(() => {
    const saved = readStored<string>(STORAGE_KEYS.provider, 'auto');
    return saved === 'openai' || saved === 'gemini' ? saved : 'auto';
  });
  const [aiConfigured, setAiConfigured] = useState(true);
  const [modelName, setModelName] = useState('gemini-helium');
  const [focusIntegrationId, setFocusIntegrationId] = useState<string | null>(null);

  // Sync Tailwind v4 class-based dark mode
  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
    try {
      localStorage.setItem(STORAGE_KEYS.theme, theme);
    } catch {
      // Ignore storage errors
    }
  }, [theme]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.conversations, JSON.stringify(conversations));
    } catch {
      // Ignore storage errors
    }
  }, [conversations]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.workflows, JSON.stringify(workflows));
    } catch {
      // Ignore storage errors
    }
  }, [workflows]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.profile, JSON.stringify(profile));
    } catch {
      // Ignore storage errors
    }
  }, [profile]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.runs, JSON.stringify(totalAgentRuns));
    } catch {
      // Ignore storage errors
    }
  }, [totalAgentRuns]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.provider, JSON.stringify(providerPreference));
    } catch {
      // Ignore storage errors
    }
  }, [providerPreference]);

  // Fetch honest MCP integration statuses from backend
  const applyIntegrationPayload = useCallback(
    (data: {
      integrations?: IntegrationInfo[];
      mcpServer?: McpServerStatusView;
      providerStatus?: AiProviderStatus;
      aiConfigured?: boolean;
      model?: string;
    }) => {
      if (Array.isArray(data.integrations)) setIntegrations(data.integrations);
      if (data.mcpServer) setMcpServer(data.mcpServer);
      if (data.providerStatus) setProviderStatus(data.providerStatus);
      if (typeof data.aiConfigured === 'boolean') setAiConfigured(data.aiConfigured);
      if (typeof data.model === 'string') setModelName(data.model);
    },
    []
  );

  useEffect(() => {
    fetch('/api/integrations')
      .then((r) => r.json())
      .then((data) => applyIntegrationPayload(data))
      .catch(() => {
        // Leave empty until server responds
      });
  }, [applyIntegrationPayload]);

  const handleRefreshMcp = useCallback(async () => {
    const res = await fetch('/api/mcp/refresh', { method: 'POST' });
    const data = await res.json();
    applyIntegrationPayload(data);
  }, [applyIntegrationPayload]);

  const handleConnectMcp = useCallback(
    async (url: string) => {
      const res = await fetch('/api/mcp/connect', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Unable to connect to MCP server.');
      applyIntegrationPayload(data);
    },
    [applyIntegrationPayload]
  );

  const handleNewConversation = useCallback(() => {
    const id = `conv-${Date.now()}`;
    const newThread: ConversationThread = {
      id,
      title: 'New Conversation',
      updatedAt: 'Just now',
      messages: [
        {
          id: `m-${Date.now()}`,
          role: 'assistant',
          content:
            'How can I help automate your work today? Try asking about emails, spreadsheets, calendar scheduling, web research, math calculations, or code.',
          timestamp: nowTime(),
        },
      ],
    };
    setConversations((prev) => [newThread, ...prev]);
    setActiveConversationId(id);
    setActivePage('assistant');
  }, []);

  const handleSendMessage = useCallback(
    async (conversationId: string, text: string) => {
      const userMsg: ChatMessage = {
        id: `u-${Date.now()}`,
        role: 'user',
        content: text,
        timestamp: nowTime(),
      };

      const targetConv = conversations.find((c) => c.id === conversationId);
      const history = (targetConv?.messages ?? []).slice(-6).map((m) => ({
        role: m.role,
        content: m.content,
      }));

      setConversations((prev) =>
        prev.map((conv) => {
          if (conv.id !== conversationId) return conv;
          const shouldRename =
            conv.title === 'New Conversation' || conv.title === 'Welcome & Tool Overview';
          return {
            ...conv,
            title: shouldRename ? text.slice(0, 44) + (text.length > 44 ? '…' : '') : conv.title,
            updatedAt: nowTime(),
            messages: [...conv.messages, userMsg],
          };
        })
      );

      setIsSending(true);
      try {
        const res = await fetch('/api/agent/chat', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            message: text,
            history,
            preferredProvider: providerPreference,
          }),
        });
        const data = await res.json();
        if (!res.ok) {
          throw new Error(data.error || 'Agent request failed.');
        }

        const aiMsg: ChatMessage = {
          id: `a-${Date.now()}`,
          role: 'assistant',
          content: data.reply,
          timestamp: nowTime(),
          trace: data.trace,
          selectedTools: data.selectedTools,
          sources: data.sources,
          containsSampleData: Boolean(data.containsSampleData),
        };

        setConversations((prev) =>
          prev.map((conv) =>
            conv.id === conversationId
              ? { ...conv, updatedAt: nowTime(), messages: [...conv.messages, aiMsg] }
              : conv
          )
        );
        setTotalAgentRuns((n) => n + 1);
        setUsageData((prev) =>
          prev.map((row, idx) =>
            idx === prev.length - 1
              ? {
                  ...row,
                  agentRuns: row.agentRuns + 1,
                  toolCalls: row.toolCalls + (data.selectedTools?.length || 0),
                }
              : row
          )
        );
      } catch (err) {
        const errMsg: ChatMessage = {
          id: `e-${Date.now()}`,
          role: 'assistant',
          content:
            err instanceof Error
              ? err.message
              : 'Something went wrong while contacting the Nexa AI server.',
          timestamp: nowTime(),
          error: true,
        };
        setConversations((prev) =>
          prev.map((conv) =>
            conv.id === conversationId
              ? { ...conv, updatedAt: nowTime(), messages: [...conv.messages, errMsg] }
              : conv
          )
        );
      } finally {
        setIsSending(false);
      }
    },
    [conversations, providerPreference]
  );

  const handleAskAgentPrompt = useCallback(
    (prompt: string) => {
      const id = `conv-${Date.now()}`;
      const newThread: ConversationThread = {
        id,
        title: prompt.slice(0, 44) + (prompt.length > 44 ? '…' : ''),
        updatedAt: 'Just now',
        messages: [],
      };
      setConversations((prev) => [newThread, ...prev]);
      setActiveConversationId(id);
      setActivePage('assistant');
      // Dispatch on next tick after thread is mounted in state
      setTimeout(() => {
        void handleSendMessage(id, prompt);
      }, 40);
    },
    [handleSendMessage]
  );

  const handleClearConversation = (id: string) => {
    setConversations((prev) =>
      prev.map((conv) =>
        conv.id === id
          ? {
              ...conv,
              updatedAt: 'Cleared',
              messages: [
                {
                  id: `m-${Date.now()}`,
                  role: 'assistant',
                  content: 'Conversation cleared. What would you like to work on next?',
                  timestamp: nowTime(),
                },
              ],
            }
          : conv
      )
    );
  };

  const handleDeleteConversation = (id: string) => {
    setConversations((prev) => {
      const next = prev.filter((c) => c.id !== id);
      if (activeConversationId === id && next[0]) {
        setActiveConversationId(next[0].id);
      }
      return next.length > 0 ? next : INITIAL_CONVERSATIONS;
    });
  };

  const handleUpdateWorkflow = (updated: WorkflowDefinition) => {
    setWorkflows((prev) => prev.map((w) => (w.id === updated.id ? updated : w)));
  };

  const handleRecordWorkflowRun = () => {
    setTotalAgentRuns((n) => n + 1);
    setUsageData((prev) =>
      prev.map((row, idx) =>
        idx === prev.length - 1 ? { ...row, workflows: row.workflows + 1 } : row
      )
    );
  };

  const handleResetWorkspace = () => {
    setConversations(INITIAL_CONVERSATIONS);
    setActiveConversationId(INITIAL_CONVERSATIONS[0].id);
    setWorkflows(INITIAL_WORKFLOWS);
    setTotalAgentRuns(352);
    setUsageData(INITIAL_USAGE_DATA);
    try {
      localStorage.removeItem(STORAGE_KEYS.conversations);
      localStorage.removeItem(STORAGE_KEYS.workflows);
      localStorage.removeItem(STORAGE_KEYS.runs);
    } catch {
      // Ignore storage errors
    }
  };

  return (
    <div className="min-h-screen flex bg-slate-50 text-slate-900 dark:bg-[#070B14] dark:text-slate-100">
      <Sidebar
        activePage={activePage}
        onSelectPage={setActivePage}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
        profileName={profile.name}
        profileEmail={profile.email}
      />

      <div className="flex-1 flex flex-col min-w-0">
        <TopBar
          activePage={activePage}
          theme={theme}
          onToggleTheme={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
          onNewChat={handleNewConversation}
        />

        <main className="flex-1 px-4 sm:px-6 lg:px-8 py-6">
          {activePage === 'dashboard' && (
            <DashboardView
              conversations={conversations}
              integrations={integrations}
              workflows={workflows}
              usageData={usageData}
              aiConfigured={aiConfigured}
              totalAgentRuns={totalAgentRuns}
              theme={theme}
              onNavigate={setActivePage}
              onSelectConversation={(id) => {
                setActiveConversationId(id);
                setActivePage('assistant');
              }}
              onSelectIntegration={(id) => {
                setFocusIntegrationId(id);
                setActivePage('integrations');
              }}
            />
          )}

          {activePage === 'assistant' && (
            <AssistantView
              conversations={conversations}
              activeConversationId={activeConversationId}
              onSelectConversation={setActiveConversationId}
              onNewConversation={handleNewConversation}
              onClearConversation={handleClearConversation}
              onDeleteConversation={handleDeleteConversation}
              onSendMessage={handleSendMessage}
              isSending={isSending}
            />
          )}

          {activePage === 'workflows' && (
            <WorkflowsView
              workflows={workflows}
              onUpdateWorkflow={handleUpdateWorkflow}
              onRecordWorkflowRun={handleRecordWorkflowRun}
            />
          )}

          {activePage === 'integrations' && (
            <IntegrationsView
              integrations={integrations}
              mcpServer={mcpServer}
              onRefreshMcp={handleRefreshMcp}
              onConnectMcp={handleConnectMcp}
              initialSelectedId={focusIntegrationId}
              onClearInitialSelected={() => setFocusIntegrationId(null)}
              onOpenPage={setActivePage}
              onAskAgent={handleAskAgentPrompt}
            />
          )}

          {activePage === 'gmail' && (
            <GmailView onOpenIntegrations={() => setActivePage('integrations')} />
          )}

          {activePage === 'sheets' && (
            <SheetsView onOpenIntegrations={() => setActivePage('integrations')} />
          )}

          {activePage === 'calendar' && (
            <CalendarView onOpenIntegrations={() => setActivePage('integrations')} />
          )}

          {activePage === 'research' && <ResearchView />}

          {activePage === 'code' && <CodeView />}

          {activePage === 'settings' && (
            <SettingsView
              profileName={profile.name}
              profileEmail={profile.email}
              onUpdateProfile={(name, email) => setProfile({ name, email })}
              theme={theme}
              onSetTheme={setTheme}
              aiConfigured={aiConfigured}
              modelName={modelName}
              providerStatus={providerStatus}
              providerPreference={providerPreference}
              onSetProviderPreference={setProviderPreference}
              mcpServer={mcpServer}
              integrations={integrations}
              onResetWorkspace={handleResetWorkspace}
            />
          )}
        </main>
      </div>
    </div>
  );
}
