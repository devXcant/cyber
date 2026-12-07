"use client";

import { useEffect, useMemo } from "react";
import {
  Background,
  Controls,
  MiniMap,
  ReactFlow,
  ReactFlowProvider,
  useEdgesState,
  useNodesState,
  type Edge,
  type Node,
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import type { Phase } from "@/lib/operator";
import { StageNode, type StageData } from "./StageNode";

const nodeTypes = { stage: StageNode };

function rank(phase: Phase): number {
  const order: Phase[] = [
    "watching",
    "suspected",
    "requested",
    "granted",
    "containing",
    "contained",
  ];
  return order.indexOf(phase);
}

function build(
  phase: Phase,
  host: string,
  suspected: boolean,
  granted: boolean,
  findingCount: number,
): { nodes: Node<StageData>[]; edges: Edge[] } {
  const r = rank(phase);
  const n = (
    id: string,
    x: number,
    y: number,
    kicker: string,
    title: string,
    detail: string,
    live: boolean,
    done: boolean,
  ): Node<StageData> => ({
    id,
    type: "stage",
    position: { x, y },
    data: { kicker, title, detail, live, done },
    draggable: true,
  });

  const nodes: Node<StageData>[] = [
    n("host", 0, 140, "01 asset", host, "machine under watch", true, true),
    n(
      "quiet",
      280,
      20,
      "02 quiet",
      "Clear",
      r === 0 && !suspected ? "no implant" : "not this branch",
      r === 0 && !suspected,
      r > 0,
    ),
    n(
      "suspect",
      280,
      240,
      "02 hit",
      "Suspected",
      suspected ? `${findingCount} finding${findingCount === 1 ? "" : "s"}` : "waiting",
      suspected || r >= 1,
      r >= 1,
    ),
    n(
      "request",
      560,
      240,
      "03 ask",
      "Request access",
      phase === "requested" ? "key waiting on Host" : "owner must approve",
      phase === "requested",
      r >= 2,
    ),
    n(
      "key",
      840,
      80,
      "04 key",
      "Release key",
      granted ? "burned" : phase === "requested" ? "click Host to copy" : "not issued",
      phase === "requested" && !granted,
      granted,
    ),
    n(
      "grant",
      840,
      280,
      "04 grant",
      "Access open",
      granted ? "operator unlocked" : "locked",
      granted && phase !== "contained",
      granted,
    ),
    n(
      "assess",
      1120,
      180,
      "05 assess",
      "Inspect",
      granted ? "lab process · marker" : "blocked until grant",
      phase === "granted" || phase === "containing",
      r >= 4,
    ),
    n(
      "hold",
      1400,
      180,
      "06 contain",
      phase === "contained" ? "Hold" : "Contain",
      phase === "contained" ? "implant stopped" : "stop lab canary",
      phase === "containing" || phase === "contained",
      phase === "contained",
    ),
  ];

  const e = (source: string, target: string, on: boolean): Edge => ({
    id: `${source}-${target}`,
    source,
    target,
    animated: on,
    style: { stroke: on ? "#e2301c" : "#3a3a3a", strokeWidth: on ? 2 : 1 },
  });

  const edges: Edge[] = [
    e("host", "quiet", r === 0 && !suspected),
    e("host", "suspect", suspected || r >= 1),
    e("suspect", "request", r >= 1),
    e("request", "key", phase === "requested" || granted),
    e("key", "grant", granted),
    e("grant", "assess", granted),
    e("assess", "hold", r >= 4),
  ];

  return { nodes, edges };
}

function Canvas({
  phase,
  host,
  suspected,
  granted,
  findingCount,
}: {
  phase: Phase;
  host: string;
  suspected: boolean;
  granted: boolean;
  findingCount: number;
}) {
  const seed = useMemo(
    () => build(phase, host, suspected, granted, findingCount),
    [phase, host, suspected, granted, findingCount],
  );
  const [nodes, setNodes, onNodesChange] = useNodesState(seed.nodes);
  const [edges, setEdges, onEdgesChange] = useEdgesState(seed.edges);

  useEffect(() => {
    const next = build(phase, host, suspected, granted, findingCount);
    setNodes((prev) =>
      next.nodes.map((n) => {
        const old = prev.find((p) => p.id === n.id);
        return old ? { ...n, position: old.position } : n;
      }),
    );
    setEdges(next.edges);
  }, [phase, host, suspected, granted, findingCount, setNodes, setEdges]);

  return (
    <ReactFlow
      nodes={nodes}
      edges={edges}
      onNodesChange={onNodesChange}
      onEdgesChange={onEdgesChange}
      nodeTypes={nodeTypes}
      fitView
      colorMode="dark"
      nodesDraggable
      elementsSelectable
      panOnDrag
      zoomOnScroll
    >
      <Background color="#2c2c2c" gap={20} />
      <MiniMap
        pannable
        zoomable
        maskColor="rgba(0,0,0,0.72)"
        nodeColor={(node) => ((node.data as StageData).live ? "#e2301c" : "#3a3a3a")}
        style={{ background: "#000" }}
      />
      <Controls />
    </ReactFlow>
  );
}

export function FlowGraph(props: {
  phase: Phase;
  host: string;
  suspected: boolean;
  granted: boolean;
  findingCount: number;
}) {
  return (
    <div className="h-full w-full min-h-[440px] bg-void">
      <ReactFlowProvider>
        <Canvas {...props} />
      </ReactFlowProvider>
    </div>
  );
}
