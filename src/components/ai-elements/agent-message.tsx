"use client";

import { useCallback } from "react";
import {
  BarChart, Bar, LineChart, Line, PieChart, Pie, AreaChart, Area,
  XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell, Legend,
} from "recharts";
import { Download } from "lucide-react";
import { Button } from "@/components/ui/button";
import { MessageResponse } from "@/components/ai-elements/message";

const COLORS = [
  "var(--chart-1)", "var(--chart-2)", "var(--chart-3)", "var(--chart-4)", "var(--chart-5)",
];

const brl = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL", maximumFractionDigits: 0 });

type ChartSpec = {
  title?: string;
  type: "bar" | "line" | "pie" | "area";
  xKey?: string;
  yKey?: string;
  nameKey?: string;
  data: Record<string, unknown>[];
};

type DownloadSpec = {
  filename: string;
  headers: string[];
  rows: (string | number)[][];
};

type Block =
  | { kind: "text"; content: string }
  | { kind: "chart"; spec: ChartSpec }
  | { kind: "download"; spec: DownloadSpec };

function parseBlocks(text: string): Block[] {
  const blocks: Block[] = [];
  const regex = /```(chart|download)\n([\s\S]*?)```/g;
  let last = 0;
  let match: RegExpExecArray | null;

  while ((match = regex.exec(text)) !== null) {
    if (match.index > last) {
      const slice = text.slice(last, match.index).trim();
      if (slice) blocks.push({ kind: "text", content: slice });
    }
    try {
      const json = JSON.parse(match[2]) as unknown;
      if (match[1] === "chart") {
        blocks.push({ kind: "chart", spec: json as ChartSpec });
      } else {
        blocks.push({ kind: "download", spec: json as DownloadSpec });
      }
    } catch {
      blocks.push({ kind: "text", content: match[0] });
    }
    last = match.index + match[0].length;
  }

  const tail = text.slice(last).trim();
  if (tail) blocks.push({ kind: "text", content: tail });

  return blocks;
}

function ChartBlock({ spec }: { spec: ChartSpec }) {
  const { title, type, xKey = "x", yKey = "y", nameKey = "name", data } = spec;

  const tooltip = {
    contentStyle: { background: "#231f20", color: "#e1dfd8", border: 0, borderRadius: 12 },
    formatter: (value: unknown) =>
      typeof value === "number" && value > 1000 ? brl.format(value) : String(value),
  };

  return (
    <div className="my-3 rounded-xl bg-[#f7f5ef] p-4 shadow-sm">
      {title && <p className="mb-3 text-sm font-semibold text-[#231f20]">{title}</p>}
      <ResponsiveContainer width="100%" height={240}>
        {type === "pie" ? (
          <PieChart>
            <Pie data={data} dataKey={yKey} nameKey={nameKey} innerRadius={55} outerRadius={90} paddingAngle={3}>
              {data.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
            </Pie>
            <Tooltip {...tooltip} />
            <Legend wrapperStyle={{ fontSize: 12 }} />
          </PieChart>
        ) : type === "line" ? (
          <LineChart data={data} margin={{ top: 4, right: 8, left: 4 }}>
            <CartesianGrid vertical={false} stroke="#d2cec4" strokeDasharray="4 6" />
            <XAxis dataKey={xKey} axisLine={false} tickLine={false} tick={{ fill: "#6f6a66", fontSize: 11 }} />
            <YAxis axisLine={false} tickLine={false} tick={{ fill: "#6f6a66", fontSize: 11 }} />
            <Tooltip {...tooltip} />
            <Line type="monotone" dataKey={yKey} stroke="var(--chart-1)" strokeWidth={2} dot={{ r: 3 }} />
          </LineChart>
        ) : type === "area" ? (
          <AreaChart data={data} margin={{ top: 4, right: 8, left: 4 }}>
            <defs>
              <linearGradient id="areaGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#f4725c" stopOpacity={0.5} />
                <stop offset="100%" stopColor="#f4725c" stopOpacity={0.04} />
              </linearGradient>
            </defs>
            <CartesianGrid vertical={false} stroke="#d2cec4" strokeDasharray="4 6" />
            <XAxis dataKey={xKey} axisLine={false} tickLine={false} tick={{ fill: "#6f6a66", fontSize: 11 }} />
            <YAxis axisLine={false} tickLine={false} tick={{ fill: "#6f6a66", fontSize: 11 }} />
            <Tooltip {...tooltip} />
            <Area type="monotone" dataKey={yKey} stroke="#f4725c" fill="url(#areaGrad)" strokeWidth={2} />
          </AreaChart>
        ) : (
          <BarChart data={data} margin={{ top: 4, right: 8, left: 4 }}>
            <CartesianGrid vertical={false} stroke="#d2cec4" strokeDasharray="4 6" />
            <XAxis dataKey={xKey} axisLine={false} tickLine={false} tick={{ fill: "#6f6a66", fontSize: 11 }} />
            <YAxis axisLine={false} tickLine={false} tick={{ fill: "#6f6a66", fontSize: 11 }} />
            <Tooltip {...tooltip} />
            <Bar dataKey={yKey} radius={[6, 6, 0, 0]} maxBarSize={40}>
              {data.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
            </Bar>
          </BarChart>
        )}
      </ResponsiveContainer>
    </div>
  );
}

function DownloadBlock({ spec }: { spec: DownloadSpec }) {
  const handleDownload = useCallback(() => {
    const csvLines = [
      spec.headers.map((h) => `"${h}"`).join(","),
      ...spec.rows.map((row) => row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(",")),
    ];
    const blob = new Blob([csvLines.join("\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = spec.filename;
    document.body.append(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }, [spec]);

  return (
    <div className="my-3 flex items-center gap-3 rounded-xl border border-dashed border-[#f4725c]/40 bg-[#f7f5ef] px-4 py-3">
      <Download className="h-4 w-4 shrink-0 text-[#f4725c]" />
      <div className="flex-1 min-w-0">
        <p className="text-sm font-medium text-[#231f20]">{spec.filename}</p>
        <p className="text-xs text-muted-foreground">{spec.rows.length} linhas · {spec.headers.length} colunas</p>
      </div>
      <Button size="sm" onClick={handleDownload} className="bg-[#231f20] text-[#ffc675] hover:bg-[#3a3535]">
        Baixar CSV
      </Button>
    </div>
  );
}

export function AgentMessage({ text }: { text: string }) {
  const blocks = parseBlocks(text);

  return (
    <>
      {blocks.map((block, i) => {
        if (block.kind === "chart") return <ChartBlock key={i} spec={block.spec} />;
        if (block.kind === "download") return <DownloadBlock key={i} spec={block.spec} />;
        return <MessageResponse key={i}>{block.content}</MessageResponse>;
      })}
    </>
  );
}
