import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';
import type {
  AgentTraceStep,
  AiProviderPreference,
  AiProviderStatus,
  CalendarEventItem,
  SampleEmail,
  WebSource,
  WorkflowNode,
  WorkflowRunLog,
} from './src/types/nexa.ts';
import { evaluateExpression } from './server/mathEvaluator.ts';
import {
  DEFAULT_GEMINI_MODEL,
  formatGeminiError,
  getGeminiClient,
  isGeminiConfigured,
  withGeminiRetry,
} from './server/geminiClient.ts';
import {
  callOpenAiChat,
  DEFAULT_OPENAI_MODEL,
  formatOpenAiError,
  isOpenAiConfigured,
  type OpenAiMessage,
  type OpenAiToolDefinition,
} from './server/openaiClient.ts';
import { getIntegrationCatalog } from './server/mcpRegistry.ts';
import {
  callMcpTool,
  connectRuntimeMcpUrl,
  disconnectRuntimeMcpUrl,
  findMcpTool,
  getActiveMcpUrl,
  getCachedMcpStatus,
  parseGmailMessages,
  parseSheetRows,
  parseTavilySearch,
  refreshMcpTools,
} from './server/n8nMcpClient.ts';
import { SAMPLE_EMAILS, SAMPLE_EVENTS, SAMPLE_SHEETS } from './server/sampleData.ts';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT) || 3000;

const app = express();
app.use(express.json({ limit: '1mb' }));

// Local in-memory preview store for Calendar events when external MCP is not connected
const localPreviewEvents: CalendarEventItem[] = [...SAMPLE_EVENTS];

function getProviderStatus(preferred?: AiProviderPreference): AiProviderStatus {
  const openaiConfigured = isOpenAiConfigured();
  const geminiConfigured = isGeminiConfigured();
  const envPref = (process.env.AI_PROVIDER || 'auto').toLowerCase();
  const pref: AiProviderPreference =
    preferred === 'openai' || preferred === 'gemini' || preferred === 'auto'
      ? preferred
      : envPref === 'openai' || envPref === 'gemini'
        ? envPref
        : 'auto';

  let activeProvider: 'openai' | 'gemini' | 'none' = 'none';
  if (pref === 'openai' && openaiConfigured) activeProvider = 'openai';
  else if (pref === 'gemini' && geminiConfigured) activeProvider = 'gemini';
  else if (openaiConfigured) activeProvider = 'openai';
  else if (geminiConfigured) activeProvider = 'gemini';

  return {
    activeProvider,
    activeModel:
      activeProvider === 'openai'
        ? DEFAULT_OPENAI_MODEL
        : activeProvider === 'gemini'
          ? DEFAULT_GEMINI_MODEL
          : 'none',
    openaiConfigured,
    geminiConfigured,
    openaiModel: DEFAULT_OPENAI_MODEL,
    geminiModel: DEFAULT_GEMINI_MODEL,
  };
}

function formatProviderError(
  err: unknown,
  provider: 'openai' | 'gemini' | 'none'
): { status: number; message: string } {
  if (provider === 'openai') return formatOpenAiError(err);
  if (provider === 'gemini') return formatGeminiError(err);
  return {
    status: 503,
    message:
      'No AI API key is configured. Add OPENAI_API_KEY or GEMINI_API_KEY in Settings > Secrets.',
  };
}

async function generateSimpleText(params: {
  prompt: string;
  systemInstruction: string;
  preferredProvider?: AiProviderPreference;
}): Promise<{ text: string; provider: 'openai' | 'gemini'; model: string }> {
  const status = getProviderStatus(params.preferredProvider);
  if (status.activeProvider === 'openai') {
    const res = await callOpenAiChat({
      messages: [
        { role: 'system', content: params.systemInstruction },
        { role: 'user', content: params.prompt },
      ],
    });
    return {
      text: (res.message.content || '').trim(),
      provider: 'openai',
      model: res.model,
    };
  }
  if (status.activeProvider === 'gemini') {
    const ai = getGeminiClient();
    const interaction = await withGeminiRetry(() =>
      ai.interactions.create({
        model: DEFAULT_GEMINI_MODEL,
        input: params.prompt,
        system_instruction: params.systemInstruction,
        store: false,
      })
    );
    return {
      text: (interaction.output_text || '').trim(),
      provider: 'gemini',
      model: DEFAULT_GEMINI_MODEL,
    };
  }
  throw new Error(
    'No AI provider is configured. Add OPENAI_API_KEY or GEMINI_API_KEY in Settings > Secrets.'
  );
}

async function fetchLiveOrSampleGmail(): Promise<{
  connected: boolean;
  isSampleData: boolean;
  emails: SampleEmail[];
  toolName?: string;
  note: string;
}> {
  let status = getCachedMcpStatus();
  if (status.configured && status.tools.length === 0 && !status.error) {
    status = await refreshMcpTools();
  }
  const gmailTool = status.connected ? findMcpTool(/gmail|email|message/i) : undefined;
  if (gmailTool) {
    const raw = await callMcpTool(gmailTool.name, {});
    const emails = parseGmailMessages(raw);
    return {
      connected: true,
      isSampleData: false,
      emails,
      toolName: gmailTool.name,
      note: `Connected live to ${status.maskedUrl || 'n8n MCP Server'} via ${gmailTool.name}.`,
    };
  }
  return {
    connected: false,
    isSampleData: true,
    emails: SAMPLE_EMAILS,
    note:
      status.configured && status.error
        ? `MCP server error: ${status.error}. Showing sample emails until reconnected.`
        : 'Gmail MCP tool is not connected yet. Showing sample inbox data for preview.',
  };
}

async function fetchLiveOrSampleSheets() {
  let status = getCachedMcpStatus();
  if (status.configured && status.tools.length === 0 && !status.error) {
    status = await refreshMcpTools();
  }
  const sheetsTool = status.connected ? findMcpTool(/sheet|spreadsheet/i) : undefined;
  if (sheetsTool) {
    const raw = await callMcpTool(sheetsTool.name, {});
    const parsed = parseSheetRows(raw);
    if (parsed.rows.length > 0) {
      return {
        connected: true,
        isSampleData: false,
        toolName: sheetsTool.name,
        sheets: [
          {
            id: 'live-n8n-sheet',
            name: 'Live Google Sheet (n8n MCP)',
            tabName: sheetsTool.name,
            updatedAt: `Live via n8n MCP · ${parsed.rows.length} rows`,
            columns: parsed.columns,
            rows: parsed.rows,
          },
        ],
        note: `Connected live to ${status.maskedUrl || 'n8n MCP Server'} via ${sheetsTool.name}.`,
      };
    }
  }
  return {
    connected: false,
    isSampleData: true,
    sheets: SAMPLE_SHEETS,
    note: 'No Google Sheets tool data returned yet. Showing sample datasets for preview.',
  };
}

function extractSources(steps: unknown[] | undefined): WebSource[] {
  const seen = new Set<string>();
  const sources: WebSource[] = [];
  if (!Array.isArray(steps)) return sources;
  for (const step of steps) {
    if (
      step &&
      typeof step === 'object' &&
      'type' in step &&
      (step as { type?: string }).type === 'model_output'
    ) {
      const content = (step as { content?: Array<Record<string, unknown>> }).content ?? [];
      for (const block of content) {
        if (block.type === 'text' && Array.isArray(block.annotations)) {
          for (const ann of block.annotations) {
            if (
              ann &&
              typeof ann === 'object' &&
              (ann as { type?: string }).type === 'url_citation'
            ) {
              const url = String((ann as { url?: string }).url ?? '');
              if (
                url &&
                !seen.has(url) &&
                (url.startsWith('https://') || url.startsWith('http://'))
              ) {
                seen.add(url);
                sources.push({
                  url,
                  title: (ann as { title?: string }).title,
                });
              }
            }
          }
        }
      }
    }
  }
  return sources;
}

const FUNCTION_TOOL_SCHEMAS = [
  {
    name: 'calculate_expression',
    description:
      'Perform exact mathematical calculations using a deterministic parser (arithmetic, exponents, roots, percentages, parentheses). Always call this for math questions.',
    parameters: {
      type: 'object',
      properties: {
        expression: {
          type: 'string',
          description: 'Math expression to evaluate, e.g. "250 * 45" or "sqrt(144) + 18".',
        },
      },
      required: ['expression'],
    },
  },
  {
    name: 'gmail_list_messages',
    description:
      'Retrieve, search, or summarize emails from the connected Gmail MCP server (n8n MCP Server). Returns live inbox messages when connected, or clearly labeled sample preview emails if not connected.',
    parameters: {
      type: 'object',
      properties: {
        query: {
          type: 'string',
          description: 'Optional keyword to filter sender, subject, or snippet.',
        },
        unreadOnly: {
          type: 'boolean',
          description: 'Set true to only return unread messages.',
        },
        limit: {
          type: 'number',
          description: 'Maximum number of messages to return (default 12).',
        },
      },
    },
  },
  {
    name: 'sheets_read_rows',
    description:
      'Read rows and column headers from Google Sheets MCP. If credentials are not configured, returns clearly labeled sample preview datasets.',
    parameters: {
      type: 'object',
      properties: {
        topic: {
          type: 'string',
          description: 'Optional topic or dataset keyword such as "pipeline" or "ROI".',
        },
      },
    },
  },
  {
    name: 'calendar_manage_events',
    description:
      'List upcoming meetings or prepare a new Google Calendar event via Calendar MCP. If credentials are not configured, returns sample preview schedule and stores drafted meetings in local preview only.',
    parameters: {
      type: 'object',
      properties: {
        action: {
          type: 'string',
          description: 'Either "list" or "create".',
        },
        title: {
          type: 'string',
          description: 'Event title when action is "create".',
        },
        date: {
          type: 'string',
          description: 'ISO date YYYY-MM-DD when action is "create".',
        },
        startTime: {
          type: 'string',
          description: '24-hour HH:MM start time when action is "create".',
        },
        endTime: {
          type: 'string',
          description: '24-hour HH:MM end time when action is "create".',
        },
        attendees: {
          type: 'array',
          items: { type: 'string' },
          description: 'Optional list of attendee names or emails.',
        },
      },
      required: ['action'],
    },
  },
  {
    name: 'tavily_web_search',
    description:
      'Search the live web for current news, trends, facts, or technical topics via the connected n8n Tavily MCP server.',
    parameters: {
      type: 'object',
      properties: {
        query: {
          type: 'string',
          description: 'Concise web search query.',
        },
        max_results: {
          type: 'number',
          description: 'Number of results to fetch (default 5).',
        },
      },
      required: ['query'],
    },
  },
];

const GEMINI_AGENT_TOOLS = FUNCTION_TOOL_SCHEMAS.map((t) => ({ type: 'function' as const, ...t }));

const OPENAI_AGENT_TOOLS: OpenAiToolDefinition[] = FUNCTION_TOOL_SCHEMAS.map((t) => ({
  type: 'function',
  function: t,
}));

async function executeSharedToolCall(
  name: string,
  args: Record<string, unknown>
): Promise<{
  toolLabel: string;
  output: Record<string, unknown>;
  stepStatus: 'completed' | 'sample' | 'error';
  usedSampleData: boolean;
}> {
  if (name === 'calculate_expression') {
    try {
      const expr = String(args.expression ?? '');
      const calc = evaluateExpression(expr);
      return {
        toolLabel: name,
        output: { status: 'ok', ...calc, isSampleData: false },
        stepStatus: 'completed',
        usedSampleData: false,
      };
    } catch (e) {
      return {
        toolLabel: name,
        output: {
          status: 'error',
          error: e instanceof Error ? e.message : 'Calculation failed',
        },
        stepStatus: 'error',
        usedSampleData: false,
      };
    }
  }

  if (name === 'gmail_list_messages') {
    try {
      const gmailRes = await fetchLiveOrSampleGmail();
      const q = typeof args.query === 'string' ? args.query.toLowerCase() : '';
      const unreadOnly = Boolean(args.unreadOnly);
      const limit = Math.min(25, Math.max(1, Number(args.limit) || 12));

      const filtered = gmailRes.emails
        .filter((email) => {
          if (unreadOnly && !email.unread) return false;
          if (!q) return true;
          return (
            email.subject.toLowerCase().includes(q) ||
            email.sender.toLowerCase().includes(q) ||
            email.senderEmail.toLowerCase().includes(q) ||
            email.body.toLowerCase().includes(q)
          );
        })
        .slice(0, limit);

      if (gmailRes.connected) {
        return {
          toolLabel: gmailRes.toolName || 'Get_many_messages_in_Gmail',
          output: {
            connected: true,
            source: 'n8n MCP Server (live Gmail)',
            isSampleData: false,
            totalFetched: gmailRes.emails.length,
            returnedCount: filtered.length,
            messages: filtered,
          },
          stepStatus: 'completed',
          usedSampleData: false,
        };
      }
      return {
        toolLabel: name,
        output: {
          connected: false,
          isSampleData: true,
          note: gmailRes.note,
          messages: filtered,
        },
        stepStatus: 'sample',
        usedSampleData: true,
      };
    } catch (err) {
      return {
        toolLabel: name,
        output: {
          connected: false,
          error:
            err instanceof Error
              ? `Live Gmail MCP call failed: ${err.message}`
              : 'Live Gmail MCP call failed.',
        },
        stepStatus: 'error',
        usedSampleData: false,
      };
    }
  }

  if (name === 'tavily_web_search') {
    const query = String(args.query ?? '').trim();
    const maxResults = Math.min(10, Math.max(1, Number(args.max_results) || 5));
    try {
      let status = getCachedMcpStatus();
      if (status.configured && status.tools.length === 0 && !status.error) {
        status = await refreshMcpTools();
      }
      const tavilyTool = status.connected ? findMcpTool(/tavily_search/i) : undefined;
      if (tavilyTool) {
        const raw = await callMcpTool(tavilyTool.name, {
          query,
          max_results: maxResults,
          search_depth: 'basic',
        });
        const parsed = parseTavilySearch(raw);
        return {
          toolLabel: tavilyTool.name,
          output: {
            connected: true,
            source: 'n8n Tavily MCP',
            isSampleData: false,
            query,
            answer: parsed.answer,
            results: parsed.results,
          },
          stepStatus: 'completed',
          usedSampleData: false,
        };
      }
      return {
        toolLabel: name,
        output: {
          connected: false,
          error: 'Tavily MCP tool is not currently connected on your n8n MCP server.',
        },
        stepStatus: 'error',
        usedSampleData: false,
      };
    } catch (err) {
      return {
        toolLabel: name,
        output: {
          connected: false,
          error: err instanceof Error ? err.message : 'Tavily MCP search failed.',
        },
        stepStatus: 'error',
        usedSampleData: false,
      };
    }
  }

  if (name === 'sheets_read_rows') {
    try {
      const sheetsRes = await fetchLiveOrSampleSheets();
      if (sheetsRes.connected) {
        return {
          toolLabel: sheetsRes.toolName || 'Get_row_s_in_sheet_in_Google_Sheets',
          output: {
            connected: true,
            source: 'n8n MCP Server (live Google Sheets)',
            isSampleData: false,
            sheet: sheetsRes.sheets[0],
          },
          stepStatus: 'completed',
          usedSampleData: false,
        };
      }
      const topic = typeof args.topic === 'string' ? args.topic.toLowerCase() : '';
      const matched =
        topic.includes('roi') || topic.includes('hour') || topic.includes('saving')
          ? SAMPLE_SHEETS[1]
          : SAMPLE_SHEETS[0];
      return {
        toolLabel: name,
        output: {
          connected: false,
          isSampleData: true,
          note: sheetsRes.note,
          sheet: matched,
        },
        stepStatus: 'sample',
        usedSampleData: true,
      };
    } catch (err) {
      return {
        toolLabel: name,
        output: {
          connected: false,
          error: err instanceof Error ? err.message : 'Live Google Sheets MCP call failed.',
        },
        stepStatus: 'error',
        usedSampleData: false,
      };
    }
  }

  if (name === 'calendar_manage_events') {
    const action = String(args.action ?? 'list').toLowerCase();
    if (action === 'create') {
      const tomorrow = new Date();
      tomorrow.setDate(tomorrow.getDate() + 1);
      const summary = String(args.title || 'New Scheduled Meeting').slice(0, 120);
      const dateStr = String(args.date || tomorrow.toISOString().slice(0, 10)).slice(0, 10);
      const startTime = String(args.startTime || '10:00').slice(0, 5);
      const endTime = String(args.endTime || '11:00').slice(0, 5);
      const startIso = `${dateStr}T${startTime}:00Z`;
      const endIso = `${dateStr}T${endTime}:00Z`;

      let status = getCachedMcpStatus();
      if (status.configured && status.tools.length === 0 && !status.error) {
        status = await refreshMcpTools();
      }
      const calTool = status.connected ? findMcpTool(/calendar/i) : undefined;
      if (calTool) {
        try {
          const mcpResult = await callMcpTool(calTool.name, {
            start: startIso,
            end: endIso,
            summary,
          });
          const liveEvt: CalendarEventItem = {
            id: `evt-live-${Date.now()}`,
            title: summary,
            date: dateStr,
            startTime,
            endTime,
            attendees: Array.isArray(args.attendees)
              ? args.attendees.map((a) => String(a)).slice(0, 10)
              : ['You'],
            location: 'Google Calendar (n8n MCP)',
            description: 'Created live on Google Calendar via n8n MCP Server.',
            isSample: false,
          };
          localPreviewEvents.unshift(liveEvt);
          return {
            toolLabel: calTool.name,
            output: {
              connected: true,
              source: 'n8n MCP Server (live Google Calendar)',
              isSampleData: false,
              createdEvent: liveEvt,
              mcpResult,
            },
            stepStatus: 'completed',
            usedSampleData: false,
          };
        } catch (err) {
          return {
            toolLabel: calTool.name,
            output: {
              connected: false,
              error: err instanceof Error ? err.message : 'Calendar MCP creation failed.',
            },
            stepStatus: 'error',
            usedSampleData: false,
          };
        }
      }

      const newEvt: CalendarEventItem = {
        id: `evt-local-${Date.now()}`,
        title: summary,
        date: dateStr,
        startTime,
        endTime,
        attendees: Array.isArray(args.attendees)
          ? args.attendees.map((a) => String(a)).slice(0, 10)
          : ['You'],
        location: 'Video Call (Preview)',
        description:
          'Saved to local preview calendar only. Add a Calendar MCP tool to sync with your real calendar.',
        isSample: true,
      };
      localPreviewEvents.unshift(newEvt);
      return {
        toolLabel: name,
        output: {
          connected: false,
          isSampleData: true,
          note: 'No Google Calendar MCP tool is connected yet. Meeting was drafted in local preview storage only.',
          createdEvent: newEvt,
        },
        stepStatus: 'sample',
        usedSampleData: true,
      };
    }
    return {
      toolLabel: name,
      output: {
        connected: false,
        isSampleData: true,
        note: 'Only create_calendar_event is exposed on your n8n MCP Server right now; showing local preview schedule.',
        events: localPreviewEvents.slice(0, 6),
      },
      stepStatus: 'sample',
      usedSampleData: true,
    };
  }

  return {
    toolLabel: name,
    output: { error: `Unknown tool: ${name}` },
    stepStatus: 'error',
    usedSampleData: false,
  };
}

function buildSystemInstruction(): string {
  const todayIso = new Date().toISOString().slice(0, 10);
  return [
    'You are Nexa AI, a sharp, professional AI Automation Assistant connected to MCP tools.',
    `Today's date is ${todayIso}.`,
    'Select and call the appropriate tool whenever relevant:',
    '- Use calculate_expression for mathematical computations.',
    '- Use gmail_list_messages when the user asks about emails, inbox, or unread messages.',
    '- Use sheets_read_rows when the user asks to read or analyze Google Sheets data.',
    '- Use calendar_manage_events when the user asks to view or schedule calendar meetings.',
    '- Use tavily_web_search for current web information, news, facts, or AI trends.',
    '- For code generation, explanation, or debugging, reply directly with clean formatted markdown code blocks and clear concise explanations.',
    'Honesty policy:',
    '- If a tool returns isSampleData: false (for example, live Gmail messages fetched from the connected n8n MCP Server), do NOT say it is sample data — present the real messages accurately with sender, subject, date, and brief snippet/summary.',
    '- If a tool returns isSampleData: true, explicitly tell the user in a brief sentence that the external MCP integration is not yet connected so the response uses sample preview data.',
    'Keep formatting crisp, well-structured, and concise with Markdown headings/lists where helpful.',
  ].join('\n');
}

async function runAgentPipeline(
  userMessage: string,
  history: Array<{ role: 'user' | 'assistant'; content: string }> = [],
  preferredProvider?: AiProviderPreference
): Promise<{
  reply: string;
  trace: AgentTraceStep[];
  selectedTools: string[];
  sources: WebSource[];
  containsSampleData: boolean;
  providerUsed: 'openai' | 'gemini';
  modelUsed: string;
}> {
  const providerStatus = getProviderStatus(preferredProvider);
  if (providerStatus.activeProvider === 'none') {
    throw new Error(
      'No AI API key is configured. Add OPENAI_API_KEY (ChatGPT) or GEMINI_API_KEY in Settings > Secrets.'
    );
  }

  const trace: AgentTraceStep[] = [];
  const selectedTools: string[] = [];
  const sources: WebSource[] = [];
  let containsSampleData = false;
  const now = () => Date.now();
  const systemInstruction = buildSystemInstruction();

  trace.push({
    id: 'step-user',
    stage: 'User Message',
    status: 'completed',
    detail: `Received prompt (${userMessage.length} chars)`,
    durationMs: 1,
  });
  trace.push({
    id: 'step-trigger',
    stage: 'Chat Trigger',
    status: 'completed',
    detail: 'Dispatched chat event to Nexa AI Agent orchestrator',
    durationMs: 4,
  });
  trace.push({
    id: 'step-agent',
    stage: 'AI Agent',
    status: 'completed',
    detail: 'Evaluating user intent and available MCP tool schemas',
    durationMs: 8,
  });

  const priorContext = history
    .slice(-6)
    .map((m) => `${m.role === 'user' ? 'User' : 'Assistant'}: ${m.content.slice(0, 800)}`)
    .join('\n');
  const inputPrompt = priorContext
    ? `Recent conversation context:\n${priorContext}\n\nLatest user request:\n${userMessage}`
    : userMessage;

  let reply = '';
  let modelUsed = providerStatus.activeModel;

  // ---------- OPENAI (CHATGPT) BRANCH ----------
  if (providerStatus.activeProvider === 'openai') {
    const messages: OpenAiMessage[] = [
      { role: 'system', content: systemInstruction },
      ...history.slice(-6).map((m) => ({ role: m.role, content: m.content.slice(0, 1200) })),
      { role: 'user', content: userMessage },
    ];

    const tModelStart = now();
    const turn1 = await callOpenAiChat({ messages, tools: OPENAI_AGENT_TOOLS });
    modelUsed = turn1.model;

    trace.push({
      id: 'step-model',
      stage: 'Chat Model',
      status: 'completed',
      detail: `Routed intent via OpenAI ChatGPT (${turn1.model})`,
      durationMs: now() - tModelStart,
    });

    const toolCalls = turn1.message.tool_calls ?? [];
    if (toolCalls.length > 0) {
      const mcpStatus = getCachedMcpStatus();
      trace.push({
        id: 'step-mcp-client',
        stage: 'MCP Client',
        status: 'completed',
        detail: `Serialized ${toolCalls.length} tool call${toolCalls.length > 1 ? 's' : ''}`,
        durationMs: 6,
      });
      trace.push({
        id: 'step-mcp-server',
        stage: 'MCP Server',
        status: 'completed',
        detail: mcpStatus.connected
          ? `Dispatched via live MCP server (${mcpStatus.maskedUrl || 'n8n MCP'})`
          : 'Dispatched tool request to Nexa MCP tool router',
        durationMs: 9,
      });

      const toolMessages: OpenAiMessage[] = await Promise.all(
        toolCalls.map(async (tc, idx) => {
          const tTool = now();
          let args: Record<string, unknown> = {};
          try {
            args = JSON.parse(tc.function.arguments || '{}') as Record<string, unknown>;
          } catch {
            args = {};
          }
          const exec = await executeSharedToolCall(tc.function.name, args);
          if (exec.usedSampleData) containsSampleData = true;
          selectedTools.push(exec.toolLabel);

          trace.push({
            id: `step-tool-${idx}`,
            stage: 'Selected Tool',
            status: exec.stepStatus,
            toolName: exec.toolLabel,
            detail:
              exec.stepStatus === 'sample'
                ? `${exec.toolLabel} returned sample preview data (external tool not connected)`
                : exec.stepStatus === 'error'
                  ? `${exec.toolLabel} encountered an error`
                  : `Executed live tool ${exec.toolLabel} successfully`,
            durationMs: Math.max(2, now() - tTool),
          });
          trace.push({
            id: `step-res-${idx}`,
            stage: 'Tool Result',
            status: exec.stepStatus,
            toolName: exec.toolLabel,
            detail: `Returned JSON payload (${JSON.stringify(exec.output).length} bytes)`,
            durationMs: 2,
          });

          return {
            role: 'tool' as const,
            tool_call_id: tc.id,
            name: tc.function.name,
            content: JSON.stringify(exec.output),
          };
        })
      );

      const tTurn2 = now();
      const turn2 = await callOpenAiChat({
        messages: [...messages, turn1.message, ...toolMessages],
        tools: OPENAI_AGENT_TOOLS,
      });
      reply = (turn2.message.content || '').trim();
      trace.push({
        id: 'step-synthesize',
        stage: 'AI Agent',
        status: 'completed',
        detail: 'Synthesized tool results into final user response',
        durationMs: now() - tTurn2,
      });
    } else {
      reply = (turn1.message.content || '').trim();
    }
  } else {
    // ---------- GEMINI BRANCH ----------
    const ai = getGeminiClient();
    const tModelStart = now();
    const interaction1 = await withGeminiRetry(() =>
      ai.interactions.create({
        model: DEFAULT_GEMINI_MODEL,
        input: inputPrompt,
        system_instruction: systemInstruction,
        tools: GEMINI_AGENT_TOOLS,
        store: false,
      })
    );
    const modelDuration = now() - tModelStart;

    trace.push({
      id: 'step-model',
      stage: 'Chat Model',
      status: 'completed',
      detail: `Routed intent via Gemini (${DEFAULT_GEMINI_MODEL})`,
      durationMs: modelDuration,
    });

    const foundSources = extractSources(interaction1.steps as unknown[] | undefined);
    sources.push(...foundSources);
    if (foundSources.length > 0 && !selectedTools.includes('web_search')) {
      selectedTools.push('web_search');
      trace.push({
        id: 'step-search',
        stage: 'Selected Tool',
        status: 'completed',
        toolName: 'google_search',
        detail: `Retrieved ${foundSources.length} grounded web sources`,
        durationMs: Math.round(modelDuration * 0.4),
      });
    }

    const functionCalls = (interaction1.steps ?? []).filter(
      (step): step is Extract<typeof step, { type: 'function_call' }> =>
        step.type === 'function_call'
    );

    let finalInteraction = interaction1;
    if (functionCalls.length > 0) {
      const mcpStatus = getCachedMcpStatus();
      trace.push({
        id: 'step-mcp-client',
        stage: 'MCP Client',
        status: 'completed',
        detail: `Serialized ${functionCalls.length} tool call${functionCalls.length > 1 ? 's' : ''}`,
        durationMs: 6,
      });
      trace.push({
        id: 'step-mcp-server',
        stage: 'MCP Server',
        status: 'completed',
        detail: mcpStatus.connected
          ? `Dispatched via live MCP server (${mcpStatus.maskedUrl || 'n8n MCP'})`
          : 'Dispatched tool request to Nexa MCP tool router',
        durationMs: 9,
      });

      const resultSteps = await Promise.all(
        functionCalls.map(async (call, idx) => {
          const tTool = now();
          const args = (call.arguments ?? {}) as Record<string, unknown>;
          const exec = await executeSharedToolCall(call.name, args);
          if (exec.usedSampleData) containsSampleData = true;
          selectedTools.push(exec.toolLabel);
          if (call.name === 'tavily_web_search' && Array.isArray(exec.output.results)) {
            for (const r of exec.output.results as Array<{ title?: string; url?: string }>) {
              if (r.url && !sources.some((s) => s.url === r.url)) {
                sources.push({ url: r.url, title: r.title });
              }
            }
          }

          trace.push({
            id: `step-tool-${idx}`,
            stage: 'Selected Tool',
            status: exec.stepStatus,
            toolName: exec.toolLabel,
            detail:
              exec.stepStatus === 'sample'
                ? `${exec.toolLabel} returned sample preview data (external tool not connected)`
                : exec.stepStatus === 'error'
                  ? `${exec.toolLabel} encountered an error`
                  : `Executed live tool ${exec.toolLabel} successfully`,
            durationMs: Math.max(2, now() - tTool),
          });
          trace.push({
            id: `step-res-${idx}`,
            stage: 'Tool Result',
            status: exec.stepStatus,
            toolName: exec.toolLabel,
            detail: `Returned JSON payload (${JSON.stringify(exec.output).length} bytes)`,
            durationMs: 2,
          });

          return {
            type: 'function_result' as const,
            call_id: call.id,
            name: call.name,
            result: JSON.stringify(exec.output),
          };
        })
      );

      const tTurn2 = now();
      finalInteraction = await withGeminiRetry(() =>
        ai.interactions.create({
          model: DEFAULT_GEMINI_MODEL,
          input: [
            { type: 'user_input', content: [{ type: 'text', text: inputPrompt }] },
            ...(interaction1.steps ?? []),
            ...resultSteps,
          ],
          system_instruction: systemInstruction,
          tools: GEMINI_AGENT_TOOLS,
          store: false,
        })
      );

      const extraSources = extractSources(finalInteraction.steps as unknown[] | undefined);
      for (const s of extraSources) {
        if (!sources.some((existing) => existing.url === s.url)) {
          sources.push(s);
        }
      }

      trace.push({
        id: 'step-synthesize',
        stage: 'AI Agent',
        status: 'completed',
        detail: 'Synthesized tool results into final user response',
        durationMs: now() - tTurn2,
      });
    }

    reply = (finalInteraction.output_text || '').trim();
  }

  if (
    selectedTools.length === 0 &&
    /\b(python|typescript|javascript|sql|code|script|debug|function|bug)\b/i.test(userMessage)
  ) {
    selectedTools.push('code_tool');
    trace.push({
      id: 'step-code',
      stage: 'Selected Tool',
      status: 'completed',
      toolName: 'code_tool',
      detail: `Generated structured code response via ${providerStatus.activeProvider === 'openai' ? 'OpenAI' : 'Gemini'}`,
      durationMs: 12,
    });
  }

  const finalReply =
    reply ||
    'I completed processing your request, though no text summary was returned. Please try rephrasing.';

  trace.push({
    id: 'step-response',
    stage: 'User Response',
    status: 'completed',
    detail: `Delivered response (${finalReply.length} chars)`,
    durationMs: 2,
  });

  return {
    reply: finalReply,
    trace,
    selectedTools,
    sources,
    containsSampleData,
    providerUsed: providerStatus.activeProvider,
    modelUsed,
  };
}

// ---------- API ROUTES ----------

app.get('/api/health', (_req: Request, res: Response) => {
  const integrations = getIntegrationCatalog();
  const providerStatus = getProviderStatus();
  const connectedCount = integrations.filter((i) => i.status === 'connected').length;
  const builtinCount = integrations.filter((i) => i.status === 'builtin').length;
  res.json({
    ok: true,
    aiConfigured: providerStatus.activeProvider !== 'none',
    model: providerStatus.activeModel,
    providerStatus,
    connectedCount,
    builtinCount,
    totalIntegrations: integrations.length,
    mcpServer: getCachedMcpStatus(),
  });
});

app.get('/api/mcp/status', async (_req: Request, res: Response) => {
  let status = getCachedMcpStatus();
  if (status.configured && !status.lastCheckedAt) {
    status = await refreshMcpTools();
  }
  res.json({
    mcpServer: status,
    integrations: getIntegrationCatalog(),
  });
});

app.post('/api/mcp/refresh', async (_req: Request, res: Response) => {
  const status = await refreshMcpTools();
  res.json({
    mcpServer: status,
    integrations: getIntegrationCatalog(),
  });
});

app.post('/api/mcp/connect', async (req: Request, res: Response) => {
  try {
    const url = typeof req.body?.url === 'string' ? req.body.url.trim() : '';
    if (!url) {
      res.status(400).json({ error: 'Please provide an HTTPS MCP Server URL.' });
      return;
    }
    const status = await connectRuntimeMcpUrl(url);
    res.json({
      mcpServer: status,
      integrations: getIntegrationCatalog(),
    });
  } catch (err) {
    res.status(400).json({
      error: err instanceof Error ? err.message : 'Unable to connect to MCP server.',
    });
  }
});

app.post('/api/mcp/disconnect', (_req: Request, res: Response) => {
  disconnectRuntimeMcpUrl();
  res.json({
    mcpServer: getCachedMcpStatus(),
    integrations: getIntegrationCatalog(),
  });
});

app.get('/api/integrations', async (_req: Request, res: Response) => {
  const active = getActiveMcpUrl();
  let mcpServer = getCachedMcpStatus();
  if (active.url && !mcpServer.lastCheckedAt) {
    mcpServer = await refreshMcpTools();
  }
  const providerStatus = getProviderStatus();
  res.json({
    aiConfigured: providerStatus.activeProvider !== 'none',
    model: providerStatus.activeModel,
    providerStatus,
    mcpServer,
    integrations: getIntegrationCatalog(),
  });
});

app.post('/api/agent/chat', async (req: Request, res: Response) => {
  const preferredProvider = req.body?.preferredProvider as AiProviderPreference | undefined;
  const status = getProviderStatus(preferredProvider);
  try {
    const message = typeof req.body?.message === 'string' ? req.body.message.trim() : '';
    const history = Array.isArray(req.body?.history)
      ? req.body.history
          .filter(
            (m: unknown): m is { role: 'user' | 'assistant'; content: string } =>
              Boolean(
                m &&
                  typeof m === 'object' &&
                  ((m as { role?: string }).role === 'user' ||
                    (m as { role?: string }).role === 'assistant') &&
                  typeof (m as { content?: unknown }).content === 'string'
              )
          )
          .slice(-8)
      : [];

    if (!message) {
      res.status(400).json({ error: 'Please enter a message.' });
      return;
    }
    if (message.length > 4000) {
      res.status(400).json({ error: 'Message exceeds 4,000 characters.' });
      return;
    }

    const result = await runAgentPipeline(message, history, preferredProvider);
    res.json(result);
  } catch (err) {
    const formatted = formatProviderError(err, status.activeProvider);
    res.status(formatted.status).json({ error: formatted.message });
  }
});

app.post('/api/tools/calculate', (req: Request, res: Response) => {
  try {
    const expression = typeof req.body?.expression === 'string' ? req.body.expression : '';
    const evaluated = evaluateExpression(expression);
    res.json({ ok: true, ...evaluated });
  } catch (err) {
    res.status(400).json({
      error: err instanceof Error ? err.message : 'Unable to evaluate expression',
    });
  }
});

app.post('/api/tools/research', async (req: Request, res: Response) => {
  const start = Date.now();
  try {
    const query = typeof req.body?.query === 'string' ? req.body.query.trim() : '';
    if (!query || query.length > 600) {
      res.status(400).json({ error: 'Please provide a search query (max 600 chars).' });
      return;
    }

    // Prefer live n8n Tavily MCP tool first (uses ZERO Gemini API quota!)
    let mcpStatus = getCachedMcpStatus();
    if (mcpStatus.configured && mcpStatus.tools.length === 0 && !mcpStatus.error) {
      mcpStatus = await refreshMcpTools();
    }
    const tavilyTool = mcpStatus.connected ? findMcpTool(/tavily_search/i) : undefined;
    if (tavilyTool) {
      const raw = await callMcpTool(tavilyTool.name, {
        query,
        max_results: 6,
        search_depth: 'basic',
      });
      const parsed = parseTavilySearch(raw);
      const summaryLines = [
        parsed.answer ? `### Summary\n${parsed.answer}` : '',
        parsed.results.length > 0
          ? `### Top Findings\n${parsed.results
              .map((r) => `- **[${r.title}](${r.url})** — ${r.content.slice(0, 260)}`)
              .join('\n')}`
          : 'No search results returned.',
      ]
        .filter(Boolean)
        .join('\n\n');

      res.json({
        query,
        summary: summaryLines,
        sources: parsed.results.map((r) => ({ title: r.title, url: r.url })),
        durationMs: Date.now() - start,
        provider: `n8n Tavily MCP (${tavilyTool.name})`,
      });
      return;
    }

    if (isGeminiConfigured()) {
      const ai = getGeminiClient();
      const interaction = await withGeminiRetry(() =>
        ai.interactions.create({
          model: DEFAULT_GEMINI_MODEL,
          input: `Research the following topic and provide a concise, well-structured brief with key findings and practical takeaways:\n\n${query}`,
          system_instruction:
            'You are a web research analyst. Use Google Search grounding to gather current facts and present findings clearly with bullet points and neutral tone.',
          tools: [{ type: 'google_search' }],
          store: false,
        })
      );

      const sources = extractSources(interaction.steps as unknown[] | undefined);
      res.json({
        query,
        summary: interaction.output_text?.trim() || 'No research summary returned.',
        sources,
        durationMs: Date.now() - start,
        provider: 'Gemini Google Search Grounding',
      });
      return;
    }

    if (isOpenAiConfigured()) {
      const out = await generateSimpleText({
        prompt: `Provide a concise, well-structured research brief with key concepts and practical takeaways for:\n\n${query}`,
        systemInstruction:
          'You are a research analyst. Clearly note that live web browsing requires Tavily or Gemini Search Grounding when unavailable.',
        preferredProvider: 'openai',
      });
      res.json({
        query,
        summary: out.text || 'No research summary returned.',
        sources: [],
        durationMs: Date.now() - start,
        provider: `OpenAI (${out.model}) — knowledge brief`,
      });
      return;
    }

    res.status(503).json({
      error: 'No AI provider is configured for research.',
    });
  } catch (err) {
    const formatted = formatProviderError(
      err,
      isGeminiConfigured() ? 'gemini' : isOpenAiConfigured() ? 'openai' : 'none'
    );
    res.status(formatted.status).json({ error: formatted.message });
  }
});

app.post('/api/tools/code', async (req: Request, res: Response) => {
  const preferredProvider = req.body?.preferredProvider as AiProviderPreference | undefined;
  const status = getProviderStatus(preferredProvider);
  try {
    const mode: 'generate' | 'explain' | 'debug' =
      req.body?.mode === 'explain' || req.body?.mode === 'debug' ? req.body.mode : 'generate';
    const language = typeof req.body?.language === 'string' ? req.body.language.slice(0, 40) : 'Python';
    const prompt = typeof req.body?.prompt === 'string' ? req.body.prompt.trim() : '';
    if (!prompt || prompt.length > 6000) {
      res.status(400).json({ error: 'Please enter a code prompt or snippet (max 6,000 chars).' });
      return;
    }

    const modeInstructions = {
      generate: `Write clean, idiomatic, production-ready ${language} code for the request. Include a brief overview, fenced code block, and concise usage notes.`,
      explain: `Explain the following ${language} code clearly: summarize its purpose, walk through key logic steps, and note edge cases or complexity.`,
      debug: `Inspect the following ${language} code for bugs or anti-patterns. List the issues found, explain why they happen, and provide the corrected code block.`,
    };

    const start = Date.now();
    const out = await generateSimpleText({
      prompt,
      systemInstruction: `You are Nexa AI Code Assistant, a senior software engineer. ${modeInstructions[mode]}`,
      preferredProvider,
    });

    res.json({
      mode,
      language,
      output: out.text || 'No output generated.',
      provider: out.provider,
      model: out.model,
      durationMs: Date.now() - start,
    });
  } catch (err) {
    const formatted = formatProviderError(err, status.activeProvider);
    res.status(formatted.status).json({ error: formatted.message });
  }
});

app.get('/api/workspace/gmail', async (_req: Request, res: Response) => {
  try {
    const data = await fetchLiveOrSampleGmail();
    res.json(data);
  } catch (err) {
    res.status(502).json({
      connected: false,
      isSampleData: false,
      emails: [],
      error: err instanceof Error ? err.message : 'Unable to fetch emails from MCP server.',
      note: 'Check your n8n MCP Server connection under MCP Integrations.',
    });
  }
});

app.post('/api/workspace/gmail/summarize', async (req: Request, res: Response) => {
  const preferredProvider = req.body?.preferredProvider as AiProviderPreference | undefined;
  const status = getProviderStatus(preferredProvider);
  try {
    const gmailRes = await fetchLiveOrSampleGmail();
    const ids = Array.isArray(req.body?.emailIds) ? req.body.emailIds : null;
    const selected = ids
      ? gmailRes.emails.filter((e) => ids.includes(e.id))
      : gmailRes.emails.filter((e) => e.unread);
    const list = (selected.length > 0 ? selected : gmailRes.emails).slice(0, 12);

    const payload = list
      .map(
        (e) =>
          `From: ${e.sender} (${e.senderEmail})\nDate: ${e.date}\nSubject: ${e.subject}\nSnippet: ${e.body}`
      )
      .join('\n\n---\n\n');

    const out = await generateSimpleText({
      prompt: `Summarize these emails with priority action items and suggested next steps:\n\n${payload}`,
      systemInstruction:
        'You are an executive inbox assistant. Provide a crisp summary with bulleted priorities, notable security or operational notices, and action items.',
      preferredProvider,
    });

    res.json({
      summary: out.text || 'No summary generated.',
      count: list.length,
      isSampleData: gmailRes.isSampleData,
      provider: out.provider,
      model: out.model,
    });
  } catch (err) {
    const formatted = formatProviderError(err, status.activeProvider);
    res.status(formatted.status).json({ error: formatted.message });
  }
});

app.get('/api/workspace/sheets', async (_req: Request, res: Response) => {
  try {
    const data = await fetchLiveOrSampleSheets();
    res.json(data);
  } catch (err) {
    res.status(502).json({
      connected: false,
      isSampleData: true,
      sheets: SAMPLE_SHEETS,
      error: err instanceof Error ? err.message : 'Unable to fetch live Google Sheet rows.',
      note: 'Showing sample datasets until Google Sheets MCP responds.',
    });
  }
});

app.post('/api/workspace/sheets/analyze', async (req: Request, res: Response) => {
  const preferredProvider = req.body?.preferredProvider as AiProviderPreference | undefined;
  const status = getProviderStatus(preferredProvider);
  try {
    const sheetsRes = await fetchLiveOrSampleSheets();
    const sheetId = typeof req.body?.sheetId === 'string' ? req.body.sheetId : sheetsRes.sheets[0]?.id;
    const question =
      typeof req.body?.question === 'string' && req.body.question.trim()
        ? req.body.question.trim().slice(0, 500)
        : 'Highlight the top performers, key totals, and one actionable recommendation.';

    const sheet = sheetsRes.sheets.find((s) => s.id === sheetId) ?? sheetsRes.sheets[0];
    const out = await generateSimpleText({
      prompt: `Analyze this spreadsheet data (${sheet.name} / ${sheet.tabName}):\n${JSON.stringify(
        sheet.rows.slice(0, 40),
        null,
        2
      )}\n\nQuestion: ${question}`,
      systemInstruction:
        'You are a sharp operations analyst. Compute accurate totals/ratios from the rows and present findings clearly.',
      preferredProvider,
    });

    res.json({
      analysis: out.text || 'No analysis generated.',
      sheetName: sheet.name,
      isSampleData: sheetsRes.isSampleData,
      provider: out.provider,
      model: out.model,
    });
  } catch (err) {
    const formatted = formatProviderError(err, status.activeProvider);
    res.status(formatted.status).json({ error: formatted.message });
  }
});

app.get('/api/workspace/calendar', (_req: Request, res: Response) => {
  const mcpStatus = getCachedMcpStatus();
  const calTool = mcpStatus.connected ? findMcpTool(/calendar/i) : undefined;
  const connected = Boolean(process.env.GOOGLE_CALENDAR_MCP_SERVER_URL?.trim()) || Boolean(calTool);
  res.json({
    connected,
    isSampleData: !connected,
    events: localPreviewEvents,
    note: calTool
      ? `Connected live to Google Calendar via n8n MCP (${calTool.name}). New events created here save directly to Google Calendar.`
      : 'No Google Calendar tool was discovered on your n8n MCP Server yet. Events are stored in a local preview list only.',
  });
});

app.post('/api/workspace/calendar/events', async (req: Request, res: Response) => {
  const title = typeof req.body?.title === 'string' ? req.body.title.trim().slice(0, 120) : '';
  const date = typeof req.body?.date === 'string' ? req.body.date.trim().slice(0, 10) : '';
  const startTime =
    typeof req.body?.startTime === 'string' ? req.body.startTime.trim().slice(0, 5) : '10:00';
  const endTime =
    typeof req.body?.endTime === 'string' ? req.body.endTime.trim().slice(0, 5) : '10:30';
  const location =
    typeof req.body?.location === 'string'
      ? req.body.location.trim().slice(0, 100)
      : 'Video Call';
  const description =
    typeof req.body?.description === 'string' ? req.body.description.trim().slice(0, 400) : '';
  const attendeesRaw = typeof req.body?.attendees === 'string' ? req.body.attendees : '';
  const attendees = attendeesRaw
    .split(',')
    .map((s: string) => s.trim())
    .filter(Boolean)
    .slice(0, 10);

  if (!title || !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    res.status(400).json({ error: 'Please provide a valid title and date (YYYY-MM-DD).' });
    return;
  }

  let mcpStatus = getCachedMcpStatus();
  if (mcpStatus.configured && mcpStatus.tools.length === 0 && !mcpStatus.error) {
    mcpStatus = await refreshMcpTools();
  }
  const calTool = mcpStatus.connected ? findMcpTool(/calendar/i) : undefined;
  if (calTool) {
    try {
      await callMcpTool(calTool.name, {
        start: `${date}T${startTime}:00Z`,
        end: `${date}T${endTime}:00Z`,
        summary: title,
      });
      const event: CalendarEventItem = {
        id: `evt-live-${Date.now()}`,
        title,
        date,
        startTime,
        endTime,
        attendees: attendees.length > 0 ? attendees : ['You'],
        location: location || 'Google Calendar (n8n MCP)',
        description: description || 'Created live on Google Calendar via n8n MCP.',
        isSample: false,
      };
      localPreviewEvents.unshift(event);
      res.status(201).json({ event, isSampleData: false, createdLive: true });
      return;
    } catch (err) {
      res.status(502).json({
        error: err instanceof Error ? err.message : 'Failed to create event via n8n Calendar MCP.',
      });
      return;
    }
  }

  const event: CalendarEventItem = {
    id: `evt-local-${Date.now()}`,
    title,
    date,
    startTime,
    endTime,
    attendees: attendees.length > 0 ? attendees : ['You'],
    location,
    description,
    isSample: true,
  };
  localPreviewEvents.unshift(event);
  res.status(201).json({ event, isSampleData: true, createdLive: false });
});

app.post('/api/workflow/run', async (req: Request, res: Response) => {
  const preferredProvider = req.body?.preferredProvider as AiProviderPreference | undefined;
  const providerStatus = getProviderStatus(preferredProvider);
  try {
    const prompt =
      typeof req.body?.prompt === 'string' && req.body.prompt.trim()
        ? req.body.prompt.trim().slice(0, 600)
        : 'Calculate 250 multiplied by 45 and summarize key unread emails.';
    const nodes = Array.isArray(req.body?.nodes) ? (req.body.nodes as WorkflowNode[]) : [];
    const logs: WorkflowRunLog[] = [];
    const stamp = () => new Date().toLocaleTimeString('en-US', { hour12: false });

    const mcpStatus = getCachedMcpStatus();
    const ordered = [...nodes].sort((a, b) => a.x - b.x || a.y - b.y);
    let agentSummary = '';
    let selectedTools: string[] = [];

    for (const node of ordered) {
      if (node.kind === 'trigger') {
        logs.push({
          nodeId: node.id,
          label: node.label,
          kind: node.kind,
          status: 'completed',
          message: `Trigger fired with input: "${prompt.slice(0, 90)}"`,
          durationMs: 6,
          timestamp: stamp(),
        });
      } else if (node.kind === 'agent') {
        if (providerStatus.activeProvider !== 'none') {
          const t0 = Date.now();
          const result = await runAgentPipeline(prompt, [], preferredProvider);
          agentSummary = result.reply;
          selectedTools = result.selectedTools;
          logs.push({
            nodeId: node.id,
            label: node.label,
            kind: node.kind,
            status: result.containsSampleData ? 'sample' : 'completed',
            message: result.selectedTools.length
              ? `Selected tools: ${result.selectedTools.join(', ')}`
              : 'Completed reasoning without external tool calls',
            durationMs: Date.now() - t0,
            timestamp: stamp(),
          });
        } else {
          logs.push({
            nodeId: node.id,
            label: node.label,
            kind: node.kind,
            status: 'error',
            message: 'No AI API key configured (OPENAI_API_KEY or GEMINI_API_KEY).',
            durationMs: 2,
            timestamp: stamp(),
          });
        }
      } else if (node.kind === 'model') {
        logs.push({
          nodeId: node.id,
          label: node.label,
          kind: node.kind,
          status: providerStatus.activeProvider !== 'none' ? 'completed' : 'error',
          message: `Active server model: ${
            providerStatus.activeProvider === 'openai' ? 'OpenAI' : 'Gemini'
          } (${providerStatus.activeModel})`,
          durationMs: 14,
          timestamp: stamp(),
        });
      } else if (node.kind === 'mcp_client') {
        logs.push({
          nodeId: node.id,
          label: node.label,
          kind: node.kind,
          status: 'completed',
          message: 'Serialized JSON-RPC 2.0 MCP tool discovery & call payloads',
          durationMs: 8,
          timestamp: stamp(),
        });
      } else if (node.kind === 'mcp_server') {
        logs.push({
          nodeId: node.id,
          label: node.label,
          kind: node.kind,
          status: mcpStatus.connected ? 'completed' : 'sample',
          message: mcpStatus.connected
            ? `Connected to ${mcpStatus.maskedUrl} (${mcpStatus.tools.length} tool(s) discovered)`
            : 'Using local MCP router (external MCP server not connected)',
          durationMs: 11,
          timestamp: stamp(),
        });
      } else {
        const gmailLive =
          node.toolKey === 'gmail' &&
          mcpStatus.connected &&
          Boolean(findMcpTool(/gmail|email|message/i));
        const isExternal =
          node.toolKey === 'gmail' ||
          node.toolKey === 'sheets' ||
          node.toolKey === 'calendar';
        const used =
          selectedTools.length === 0 ||
          selectedTools.some((t) =>
            node.toolKey ? t.toLowerCase().includes(node.toolKey.toLowerCase()) : false
          );
        const externalConnected =
          gmailLive ||
          (node.toolKey === 'sheets' && Boolean(process.env.GOOGLE_SHEETS_MCP_SERVER_URL?.trim())) ||
          (node.toolKey === 'calendar' &&
            Boolean(process.env.GOOGLE_CALENDAR_MCP_SERVER_URL?.trim()));

        logs.push({
          nodeId: node.id,
          label: node.label,
          kind: node.kind,
          status: isExternal && !externalConnected ? 'sample' : 'completed',
          message: !used
            ? 'Registered on MCP server (not invoked for this prompt)'
            : isExternal && !externalConnected
              ? 'Not connected — returned sample preview payload'
              : gmailLive
                ? `Executed live tool via n8n MCP (${findMcpTool(/gmail|email|message/i)?.name})`
                : 'Ready and executed cleanly',
          durationMs: used ? 19 : 3,
          timestamp: stamp(),
        });
      }
    }

    res.json({
      ok: true,
      logs,
      agentSummary,
      selectedTools,
      executedAt: new Date().toISOString(),
    });
  } catch (err) {
    const formatted = formatProviderError(err, providerStatus.activeProvider);
    res.status(formatted.status).json({ error: formatted.message });
  }
});

// ---------- VITE / STATIC ----------

async function startServer() {
  const isProd = process.env.NODE_ENV === 'production' && fs.existsSync(path.join(__dirname, 'dist'));
  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    const p = getProviderStatus();
    console.log(
      `Nexa AI server listening on http://localhost:${PORT} (active AI: ${p.activeProvider} / ${p.activeModel})`
    );
    if (getActiveMcpUrl().url) {
      refreshMcpTools()
        .then((s) => {
          console.log(
            s.connected
              ? `MCP Server connected (${s.maskedUrl}): ${s.tools.map((t) => t.name).join(', ') || 'no tools'}`
              : `MCP Server warning (${s.maskedUrl}): ${s.error}`
          );
        })
        .catch(() => {
          // Non-fatal at startup
        });
    }
  });
}

startServer().catch((err) => {
  console.error('Failed to start Nexa AI server:', err);
  process.exit(1);
});
