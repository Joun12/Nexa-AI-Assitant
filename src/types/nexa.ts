export type NavPageId =
  | 'dashboard'
  | 'assistant'
  | 'workflows'
  | 'integrations'
  | 'gmail'
  | 'sheets'
  | 'calendar'
  | 'research'
  | 'code'
  | 'settings';

export type ConnectionStatus = 'connected' | 'not_connected' | 'builtin';

export interface McpToolSchema {
  name: string;
  description: string;
  parameters: string[];
}

export interface IntegrationInfo {
  id: string;
  name: string;
  shortName: string;
  category: 'Google Workspace' | 'Search & Research' | 'Compute & Dev';
  description: string;
  capabilities: string[];
  status: ConnectionStatus;
  statusLabel: string;
  transport: 'Built-in Local' | 'Gemini Grounding' | 'MCP HTTP/SSE';
  envVars: string[];
  endpointPath: string;
  setupSteps: string[];
  mcpTools: McpToolSchema[];
  sampleNote?: string;
}

export interface DiscoveredMcpTool {
  name: string;
  description: string;
  inputSchema?: Record<string, unknown>;
}

export interface McpServerStatusView {
  connected: boolean;
  configured: boolean;
  maskedUrl: string | null;
  serverName?: string;
  serverVersion?: string;
  protocolVersion?: string;
  tools: DiscoveredMcpTool[];
  lastCheckedAt?: string;
  error?: string;
  source: 'env' | 'runtime' | 'none';
}

export type AiProviderPreference = 'auto' | 'openai' | 'gemini';

export interface AiProviderStatus {
  activeProvider: 'openai' | 'gemini' | 'none';
  activeModel: string;
  openaiConfigured: boolean;
  geminiConfigured: boolean;
  openaiModel: string;
  geminiModel: string;
}

export interface AgentTraceStep {
  id: string;
  stage:
    | 'User Message'
    | 'Chat Trigger'
    | 'AI Agent'
    | 'Chat Model'
    | 'MCP Client'
    | 'MCP Server'
    | 'Selected Tool'
    | 'Tool Result'
    | 'User Response';
  status: 'completed' | 'sample' | 'error';
  detail: string;
  durationMs: number;
  toolName?: string;
}

export interface WebSource {
  url: string;
  title?: string;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
  trace?: AgentTraceStep[];
  selectedTools?: string[];
  sources?: WebSource[];
  containsSampleData?: boolean;
  error?: boolean;
}

export interface ConversationThread {
  id: string;
  title: string;
  updatedAt: string;
  messages: ChatMessage[];
}

export interface SampleEmail {
  id: string;
  sender: string;
  senderEmail: string;
  subject: string;
  preview: string;
  body: string;
  date: string;
  unread: boolean;
  category: 'Inbox' | 'Operations' | 'Client' | 'Finance';
}

export interface SheetDataset {
  id: string;
  name: string;
  tabName: string;
  updatedAt: string;
  columns: string[];
  rows: Array<Record<string, string | number>>;
}

export interface CalendarEventItem {
  id: string;
  title: string;
  date: string;
  startTime: string;
  endTime: string;
  attendees: string[];
  location: string;
  description: string;
  isSample?: boolean;
}

export type WorkflowNodeKind =
  | 'trigger'
  | 'agent'
  | 'model'
  | 'mcp_client'
  | 'mcp_server'
  | 'tool';

export interface WorkflowNode {
  id: string;
  kind: WorkflowNodeKind;
  label: string;
  subtitle: string;
  toolKey?: string;
  x: number;
  y: number;
  config?: {
    description?: string;
    endpoint?: string;
    modelName?: string;
  };
}

export interface WorkflowEdge {
  id: string;
  from: string;
  to: string;
}

export interface WorkflowRunLog {
  nodeId: string;
  label: string;
  kind: WorkflowNodeKind;
  status: 'completed' | 'sample' | 'error';
  message: string;
  durationMs: number;
  timestamp: string;
}

export interface WorkflowDefinition {
  id: string;
  name: string;
  description: string;
  active: boolean;
  lastRunAt?: string;
  nodes: WorkflowNode[];
  edges: WorkflowEdge[];
}

export interface UsageRecord {
  day: string;
  agentRuns: number;
  toolCalls: number;
  workflows: number;
}
