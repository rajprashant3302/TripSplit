"use client";

import * as React from "react";
import { motion } from "framer-motion";

import { formatPaiseToINR } from "@/components/ui-kit";
import type { Transfer } from "@/lib/engine";
import type { MemberRow } from "@/lib/queries/trips";

export interface SettlementGraphProps {
  members: readonly MemberRow[];
  transfers: readonly Transfer[];
  netsByMemberId: Record<string, number>;
}

interface NodePos {
  member: MemberRow;
  x: number;
  y: number;
  net: number;
}

/**
 * Animated SVG graph displaying member nodes and sequential directional transfer arrows.
 */
export function SettlementGraph({ members, transfers, netsByMemberId }: SettlementGraphProps) {
  const width = 520;
  const height = 320;
  const cx = width / 2;
  const cy = height / 2;
  const radius = members.length <= 2 ? 120 : 112;

  const nodes: NodePos[] = React.useMemo(() => {
    const count = Math.max(1, members.length);
    return members.map((member, idx) => {
      const angle = (idx / count) * Math.PI * 2 - Math.PI / 2;
      return {
        member,
        x: cx + Math.cos(angle) * radius,
        y: cy + Math.sin(angle) * radius,
        net: netsByMemberId[member.id] ?? 0,
      };
    });
  }, [members, netsByMemberId, cx, cy, radius]);

  const posById = React.useMemo(() => {
    const map = new Map<string, NodePos>();
    for (const n of nodes) map.set(n.member.id, n);
    return map;
  }, [nodes]);

  return (
    <div className="rounded-sheet border border-border bg-surface-elevated p-4 shadow-soft">
      <div className="mb-2 flex items-center justify-between">
        <h3 className="text-base font-bold text-ink">Settlement Graph</h3>
        <span className="text-xs text-muted-foreground">
          {transfers.length} directed {transfers.length === 1 ? "arrow" : "arrows"}
        </span>
      </div>

      <div className="rounded-card border border-border/70 bg-surface/60 p-2">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="h-64 w-full sm:h-72"
          role="img"
          aria-label="Animated settlement transfer graph"
        >
          <defs>
            <marker
              id="settle-arrow"
              viewBox="0 0 10 10"
              refX="8"
              refY="5"
              markerWidth="6"
              markerHeight="6"
              orient="auto-start-reverse"
            >
              <path d="M 0 1 L 10 5 L 0 9 z" fill="#4F46E5" />
            </marker>
          </defs>

          {/* Animated directional transfer arcs */}
          {transfers.map((t, idx) => {
            const from = posById.get(t.from);
            const to = posById.get(t.to);
            if (!from || !to) return null;

            const dx = to.x - from.x;
            const dy = to.y - from.y;
            const dist = Math.hypot(dx, dy) || 1;
            const nodeOffset = 28;

            const sx = from.x + (dx / dist) * nodeOffset;
            const sy = from.y + (dy / dist) * nodeOffset;
            const ex = to.x - (dx / dist) * (nodeOffset + 4);
            const ey = to.y - (dy / dist) * (nodeOffset + 4);

            const mx = (sx + ex) / 2 - (dy / dist) * 26;
            const my = (sy + ey) / 2 + (dx / dist) * 26;

            const pathD = `M ${sx.toFixed(1)} ${sy.toFixed(1)} Q ${mx.toFixed(1)} ${my.toFixed(1)} ${ex.toFixed(1)} ${ey.toFixed(1)}`;
            const labelX = (sx + 2 * mx + ex) / 4;
            const labelY = (sy + 2 * my + ey) / 4;

            return (
              <g key={`${t.from}-${t.to}-${idx}`}>
                <motion.path
                  d={pathD}
                  fill="none"
                  stroke="#4F46E5"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  markerEnd="url(#settle-arrow)"
                  initial={{ pathLength: 0, opacity: 0.25 }}
                  animate={{ pathLength: 1, opacity: 1 }}
                  transition={{ delay: idx * 0.35, duration: 0.65, ease: "easeInOut" }}
                />
                <motion.g
                  initial={{ opacity: 0, scale: 0.8 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{ delay: idx * 0.35 + 0.35, duration: 0.25 }}
                >
                  <rect
                    x={labelX - 30}
                    y={labelY - 10}
                    width="60"
                    height="20"
                    rx="10"
                    className="fill-surface-elevated stroke-primary/40"
                    strokeWidth="1"
                  />
                  <text
                    x={labelX}
                    y={labelY + 3.5}
                    textAnchor="middle"
                    className="fill-primary font-mono text-[10px] font-bold"
                  >
                    {formatPaiseToINR(t.amountMinor, { decimals: "never" })}
                  </text>
                </motion.g>
              </g>
            );
          })}

          {/* Member Nodes */}
          {nodes.map(({ member, x, y, net }) => (
            <g key={member.id}>
              <circle
                cx={x}
                cy={y}
                r="22"
                fill={member.color}
                className="stroke-surface-elevated"
                strokeWidth="3"
              />
              <text
                x={x}
                y={y + 4}
                textAnchor="middle"
                className="fill-white text-[11px] font-extrabold"
              >
                {member.name.slice(0, 2).toUpperCase()}
              </text>
              <text x={x} y={y + 36} textAnchor="middle" className="fill-ink text-[11px] font-bold">
                {member.name}
              </text>
              <text
                x={x}
                y={y + 48}
                textAnchor="middle"
                className={
                  net > 0
                    ? "fill-positive font-mono text-[9px] font-semibold"
                    : net < 0
                      ? "fill-negative font-mono text-[9px] font-semibold"
                      : "fill-muted-foreground font-mono text-[9px]"
                }
              >
                {formatPaiseToINR(net, { showSign: true, decimals: "never" })}
              </text>
            </g>
          ))}
        </svg>
        <table className="sr-only">
          <caption>Recommended settlement transfers</caption>
          <thead>
            <tr>
              <th>From</th>
              <th>To</th>
              <th>Amount</th>
            </tr>
          </thead>
          <tbody>
            {transfers.map((t, idx) => (
              <tr key={idx}>
                <td>{posById.get(t.from)?.member.name ?? t.from}</td>
                <td>{posById.get(t.to)?.member.name ?? t.to}</td>
                <td>{formatPaiseToINR(t.amountMinor)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
