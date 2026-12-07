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
import { StageNode, type StageData } from "./StageNode";

const nodeTypes = { stage: StageNode };

export type CaseGraphPayload = {
  case: { id: string; display_id: string; title: string; status: string };
  incidents: { id: string; display_id: string; title: string; severity: string; status: string }[];
  hosts: { id: string; display_id: string; name: string; status: string }[];
  findings: { id: string; title: string; kind: string; host_id: string | null; incident_id: string | null }[];
  actions: { id: string; command_type: string; rollback_status: string | null; host_id: string | null }[];
  grants: { id: string; status: string; kind: string; host_id: string | null }[];
};

function GraphInner({ data }: { data: CaseGraphPayload }) {
  const built = useMemo(() => {
    const nodes: Node<StageData>[] = [
      {
        id: `case-${data.case.id}`,
        type: "stage",
        position: { x: 40, y: 40 },
        data: {
          kicker: data.case.display_id,
          title: data.case.title,
          detail: data.case.status,
          live: data.case.status === "active",
          done: data.case.status === "contained" || data.case.status === "closed",
        },
      },
    ];
    const edges: Edge[] = [];
    data.incidents.forEach((inc, i) => {
      nodes.push({
        id: `inc-${inc.id}`,
        type: "stage",
        position: { x: 340, y: 20 + i * 130 },
        data: {
          kicker: inc.display_id,
          title: inc.title,
          detail: `${inc.severity} · ${inc.status}`,
          live: inc.status === "investigating" || inc.status === "open",
          done: inc.status === "contained" || inc.status === "resolved",
        },
      });
      edges.push({
        id: `e-case-inc-${inc.id}`,
        source: `case-${data.case.id}`,
        target: `inc-${inc.id}`,
      });
    });
    data.hosts.forEach((host, i) => {
      nodes.push({
        id: `host-${host.id}`,
        type: "stage",
        position: { x: 640, y: 20 + i * 130 },
        data: {
          kicker: host.display_id,
          title: host.name,
          detail: host.status,
          live: host.status === "enrolled",
          done: false,
        },
      });
      const grant = data.grants.find((g) => g.host_id === host.id);
      if (grant) {
        edges.push({
          id: `e-case-host-${host.id}`,
          source: `case-${data.case.id}`,
          target: `host-${host.id}`,
        });
      }
    });
    data.findings.forEach((finding, i) => {
      nodes.push({
        id: `find-${finding.id}`,
        type: "stage",
        position: { x: 940, y: 20 + i * 110 },
        data: {
          kicker: finding.kind,
          title: finding.title,
          detail: "finding",
          live: true,
          done: false,
        },
      });
      const parent = finding.host_id
        ? `host-${finding.host_id}`
        : finding.incident_id
          ? `inc-${finding.incident_id}`
          : `case-${data.case.id}`;
      if (nodes.some((n) => n.id === parent)) {
        edges.push({
          id: `e-find-${finding.id}`,
          source: parent,
          target: `find-${finding.id}`,
        });
      }
    });
    data.actions.forEach((action, i) => {
      nodes.push({
        id: `act-${action.id}`,
        type: "stage",
        position: { x: 1240, y: 20 + i * 110 },
        data: {
          kicker: action.rollback_status ?? "action",
          title: action.command_type,
          detail: action.id.slice(0, 8),
          live: action.rollback_status === "available",
          done: action.rollback_status === "reverted",
        },
      });
      const parent = action.host_id ? `host-${action.host_id}` : `case-${data.case.id}`;
      if (nodes.some((n) => n.id === parent)) {
        edges.push({
          id: `e-act-${action.id}`,
          source: parent,
          target: `act-${action.id}`,
        });
      }
    });
    return { nodes, edges };
  }, [data]);

  const [nodes, setNodes, onNodesChange] = useNodesState(built.nodes);
  const [edges, setEdges, onEdgesChange] = useEdgesState(built.edges);

  useEffect(() => {
    setNodes(built.nodes);
    setEdges(built.edges);
  }, [built, setEdges, setNodes]);

  return (
    <ReactFlow
      nodes={nodes}
      edges={edges}
      onNodesChange={onNodesChange}
      onEdgesChange={onEdgesChange}
      nodeTypes={nodeTypes}
      fitView
      colorMode="dark"
    >
      <Background color="#2C2C2C" gap={18} />
      <MiniMap />
      <Controls />
    </ReactFlow>
  );
}

export function CaseGraph({ data }: { data: CaseGraphPayload }) {
  return (
    <div className="h-full min-h-[420px] bg-void">
      <ReactFlowProvider>
        <GraphInner data={data} />
      </ReactFlowProvider>
    </div>
  );
}
