import { useState, useEffect, useRef } from 'react';
import { useRoute, useLocation } from 'wouter';
import { motion, AnimatePresence, useAnimationFrame } from 'framer-motion';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion';
import { CheckCircle2, AlertCircle, Info, Clock, MapPin, Users, Footprints } from 'lucide-react';
import {
  STUB_CALL_EVENTS,
  STUB_AGENT_EVENTS,
  STUB_BRIEF,
  STUB_RESULTS,
  STUB_REJECTED,
} from '@/lib/stubs';

// ─── Voice Visualizer ─────────────────────────────────────────────────────────

const BAR_COUNT = 30;
// Bell-curve amplitude distribution — center bars taller, edges short
const BASE_AMP = Array.from({ length: BAR_COUNT }, (_, i) => {
  const x = (i - BAR_COUNT / 2) / (BAR_COUNT / 2); // -1 → 1
  return Math.max(0.08, 1 - x * x * 0.85);
});
// Each bar gets a unique pseudo-random period & phase
const BAR_PARAMS = BASE_AMP.map((amp, i) => ({
  amp,
  period: 0.55 + ((i * 37 + 13) % 17) * 0.055,   // 0.55 – 1.49s
  phase: ((i * 53 + 7) % 31) / 31,                 // 0 – 1 initial phase
}));

function VoiceVisualizer() {
  const refs = useRef<(HTMLDivElement | null)[]>([]);
  const startRef = useRef<number | null>(null);

  useAnimationFrame((t) => {
    if (startRef.current === null) startRef.current = t;
    const elapsed = (t - startRef.current) / 1000;
    BAR_PARAMS.forEach(({ amp, period, phase }, i) => {
      const el = refs.current[i];
      if (!el) return;
      const wave = Math.sin((elapsed / period + phase) * Math.PI * 2);
      const scale = 0.12 + amp * ((wave + 1) / 2) * 0.88;
      el.style.transform = `scaleY(${scale})`;
    });
  });

  return (
    <div className="relative shrink-0 border-t border-zinc-100 overflow-hidden">
      {/* Frosted gradient backdrop */}
      <div className="absolute inset-0 bg-gradient-to-t from-[#edfaf5]/90 via-[#f4fdf9]/60 to-transparent backdrop-blur-[1px]" />

      {/* Label row */}
      <div className="relative flex items-center gap-2 px-5 pt-3 pb-1">
        <span className="relative flex h-2 w-2 shrink-0">
          <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-60" />
          <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-500" />
        </span>
        <span className="text-[10px] font-semibold text-emerald-700 tracking-widest uppercase">
          Listening
        </span>
      </div>

      {/* Bars */}
      <div
        className="relative flex items-end justify-center gap-[2.5px] px-5 pb-4 h-14"
        style={{ perspective: '180px' }}
      >
        {/* Subtle reflection beneath bars */}
        <div className="absolute bottom-0 left-0 right-0 h-2 bg-gradient-to-t from-emerald-100/30 to-transparent pointer-events-none" />

        {BAR_PARAMS.map((_, i) => (
          <div
            key={i}
            ref={el => { refs.current[i] = el; }}
            style={{
              width: '3px',
              height: '100%',
              borderRadius: '99px',
              transformOrigin: 'bottom',
              transform: 'scaleY(0.12)',
              willChange: 'transform',
              background: `linear-gradient(
                to top,
                rgba(16,185,129,0.75) 0%,
                rgba(52,211,153,0.9) 35%,
                rgba(110,231,183,0.6) 65%,
                rgba(167,243,208,0.2) 100%
              )`,
              boxShadow: '0 0 4px rgba(16,185,129,0.25)',
            }}
          />
        ))}
      </div>
    </div>
  );
}

// ─── Agent Planning Graph ─────────────────────────────────────────────────────

// SVG coordinate system: 580 × 230
const GW = 580, GH = 230;

const AGENT_NODES = [
  { id: 'intake',   label: 'Intake',   sub: 'Brief extracted',   status: 'done',    cx: 52,  cy: 115 },
  { id: 'search',   label: 'Search',   sub: '8 venues scanned',  status: 'done',    cx: 190, cy: 115 },
  { id: 'ranking',  label: 'Ranking',  sub: '5 ranked · 3 cut',  status: 'done',    cx: 328, cy: 115 },
  { id: 'verify',   label: 'Verify',   sub: 'In progress…',      status: 'running', cx: 490, cy: 55  },
  { id: 'inquiry',  label: 'Inquiry',  sub: 'Queued',            status: 'waiting', cx: 490, cy: 178 },
] as const;

type AgentStatus = 'done' | 'running' | 'waiting';

// Cubic bezier: 4 control points → point at t
function cubicBezier(
  t: number,
  p0: [number,number], p1: [number,number], p2: [number,number], p3: [number,number]
): [number,number] {
  const u = 1 - t;
  return [
    u**3*p0[0] + 3*u**2*t*p1[0] + 3*u*t**2*p2[0] + t**3*p3[0],
    u**3*p0[1] + 3*u**2*t*p1[1] + 3*u*t**2*p2[1] + t**3*p3[1],
  ];
}
function lerp2(t: number, x1: number, y1: number, x2: number, y2: number): [number,number] {
  return [x1 + (x2 - x1) * t, y1 + (y2 - y1) * t];
}

// Half-width of a node box
const NW = 42;
// Edge definitions — start/end at box edges, with optional bezier control points
const AGENT_EDGES = [
  {
    id: 'e1',
    from: 'intake', to: 'search',
    x1: 52+NW, y1: 115, x2: 190-NW, y2: 115,
    kind: 'line' as const,
    edgeStatus: 'done' as const,
    speed: 0.00035,
    initialProgress: 0,
  },
  {
    id: 'e2',
    from: 'search', to: 'ranking',
    x1: 190+NW, y1: 115, x2: 328-NW, y2: 115,
    kind: 'line' as const,
    edgeStatus: 'done' as const,
    speed: 0.00035,
    initialProgress: 0.5,
  },
  {
    id: 'e3',
    from: 'ranking', to: 'verify',
    x1: 328+NW, y1: 115, x2: 490-NW, y2: 55,
    // bezier control pts
    cp1x: 415, cp1y: 115, cp2x: 430, cp2y: 55,
    kind: 'bezier' as const,
    edgeStatus: 'active' as const,
    speed: 0.0009,
    initialProgress: 0.2,
  },
  {
    id: 'e4',
    from: 'ranking', to: 'inquiry',
    x1: 328+NW, y1: 115, x2: 490-NW, y2: 178,
    cp1x: 415, cp1y: 115, cp2x: 430, cp2y: 178,
    kind: 'bezier' as const,
    edgeStatus: 'waiting' as const,
    speed: 0,
    initialProgress: 0,
  },
];

const PLAN_TASKS = [
  { agent: 'Verify',  task: 'Calling Third Rail re: mezzanine capacity',    status: 'running', eta: '~45 s' },
  { agent: 'Verify',  task: 'Cross-check Libertine Library Room sources',   status: 'queued',  eta: '~30 s' },
  { agent: 'Inquiry', task: 'Draft hold request — Third Rail',              status: 'waiting', eta: 'after verify' },
  { agent: 'Inquiry', task: 'Draft hold request — The Capital Grille',      status: 'waiting', eta: 'after verify' },
  { agent: 'Inquiry', task: 'Send inquiry emails (awaiting approval)',       status: 'blocked', eta: 'manual' },
];

function getEdgePoint(
  edge: typeof AGENT_EDGES[number],
  t: number
): [number, number] {
  if (edge.kind === 'bezier' && 'cp1x' in edge) {
    return cubicBezier(
      t,
      [edge.x1, edge.y1],
      [edge.cp1x, edge.cp1y],
      [edge.cp2x, edge.cp2y],
      [edge.x2, edge.y2],
    );
  }
  return lerp2(t, edge.x1, edge.y1, edge.x2, edge.y2);
}

function AgentPlanningGraph() {
  const dotRefs = useRef<(SVGCircleElement | null)[]>([]);
  const progRefs = useRef<number[]>(AGENT_EDGES.map(e => e.initialProgress));

  useAnimationFrame((_t, delta) => {
    AGENT_EDGES.forEach((edge, i) => {
      if (edge.edgeStatus === 'waiting' || edge.speed === 0) return;
      progRefs.current[i] = (progRefs.current[i] + delta * edge.speed) % 1;
      const dot = dotRefs.current[i];
      if (!dot) return;
      const [x, y] = getEdgePoint(edge, progRefs.current[i]);
      dot.setAttribute('cx', String(x.toFixed(2)));
      dot.setAttribute('cy', String(y.toFixed(2)));
    });
  });

  return (
    <div className="relative w-full" style={{ background: 'linear-gradient(180deg,#f8fffe 0%,#f0faf7 100%)', borderRadius: '12px', border: '1px solid #e4f2ec', overflow: 'hidden' }}>
      <svg
        viewBox={`0 0 ${GW} ${GH}`}
        className="w-full"
        style={{ height: `${GH * (100 / GW)}%`, minHeight: 160, maxHeight: 230 }}
        preserveAspectRatio="xMidYMid meet"
      >
        <defs>
          {/* Glow filter for active edges */}
          <filter id="glow" x="-40%" y="-40%" width="180%" height="180%">
            <feGaussianBlur stdDeviation="2.5" result="blur" />
            <feMerge><feMergeNode in="blur" /><feMergeNode in="SourceGraphic" /></feMerge>
          </filter>
          {/* Glow for nodes */}
          <filter id="nodeGlow" x="-30%" y="-30%" width="160%" height="160%">
            <feGaussianBlur stdDeviation="3" result="blur" />
            <feMerge><feMergeNode in="blur" /><feMergeNode in="SourceGraphic" /></feMerge>
          </filter>
        </defs>

        {/* ── Edges ── */}
        {AGENT_EDGES.map(edge => {
          const isWaiting = edge.edgeStatus === 'waiting';
          const isActive  = edge.edgeStatus === 'active';
          const pathD = edge.kind === 'bezier' && 'cp1x' in edge
            ? `M${edge.x1},${edge.y1} C${edge.cp1x},${edge.cp1y} ${edge.cp2x},${edge.cp2y} ${edge.x2},${edge.y2}`
            : `M${edge.x1},${edge.y1} L${edge.x2},${edge.y2}`;

          return (
            <g key={edge.id}>
              {/* Track line */}
              <path
                d={pathD}
                fill="none"
                stroke={isWaiting ? '#e4e8ef' : isActive ? '#6ee7b7' : '#a7f3d0'}
                strokeWidth={isWaiting ? 1.5 : 2}
                strokeDasharray={isWaiting ? '4 4' : 'none'}
                opacity={isWaiting ? 0.6 : 1}
              />
              {/* Shimmer overlay on done edges */}
              {!isWaiting && (
                <path
                  d={pathD}
                  fill="none"
                  stroke="white"
                  strokeWidth={1}
                  opacity={0.4}
                />
              )}
            </g>
          );
        })}

        {/* ── Pulse dots ── */}
        {AGENT_EDGES.map((edge, i) => {
          if (edge.edgeStatus === 'waiting') return null;
          const isActive = edge.edgeStatus === 'active';
          const [ix, iy] = getEdgePoint(edge, edge.initialProgress);
          return (
            <circle
              key={`dot-${edge.id}`}
              ref={el => { dotRefs.current[i] = el; }}
              cx={ix} cy={iy}
              r={isActive ? 4 : 2.5}
              fill={isActive ? '#10b981' : '#34d399'}
              filter={isActive ? 'url(#glow)' : undefined}
              opacity={isActive ? 1 : 0.6}
            />
          );
        })}

        {/* ── Nodes ── */}
        {AGENT_NODES.map(node => {
          const isDone    = node.status === 'done';
          const isRunning = node.status === 'running';
          const isWaiting = node.status === 'waiting';
          const bx = node.cx - NW, by = node.cy - 22;
          const bw = NW * 2, bh = 44;
          return (
            <g key={node.id}>
              {/* Glow halo for running node */}
              {isRunning && (
                <rect
                  x={bx - 3} y={by - 3} width={bw + 6} height={bh + 6}
                  rx={11} fill="rgba(16,185,129,0.12)"
                  filter="url(#nodeGlow)"
                />
              )}
              {/* Box */}
              <rect
                x={bx} y={by} width={bw} height={bh} rx={9}
                fill={isDone ? '#f0fdf9' : isRunning ? '#ecfdf5' : '#f8fafc'}
                stroke={isDone ? '#86efac' : isRunning ? '#34d399' : '#cbd5e1'}
                strokeWidth={isRunning ? 1.5 : 1}
              />
              {/* Label */}
              <text
                x={node.cx} y={node.cy - 4}
                textAnchor="middle" dominantBaseline="middle"
                fontSize="10" fontWeight="600"
                fontFamily="Inter, system-ui, sans-serif"
                fill={isDone ? '#047857' : isRunning ? '#065f46' : '#94a3b8'}
              >
                {node.label}
              </text>
              {/* Sub-label */}
              <text
                x={node.cx} y={node.cy + 10}
                textAnchor="middle" dominantBaseline="middle"
                fontSize="8" fontWeight="400"
                fontFamily="Inter, system-ui, sans-serif"
                fill={isDone ? '#6ee7b7' : isRunning ? '#10b981' : '#94a3b8'}
              >
                {node.sub}
              </text>
              {/* Status dot */}
              {isDone && (
                <circle cx={bx + bw - 8} cy={by + 8} r={4} fill="#34d399" />
              )}
              {isRunning && (
                <>
                  <circle cx={bx + bw - 8} cy={by + 8} r={5} fill="rgba(16,185,129,0.25)" />
                  <circle cx={bx + bw - 8} cy={by + 8} r={3} fill="#10b981" />
                </>
              )}
            </g>
          );
        })}
      </svg>

      {/* Bottom pulse bar */}
      <div className="h-px mx-5 bg-gradient-to-r from-transparent via-emerald-300 to-transparent opacity-60" />
      <div className="flex items-center gap-2 px-4 py-2">
        <span className="relative flex h-1.5 w-1.5 shrink-0">
          <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-60" />
          <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-emerald-500" />
        </span>
        <span className="text-[10px] font-semibold text-emerald-700 tracking-widest uppercase">
          Agent mesh active
        </span>
        <span className="ml-auto font-mono text-[10px] text-emerald-600/60">4 nodes · 3 active edges</span>
      </div>
    </div>
  );
}

const TASK_STATUS_STYLES: Record<string, string> = {
  running: 'bg-amber-50 text-amber-700 border-amber-200',
  queued:  'bg-sky-50 text-sky-700 border-sky-200',
  waiting: 'bg-zinc-100 text-zinc-500 border-zinc-200',
  blocked: 'bg-zinc-100 text-zinc-400 border-zinc-200 border-dashed',
};

function AgentPlanningTab() {
  return (
    <motion.div
      key="agent"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.15 }}
      className="px-5 py-4 space-y-5"
    >
      {/* Network graph */}
      <AgentPlanningGraph />

      {/* Logistics task queue */}
      <div>
        <p className="text-[10px] font-semibold text-zinc-400 uppercase tracking-widest mb-3">
          Task queue
        </p>
        <div className="space-y-0 divide-y divide-zinc-50 rounded-xl border border-zinc-100 overflow-hidden">
          {PLAN_TASKS.map((t, i) => (
            <motion.div
              key={i}
              initial={{ opacity: 0, x: -6 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: i * 0.06 }}
              className="flex items-start gap-3 px-4 py-3 bg-white"
            >
              {/* Agent label */}
              <span className="shrink-0 mt-0.5 font-mono text-[9px] font-semibold text-zinc-400 uppercase tracking-widest w-12">
                {t.agent}
              </span>
              {/* Task */}
              <span className="flex-1 text-xs text-zinc-700 leading-snug">{t.task}</span>
              <div className="flex items-center gap-2 shrink-0">
                <span className="font-mono text-[10px] text-zinc-300">{t.eta}</span>
                <span className={`inline-flex text-[9px] font-semibold px-1.5 py-0.5 rounded-full border ${TASK_STATUS_STYLES[t.status]}`}>
                  {t.status}
                </span>
              </div>
            </motion.div>
          ))}
        </div>
      </div>

      {/* Stats row */}
      <div className="grid grid-cols-3 gap-3">
        {[
          { label: 'Agents active', value: '3' },
          { label: 'Tasks queued', value: String(PLAN_TASKS.length) },
          { label: 'Est. complete', value: '~2 min' },
        ].map(stat => (
          <div key={stat.label} className="rounded-xl border border-zinc-100 bg-zinc-50/50 px-3 py-3 text-center">
            <p className="text-lg font-semibold text-zinc-800 tabular-nums">{stat.value}</p>
            <p className="text-[10px] text-zinc-400 mt-0.5">{stat.label}</p>
          </div>
        ))}
      </div>
    </motion.div>
  );
}

// ─── Trust helpers ────────────────────────────────────────────────────────────

type TrustLevel = 'verified' | 'likely' | 'needs_call';

function trustColor(level: TrustLevel | string | null | undefined) {
  if (level === 'verified') return 'bg-emerald-50 text-emerald-700 border-emerald-200';
  if (level === 'likely') return 'bg-amber-50 text-amber-700 border-amber-200';
  return 'bg-red-50 text-red-700 border-red-200 border-dashed';
}

function trustIcon(level: TrustLevel | string | null | undefined) {
  if (level === 'verified') return <CheckCircle2 className="w-3 h-3" />;
  if (level === 'likely') return <Info className="w-3 h-3" />;
  return <AlertCircle className="w-3 h-3" />;
}

function trustLabel(level: TrustLevel | string | null | undefined) {
  if (level === 'verified') return 'Verified';
  if (level === 'likely') return 'Likely';
  return 'Needs a call';
}

// ─── Venue Result Card ────────────────────────────────────────────────────────

function ResultCard({
  candidate,
  onClick,
}: {
  candidate: (typeof STUB_RESULTS)[0];
  onClick: () => void;
}) {
  return (
    <motion.button
      data-testid={`result-card-${candidate.venueId}`}
      onClick={onClick}
      className={`w-full text-left group cursor-pointer rounded-xl border bg-white transition-all duration-150
        hover:shadow-[0_2px_12px_rgba(0,0,0,0.08)] hover:border-zinc-300
        ${candidate.selectedOnCall ? 'ring-2 ring-zinc-900 border-transparent' : 'border-zinc-200/80'}`}
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
    >
      <div className="p-4 flex items-start gap-4">
        {/* Rank */}
        <span className="text-2xl font-mono font-light text-zinc-300 group-hover:text-zinc-400 transition-colors pt-0.5 tabular-nums w-8 shrink-0">
          {String(candidate.rank).padStart(2, '0')}
        </span>

        <div className="flex-1 min-w-0 space-y-2">
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="font-semibold text-zinc-900 text-sm leading-tight">{candidate.venueName}</p>
              <p className="text-xs text-zinc-400 mt-0.5">{candidate.place}</p>
            </div>
            {candidate.selectedOnCall && (
              <span className="shrink-0 text-[10px] font-medium bg-zinc-900 text-white rounded-full px-2 py-0.5">
                Selected on call
              </span>
            )}
          </div>

          <div className="flex flex-wrap gap-1.5">
            {/* Commute chip */}
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-zinc-100 text-zinc-600">
              <Footprints className="w-3 h-3" />
              {candidate.commuteChip}
            </span>
            {/* Trust pill */}
            <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium border ${trustColor(candidate.trustLevel)}`}>
              {trustIcon(candidate.trustLevel)}
              {trustLabel(candidate.trustLevel)}
            </span>
          </div>

          <p className="text-[11px] text-zinc-400 italic leading-snug">{candidate.fitLine}</p>
        </div>
      </div>
    </motion.button>
  );
}

// ─── Transcript Bubble ────────────────────────────────────────────────────────

function TranscriptBubble({
  event,
  isVenueLeg,
}: {
  event: (typeof STUB_CALL_EVENTS)[0];
  isVenueLeg: boolean;
}) {
  if (event.role === 'system') {
    return (
      <div className="flex justify-center my-2">
        <span className="text-[11px] text-zinc-400 italic px-3 py-1 bg-zinc-100 rounded-full">
          {event.text}
        </span>
      </div>
    );
  }

  const isAgent = event.role === 'agent';
  const humanLabel = isVenueLeg ? 'Venue' : 'You';
  const speakerLabel = isAgent ? 'Agent' : humanLabel;

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      className={`flex flex-col max-w-[84%] ${isAgent ? 'self-start items-start' : 'self-end items-end ml-auto'}`}
    >
      <span className="text-[10px] font-semibold text-zinc-400 uppercase tracking-widest mb-1 px-1">
        {speakerLabel}
      </span>
      <div
        className={`px-3.5 py-2.5 rounded-2xl text-sm leading-relaxed ${
          isAgent
            ? 'bg-white border border-zinc-200 text-zinc-800 rounded-tl-sm shadow-[0_1px_4px_rgba(0,0,0,0.06)]'
            : 'bg-zinc-900 text-white rounded-tr-sm'
        }`}
      >
        {event.text}
      </div>
    </motion.div>
  );
}

// ─── Live Session ─────────────────────────────────────────────────────────────

export function LiveSession() {
  const [, params] = useRoute('/live/:sessionId');
  const [, setLocation] = useLocation();

  const scrollRef = useRef<HTMLDivElement>(null);
  const [activeTab, setActiveTab] = useState<'brief' | 'results' | 'log' | 'agent'>('brief');

  // Auto-switch to Results tab once search events exist (like real Realtime would trigger)
  const hasSearchEvent = STUB_AGENT_EVENTS.some(e => e.kind === 'search' || e.kind === 'ranked');
  useEffect(() => {
    if (hasSearchEvent) {
      const t = setTimeout(() => setActiveTab('results'), 800);
      return () => clearTimeout(t);
    }
  }, []);

  // Auto-scroll transcript to bottom
  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, []);

  const briefRows = [
    { label: 'Where', value: STUB_BRIEF.where },
    { label: 'Headcount', value: STUB_BRIEF.headcount ? String(STUB_BRIEF.headcount) : null },
    { label: 'Format', value: STUB_BRIEF.format },
    { label: 'Commute', value: STUB_BRIEF.commute },
    { label: 'Cuisine / vibe', value: STUB_BRIEF.cuisineVibe },
    { label: 'Date', value: STUB_BRIEF.date },
  ];

  return (
    <div className="h-[100dvh] w-full flex flex-col bg-white overflow-hidden">

      {/* ── Header bar ───────────────────────────────────────────────────── */}
      <header
        data-testid="live-header"
        className="h-12 border-b border-zinc-100 flex items-center justify-between px-5 shrink-0 bg-white z-20"
      >
        <div className="flex items-center gap-3">
          {/* Live indicator */}
          <div className="flex items-center gap-1.5">
            <span className="relative flex h-2 w-2">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
              <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500" />
            </span>
            <span className="text-xs font-semibold text-zinc-700 tracking-wide">Live</span>
          </div>

          <span className="text-zinc-200">·</span>

          {/* Leg pill */}
          <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-zinc-100 text-[11px] font-medium text-zinc-500 tracking-wide">
            Leg: Intake
          </span>
        </div>

        {/* Brief summary */}
        <div className="text-xs text-zinc-400 font-medium tracking-wide">
          {STUB_BRIEF.headcount} seated · walk {STUB_BRIEF.commute?.replace('Walk · ', '')}
        </div>
      </header>

      {/* ── Split pane ────────────────────────────────────────────────────── */}
      <div className="flex-1 flex overflow-hidden min-h-0">

        {/* LEFT — Transcript */}
        <div
          data-testid="transcript-pane"
          className="w-1/2 flex flex-col border-r border-zinc-100 bg-[#F9FAFB]"
        >
          <div className="px-5 py-3 border-b border-zinc-100 shrink-0">
            <p className="text-[11px] font-semibold text-zinc-400 uppercase tracking-widest">Transcript</p>
          </div>

          <div
            ref={scrollRef}
            className="flex-1 overflow-y-auto px-5 py-4 flex flex-col gap-4"
          >
            {STUB_CALL_EVENTS.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center gap-2 text-zinc-400 text-sm">
                <div className="w-3 h-3 rounded-full bg-zinc-200 animate-pulse" />
                Waiting for the call to connect…
              </div>
            ) : (
              STUB_CALL_EVENTS.map((evt, i) => (
                <TranscriptBubble key={evt.id} event={evt} isVenueLeg={false} />
              ))
            )}
          </div>

          {/* Voice visualizer */}
          <VoiceVisualizer />
        </div>

        {/* RIGHT — Research */}
        <div
          data-testid="research-pane"
          className="w-1/2 flex flex-col bg-white"
        >
          {/* Tab bar */}
          <div className="px-5 border-b border-zinc-100 shrink-0">
            <Tabs value={activeTab} onValueChange={v => setActiveTab(v as typeof activeTab)}>
              <TabsList className="h-auto w-full justify-start rounded-none border-b-0 bg-transparent p-0 gap-5">
                {(['brief', 'results', 'log', 'agent'] as const).map(tab => (
                  <TabsTrigger
                    key={tab}
                    value={tab}
                    data-testid={`tab-${tab}`}
                    className="relative rounded-none border-b-2 border-transparent pb-3 pt-3 text-[11px] font-semibold text-zinc-400 uppercase tracking-widest
                      data-[state=active]:border-zinc-900 data-[state=active]:text-zinc-900
                      data-[state=active]:bg-transparent data-[state=active]:shadow-none
                      hover:text-zinc-600 transition-colors px-0"
                  >
                    {tab === 'results' ? `Results (${STUB_RESULTS.length})` : tab === 'agent' ? 'Planning' : tab.charAt(0).toUpperCase() + tab.slice(1)}
                  </TabsTrigger>
                ))}
              </TabsList>
            </Tabs>
          </div>

          {/* Tab content */}
          <div className="flex-1 overflow-y-auto min-h-0">
            <AnimatePresence mode="wait">
              {activeTab === 'brief' && (
                <motion.div
                  key="brief"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.15 }}
                  className="px-5 py-4"
                >
                  <table className="w-full text-sm">
                    <tbody>
                      {briefRows.map(row => (
                        <tr key={row.label} className="border-b border-zinc-50 last:border-0">
                          <td className="py-3.5 text-zinc-400 text-xs font-medium w-2/5 align-top pr-4">
                            {row.label}
                          </td>
                          <td className="py-3.5 align-top">
                            {row.value ? (
                              <motion.span
                                initial={{ opacity: 0, y: 3 }}
                                animate={{ opacity: 1, y: 0 }}
                                className="text-zinc-800 font-medium text-sm"
                              >
                                {row.value}
                              </motion.span>
                            ) : (
                              <span className="text-zinc-300 font-light">—</span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </motion.div>
              )}

              {activeTab === 'results' && (
                <motion.div
                  key="results"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.15 }}
                  className="px-5 py-4 space-y-2"
                >
                  {STUB_RESULTS.map((r, i) => (
                    <motion.div
                      key={r.venueId}
                      initial={{ opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: i * 0.04 }}
                    >
                      <ResultCard
                        candidate={r}
                        onClick={() =>
                          setLocation(
                            `/venues/${r.venueId}?space=${r.spaceId ?? ''}&session=${params?.sessionId ?? 'demo'}`,
                          )
                        }
                      />
                    </motion.div>
                  ))}

                  {/* Ruled out — collapsed */}
                  {STUB_REJECTED.length > 0 && (
                    <Accordion type="single" collapsible className="pt-2">
                      <AccordionItem value="rejected" className="border-zinc-100 rounded-xl border">
                        <AccordionTrigger
                          data-testid="ruled-out-toggle"
                          className="px-4 py-3 text-xs font-medium text-zinc-400 hover:text-zinc-600 hover:no-underline"
                        >
                          {STUB_REJECTED.length} considered and ruled out
                        </AccordionTrigger>
                        <AccordionContent className="px-4 pb-3">
                          <ul className="space-y-2">
                            {STUB_REJECTED.map((rej, i) => (
                              <li key={i} className="flex justify-between items-center text-xs">
                                <span className="font-medium text-zinc-700">{rej.name}</span>
                                <span className="text-zinc-400">{rej.reason}</span>
                              </li>
                            ))}
                          </ul>
                        </AccordionContent>
                      </AccordionItem>
                    </Accordion>
                  )}
                </motion.div>
              )}

              {activeTab === 'agent' && <AgentPlanningTab />}

              {activeTab === 'log' && (
                <motion.div
                  key="log"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.15 }}
                  className="px-5 py-4"
                >
                  {STUB_AGENT_EVENTS.length === 0 ? (
                    <p className="text-xs text-zinc-400 italic">Agent is starting up…</p>
                  ) : (
                    <div className="space-y-0">
                      {[...STUB_AGENT_EVENTS].reverse().map(evt => (
                        <div
                          key={evt.id}
                          data-testid={`log-event-${evt.id}`}
                          className="flex gap-4 py-3 border-b border-zinc-50 last:border-0"
                        >
                          <span className="font-mono text-[10px] text-zinc-300 shrink-0 pt-0.5 tabular-nums">
                            {new Date(evt.createdAt).toLocaleTimeString([], {
                              hour12: false,
                              hour: '2-digit',
                              minute: '2-digit',
                              second: '2-digit',
                            })}
                          </span>
                          <span className="text-xs text-zinc-600">{evt.text}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>
      </div>
    </div>
  );
}
