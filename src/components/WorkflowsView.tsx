import React, { useMemo, useRef, useState } from 'react';
import {
  Blocks,
  Bot,
  Calculator,
  Calendar,
  Code2,
  Cpu,
  GitBranch,
  Globe,
  Link2,
  Loader2,
  Mail,
  Play,
  Plus,
  Server,
  Table2,
  Trash2,
  X,
  Zap,
} from 'lucide-react';
import type {
  WorkflowDefinition,
  WorkflowEdge,
  WorkflowNode,
  WorkflowNodeKind,
  WorkflowRunLog,
} from '../types/nexa';
import { MarkdownContent } from './MarkdownContent';

const NODE_WIDTH = 196;
const NODE_HEIGHT = 76;

const NODE_PALETTE: Array<{
  kind: WorkflowNodeKind;
  label: string;
  subtitle: string;
  toolKey?: string;
}> = [
  { kind: 'trigger', label: 'Chat Trigger', subtitle: 'Incoming message event' },
  { kind: 'agent', label: 'AI Agent', subtitle: 'Intent router & planner' },
  { kind: 'model', label: 'Gemini Chat Model', subtitle: 'Server-side reasoning' },
  { kind: 'mcp_client', label: 'MCP Client', subtitle: 'Tool serializer' },
  { kind: 'mcp_server', label: 'MCP Server', subtitle: 'Protocol dispatcher' },
  { kind: 'tool', label: 'Gmail MCP', subtitle: 'Search & summarize inbox', toolKey: 'gmail' },
  { kind: 'tool', label: 'Google Sheets MCP', subtitle: 'Read & analyze tabs', toolKey: 'sheets' },
  { kind: 'tool', label: 'Calendar MCP', subtitle: 'List & draft meetings', toolKey: 'calendar' },
  { kind: 'tool', label: 'Tavily / Search', subtitle: 'Live web research', toolKey: 'tavily' },
  { kind: 'tool', label: 'Calculator Tool', subtitle: 'Exact math parser', toolKey: 'calculator' },
  { kind: 'tool', label: 'Code Tool', subtitle: 'Generate & debug', toolKey: 'code' },
];

function getNodeIcon(kind: WorkflowNodeKind, toolKey?: string) {
  if (kind === 'trigger') return Zap;
  if (kind === 'agent') return Bot;
  if (kind === 'model') return Cpu;
  if (kind === 'mcp_client') return Blocks;
  if (kind === 'mcp_server') return Server;
  if (toolKey === 'gmail') return Mail;
  if (toolKey === 'sheets') return Table2;
  if (toolKey === 'calendar') return Calendar;
  if (toolKey === 'tavily') return Globe;
  if (toolKey === 'calculator') return Calculator;
  if (toolKey === 'code') return Code2;
  return GitBranch;
}

function getKindColor(kind: WorkflowNodeKind): string {
  switch (kind) {
    case 'trigger':
      return 'bg-amber-500/15 text-amber-600 dark:text-amber-400';
    case 'agent':
      return 'bg-indigo-500/15 text-indigo-600 dark:text-indigo-400';
    case 'model':
      return 'bg-purple-500/15 text-purple-600 dark:text-purple-400';
    case 'mcp_client':
      return 'bg-blue-500/15 text-blue-600 dark:text-blue-400';
    case 'mcp_server':
      return 'bg-cyan-500/15 text-cyan-700 dark:text-cyan-400';
    case 'tool':
      return 'bg-slate-500/15 text-slate-700 dark:text-slate-300';
  }
}

interface WorkflowsViewProps {
  workflows: WorkflowDefinition[];
  onUpdateWorkflow: (wf: WorkflowDefinition) => void;
  onRecordWorkflowRun: () => void;
}

export function WorkflowsView({
  workflows,
  onUpdateWorkflow,
  onRecordWorkflowRun,
}: WorkflowsViewProps) {
  const [selectedWfId, setSelectedWfId] = useState(workflows[0]?.id || '');
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [connectFromId, setConnectFromId] = useState<string | null>(null);
  const [showAddMenu, setShowAddMenu] = useState(false);
  const [testPrompt, setTestPrompt] = useState(
    'Calculate 250 multiplied by 45 and list my unread emails.'
  );
  const [isRunning, setIsRunning] = useState(false);
  const [runError, setRunError] = useState<string | null>(null);
  const [logs, setLogs] = useState<WorkflowRunLog[]>([]);
  const [agentSummary, setAgentSummary] = useState<string>('');
  const [highlightedNodeId, setHighlightedNodeId] = useState<string | null>(null);

  const canvasRef = useRef<HTMLDivElement | null>(null);
  const dragState = useRef<{
    nodeId: string;
    offsetX: number;
    offsetY: number;
  } | null>(null);

  const workflow = workflows.find((w) => w.id === selectedWfId) ?? workflows[0];
  const selectedNode = workflow.nodes.find((n) => n.id === selectedNodeId) ?? null;

  const canvasSize = useMemo(() => {
    const maxX = Math.max(1220, ...workflow.nodes.map((n) => n.x + NODE_WIDTH + 80));
    const maxY = Math.max(540, ...workflow.nodes.map((n) => n.y + NODE_HEIGHT + 80));
    return { width: maxX, height: maxY };
  }, [workflow.nodes]);

  const handlePointerDownNode = (e: React.PointerEvent, node: WorkflowNode) => {
    if (connectFromId) {
      e.stopPropagation();
      if (connectFromId !== node.id) {
        const exists = workflow.edges.some(
          (edge) => edge.from === connectFromId && edge.to === node.id
        );
        if (!exists) {
          const newEdge: WorkflowEdge = {
            id: `e-${Date.now()}`,
            from: connectFromId,
            to: node.id,
          };
          onUpdateWorkflow({ ...workflow, edges: [...workflow.edges, newEdge] });
        }
      }
      setConnectFromId(null);
      return;
    }

    setSelectedNodeId(node.id);
    const rect = canvasRef.current?.getBoundingClientRect();
    if (!rect) return;
    dragState.current = {
      nodeId: node.id,
      offsetX: e.clientX - rect.left + (canvasRef.current?.scrollLeft ?? 0) - node.x,
      offsetY: e.clientY - rect.top + (canvasRef.current?.scrollTop ?? 0) - node.y,
    };
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  };

  const handlePointerMoveNode = (e: React.PointerEvent) => {
    if (!dragState.current || !canvasRef.current) return;
    const rect = canvasRef.current.getBoundingClientRect();
    const x = Math.max(
      16,
      Math.round(
        e.clientX - rect.left + canvasRef.current.scrollLeft - dragState.current.offsetX
      )
    );
    const y = Math.max(
      16,
      Math.round(
        e.clientY - rect.top + canvasRef.current.scrollTop - dragState.current.offsetY
      )
    );
    const nodeId = dragState.current.nodeId;
    onUpdateWorkflow({
      ...workflow,
      nodes: workflow.nodes.map((n) => (n.id === nodeId ? { ...n, x, y } : n)),
    });
  };

  const handlePointerUpNode = () => {
    dragState.current = null;
  };

  const handleAddNode = (item: (typeof NODE_PALETTE)[number]) => {
    const newNode: WorkflowNode = {
      id: `n-${Date.now()}`,
      kind: item.kind,
      label: item.label,
      subtitle: item.subtitle,
      toolKey: item.toolKey,
      x: 160 + (workflow.nodes.length % 4) * 60,
      y: 80 + (workflow.nodes.length % 4) * 60,
    };
    onUpdateWorkflow({
      ...workflow,
      nodes: [...workflow.nodes, newNode],
    });
    setSelectedNodeId(newNode.id);
    setShowAddMenu(false);
  };

  const handleDeleteNode = (nodeId: string) => {
    onUpdateWorkflow({
      ...workflow,
      nodes: workflow.nodes.filter((n) => n.id !== nodeId),
      edges: workflow.edges.filter((e) => e.from !== nodeId && e.to !== nodeId),
    });
    setSelectedNodeId(null);
  };

  const handleDeleteEdge = (edgeId: string) => {
    onUpdateWorkflow({
      ...workflow,
      edges: workflow.edges.filter((e) => e.id !== edgeId),
    });
  };

  const handleRunWorkflow = async () => {
    setIsRunning(true);
    setRunError(null);
    setLogs([]);
    setAgentSummary('');
    try {
      const res = await fetch('/api/workflow/run', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt: testPrompt,
          nodes: workflow.nodes,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Workflow execution failed.');
      }

      const returnedLogs = (data.logs ?? []) as WorkflowRunLog[];
      for (const entry of returnedLogs) {
        setHighlightedNodeId(entry.nodeId);
        setLogs((prev) => [...prev, entry]);
        await new Promise((r) => setTimeout(r, 120));
      }
      setHighlightedNodeId(null);
      setAgentSummary(data.agentSummary || '');
      onRecordWorkflowRun();
      onUpdateWorkflow({
        ...workflow,
        lastRunAt: new Date().toLocaleTimeString('en-US', {
          hour: '2-digit',
          minute: '2-digit',
        }),
      });
    } catch (err) {
      setRunError(err instanceof Error ? err.message : 'Unable to execute workflow.');
      setHighlightedNodeId(null);
    } finally {
      setIsRunning(false);
    }
  };

  return (
    <div className="mx-auto max-w-7xl space-y-5">
      {/* Toolbar */}
      <section className="flex flex-col gap-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1426] p-4 sm:p-5">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div className="flex flex-wrap items-center gap-3 min-w-0">
            <select
              value={workflow.id}
              onChange={(e) => {
                setSelectedWfId(e.target.value);
                setSelectedNodeId(null);
                setConnectFromId(null);
                setLogs([]);
              }}
              aria-label="Select workflow"
              className="rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#070B14] px-3 py-2 text-sm font-medium text-slate-900 dark:text-white focus:border-indigo-500 focus:outline-none"
            >
              {workflows.map((wf) => (
                <option key={wf.id} value={wf.id}>
                  {wf.name}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={() => onUpdateWorkflow({ ...workflow, active: !workflow.active })}
              className={`rounded-lg border px-3 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                workflow.active
                  ? 'border-emerald-300 dark:border-emerald-700 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300'
                  : 'border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-600 dark:text-slate-300'
              }`}
            >
              {workflow.active ? 'Status: Active' : 'Status: Draft'}
            </button>

            <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
              {workflow.nodes.length} nodes · {workflow.edges.length} links
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <div className="relative">
              <button
                type="button"
                onClick={() => setShowAddMenu((v) => !v)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 py-2 text-xs font-semibold text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
              >
                <Plus className="h-3.5 w-3.5" />
                Add Node
              </button>
              {showAddMenu && (
                <div className="absolute right-0 mt-2 z-40 w-64 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0D1426] p-2 shadow-xl">
                  <div className="flex items-center justify-between px-2 py-1.5 text-xs font-semibold text-slate-500 dark:text-slate-400">
                    <span>Insert node</span>
                    <button type="button" onClick={() => setShowAddMenu(false)}>
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  <div className="max-h-72 overflow-y-auto space-y-0.5">
                    {NODE_PALETTE.map((item) => {
                      const Icon = getNodeIcon(item.kind, item.toolKey);
                      return (
                        <button
                          key={`${item.kind}-${item.label}`}
                          type="button"
                          onClick={() => handleAddNode(item)}
                          className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left hover:bg-slate-100 dark:hover:bg-slate-800/70 transition-colors"
                        >
                          <span
                            className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-md ${getKindColor(
                              item.kind
                            )}`}
                          >
                            <Icon className="h-3.5 w-3.5" />
                          </span>
                          <div className="min-w-0">
                            <p className="truncate text-xs font-medium text-slate-900 dark:text-white">
                              {item.label}
                            </p>
                            <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">
                              {item.subtitle}
                            </p>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={() => void handleRunWorkflow()}
              disabled={isRunning}
              className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-500 disabled:opacity-60 transition-colors whitespace-nowrap shrink-0"
            >
              {isRunning ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Play className="h-3.5 w-3.5" />
              )}
              <span>{isRunning ? 'Running...' : 'Run Workflow'}</span>
            </button>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 pt-2 border-t border-slate-100 dark:border-slate-800">
          <label
            htmlFor="wf-test-prompt"
            className="text-xs font-medium text-slate-500 dark:text-slate-400 whitespace-nowrap shrink-0"
          >
            Test trigger prompt:
          </label>
          <input
            id="wf-test-prompt"
            type="text"
            value={testPrompt}
            onChange={(e) => setTestPrompt(e.target.value)}
            className="flex-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#070B14] px-3 py-1.5 text-xs text-slate-900 dark:text-white focus:border-indigo-500 focus:outline-none"
          />
          {connectFromId && (
            <button
              type="button"
              onClick={() => setConnectFromId(null)}
              className="text-xs font-medium text-amber-600 dark:text-amber-400 whitespace-nowrap shrink-0"
            >
              Select target node (Cancel)
            </button>
          )}
        </div>
      </section>

      {/* Canvas + Inspector Split */}
      <section className="grid grid-cols-1 xl:grid-cols-4 gap-5">
        <div
          ref={canvasRef}
          onClick={() => {
            setSelectedNodeId(null);
            setConnectFromId(null);
          }}
          className="xl:col-span-3 relative overflow-auto rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#080D1A] nexa-canvas-grid"
          style={{ height: 540 }}
        >
          <div
            className="relative"
            style={{ width: canvasSize.width, height: canvasSize.height }}
          >
            {/* SVG Connections */}
            <svg
              className="absolute inset-0 pointer-events-none"
              width={canvasSize.width}
              height={canvasSize.height}
            >
              {workflow.edges.map((edge) => {
                const from = workflow.nodes.find((n) => n.id === edge.from);
                const to = workflow.nodes.find((n) => n.id === edge.to);
                if (!from || !to) return null;

                const vertical =
                  Math.abs(from.x - to.x) < 60 && Math.abs(from.y - to.y) > 40;
                const x1 = vertical ? from.x + NODE_WIDTH / 2 : from.x + NODE_WIDTH;
                const y1 = vertical ? from.y + NODE_HEIGHT : from.y + NODE_HEIGHT / 2;
                const x2 = vertical ? to.x + NODE_WIDTH / 2 : to.x;
                const y2 = vertical ? to.y : to.y + NODE_HEIGHT / 2;
                const dx = Math.max(40, Math.abs(x2 - x1) * 0.5);
                const dy = Math.max(30, Math.abs(y2 - y1) * 0.5);

                const d = vertical
                  ? `M ${x1} ${y1} C ${x1} ${y1 + dy}, ${x2} ${y2 - dy}, ${x2} ${y2}`
                  : `M ${x1} ${y1} C ${x1 + dx} ${y1}, ${x2 - dx} ${y2}, ${x2} ${y2}`;

                const active =
                  highlightedNodeId === edge.from || highlightedNodeId === edge.to;

                return (
                  <g key={edge.id}>
                    <path
                      d={d}
                      fill="none"
                      stroke={active ? '#6366F1' : '#64748B'}
                      strokeOpacity={active ? 1 : 0.45}
                      strokeWidth={active ? 2.5 : 1.75}
                    />
                    <circle
                      cx={x2}
                      cy={y2}
                      r={3.5}
                      fill={active ? '#818CF8' : '#64748B'}
                    />
                  </g>
                );
              })}
            </svg>

            {/* Draggable Nodes */}
            {workflow.nodes.map((node) => {
              const Icon = getNodeIcon(node.kind, node.toolKey);
              const selected = selectedNodeId === node.id;
              const isConnectingSource = connectFromId === node.id;
              const isHighlighted = highlightedNodeId === node.id;
              return (
                <div
                  key={node.id}
                  onPointerDown={(e) => handlePointerDownNode(e, node)}
                  onPointerMove={handlePointerMoveNode}
                  onPointerUp={handlePointerUpNode}
                  onClick={(e) => e.stopPropagation()}
                  style={{
                    left: node.x,
                    top: node.y,
                    width: NODE_WIDTH,
                    height: NODE_HEIGHT,
                  }}
                  className={`absolute select-none cursor-grab active:cursor-grabbing rounded-xl border bg-white dark:bg-[#0F172A] px-3.5 py-3 transition-shadow ${
                    isHighlighted
                      ? 'border-indigo-500 ring-2 ring-indigo-500/40 shadow-lg'
                      : isConnectingSource
                        ? 'border-amber-500 ring-2 ring-amber-500/30'
                        : selected
                          ? 'border-indigo-500 shadow-md'
                          : 'border-slate-200 dark:border-slate-700/90 hover:border-slate-400 dark:hover:border-slate-500'
                  }`}
                >
                  <div className="flex items-start gap-2.5 h-full">
                    <span
                      className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${getKindColor(
                        node.kind
                      )}`}
                    >
                      <Icon className="h-4 w-4" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[13px] font-semibold text-slate-900 dark:text-white leading-tight">
                        {node.label}
                      </p>
                      <p className="truncate text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                        {node.subtitle}
                      </p>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Node Inspector Panel */}
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1426] p-5 flex flex-col">
          <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-white mb-3">
            Node Inspector
          </h3>
          {selectedNode ? (
            <div className="space-y-4 flex-1">
              <div>
                <label className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                  Node Label
                </label>
                <input
                  type="text"
                  value={selectedNode.label}
                  onChange={(e) =>
                    onUpdateWorkflow({
                      ...workflow,
                      nodes: workflow.nodes.map((n) =>
                        n.id === selectedNode.id ? { ...n, label: e.target.value } : n
                      ),
                    })
                  }
                  className="mt-1 w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#070B14] px-3 py-1.5 text-sm text-slate-900 dark:text-white focus:border-indigo-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                  Subtitle
                </label>
                <input
                  type="text"
                  value={selectedNode.subtitle}
                  onChange={(e) =>
                    onUpdateWorkflow({
                      ...workflow,
                      nodes: workflow.nodes.map((n) =>
                        n.id === selectedNode.id ? { ...n, subtitle: e.target.value } : n
                      ),
                    })
                  }
                  className="mt-1 w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#070B14] px-3 py-1.5 text-xs text-slate-900 dark:text-white focus:border-indigo-500 focus:outline-none"
                />
              </div>

              <div className="text-xs text-slate-500 dark:text-slate-400 space-y-1">
                <p>
                  Type: <span className="font-mono text-slate-700 dark:text-slate-200">{selectedNode.kind}</span>
                </p>
                {selectedNode.config?.endpoint && (
                  <p>
                    Route: <span className="font-mono text-indigo-600 dark:text-indigo-400">{selectedNode.config.endpoint}</span>
                  </p>
                )}
                {selectedNode.config?.modelName && (
                  <p>
                    Model: <span className="font-mono text-indigo-600 dark:text-indigo-400">{selectedNode.config.modelName}</span>
                  </p>
                )}
                {selectedNode.config?.description && (
                  <p className="pt-1 leading-relaxed">{selectedNode.config.description}</p>
                )}
              </div>

              <div className="flex flex-wrap gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setConnectFromId(selectedNode.id)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-indigo-300 dark:border-indigo-700 bg-indigo-50 dark:bg-indigo-950/40 px-3 py-1.5 text-xs font-medium text-indigo-700 dark:text-indigo-300"
                >
                  <Link2 className="h-3.5 w-3.5" />
                  Connect
                </button>
                <button
                  type="button"
                  onClick={() => handleDeleteNode(selectedNode.id)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-rose-300 dark:border-rose-800 px-3 py-1.5 text-xs font-medium text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Remove
                </button>
              </div>

              {/* Connected edges for this node */}
              <div className="border-t border-slate-100 dark:border-slate-800 pt-3">
                <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-2">
                  Outgoing links
                </p>
                <div className="space-y-1">
                  {workflow.edges.filter((e) => e.from === selectedNode.id).length === 0 ? (
                    <p className="text-xs text-slate-400">No outgoing connections.</p>
                  ) : (
                    workflow.edges
                      .filter((e) => e.from === selectedNode.id)
                      .map((edge) => {
                        const target = workflow.nodes.find((n) => n.id === edge.to);
                        return (
                          <div
                            key={edge.id}
                            className="flex items-center justify-between text-xs text-slate-700 dark:text-slate-300"
                          >
                            <span className="truncate">→ {target?.label || edge.to}</span>
                            <button
                              type="button"
                              onClick={() => handleDeleteEdge(edge.id)}
                              className="text-slate-400 hover:text-rose-500 ml-2"
                              aria-label="Remove connection"
                            >
                              <X className="h-3 w-3" />
                            </button>
                          </div>
                        );
                      })
                  )}
                </div>
              </div>
            </div>
          ) : (
            <div className="text-xs leading-relaxed text-slate-500 dark:text-slate-400 space-y-2">
              <p>Click any node on the canvas to inspect, rename, connect, or remove it.</p>
              <p>Drag nodes to reorganize the pipeline layout, or click Run Workflow to trace execution through every stage.</p>
            </div>
          )}
        </div>
      </section>

      {/* Execution Logs */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1426] p-5">
        <div className="flex items-center justify-between gap-2 mb-3">
          <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
            Workflow Execution Logs
          </h3>
          {logs.length > 0 && (
            <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
              {logs.length} steps recorded
            </span>
          )}
        </div>

        {runError && (
          <div className="mb-3 rounded-lg border border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/30 px-3 py-2 text-xs text-rose-700 dark:text-rose-300">
            {runError}
          </div>
        )}

        {logs.length === 0 ? (
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Click Run Workflow above to execute this pipeline and view real-time step logs.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs tabular-nums">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400">
                  <th className="py-2 pr-4 font-medium">Time</th>
                  <th className="py-2 pr-4 font-medium">Node</th>
                  <th className="py-2 pr-4 font-medium">Status</th>
                  <th className="py-2 pr-4 font-medium">Details</th>
                  <th className="py-2 text-right font-medium">Duration</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
                {logs.map((entry, idx) => (
                  <tr key={`${entry.nodeId}-${idx}`}>
                    <td className="py-2 pr-4 font-mono text-slate-500 dark:text-slate-400 whitespace-nowrap">
                      {entry.timestamp}
                    </td>
                    <td className="py-2 pr-4 font-medium text-slate-900 dark:text-white whitespace-nowrap">
                      {entry.label}
                    </td>
                    <td className="py-2 pr-4 whitespace-nowrap">
                      <span
                        className={
                          entry.status === 'error'
                            ? 'text-rose-600 dark:text-rose-400'
                            : entry.status === 'sample'
                              ? 'text-amber-600 dark:text-amber-400'
                              : 'text-emerald-600 dark:text-emerald-400'
                        }
                      >
                        {entry.status === 'sample'
                          ? 'Sample Preview'
                          : entry.status === 'error'
                            ? 'Error'
                            : 'Completed'}
                      </span>
                    </td>
                    <td className="py-2 pr-4 text-slate-600 dark:text-slate-300">
                      {entry.message}
                    </td>
                    <td className="py-2 text-right font-mono text-slate-500 dark:text-slate-400 whitespace-nowrap">
                      {entry.durationMs}ms
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {agentSummary && (
          <div className="mt-4 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#080D1A] p-4">
            <p className="text-xs font-semibold text-slate-900 dark:text-white mb-2">
              Agent Output Summary
            </p>
            <MarkdownContent content={agentSummary} />
          </div>
        )}
      </section>
    </div>
  );
}
