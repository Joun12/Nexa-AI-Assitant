export const DEFAULT_OPENAI_MODEL = process.env.OPENAI_MODEL?.trim() || 'gpt-4o-mini';

export function isOpenAiConfigured(): boolean {
  const key = process.env.OPENAI_API_KEY?.trim();
  return Boolean(key && key.length > 8 && !key.startsWith('MY_'));
}

export interface OpenAiToolDefinition {
  type: 'function';
  function: {
    name: string;
    description: string;
    parameters: Record<string, unknown>;
  };
}

export interface OpenAiToolCall {
  id: string;
  type: 'function';
  function: {
    name: string;
    arguments: string;
  };
}

export interface OpenAiMessage {
  role: 'system' | 'user' | 'assistant' | 'tool';
  content: string | null;
  tool_calls?: OpenAiToolCall[];
  tool_call_id?: string;
  name?: string;
}

export interface OpenAiChatResult {
  message: OpenAiMessage;
  model: string;
}

export async function callOpenAiChat(params: {
  messages: OpenAiMessage[];
  tools?: OpenAiToolDefinition[];
  model?: string;
}): Promise<OpenAiChatResult> {
  const apiKey = process.env.OPENAI_API_KEY?.trim();
  if (!apiKey || apiKey.startsWith('MY_')) {
    throw new Error(
      'OPENAI_API_KEY is not configured. Please add it in Settings > Secrets.'
    );
  }

  const model = params.model || process.env.OPENAI_MODEL?.trim() || DEFAULT_OPENAI_MODEL;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 30000);

  try {
    const body: Record<string, unknown> = {
      model,
      messages: params.messages,
    };
    if (params.tools && params.tools.length > 0) {
      body.tools = params.tools;
      body.tool_choice = 'auto';
    }

    const res = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify(body),
      signal: controller.signal,
    });

    const data = (await res.json().catch(() => ({}))) as {
      choices?: Array<{ message?: OpenAiMessage }>;
      error?: { message?: string; code?: string };
      model?: string;
    };

    if (!res.ok) {
      const msg = data.error?.message || `OpenAI API returned HTTP ${res.status}`;
      if (res.status === 401) {
        throw new Error('The OpenAI API key was rejected. Please verify OPENAI_API_KEY in Settings > Secrets.');
      }
      if (res.status === 429) {
        throw new Error('OpenAI rate limit or quota reached. Please check your OpenAI billing/usage limits.');
      }
      throw new Error(msg);
    }

    const choice = data.choices?.[0]?.message;
    if (!choice) {
      throw new Error('OpenAI returned an empty response.');
    }

    return {
      message: choice,
      model: data.model || model,
    };
  } finally {
    clearTimeout(timer);
  }
}

export function formatOpenAiError(err: unknown): { status: number; message: string } {
  const raw = err instanceof Error ? err.message : String(err);
  const lower = raw.toLowerCase();
  if (lower.includes('rejected') || lower.includes('401') || lower.includes('invalid api key')) {
    return { status: 401, message: raw };
  }
  if (lower.includes('rate limit') || lower.includes('quota') || lower.includes('429')) {
    return { status: 429, message: raw };
  }
  if (lower.includes('not configured')) {
    return { status: 503, message: raw };
  }
  return { status: 500, message: raw || 'OpenAI service error.' };
}
