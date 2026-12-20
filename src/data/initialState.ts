import type {
  ConversationThread,
  UsageRecord,
  WorkflowDefinition,
} from '../types/nexa';

export const USER_AVATAR_URL = '/src/assets/images/avatar_nexa_user_1797672580478.jpg';
export const WORKFLOW_BACKDROP_URL = '/src/assets/images/nexa_workflow_backdrop_1797672581760.jpg';

export const SUGGESTED_PROMPTS = [
  'Find my latest emails.',
  'Summarize my unread Gmail messages.',
  'Search the web for the latest AI trends.',
  'Calculate 250 multiplied by 45.',
  'Read data from my Google Sheet.',
  'Create a meeting in Google Calendar tomorrow.',
  'Generate a Python script for data analysis.',
];

export const INITIAL_USAGE_DATA: UsageRecord[] = [
  { day: 'Mon', agentRuns: 42, toolCalls: 68, workflows: 14 },
  { day: 'Tue', agentRuns: 58, toolCalls: 91, workflows: 19 },
  { day: 'Wed', agentRuns: 49, toolCalls: 74, workflows: 16 },
  { day: 'Thu', agentRuns: 76, toolCalls: 118, workflows: 24 },
  { day: 'Fri', agentRuns: 64, toolCalls: 102, workflows: 21 },
  { day: 'Sat', agentRuns: 28, toolCalls: 41, workflows: 9 },
  { day: 'Sun', agentRuns: 35, toolCalls: 53, workflows: 12 },
];

export const INITIAL_CONVERSATIONS: ConversationThread[] = [
  {
    id: 'conv-welcome',
    title: 'Welcome & Tool Overview',
    updatedAt: 'Just now',
    messages: [
      {
        id: 'm-welcome-1',
        role: 'assistant',
        content:
          'Welcome to **Nexa AI**. I am your intelligent automation assistant connected to a Model Context Protocol (MCP) tool architecture.\n\n**Active built-in tools ready now:**\n- **Calculator Tool** — deterministic server-side math\n- **Web Research** — live grounded search with clickable sources\n- **Code Assistant** — generate, explain, and debug scripts\n\n**Preview connectors (credentials not yet configured):**\n- **Gmail MCP**, **Google Sheets MCP**, and **Google Calendar MCP** return clearly labeled sample preview data until you configure your external MCP endpoints.\n\nTry a prompt below or ask any question to inspect the live agent execution trace.',
        timestamp: 'Ready',
        selectedTools: [],
        containsSampleData: false,
      },
    ],
  },
];

export const INITIAL_WORKFLOWS: WorkflowDefinition[] = [
  {
    id: 'wf-main-agent',
    name: 'Core AI Agent & MCP Router',
    description:
      'Primary conversational pipeline routing user intent through Gemini to MCP-compatible productivity tools.',
    active: true,
    lastRunAt: 'Not run yet',
    nodes: [
      {
        id: 'n-trigger',
        kind: 'trigger',
        label: 'Chat Message Trigger',
        subtitle: 'Incoming user prompt',
        x: 40,
        y: 220,
        config: {
          description: 'Listens for messages submitted via the AI Assistant chat interface or webhook.',
          endpoint: 'POST /api/agent/chat',
        },
      },
      {
        id: 'n-agent',
        kind: 'agent',
        label: 'AI Agent',
        subtitle: 'Intent router & orchestrator',
        x: 280,
        y: 220,
        config: {
          description: 'Coordinates multi-step reasoning, tool selection, and final response synthesis.',
        },
      },
      {
        id: 'n-model',
        kind: 'model',
        label: 'Gemini Chat Model',
        subtitle: 'Server-side reasoning',
        x: 280,
        y: 60,
        config: {
          modelName: 'gemini-helium',
          description: 'Executes via the Interactions API on the backend with zero browser key exposure.',
        },
      },
      {
        id: 'n-mcp-client',
        kind: 'mcp_client',
        label: 'MCP Client',
        subtitle: 'JSON-RPC tool serializer',
        x: 520,
        y: 220,
        config: {
          description: 'Translates function calls into MCP-compatible JSON payloads.',
        },
      },
      {
        id: 'n-mcp-server',
        kind: 'mcp_server',
        label: 'MCP Server',
        subtitle: 'Tool registry & dispatcher',
        x: 760,
        y: 220,
        config: {
          description: 'Validates schemas and routes calls to connected servers or built-in adapters.',
        },
      },
      {
        id: 'n-tool-gmail',
        kind: 'tool',
        label: 'Gmail MCP',
        subtitle: 'Search & summarize inbox',
        toolKey: 'gmail',
        x: 1020,
        y: 40,
        config: { endpoint: '/api/workspace/gmail' },
      },
      {
        id: 'n-tool-sheets',
        kind: 'tool',
        label: 'Google Sheets MCP',
        subtitle: 'Read & analyze rows',
        toolKey: 'sheets',
        x: 1020,
        y: 140,
        config: { endpoint: '/api/workspace/sheets' },
      },
      {
        id: 'n-tool-calendar',
        kind: 'tool',
        label: 'Google Calendar MCP',
        subtitle: 'List & draft events',
        toolKey: 'calendar',
        x: 1020,
        y: 240,
        config: { endpoint: '/api/workspace/calendar' },
      },
      {
        id: 'n-tool-search',
        kind: 'tool',
        label: 'Web Search / Tavily',
        subtitle: 'Live cited research',
        toolKey: 'tavily',
        x: 1020,
        y: 340,
        config: { endpoint: '/api/tools/research' },
      },
      {
        id: 'n-tool-calc',
        kind: 'tool',
        label: 'Calculator & Code',
        subtitle: 'Math parser & scripts',
        toolKey: 'calculator',
        x: 1020,
        y: 440,
        config: { endpoint: '/api/tools/calculate' },
      },
    ],
    edges: [
      { id: 'e-1', from: 'n-trigger', to: 'n-agent' },
      { id: 'e-2', from: 'n-model', to: 'n-agent' },
      { id: 'e-3', from: 'n-agent', to: 'n-mcp-client' },
      { id: 'e-4', from: 'n-mcp-client', to: 'n-mcp-server' },
      { id: 'e-5', from: 'n-mcp-server', to: 'n-tool-gmail' },
      { id: 'e-6', from: 'n-mcp-server', to: 'n-tool-sheets' },
      { id: 'e-7', from: 'n-mcp-server', to: 'n-tool-calendar' },
      { id: 'e-8', from: 'n-mcp-server', to: 'n-tool-search' },
      { id: 'e-9', from: 'n-mcp-server', to: 'n-tool-calc' },
    ],
  },
  {
    id: 'wf-morning-brief',
    name: 'Morning Executive Brief',
    description:
      'Collects unread inbox priorities, upcoming calendar items, and web research headlines into one briefing.',
    active: false,
    lastRunAt: 'Draft',
    nodes: [
      {
        id: 'mb-1',
        kind: 'trigger',
        label: 'Schedule Trigger',
        subtitle: 'Weekdays at 08:30 AM',
        x: 60,
        y: 180,
      },
      {
        id: 'mb-2',
        kind: 'agent',
        label: 'Briefing Agent',
        subtitle: 'Aggregates daily priorities',
        x: 320,
        y: 180,
      },
      {
        id: 'mb-3',
        kind: 'model',
        label: 'Gemini Chat Model',
        subtitle: 'Executive summary',
        x: 320,
        y: 40,
      },
      {
        id: 'mb-4',
        kind: 'mcp_client',
        label: 'MCP Client',
        subtitle: 'Batch tool dispatch',
        x: 580,
        y: 180,
      },
      {
        id: 'mb-5',
        kind: 'tool',
        label: 'Gmail MCP',
        subtitle: 'Unread highlights',
        toolKey: 'gmail',
        x: 840,
        y: 110,
      },
      {
        id: 'mb-6',
        kind: 'tool',
        label: 'Google Calendar MCP',
        subtitle: 'Today agenda',
        toolKey: 'calendar',
        x: 840,
        y: 250,
      },
    ],
    edges: [
      { id: 'me-1', from: 'mb-1', to: 'mb-2' },
      { id: 'me-2', from: 'mb-3', to: 'mb-2' },
      { id: 'me-3', from: 'mb-2', to: 'mb-4' },
      { id: 'me-4', from: 'mb-4', to: 'mb-5' },
      { id: 'me-5', from: 'mb-4', to: 'mb-6' },
    ],
  },
];

export const ARCHITECTURE_CHAIN = [
  { label: 'User Message', note: 'Chat prompt' },
  { label: 'Chat Trigger', note: 'Webhook event' },
  { label: 'AI Agent', note: 'Intent router' },
  { label: 'Chat Model', note: 'Gemini API' },
  { label: 'MCP Client', note: 'Tool schema' },
  { label: 'MCP Server', note: 'Dispatcher' },
  { label: 'Selected Tool', note: 'Executes action' },
  { label: 'Tool Result', note: 'Structured JSON' },
  { label: 'User Response', note: 'Synthesized reply' },
];
