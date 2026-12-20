import type { SampleEmail } from '../src/types/nexa.ts';

export interface DiscoveredMcpTool {
  name: string;
  description: string;
  inputSchema?: Record<string, unknown>;
}

export interface McpServerStatus {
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

let runtimeUrl: string | null = null;
let cachedSessionId: string | null = null;
let cachedSessionUrl: string | null = null;
let cachedTools: DiscoveredMcpTool[] = [];
let cachedServerInfo: { name?: string; version?: string; protocolVersion?: string } = {};
let lastCheckedAt: string | undefined;
let lastError: string | undefined;

export function getActiveMcpUrl(): { url: string | null; source: 'env' | 'runtime' | 'none' } {
  if (runtimeUrl) return { url: runtimeUrl, source: 'runtime' };
  const envUrl = process.env.N8N_MCP_SERVER_URL?.trim();
  if (envUrl && !envUrl.startsWith('MY_')) return { url: envUrl, source: 'env' };
  return { url: null, source: 'none' };
}

export function maskMcpUrl(rawUrl: string | null): string | null {
  if (!rawUrl) return null;
  try {
    const parsed = new URL(rawUrl);
    const segments = parsed.pathname.split('/').filter(Boolean);
    const maskedSegments = segments.map((seg) =>
      seg.length > 10 ? `${seg.slice(0, 4)}…${seg.slice(-4)}` : seg
    );
    return `${parsed.origin}/${maskedSegments.join('/')}`;
  } catch {
    return 'configured-mcp-endpoint';
  }
}

function isBlockedHostname(hostname: string): boolean {
  const host = hostname.toLowerCase().trim();
  if (
    host === 'localhost' ||
    host === '0.0.0.0' ||
    host === '::1' ||
    host === '[::1]' ||
    host.endsWith('.local') ||
    host.endsWith('.internal') ||
    host.endsWith('.localhost')
  ) {
    return true;
  }

  // Block private & link-local IPv4 ranges
  const ipv4 = host.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (ipv4) {
    const a = Number(ipv4[1]);
    const b = Number(ipv4[2]);
    if (a === 10 || a === 127 || a === 0) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a === 100 && b >= 64 && b <= 127) return true;
  }

  return false;
}

export function assertSafeMcpUrl(rawUrl: string): URL {
  const trimmed = rawUrl.trim();
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    throw new Error('Please enter a valid HTTPS MCP Server URL.');
  }
  if (parsed.protocol !== 'https:') {
    throw new Error('MCP Server URL must use HTTPS.');
  }
  if (isBlockedHostname(parsed.hostname)) {
    throw new Error('Local or private network addresses are not permitted.');
  }
  return parsed;
}

interface JsonRpcResponse {
  result?: Record<string, unknown>;
  error?: { code?: number; message?: string };
}

function parseSseOrJson(text: string, contentType: string): JsonRpcResponse {
  const trimmed = text.trim();
  if (!trimmed) return {};

  if (contentType.includes('application/json') || trimmed.startsWith('{')) {
    return JSON.parse(trimmed) as JsonRpcResponse;
  }

  // Parse Streamable HTTP text/event-stream payload
  const dataLines: string[] = [];
  for (const line of trimmed.split(/\r?\n/)) {
    if (line.startsWith('data:')) {
      const chunk = line.slice(5).trim();
      if (chunk && chunk !== '[DONE]') {
        dataLines.push(chunk);
      }
    }
  }
  if (dataLines.length > 0) {
    return JSON.parse(dataLines[dataLines.length - 1]) as JsonRpcResponse;
  }
  throw new Error('Unexpected response format from MCP server.');
}

async function rpcPost(
  url: string,
  body: Record<string, unknown>,
  sessionId?: string | null,
  timeoutMs = 15000
): Promise<{ payload: JsonRpcResponse; sessionId: string | null; status: number }> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      Accept: 'application/json, text/event-stream',
    };
    if (sessionId) {
      headers['mcp-session-id'] = sessionId;
    }

    const res = await fetch(url, {
      method: 'POST',
      headers,
      body: JSON.stringify(body),
      signal: controller.signal,
    });

    const newSessionId = res.headers.get('mcp-session-id') || sessionId || null;
    const text = await res.text();
    const contentType = res.headers.get('content-type') || '';

    if (!res.ok) {
      throw new Error(`MCP server responded with HTTP ${res.status}`);
    }

    const payload = parseSseOrJson(text, contentType);
    if (payload.error) {
      throw new Error(payload.error.message || 'MCP server returned a JSON-RPC error.');
    }

    return { payload, sessionId: newSessionId, status: res.status };
  } finally {
    clearTimeout(timer);
  }
}

async function ensureSession(url: string, forceNew = false): Promise<string | null> {
  if (!forceNew && cachedSessionUrl === url && cachedSessionId) {
    return cachedSessionId;
  }

  const initRes = await rpcPost(url, {
    jsonrpc: '2.0',
    id: 1,
    method: 'initialize',
    params: {
      protocolVersion: '2025-03-26',
      capabilities: {},
      clientInfo: { name: 'nexa-ai', version: '1.0.0' },
    },
  });

  const result = initRes.payload.result ?? {};
  const serverInfo = (result.serverInfo ?? {}) as { name?: string; version?: string };
  cachedServerInfo = {
    name: serverInfo.name,
    version: serverInfo.version,
    protocolVersion: typeof result.protocolVersion === 'string' ? result.protocolVersion : undefined,
  };
  cachedSessionId = initRes.sessionId;
  cachedSessionUrl = url;

  // Send initialized notification (best-effort)
  try {
    await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json, text/event-stream',
        ...(cachedSessionId ? { 'mcp-session-id': cachedSessionId } : {}),
      },
      body: JSON.stringify({ jsonrpc: '2.0', method: 'notifications/initialized' }),
    });
  } catch {
    // Non-fatal if server skips notification ack
  }

  return cachedSessionId;
}

export async function refreshMcpTools(overrideUrl?: string): Promise<McpServerStatus> {
  const active = overrideUrl
    ? { url: assertSafeMcpUrl(overrideUrl).toString(), source: 'runtime' as const }
    : getActiveMcpUrl();

  if (!active.url) {
    cachedTools = [];
    lastError = undefined;
    return {
      connected: false,
      configured: false,
      maskedUrl: null,
      tools: [],
      source: 'none',
    };
  }

  try {
    const safeUrl = assertSafeMcpUrl(active.url).toString();
    const sessionId = await ensureSession(safeUrl, true);
    const listRes = await rpcPost(
      safeUrl,
      { jsonrpc: '2.0', id: 2, method: 'tools/list', params: {} },
      sessionId
    );
    const rawTools = Array.isArray(listRes.payload.result?.tools)
      ? (listRes.payload.result.tools as Array<Record<string, unknown>>)
      : [];

    cachedTools = rawTools
      .filter((t) => typeof t.name === 'string' && t.name.length > 0)
      .map((t) => ({
        name: String(t.name),
        description: typeof t.description === 'string' ? t.description : '',
        inputSchema:
          t.inputSchema && typeof t.inputSchema === 'object'
            ? (t.inputSchema as Record<string, unknown>)
            : undefined,
      }));
    lastCheckedAt = new Date().toISOString();
    lastError = undefined;

    return {
      connected: true,
      configured: true,
      maskedUrl: maskMcpUrl(safeUrl),
      serverName: cachedServerInfo.name,
      serverVersion: cachedServerInfo.version,
      protocolVersion: cachedServerInfo.protocolVersion,
      tools: cachedTools,
      lastCheckedAt,
      source: active.source,
    };
  } catch (err) {
    lastError = err instanceof Error ? err.message : 'Unable to connect to MCP server.';
    lastCheckedAt = new Date().toISOString();
    cachedTools = [];
    return {
      connected: false,
      configured: true,
      maskedUrl: maskMcpUrl(active.url),
      tools: [],
      lastCheckedAt,
      error: lastError,
      source: active.source,
    };
  }
}

export function getCachedMcpStatus(): McpServerStatus {
  const active = getActiveMcpUrl();
  if (!active.url) {
    return {
      connected: false,
      configured: false,
      maskedUrl: null,
      tools: [],
      source: 'none',
    };
  }
  return {
    connected: cachedTools.length > 0 || (Boolean(cachedServerInfo.name) && !lastError),
    configured: true,
    maskedUrl: maskMcpUrl(active.url),
    serverName: cachedServerInfo.name,
    serverVersion: cachedServerInfo.version,
    protocolVersion: cachedServerInfo.protocolVersion,
    tools: cachedTools,
    lastCheckedAt,
    error: lastError,
    source: active.source,
  };
}

export async function connectRuntimeMcpUrl(rawUrl: string): Promise<McpServerStatus> {
  const safeUrl = assertSafeMcpUrl(rawUrl).toString();
  const status = await refreshMcpTools(safeUrl);
  if (!status.connected) {
    throw new Error(status.error || 'Could not handshake with the MCP server.');
  }
  runtimeUrl = safeUrl;
  return { ...status, source: 'runtime' };
}

export function disconnectRuntimeMcpUrl(): void {
  runtimeUrl = null;
  cachedSessionId = null;
  cachedSessionUrl = null;
  cachedTools = [];
  cachedServerInfo = {};
  lastError = undefined;
}

export async function callMcpTool(
  toolName: string,
  args: Record<string, unknown> = {}
): Promise<unknown> {
  const active = getActiveMcpUrl();
  if (!active.url) {
    throw new Error('MCP server is not configured.');
  }
  const safeUrl = assertSafeMcpUrl(active.url).toString();

  const attempt = async (forceInit: boolean) => {
    const sessionId = await ensureSession(safeUrl, forceInit);
    const res = await rpcPost(
      safeUrl,
      {
        jsonrpc: '2.0',
        id: Date.now() % 100000,
        method: 'tools/call',
        params: { name: toolName, arguments: args },
      },
      sessionId,
      20000
    );
    return res.payload.result;
  };

  let result: Record<string, unknown> | undefined;
  try {
    result = await attempt(false);
  } catch {
    // Re-initialize expired session and retry once
    result = await attempt(true);
  }

  const content = Array.isArray(result?.content)
    ? (result.content as Array<{ type?: string; text?: string }>)
    : [];
  const textBlock = content.find((c) => c.type === 'text' && typeof c.text === 'string');
  if (textBlock?.text) {
    try {
      return JSON.parse(textBlock.text);
    } catch {
      return textBlock.text;
    }
  }
  return result ?? null;
}

export function findMcpTool(matcher: RegExp): DiscoveredMcpTool | undefined {
  return cachedTools.find((t) => matcher.test(t.name) || matcher.test(t.description));
}

function cleanSnippet(raw: string): string {
  return raw
    .replace(/[\u034f\u200b-\u200f\u2028-\u202f\u2060\ufeff]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function parseFromHeader(rawFrom: string): { sender: string; senderEmail: string } {
  const trimmed = rawFrom.trim();
  const match = trimmed.match(/^"?([^"<]+?)"?\s*<([^>]+)>$/);
  if (match) {
    return { sender: match[1].trim(), senderEmail: match[2].trim() };
  }
  return { sender: trimmed || 'Unknown Sender', senderEmail: trimmed };
}

function formatInternalDate(internalDate: unknown): string {
  const ms = Number(internalDate);
  if (!Number.isFinite(ms) || ms <= 0) return 'Recent';
  const d = new Date(ms);
  const now = new Date();
  const sameDay = d.toDateString() === now.toDateString();
  if (sameDay) {
    return `Today, ${d.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })}`;
  }
  return d.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function parseGmailMessages(rawData: unknown): SampleEmail[] {
  const list = Array.isArray(rawData)
    ? rawData
    : rawData && typeof rawData === 'object' && Array.isArray((rawData as { messages?: unknown[] }).messages)
      ? (rawData as { messages: unknown[] }).messages
      : [];

  return list
    .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
    .map((msg, idx) => {
      const fromRaw = String(msg.From ?? msg.from ?? 'Unknown Sender');
      const { sender, senderEmail } = parseFromHeader(fromRaw);
      const subject = cleanSnippet(String(msg.Subject ?? msg.subject ?? '(No subject)'));
      const snippet = cleanSnippet(String(msg.snippet ?? msg.body ?? ''));
      const labelsRaw = Array.isArray(msg.labels) ? msg.labels : Array.isArray(msg.labelIds) ? msg.labelIds : [];
      const labelNames = labelsRaw.map((l) =>
        typeof l === 'string'
          ? l.toUpperCase()
          : l && typeof l === 'object' && 'id' in l
            ? String((l as { id?: string }).id ?? '').toUpperCase()
            : ''
      );
      const unread = labelNames.includes('UNREAD');
      const category: SampleEmail['category'] = labelNames.some((l) => l.includes('FINANCE') || subject.toLowerCase().includes('invoice'))
        ? 'Finance'
        : subject.toLowerCase().includes('security') || subject.toLowerCase().includes('n8n')
          ? 'Operations'
          : labelNames.some((l) => l.includes('IMPORTANT'))
            ? 'Client'
            : 'Inbox';

      return {
        id: String(msg.id ?? `gmail-${idx}`),
        sender,
        senderEmail,
        subject,
        preview: snippet.slice(0, 140) || subject,
        body: snippet || 'Message preview unavailable. Open Gmail for full HTML body.',
        date: formatInternalDate(msg.internalDate),
        unread,
        category,
      };
    });
}

export function parseSheetRows(rawData: unknown): {
  columns: string[];
  rows: Array<Record<string, string | number>>;
} {
  const list = Array.isArray(rawData)
    ? rawData
    : rawData && typeof rawData === 'object' && Array.isArray((rawData as { rows?: unknown[] }).rows)
      ? (rawData as { rows: unknown[] }).rows
      : [];

  const records = list.filter(
    (item): item is Record<string, unknown> => Boolean(item && typeof item === 'object')
  );
  if (records.length === 0) {
    return { columns: [], rows: [] };
  }

  const colSet = new Set<string>();
  for (const row of records) {
    for (const key of Object.keys(row)) {
      if (key !== 'row_number') colSet.add(key);
    }
  }
  const columns = Array.from(colSet);
  const rows = records.map((row) => {
    const clean: Record<string, string | number> = {};
    for (const col of columns) {
      const val = row[col];
      if (typeof val === 'number') clean[col] = val;
      else if (val === null || val === undefined) clean[col] = '';
      else clean[col] = String(val);
    }
    return clean;
  });

  return { columns, rows };
}

export function parseTavilySearch(rawData: unknown): {
  answer: string;
  results: Array<{ title: string; url: string; content: string }>;
} {
  const obj =
    rawData && typeof rawData === 'object' ? (rawData as Record<string, unknown>) : {};
  const answer = typeof obj.answer === 'string' ? obj.answer.trim() : '';
  const rawResults = Array.isArray(obj.results)
    ? (obj.results as Array<Record<string, unknown>>)
    : [];

  const results = rawResults
    .filter((r) => typeof r.url === 'string' && (r.url.startsWith('https://') || r.url.startsWith('http://')))
    .map((r) => ({
      title: typeof r.title === 'string' ? r.title : String(r.url),
      url: String(r.url),
      content: typeof r.content === 'string' ? r.content.trim() : '',
    }));

  return { answer, results };
}

