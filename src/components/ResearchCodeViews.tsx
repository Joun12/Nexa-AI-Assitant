import React, { useState } from 'react';
import { Code2, ExternalLink, Globe, Loader2, Search } from 'lucide-react';
import type { WebSource } from '../types/nexa';
import { MarkdownContent } from './MarkdownContent';

// ---------- WEB RESEARCH ----------

const RESEARCH_PRESETS = [
  'Latest AI agent workflow automation trends in 2026',
  'Model Context Protocol (MCP) architecture best practices',
  'Enterprise RAG vs tool-calling agent patterns',
];

export function ResearchView() {
  const [query, setQuery] = useState(RESEARCH_PRESETS[0]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<{
    query: string;
    summary: string;
    sources: WebSource[];
    durationMs: number;
    provider: string;
  } | null>(null);

  const runSearch = async (searchQuery: string) => {
    const clean = searchQuery.trim();
    if (!clean) return;
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/tools/research', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query: clean }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Research request failed.');
      setResult(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to complete web search.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div>
        <h2 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
          Web Research
        </h2>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
          Powered by live n8n Tavily MCP search when connected (zero LLM quota used), with Gemini Search fallback.
        </p>
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          void runSearch(query);
        }}
        className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1426] p-5 space-y-3"
      >
        <div className="flex flex-col sm:flex-row gap-2.5">
          <div className="relative flex-1">
            <Search className="h-4 w-4 text-slate-400 absolute left-3.5 top-3" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Enter a research topic or question..."
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#070B14] pl-10 pr-4 py-2.5 text-sm text-slate-900 dark:text-white focus:border-indigo-500 focus:outline-none"
            />
          </div>
          <button
            type="submit"
            disabled={loading || !query.trim()}
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-500 disabled:opacity-60 whitespace-nowrap shrink-0"
          >
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Globe className="h-4 w-4" />}
            <span>{loading ? 'Researching...' : 'Search Web'}</span>
          </button>
        </div>

        <div className="flex flex-wrap gap-2">
          {RESEARCH_PRESETS.map((preset) => (
            <button
              key={preset}
              type="button"
              onClick={() => {
                setQuery(preset);
                void runSearch(preset);
              }}
              className="rounded-lg border border-slate-200 dark:border-slate-700/80 px-2.5 py-1 text-xs text-slate-600 dark:text-slate-300 hover:border-indigo-400 hover:text-indigo-600 dark:hover:text-indigo-300 transition-colors"
            >
              {preset}
            </button>
          ))}
        </div>
      </form>

      {error && (
        <div className="rounded-xl border border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/30 p-4 text-sm text-rose-700 dark:text-rose-300">
          {error}
        </div>
      )}

      {result && (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1426] p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 dark:border-slate-800 pb-3">
            <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">
              {result.query}
            </h3>
            <span className="text-xs font-mono text-slate-500 dark:text-slate-400 tabular-nums">
              {result.provider} · {(result.durationMs / 1000).toFixed(1)}s
            </span>
          </div>

          <MarkdownContent content={result.summary} />

          {result.sources.length > 0 && (
            <div className="border-t border-slate-100 dark:border-slate-800 pt-4">
              <h4 className="font-display text-sm font-semibold text-slate-900 dark:text-white mb-2.5">
                Cited Sources ({result.sources.length})
              </h4>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {result.sources.map((src) => (
                  <a
                    key={src.url}
                    href={src.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#080E1B] px-3.5 py-2.5 text-xs hover:border-indigo-400 transition-colors"
                  >
                    <span className="truncate font-medium text-indigo-600 dark:text-indigo-400">
                      {src.title || src.url}
                    </span>
                    <ExternalLink className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                  </a>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

// ---------- CODE ASSISTANT ----------

export function CodeView() {
  const [mode, setMode] = useState<'generate' | 'explain' | 'debug'>('generate');
  const [language, setLanguage] = useState('Python');
  const [prompt, setPrompt] = useState(
    'Generate a clean Python script that reads a CSV file of monthly sales, computes summary statistics with pandas, and exports a clean JSON report.'
  );
  const [output, setOutput] = useState<string | null>(null);
  const [durationMs, setDurationMs] = useState<number | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleRun = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!prompt.trim()) return;
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/tools/code', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mode, language, prompt }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Code tool failed.');
      setOutput(data.output);
      setDurationMs(data.durationMs);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to execute code assistant.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div>
        <h2 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
          Code Assistant
        </h2>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
          Generate production scripts, explain unfamiliar code, or debug programming errors.
        </p>
      </div>

      <form
        onSubmit={(e) => void handleRun(e)}
        className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1426] p-6 space-y-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-1 rounded-lg bg-slate-100 dark:bg-slate-800/80 p-1">
            {(['generate', 'explain', 'debug'] as const).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setMode(m)}
                className={`rounded-md px-3.5 py-1.5 text-xs font-medium capitalize transition-colors whitespace-nowrap shrink-0 ${
                  mode === m
                    ? 'bg-white dark:bg-[#0D1426] text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {m}
              </button>
            ))}
          </div>

          <select
            value={language}
            onChange={(e) => setLanguage(e.target.value)}
            aria-label="Programming language"
            className="rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#070B14] px-3 py-1.5 text-xs font-medium text-slate-900 dark:text-white focus:border-indigo-500 focus:outline-none"
          >
            <option>Python</option>
            <option>TypeScript</option>
            <option>JavaScript</option>
            <option>SQL</option>
            <option>Bash</option>
            <option>Go</option>
          </select>
        </div>

        <textarea
          rows={6}
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
          placeholder={
            mode === 'generate'
              ? 'Describe the script or function you want to build...'
              : 'Paste the code snippet you want explained or debugged...'
          }
          className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#070B14] p-4 font-mono text-sm text-slate-900 dark:text-white focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
        />

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={loading || !prompt.trim()}
            className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-500 disabled:opacity-60 whitespace-nowrap shrink-0"
          >
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Code2 className="h-4 w-4" />}
            <span>
              {loading
                ? 'Processing...'
                : mode === 'generate'
                  ? 'Generate Code'
                  : mode === 'explain'
                    ? 'Explain Code'
                    : 'Debug Code'}
            </span>
          </button>
        </div>
      </form>

      {error && (
        <div className="rounded-xl border border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/30 p-4 text-sm text-rose-700 dark:text-rose-300">
          {error}
        </div>
      )}

      {output && (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1426] p-6">
          <div className="flex items-center justify-between gap-2 border-b border-slate-100 dark:border-slate-800 pb-3 mb-4">
            <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-white capitalize">
              {mode} Output · {language}
            </h3>
            {durationMs !== null && (
              <span className="font-mono text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                {(durationMs / 1000).toFixed(1)}s
              </span>
            )}
          </div>
          <MarkdownContent content={output} />
        </div>
      )}
    </div>
  );
}
