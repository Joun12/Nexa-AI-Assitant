import React, { useEffect, useState } from 'react';
import {
  CalendarPlus,
  Info,
  Loader2,
  Mail,
  RefreshCw,
  Search,
  Sparkles,
  Table2,
} from 'lucide-react';
import type {
  CalendarEventItem,
  SampleEmail,
  SheetDataset,
} from '../types/nexa';
import { MarkdownContent } from './MarkdownContent';

function SampleNotice({ text }: { text: string }) {
  return (
    <div className="flex items-start gap-2.5 rounded-xl border border-amber-300/70 dark:border-amber-700/60 bg-amber-50 dark:bg-amber-950/30 px-4 py-3 text-xs leading-relaxed text-amber-800 dark:text-amber-200">
      <Info className="h-4 w-4 shrink-0 mt-0.5" />
      <span>{text}</span>
    </div>
  );
}

// ---------- GMAIL ASSISTANT ----------

export function GmailView({ onOpenIntegrations }: { onOpenIntegrations: () => void }) {
  const [emails, setEmails] = useState<SampleEmail[]>([]);
  const [connected, setConnected] = useState(false);
  const [note, setNote] = useState('');
  const [query, setQuery] = useState('');
  const [unreadOnly, setUnreadOnly] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [summary, setSummary] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [summarizing, setSummarizing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadEmails = () => {
    setLoading(true);
    setError(null);
    fetch('/api/workspace/gmail')
      .then((r) => r.json())
      .then((d) => {
        if (d.error) setError(d.error);
        setEmails(d.emails || []);
        setConnected(Boolean(d.connected));
        setNote(d.note || '');
        if (d.emails?.[0]) setSelectedId((prev) => prev || d.emails[0].id);
      })
      .catch(() => setError('Unable to load Gmail workspace data.'))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadEmails();
  }, []);

  const filtered = emails.filter((e) => {
    if (unreadOnly && !e.unread) return false;
    if (!query.trim()) return true;
    const q = query.toLowerCase();
    return (
      e.subject.toLowerCase().includes(q) ||
      e.sender.toLowerCase().includes(q) ||
      e.body.toLowerCase().includes(q)
    );
  });

  const activeEmail = filtered.find((e) => e.id === selectedId) ?? filtered[0] ?? null;

  const handleSummarize = async () => {
    setSummarizing(true);
    setError(null);
    try {
      const res = await fetch('/api/workspace/gmail/summarize', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({}),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to summarize emails.');
      setSummary(data.summary);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to summarize.');
    } finally {
      setSummarizing(false);
    }
  };

  return (
    <div className="mx-auto max-w-7xl space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h2 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
            Gmail Assistant
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Status: {connected ? 'Connected live via n8n MCP' : 'Not Connected (Sample Preview)'}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            disabled={loading}
            onClick={loadEmails}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-60 whitespace-nowrap shrink-0"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
          <button
            type="button"
            onClick={onOpenIntegrations}
            className="rounded-lg border border-slate-300 dark:border-slate-700 px-3.5 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
          >
            MCP Setup
          </button>
          <button
            type="button"
            disabled={summarizing}
            onClick={() => void handleSummarize()}
            className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-500 disabled:opacity-60 whitespace-nowrap shrink-0"
          >
            {summarizing ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Sparkles className="h-3.5 w-3.5" />}
            Summarize Unread
          </button>
        </div>
      </div>

      {!connected && note && <SampleNotice text={note} />}
      {error && (
        <div className="rounded-lg border border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/30 px-4 py-2.5 text-xs text-rose-700 dark:text-rose-300">
          {error}
        </div>
      )}

      {summary && (
        <div className="rounded-xl border border-indigo-200 dark:border-indigo-800/80 bg-indigo-50/60 dark:bg-indigo-950/25 p-5">
          <p className="text-xs font-semibold text-indigo-700 dark:text-indigo-300 mb-2">
            AI Inbox Summary {!connected && '· Based on sample emails'}
          </p>
          <MarkdownContent content={summary} />
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-5 gap-5">
        <div className="lg:col-span-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1426] overflow-hidden flex flex-col">
          <div className="p-3 border-b border-slate-200 dark:border-slate-800 space-y-2.5">
            <div className="relative">
              <Search className="h-4 w-4 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={connected ? 'Search Gmail messages...' : 'Search sample messages...'}
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#070B14] pl-9 pr-3 py-2 text-xs text-slate-900 dark:text-white focus:border-indigo-500 focus:outline-none"
              />
            </div>
            <div className="flex items-center gap-1 bg-slate-100 dark:bg-slate-800/70 p-0.5 rounded-lg w-fit">
              <button
                type="button"
                onClick={() => setUnreadOnly(false)}
                className={`px-2.5 py-1 text-xs rounded-md font-medium ${
                  !unreadOnly
                    ? 'bg-white dark:bg-[#0D1426] text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                All ({emails.length})
              </button>
              <button
                type="button"
                onClick={() => setUnreadOnly(true)}
                className={`px-2.5 py-1 text-xs rounded-md font-medium ${
                  unreadOnly
                    ? 'bg-white dark:bg-[#0D1426] text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                Unread ({emails.filter((e) => e.unread).length})
              </button>
            </div>
          </div>

          <div className="divide-y divide-slate-100 dark:divide-slate-800/70 max-h-[460px] overflow-y-auto">
            {loading ? (
              <div className="p-6 text-xs text-slate-500">Loading messages...</div>
            ) : filtered.length === 0 ? (
              <div className="p-6 text-xs text-slate-500">No messages match your filter.</div>
            ) : (
              filtered.map((mail) => (
                <button
                  key={mail.id}
                  type="button"
                  onClick={() => setSelectedId(mail.id)}
                  className={`w-full text-left p-4 transition-colors ${
                    activeEmail?.id === mail.id
                      ? 'bg-indigo-50/70 dark:bg-indigo-950/40'
                      : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-slate-900 dark:text-white truncate">
                      {mail.sender}
                    </span>
                    <span className="text-[11px] text-slate-500 dark:text-slate-400 whitespace-nowrap shrink-0 tabular-nums">
                      {mail.date}
                    </span>
                  </div>
                  <p
                    className={`mt-1 text-xs truncate ${
                      mail.unread
                        ? 'font-semibold text-slate-900 dark:text-slate-100'
                        : 'text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    {mail.subject}
                  </p>
                  <p className="mt-0.5 text-[11.5px] text-slate-500 dark:text-slate-400 line-clamp-1">
                    {mail.preview}
                  </p>
                </button>
              ))
            )}
          </div>
        </div>

        <div className="lg:col-span-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1426] p-6">
          {activeEmail ? (
            <div className="space-y-4">
              <div className="border-b border-slate-100 dark:border-slate-800 pb-4">
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {activeEmail.category} · {activeEmail.unread ? 'Unread' : 'Read'} · {activeEmail.date}
                </p>
                <h3 className="mt-1.5 font-display text-lg font-semibold text-slate-900 dark:text-white">
                  {activeEmail.subject}
                </h3>
                <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
                  From <span className="font-medium text-slate-900 dark:text-slate-200">{activeEmail.sender}</span> ({activeEmail.senderEmail})
                </p>
              </div>
              <p className="whitespace-pre-wrap text-sm leading-relaxed text-slate-700 dark:text-slate-200">
                {activeEmail.body}
              </p>
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center py-16 text-center text-slate-500 dark:text-slate-400">
              <Mail className="h-8 w-8 mb-2 opacity-50" />
              <p className="text-sm">Select a message to inspect its contents.</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// ---------- GOOGLE SHEETS ----------

export function SheetsView({ onOpenIntegrations }: { onOpenIntegrations: () => void }) {
  const [sheets, setSheets] = useState<SheetDataset[]>([]);
  const [activeId, setActiveId] = useState<string>('');
  const [connected, setConnected] = useState(false);
  const [note, setNote] = useState('');
  const [question, setQuestion] = useState(
    'Summarize key totals, highest-performing region or workflow, and one recommendation.'
  );
  const [analysis, setAnalysis] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [analyzing, setAnalyzing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadSheets = () => {
    setLoading(true);
    setError(null);
    fetch('/api/workspace/sheets')
      .then((r) => r.json())
      .then((d) => {
        if (d.error) setError(d.error);
        setSheets(d.sheets || []);
        setConnected(Boolean(d.connected));
        setNote(d.note || '');
        if (d.sheets?.[0]) setActiveId(d.sheets[0].id);
      })
      .catch(() => setError('Unable to load spreadsheet data.'))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadSheets();
  }, []);

  const sheet = sheets.find((s) => s.id === activeId) ?? sheets[0];

  const handleAnalyze = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!sheet) return;
    setAnalyzing(true);
    setError(null);
    try {
      const res = await fetch('/api/workspace/sheets/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sheetId: sheet.id, question }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Analysis failed.');
      setAnalysis(data.analysis);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to analyze data.');
    } finally {
      setAnalyzing(false);
    }
  };

  return (
    <div className="mx-auto max-w-7xl space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h2 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
            Google Sheets
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Status: {connected ? 'Connected live via n8n MCP' : 'Not Connected (Sample Preview)'}
          </p>
        </div>
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            disabled={loading}
            onClick={loadSheets}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-60 whitespace-nowrap shrink-0"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
          <button
            type="button"
            onClick={onOpenIntegrations}
            className="rounded-lg border border-slate-300 dark:border-slate-700 px-3.5 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
          >
            MCP Setup
          </button>
        </div>
      </div>

      {!connected && note && <SampleNotice text={note} />}
      {error && (
        <div className="rounded-lg border border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/30 px-4 py-2.5 text-xs text-rose-700 dark:text-rose-300">
          {error}
        </div>
      )}

      {sheets.length > 0 && (
        <div className="flex items-center gap-1 bg-slate-200/70 dark:bg-slate-800/80 p-1 rounded-lg w-fit overflow-x-auto">
          {sheets.map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() => {
                setActiveId(s.id);
                setAnalysis(null);
              }}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                s.id === sheet?.id
                  ? 'bg-white dark:bg-[#0D1426] text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {s.name}
            </button>
          ))}
        </div>
      )}

      {sheet ? (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1426] overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-2 px-5 py-3.5 border-b border-slate-200 dark:border-slate-800">
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
              <Table2 className="h-4 w-4 text-indigo-500" />
              <span>{sheet.name}</span>
              <span className="font-mono text-xs font-normal text-slate-500 dark:text-slate-400">
                / {sheet.tabName}
              </span>
            </div>
            <span className="text-xs text-slate-500 dark:text-slate-400">{sheet.updatedAt}</span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm tabular-nums">
              <thead className="bg-slate-50 dark:bg-[#0B1222] text-xs text-slate-500 dark:text-slate-400">
                <tr>
                  {sheet.columns.map((col, idx) => (
                    <th
                      key={col}
                      className={`px-5 py-3 font-medium whitespace-nowrap ${
                        idx > 0 && typeof sheet.rows[0]?.[col] === 'number' ? 'text-right' : 'text-left'
                      }`}
                    >
                      {col}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
                {sheet.rows.map((row, rIdx) => (
                  <tr key={rIdx} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/30">
                    {sheet.columns.map((col) => {
                      const val = row[col];
                      const isNum = typeof val === 'number';
                      return (
                        <td
                          key={col}
                          className={`px-5 py-3 text-slate-700 dark:text-slate-200 whitespace-nowrap ${
                            isNum ? 'text-right font-mono' : 'text-left'
                          }`}
                        >
                          {isNum ? val.toLocaleString('en-US') : val}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : null}

      <form
        onSubmit={(e) => void handleAnalyze(e)}
        className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1426] p-5 space-y-3"
      >
        <label
          htmlFor="sheet-question"
          className="block text-sm font-semibold text-slate-900 dark:text-white"
        >
          Analyze with Nexa AI
        </label>
        <div className="flex flex-col sm:flex-row gap-2.5">
          <input
            id="sheet-question"
            type="text"
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            className="flex-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#070B14] px-3.5 py-2 text-sm text-slate-900 dark:text-white focus:border-indigo-500 focus:outline-none"
          />
          <button
            type="submit"
            disabled={analyzing || !sheet}
            className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-500 disabled:opacity-60 whitespace-nowrap shrink-0"
          >
            {analyzing ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Sparkles className="h-3.5 w-3.5" />}
            Analyze Sheet
          </button>
        </div>

        {analysis && (
          <div className="mt-3 border-t border-slate-100 dark:border-slate-800 pt-3">
            <MarkdownContent content={analysis} />
          </div>
        )}
      </form>
    </div>
  );
}

// ---------- GOOGLE CALENDAR ----------

export function CalendarView({ onOpenIntegrations }: { onOpenIntegrations: () => void }) {
  const [events, setEvents] = useState<CalendarEventItem[]>([]);
  const [connected, setConnected] = useState(false);
  const [note, setNote] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const tomorrow = new Date();
  tomorrow.setDate(tomorrow.getDate() + 1);
  const defaultDate = tomorrow.toISOString().slice(0, 10);

  const [title, setTitle] = useState('');
  const [date, setDate] = useState(defaultDate);
  const [startTime, setStartTime] = useState('10:00');
  const [endTime, setEndTime] = useState('10:30');
  const [attendees, setAttendees] = useState('');
  const [location, setLocation] = useState('Video Call');
  const [description, setDescription] = useState('');

  useEffect(() => {
    fetch('/api/workspace/calendar')
      .then((r) => r.json())
      .then((d) => {
        setEvents(d.events || []);
        setConnected(Boolean(d.connected));
        setNote(d.note || '');
      })
      .catch(() => setError('Unable to load calendar events.'));
  }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    setSaving(true);
    setError(null);
    try {
      const res = await fetch('/api/workspace/calendar/events', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title,
          date,
          startTime,
          endTime,
          attendees,
          location,
          description,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not create event.');
      setEvents((prev) => [data.event, ...prev]);
      setTitle('');
      setAttendees('');
      setDescription('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save event.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="mx-auto max-w-7xl space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h2 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
            Google Calendar
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Status: {connected ? 'Connected live via n8n MCP' : 'Not Connected (Local Preview)'}
          </p>
        </div>
        <button
          type="button"
          onClick={onOpenIntegrations}
          className="rounded-lg border border-slate-300 dark:border-slate-700 px-3.5 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap shrink-0 self-start sm:self-auto"
        >
          Setup Guide
        </button>
      </div>

      {!connected && note && <SampleNotice text={note} />}
      {error && (
        <div className="rounded-lg border border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/30 px-4 py-2.5 text-xs text-rose-700 dark:text-rose-300">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1426] p-6">
          <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white mb-4">
            Upcoming Schedule
          </h3>
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {events.map((evt) => (
              <div key={evt.id} className="py-4 first:pt-0 last:pb-0 space-y-1.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h4 className="text-sm font-semibold text-slate-900 dark:text-white">
                    {evt.title}
                  </h4>
                  <span className="font-mono text-xs text-indigo-600 dark:text-indigo-400 tabular-nums">
                    {evt.date} · {evt.startTime}–{evt.endTime}
                  </span>
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {evt.location} · Attendees: {evt.attendees.join(', ')}
                  {evt.isSample ? ' · Preview entry' : ''}
                </p>
                {evt.description && (
                  <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                    {evt.description}
                  </p>
                )}
              </div>
            ))}
          </div>
        </div>

        <form
          onSubmit={(e) => void handleCreate(e)}
          className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1426] p-6 space-y-4 h-fit"
        >
          <div className="flex items-center gap-2">
            <CalendarPlus className="h-4.5 w-4.5 text-indigo-500" />
            <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">
              Schedule Meeting
            </h3>
          </div>

          <div>
            <label className="text-xs font-medium text-slate-600 dark:text-slate-400">Title</label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. MCP Rollout Review"
              className="mt-1 w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#070B14] px-3 py-2 text-sm text-slate-900 dark:text-white focus:border-indigo-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="text-xs font-medium text-slate-600 dark:text-slate-400">Date</label>
            <input
              type="date"
              required
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#070B14] px-3 py-2 text-sm text-slate-900 dark:text-white focus:border-indigo-500 focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-medium text-slate-600 dark:text-slate-400">Start</label>
              <input
                type="time"
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#070B14] px-3 py-2 text-sm text-slate-900 dark:text-white focus:border-indigo-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="text-xs font-medium text-slate-600 dark:text-slate-400">End</label>
              <input
                type="time"
                value={endTime}
                onChange={(e) => setEndTime(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#070B14] px-3 py-2 text-sm text-slate-900 dark:text-white focus:border-indigo-500 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="text-xs font-medium text-slate-600 dark:text-slate-400">
              Attendees (comma separated)
            </label>
            <input
              type="text"
              value={attendees}
              onChange={(e) => setAttendees(e.target.value)}
              placeholder="claire@company.com, daniel@company.com"
              className="mt-1 w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#070B14] px-3 py-2 text-sm text-slate-900 dark:text-white focus:border-indigo-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="text-xs font-medium text-slate-600 dark:text-slate-400">Location</label>
            <input
              type="text"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#070B14] px-3 py-2 text-sm text-slate-900 dark:text-white focus:border-indigo-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="text-xs font-medium text-slate-600 dark:text-slate-400">Notes</label>
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#070B14] px-3 py-2 text-sm text-slate-900 dark:text-white focus:border-indigo-500 focus:outline-none"
            />
          </div>

          <button
            type="submit"
            disabled={saving || !title.trim()}
            className="w-full rounded-lg bg-indigo-600 py-2.5 text-sm font-semibold text-white hover:bg-indigo-500 disabled:opacity-60 transition-colors"
          >
            {saving ? 'Saving...' : connected ? 'Create Calendar Event' : 'Save Preview Meeting'}
          </button>
        </form>
      </div>
    </div>
  );
}
