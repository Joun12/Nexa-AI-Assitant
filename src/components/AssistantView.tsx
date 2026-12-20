import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  Bot,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  History,
  Info,
  Loader2,
  Plus,
  Send,
  Trash2,
} from 'lucide-react';
import type { AgentTraceStep, ChatMessage, ConversationThread } from '../types/nexa';
import { SUGGESTED_PROMPTS, USER_AVATAR_URL } from '../data/initialState';
import { MarkdownContent } from './MarkdownContent';

interface AssistantViewProps {
  conversations: ConversationThread[];
  activeConversationId: string;
  onSelectConversation: (id: string) => void;
  onNewConversation: () => void;
  onClearConversation: (id: string) => void;
  onDeleteConversation: (id: string) => void;
  onSendMessage: (conversationId: string, text: string) => Promise<void>;
  isSending: boolean;
}

function TracePanel({ trace }: { trace: AgentTraceStep[] }) {
  const [open, setOpen] = useState(false);

  return (
    <div className="mt-3 border-t border-slate-200 dark:border-slate-800 pt-2.5">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-indigo-600 dark:text-slate-400 dark:hover:text-indigo-400 transition-colors"
      >
        <span>Execution trace ({trace.length} steps)</span>
        {open ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
      </button>

      {open && (
        <div className="mt-2.5 space-y-1.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#080E1B] p-3">
          {trace.map((step, i) => (
            <div key={`${step.id}-${i}`} className="flex items-start justify-between gap-3 text-xs">
              <div className="min-w-0">
                <div className="flex items-center gap-1.5 text-slate-900 dark:text-slate-100 font-medium">
                  <span>{step.stage}</span>
                  {step.toolName && (
                    <span className="font-mono text-[11px] text-indigo-600 dark:text-indigo-400">
                      · {step.toolName}
                    </span>
                  )}
                  {step.status === 'sample' && (
                    <span className="text-[11px] text-amber-600 dark:text-amber-400">
                      · Sample preview
                    </span>
                  )}
                  {step.status === 'error' && (
                    <span className="text-[11px] text-rose-600 dark:text-rose-400">· Error</span>
                  )}
                </div>
                <p className="text-slate-500 dark:text-slate-400 mt-0.5">{step.detail}</p>
              </div>
              <span className="font-mono text-[11px] text-slate-500 dark:text-slate-500 tabular-nums shrink-0">
                {step.durationMs}ms
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function MessageBubble({ message }: { message: ChatMessage }) {
  const isUser = message.role === 'user';

  if (isUser) {
    return (
      <div className="flex justify-end gap-3">
        <div className="max-w-2xl rounded-2xl rounded-tr-sm bg-indigo-600 px-4 py-3 text-sm leading-relaxed text-white">
          <p className="whitespace-pre-wrap break-words">{message.content}</p>
          <p className="mt-1.5 text-[11px] text-indigo-200/80 text-right tabular-nums">
            {message.timestamp}
          </p>
        </div>
        <div className="h-8 w-8 shrink-0 overflow-hidden rounded-full border border-slate-200 dark:border-slate-700 bg-indigo-700">
          <img
            src={USER_AVATAR_URL}
            alt="You"
            referrerPolicy="no-referrer"
            className="h-full w-full object-cover"
            onError={(e) => {
              e.currentTarget.style.display = 'none';
            }}
          />
        </div>
      </div>
    );
  }

  return (
    <div className="flex justify-start gap-3">
      <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-indigo-600 to-purple-600 text-white">
        {message.error ? <AlertCircle className="h-4 w-4" /> : <Bot className="h-4 w-4" />}
      </div>
      <div
        className={`min-w-0 max-w-3xl flex-1 rounded-2xl rounded-tl-sm border px-4 py-3.5 ${
          message.error
            ? 'border-rose-300 dark:border-rose-800/80 bg-rose-50 dark:bg-rose-950/30'
            : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1426]'
        }`}
      >
        <div className="flex flex-wrap items-center justify-between gap-2 pb-2 mb-2 border-b border-slate-100 dark:border-slate-800/80 text-xs">
          <div className="flex flex-wrap items-center gap-2 text-slate-600 dark:text-slate-400">
            <span className="font-semibold text-slate-900 dark:text-white">Nexa AI</span>
            {message.selectedTools && message.selectedTools.length > 0 && (
              <>
                <span aria-hidden="true">·</span>
                <span className="font-mono text-[11px] text-indigo-600 dark:text-indigo-400">
                  Tools: {message.selectedTools.join(', ')}
                </span>
              </>
            )}
          </div>
          <span className="text-[11px] text-slate-500 dark:text-slate-500 tabular-nums">
            {message.timestamp}
          </span>
        </div>

        {message.containsSampleData && (
          <div className="mb-3 flex items-start gap-2 rounded-lg border border-amber-300/70 dark:border-amber-700/60 bg-amber-50 dark:bg-amber-950/30 px-3 py-2 text-xs text-amber-800 dark:text-amber-200">
            <Info className="h-4 w-4 shrink-0 mt-0.5" />
            <span>
              External MCP credentials are not connected yet, so this response includes clearly
              labeled sample preview data.
            </span>
          </div>
        )}

        <MarkdownContent content={message.content} />

        {message.sources && message.sources.length > 0 && (
          <div className="mt-3 border-t border-slate-100 dark:border-slate-800 pt-2.5">
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400 mb-1.5">
              Web Sources
            </p>
            <div className="flex flex-col gap-1">
              {message.sources.slice(0, 6).map((source) => (
                <a
                  key={source.url}
                  href={source.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 text-xs text-indigo-600 dark:text-indigo-400 hover:underline truncate"
                >
                  <ExternalLink className="h-3 w-3 shrink-0" />
                  <span className="truncate">{source.title || source.url}</span>
                </a>
              ))}
            </div>
          </div>
        )}

        {message.trace && message.trace.length > 0 && <TracePanel trace={message.trace} />}
      </div>
    </div>
  );
}

export function AssistantView({
  conversations,
  activeConversationId,
  onSelectConversation,
  onNewConversation,
  onClearConversation,
  onDeleteConversation,
  onSendMessage,
  isSending,
}: AssistantViewProps) {
  const [draft, setDraft] = useState('');
  const [showHistoryMobile, setShowHistoryMobile] = useState(false);
  const bottomRef = useRef<HTMLDivElement | null>(null);

  const activeConversation =
    conversations.find((c) => c.id === activeConversationId) ?? conversations[0];

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [activeConversation?.messages.length, isSending]);

  const submitPrompt = async (text: string) => {
    const clean = text.trim();
    if (!clean || isSending || !activeConversation) return;
    setDraft('');
    await onSendMessage(activeConversation.id, clean);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void submitPrompt(draft);
  };

  const historyList = (
    <div className="flex h-full flex-col">
      <div className="flex items-center justify-between gap-2 p-4 border-b border-slate-200 dark:border-slate-800">
        <span className="font-display text-sm font-semibold text-slate-900 dark:text-white">
          Conversations
        </span>
        <button
          type="button"
          onClick={onNewConversation}
          aria-label="Start new conversation"
          className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
        >
          <Plus className="h-3.5 w-3.5" />
        </button>
      </div>
      <div className="flex-1 overflow-y-auto p-2 space-y-1">
        {conversations.map((conv) => {
          const active = conv.id === activeConversation?.id;
          return (
            <div
              key={conv.id}
              className={`group flex items-center justify-between gap-1 rounded-lg px-2.5 py-2 transition-colors ${
                active
                  ? 'bg-indigo-50 text-indigo-900 dark:bg-indigo-950/60 dark:text-white'
                  : 'text-slate-700 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800/50'
              }`}
            >
              <button
                type="button"
                onClick={() => {
                  onSelectConversation(conv.id);
                  setShowHistoryMobile(false);
                }}
                className="min-w-0 flex-1 text-left"
              >
                <p className="truncate text-[13px] font-medium">{conv.title}</p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                  {conv.messages.length} msgs · {conv.updatedAt}
                </p>
              </button>
              {conversations.length > 1 && (
                <button
                  type="button"
                  onClick={() => onDeleteConversation(conv.id)}
                  aria-label={`Delete ${conv.title}`}
                  className="opacity-0 group-hover:opacity-100 focus:opacity-100 p-1 text-slate-400 hover:text-rose-500 transition-opacity"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );

  return (
    <div className="mx-auto max-w-7xl flex h-[calc(100vh-7.5rem)] min-h-[580px] overflow-hidden rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#090F1D]">
      {/* History Rail */}
      <div className="hidden md:block w-64 shrink-0 border-r border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#0B1120]">
        {historyList}
      </div>

      {/* Main Chat Pane */}
      <div className="flex flex-1 flex-col min-w-0">
        {/* Chat Header */}
        <div className="flex items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-800 px-4 sm:px-6 py-3 bg-white dark:bg-[#0B1120]">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => setShowHistoryMobile((v) => !v)}
              className="md:hidden inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300"
              aria-label="Toggle conversation history"
            >
              <History className="h-4 w-4" />
            </button>
            <div className="min-w-0">
              <h2 className="truncate font-display text-sm font-semibold text-slate-900 dark:text-white">
                {activeConversation?.title || 'AI Assistant'}
              </h2>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Agent routes prompts across Gemini, Web Search, Calculator, Code, and MCP connectors
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => activeConversation && onClearConversation(activeConversation.id)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
          >
            <Trash2 className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Clear chat</span>
          </button>
        </div>

        {showHistoryMobile && (
          <div className="md:hidden border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0B1120] max-h-52 overflow-y-auto">
            {historyList}
          </div>
        )}

        {/* Messages */}
        <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-5 space-y-5 bg-slate-50/40 dark:bg-[#070C17]">
          {activeConversation?.messages.map((msg) => (
            <MessageBubble key={msg.id} message={msg} />
          ))}

          {isSending && (
            <div className="flex items-start gap-3">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-indigo-600 to-purple-600 text-white">
                <Loader2 className="h-4 w-4 animate-spin" />
              </div>
              <div className="rounded-2xl rounded-tl-sm border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1426] px-4 py-3 text-sm text-slate-600 dark:text-slate-300">
                <p className="font-medium text-slate-900 dark:text-white text-xs mb-1">
                  Nexa AI Agent running...
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Selecting MCP tools and synthesizing response
                </p>
              </div>
            </div>
          )}
          <div ref={bottomRef} />
        </div>

        {/* Suggested Prompts */}
        <div className="border-t border-slate-200 dark:border-slate-800 px-4 sm:px-6 pt-3 pb-1 bg-white dark:bg-[#0B1120]">
          <div className="flex items-center gap-2 overflow-x-auto pb-2">
            {SUGGESTED_PROMPTS.map((prompt) => (
              <button
                key={prompt}
                type="button"
                disabled={isSending}
                onClick={() => void submitPrompt(prompt)}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700/80 bg-slate-50 dark:bg-slate-900 px-2.5 py-1.5 text-xs text-slate-700 dark:text-slate-300 hover:border-indigo-400 hover:text-indigo-700 dark:hover:text-indigo-300 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0"
              >
                <span>{prompt}</span>
                <ArrowRight className="h-3 w-3 text-slate-400" />
              </button>
            ))}
          </div>
        </div>

        {/* Input Form */}
        <form
          onSubmit={handleSubmit}
          className="border-t border-slate-100 dark:border-slate-800/80 px-4 sm:px-6 py-3 bg-white dark:bg-[#0B1120]"
        >
          <div className="flex items-end gap-2.5">
            <textarea
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  void submitPrompt(draft);
                }
              }}
              rows={1}
              placeholder="Ask Nexa AI to check emails, run math, search the web, analyze sheets, or write code..."
              className="flex-1 resize-none rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#070B14] px-4 py-3 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            />
            <button
              type="submit"
              disabled={!draft.trim() || isSending}
              className="inline-flex h-11 items-center gap-2 rounded-xl bg-indigo-600 px-4 text-sm font-semibold text-white hover:bg-indigo-500 disabled:opacity-50 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0"
            >
              {isSending ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Send className="h-4 w-4" />
              )}
              <span className="hidden sm:inline">Send</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
