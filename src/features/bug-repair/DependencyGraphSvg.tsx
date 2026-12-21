import { useState } from 'react';
import type { RepoAnalysisSnapshot } from '../../types/domain';

export function DependencyGraphSvg({ analysis }: { analysis: RepoAnalysisSnapshot }) {
  const [hoveredId, setHoveredId] = useState<string | null>(null);

  if (!analysis.nodes.length) {
    return (
      <div className="py-10 text-center text-xs text-[var(--nr-fg-muted)] border border-dashed border-[var(--nr-border)] rounded-lg">
        No dependency graph generated for this task yet.
      </div>
    );
  }

  const nodeMap = new Map(analysis.nodes.map((n) => [n.id, n]));

  return (
    <div className="rounded-lg border border-[var(--nr-border)] bg-[var(--nr-bg)] p-3 overflow-x-auto">
      <svg viewBox="0 0 620 230" className="w-full min-w-[520px] h-56" role="img" aria-label="Repository dependency graph">
        <defs>
          <marker
            id="nr-arrow"
            viewBox="0 0 10 10"
            refX="10"
            refY="5"
            markerWidth="6"
            markerHeight="6"
            orient="auto-start-reverse"
          >
            <path d="M 0 1 L 10 5 L 0 9 z" className="fill-slate-400 dark:fill-slate-500" />
          </marker>
        </defs>

        {analysis.edges.map((edge, idx) => {
          const from = nodeMap.get(edge.from);
          const to = nodeMap.get(edge.to);
          if (!from || !to) return null;
          const active = hoveredId === edge.from || hoveredId === edge.to;
          return (
            <line
              key={idx}
              x1={from.x}
              y1={from.y}
              x2={to.x}
              y2={to.y}
              markerEnd="url(#nr-arrow)"
              strokeWidth={active ? 2 : 1.25}
              className={
                active
                  ? 'stroke-blue-500 transition-colors'
                  : 'stroke-slate-300 dark:stroke-slate-700 transition-colors'
              }
            />
          );
        })}

        {analysis.nodes.map((node) => {
          const isHovered = hoveredId === node.id;
          const fillClass =
            node.group === 'core'
              ? 'fill-blue-50 stroke-blue-500 dark:fill-blue-950/60 dark:stroke-blue-400'
              : node.group === 'test'
                ? 'fill-emerald-50 stroke-emerald-500 dark:fill-emerald-950/60 dark:stroke-emerald-400'
                : 'fill-white stroke-slate-300 dark:fill-slate-900 dark:stroke-slate-700';

          return (
            <g
              key={node.id}
              transform={`translate(${node.x}, ${node.y})`}
              onMouseEnter={() => setHoveredId(node.id)}
              onMouseLeave={() => setHoveredId(null)}
              className="cursor-pointer"
            >
              <rect
                x={-68}
                y={-20}
                width={136}
                height={40}
                rx={8}
                strokeWidth={isHovered ? 2 : 1.25}
                className={fillClass}
              />
              <text
                textAnchor="middle"
                dy="4"
                className="text-[11px] font-mono fill-slate-900 dark:fill-slate-100 select-none"
              >
                {node.label}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}
