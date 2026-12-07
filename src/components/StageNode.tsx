"use client";

import { Handle, Position, type NodeProps } from "@xyflow/react";

export type StageData = {
  kicker: string;
  title: string;
  detail: string;
  live: boolean;
  done: boolean;
};

export function StageNode({ data, selected }: NodeProps) {
  const d = data as StageData;
  const border = selected
    ? "border-volcanic"
    : d.live
      ? "border-volcanic"
      : "border-line";
  return (
    <div
      className={`w-[220px] rounded-md border ${border} bg-carbon px-3 py-3 shadow-[0_0_0_1px_rgba(255,255,255,0.03)]`}
    >
      <Handle type="target" position={Position.Left} className="!bg-volcanic !w-2 !h-2 !border-0" />
      <div className="flex items-center justify-between gap-2">
        <span className="text-[10px] uppercase tracking-[0.08em] text-smoke">{d.kicker}</span>
        <span
          className={`h-1.5 w-1.5 rounded-full ${
            d.live ? "bg-volcanic" : d.done ? "bg-status-active" : "bg-slate"
          }`}
        />
      </div>
      <div className="mt-2 text-[14px] text-frost">{d.title}</div>
      <div className="mt-1 text-[11px] text-ash leading-4">{d.detail}</div>
      <Handle type="source" position={Position.Right} className="!bg-volcanic !w-2 !h-2 !border-0" />
    </div>
  );
}
