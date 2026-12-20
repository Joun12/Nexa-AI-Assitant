import type { IntegrationInfo } from '../src/types/nexa.ts';
import { findMcpTool, getCachedMcpStatus } from './n8nMcpClient.ts';

function hasEnv(name: string): boolean {
  const val = process.env[name]?.trim();
  return Boolean(val && val.length > 0 && !val.startsWith('MY_'));
}

export function getIntegrationCatalog(): IntegrationInfo[] {
  const mcpStatus = getCachedMcpStatus();
  const gmailMcpTool = mcpStatus.connected ? findMcpTool(/gmail|email|message/i) : undefined;
  const sheetsMcpTool = mcpStatus.connected ? findMcpTool(/sheet|spreadsheet/i) : undefined;
  const calendarMcpTool = mcpStatus.connected ? findMcpTool(/calendar|event|meeting/i) : undefined;
  const tavilyMcpTool = mcpStatus.connected ? findMcpTool(/tavily_search/i) : undefined;
  const calcMcpTool = mcpStatus.connected ? findMcpTool(/^calculator$/i) : undefined;
  const codeMcpTool = mcpStatus.connected ? findMcpTool(/^code_tool$/i) : undefined;

  const gmailConnected = Boolean(gmailMcpTool) || hasEnv('GMAIL_MCP_SERVER_URL');
  const sheetsConnected = Boolean(sheetsMcpTool) || hasEnv('GOOGLE_SHEETS_MCP_SERVER_URL');
  const calendarConnected = Boolean(calendarMcpTool) || hasEnv('GOOGLE_CALENDAR_MCP_SERVER_URL');
  const tavilyConnected = Boolean(tavilyMcpTool) || hasEnv('TAVILY_API_KEY');

  return [
    {
      id: 'gmail',
      name: 'Gmail MCP',
      shortName: 'Gmail',
      category: 'Google Workspace',
      description:
        'Retrieve live inbox messages, search conversations, and summarize unread threads through your n8n Gmail MCP Server.',
      capabilities: [
        'Retrieve latest inbox messages',
        'Search conversations by sender, subject, or query',
        'Summarize unread email threads via AI Agent',
      ],
      status: gmailConnected ? 'connected' : 'not_connected',
      statusLabel: gmailMcpTool
        ? 'Connected (n8n MCP)'
        : gmailConnected
          ? 'Connected'
          : 'Not Connected',
      transport: 'MCP HTTP/SSE',
      envVars: ['N8N_MCP_SERVER_URL'],
      endpointPath: '/api/workspace/gmail',
      setupSteps: gmailMcpTool
        ? [
            `Active live tool on ${mcpStatus.maskedUrl || 'n8n MCP Server'}: ${gmailMcpTool.name}.`,
            'Messages are fetched live via Streamable HTTP JSON-RPC 2.0 (tools/call).',
          ]
        : [
            'Connect your n8n MCP Server URL with a Gmail node attached.',
            'Click Refresh Tools on this page to auto-discover it.',
          ],
      mcpTools: gmailMcpTool
        ? [
            {
              name: gmailMcpTool.name,
              description: gmailMcpTool.description || 'Live Gmail tool discovered on n8n MCP Server.',
              parameters: ['query?', 'unreadOnly?'],
            },
          ]
        : [
            {
              name: 'gmail_list_messages',
              description: 'List or filter recent Gmail messages.',
              parameters: ['query?', 'unreadOnly?', 'limit?'],
            },
          ],
      sampleNote: gmailConnected
        ? undefined
        : 'No Gmail MCP tool detected yet. Sample emails are displayed for preview.',
    },
    {
      id: 'sheets',
      name: 'Google Sheets MCP',
      shortName: 'Sheets',
      category: 'Google Workspace',
      description:
        'Expose Google Spreadsheets as structured MCP tools so Nexa AI can inspect live rows, headers, and KPIs.',
      capabilities: [
        'Read live spreadsheet rows and column headers',
        'Inspect inventory and operational tracker tabs',
        'Analyze trends and anomalies with AI',
      ],
      status: sheetsConnected ? 'connected' : 'not_connected',
      statusLabel: sheetsMcpTool
        ? 'Connected (n8n MCP)'
        : sheetsConnected
          ? 'Connected'
          : 'Not Connected',
      transport: 'MCP HTTP/SSE',
      envVars: ['N8N_MCP_SERVER_URL'],
      endpointPath: '/api/workspace/sheets',
      setupSteps: sheetsMcpTool
        ? [
            `Active live tool on ${mcpStatus.maskedUrl || 'n8n MCP Server'}: ${sheetsMcpTool.name}.`,
            'Spreadsheet rows are fetched live from your n8n Google Sheets node.',
          ]
        : [
            'Add a Google Sheets Tool node to your n8n MCP Server Trigger workflow.',
            'Click Refresh Tools on the MCP Integrations page to auto-discover it.',
          ],
      mcpTools: sheetsMcpTool
        ? [
            {
              name: sheetsMcpTool.name,
              description: sheetsMcpTool.description || 'Live Google Sheets tool from n8n MCP.',
              parameters: [],
            },
          ]
        : [
            {
              name: 'sheets_read_rows',
              description: 'Fetch structured rows and headers from a spreadsheet tab.',
              parameters: ['spreadsheetId?', 'tabName?'],
            },
          ],
      sampleNote: sheetsConnected
        ? undefined
        : 'No Google Sheets tool was discovered on your n8n MCP Server yet.',
    },
    {
      id: 'calendar',
      name: 'Google Calendar MCP',
      shortName: 'Calendar',
      category: 'Google Workspace',
      description:
        'Schedule real meetings and manage Google Calendar events through your n8n Calendar MCP adapter.',
      capabilities: [
        'Create real Google Calendar events via n8n MCP',
        'Schedule meetings with ISO 8601 start/end times',
        'Display upcoming scheduled items',
      ],
      status: calendarConnected ? 'connected' : 'not_connected',
      statusLabel: calendarMcpTool
        ? 'Connected (n8n MCP)'
        : calendarConnected
          ? 'Connected'
          : 'Not Connected',
      transport: 'MCP HTTP/SSE',
      envVars: ['N8N_MCP_SERVER_URL'],
      endpointPath: '/api/workspace/calendar',
      setupSteps: calendarMcpTool
        ? [
            `Active live tool on ${mcpStatus.maskedUrl || 'n8n MCP Server'}: ${calendarMcpTool.name}.`,
            'New events created in Google Calendar or via chat call create_calendar_event live.',
          ]
        : [
            'Add a Google Calendar Tool node (create/list events) to your n8n MCP workflow.',
            'Click Refresh Tools to auto-discover it.',
          ],
      mcpTools: calendarMcpTool
        ? [
            {
              name: calendarMcpTool.name,
              description: calendarMcpTool.description || 'Live Google Calendar tool from n8n MCP.',
              parameters: ['start', 'end', 'summary'],
            },
          ]
        : [
            {
              name: 'calendar_create_event',
              description: 'Prepare or create a meeting with title, time, and attendees.',
              parameters: ['title', 'date', 'startTime', 'endTime'],
            },
          ],
      sampleNote: calendarConnected
        ? undefined
        : 'No Google Calendar tool was discovered on your n8n MCP Server yet.',
    },
    {
      id: 'tavily',
      name: 'Tavily MCP & Web Search',
      shortName: 'Web Research',
      category: 'Search & Research',
      description:
        'Search the live web for recent news, AI developments, and technical docs with source citations.',
      capabilities: [
        'Live web search via n8n Tavily MCP (zero LLM quota used)',
        'Extract clickable source URLs and concise summaries',
        'Supports deep web extraction and research tools',
      ],
      status: tavilyConnected ? 'connected' : 'builtin',
      statusLabel: tavilyMcpTool
        ? 'Connected (n8n MCP)'
        : tavilyConnected
          ? 'Tavily Connected'
          : 'Gemini Search Active',
      transport: tavilyConnected ? 'MCP HTTP/SSE' : 'Gemini Grounding',
      envVars: ['N8N_MCP_SERVER_URL', 'TAVILY_API_KEY'],
      endpointPath: '/api/tools/research',
      setupSteps: tavilyMcpTool
        ? [
            `Active live tool on ${mcpStatus.maskedUrl || 'n8n MCP Server'}: ${tavilyMcpTool.name}.`,
            'Web Research calls Tavily directly through your n8n MCP Server without using Gemini quota.',
          ]
        : [
            'Live web research works out of the box using Gemini Google Search grounding.',
            'Add a Tavily MCP node in n8n or TAVILY_API_KEY in Settings > Secrets to route searches via Tavily.',
          ],
      mcpTools: tavilyMcpTool
        ? [
            {
              name: tavilyMcpTool.name,
              description: 'Live Tavily web search via n8n MCP Server.',
              parameters: ['query', 'max_results?', 'search_depth?'],
            },
          ]
        : [
            {
              name: 'google_search',
              description: 'Built-in grounded web search with cited URLs.',
              parameters: ['query'],
            },
          ],
    },
    {
      id: 'calculator',
      name: 'Calculator Tool',
      shortName: 'Calculator',
      category: 'Compute & Dev',
      description:
        'Deterministic server-side mathematical expression evaluator paired with your n8n Calculator MCP tool.',
      capabilities: [
        'Exact arithmetic evaluation without LLM rounding mistakes',
        'Supports parentheses, percentages, exponents, and math functions',
        'Zero arbitrary code execution (safe recursive-descent parser)',
      ],
      status: calcMcpTool ? 'connected' : 'builtin',
      statusLabel: calcMcpTool ? 'Connected (n8n MCP)' : 'Active (Built-in)',
      transport: calcMcpTool ? 'MCP HTTP/SSE' : 'Built-in Local',
      envVars: [],
      endpointPath: '/api/tools/calculate',
      setupSteps: [
        calcMcpTool
          ? `Discovered ${calcMcpTool.name} on your n8n MCP Server, plus deterministic local fallback.`
          : 'Executes deterministically on the Nexa AI backend with no API key required.',
      ],
      mcpTools: [
        {
          name: calcMcpTool ? calcMcpTool.name : 'calculate_expression',
          description: 'Evaluate a mathematical expression safely and return exact numeric output.',
          parameters: ['expression'],
        },
      ],
    },
    {
      id: 'code',
      name: 'Code Tool',
      shortName: 'Code Assistant',
      category: 'Compute & Dev',
      description:
        'Generate production scripts, explain complex functions, and diagnose bugs using server-side AI reasoning.',
      capabilities: [
        'Generate Python, TypeScript, SQL, and Bash scripts',
        'Explain existing code snippets line by line',
        'Identify bugs and propose corrected implementations',
      ],
      status: codeMcpTool ? 'connected' : 'builtin',
      statusLabel: codeMcpTool ? 'Connected (n8n MCP)' : 'Active (Built-in)',
      transport: codeMcpTool ? 'MCP HTTP/SSE' : 'Gemini Grounding',
      envVars: [],
      endpointPath: '/api/tools/code',
      setupSteps: [
        codeMcpTool
          ? `Discovered ${codeMcpTool.name} on your n8n MCP Server alongside AI Assistant code generation.`
          : 'Powered directly by the configured server-side AI model (OpenAI or Gemini).',
      ],
      mcpTools: [
        {
          name: codeMcpTool ? codeMcpTool.name : 'code_assistant_task',
          description: 'Route coding tasks (generate, explain, debug) to the Code Assistant.',
          parameters: ['mode', 'language', 'prompt'],
        },
      ],
    },
  ];
}
