import { createFileRoute } from "@tanstack/react-router";
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from "recharts";
import { useEffect, useMemo, useState } from "react";
import { Users, Wallet, ShoppingCart, TrendingUp, Download } from "lucide-react";
import * as XLSX from "xlsx";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { segmentCustomers, defaultFilters } from "@/lib/sales-dashboard";
import { loadSalesDataset } from "@/lib/sales-storage";
import type { CrmData, CrmTier, SalesDataset } from "@/lib/sales-types";

export const Route = createFileRoute("/crm")({
  head: () => ({
    meta: [
      { title: "CRM — Vendas & Performance" },
      { name: "description", content: "Segmentação de clientes Ouro, Prata e Bronze por valor." },
    ],
  }),
  component: CrmPage,
});

const brlFormatter = new Intl.NumberFormat("pt-BR", {
  style: "currency",
  currency: "BRL",
  maximumFractionDigits: 0,
});
const numFormatter = new Intl.NumberFormat("pt-BR");
const dateFormatter = new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Sao_Paulo" });

function formatBRL(v: number) {
  return brlFormatter.format(v);
}

const TIER_CONFIG: Record<CrmTier, { label: string; color: string; bg: string; text: string; pct: string }> = {
  Ouro:   { label: "🥇 Ouro",   color: "#f59e0b", bg: "#fef3c7", text: "#92400e", pct: "Top 20%" },
  Prata:  { label: "🥈 Prata",  color: "#6b7280", bg: "#f3f4f6", text: "#1f2937", pct: "20–60%" },
  Bronze: { label: "🥉 Bronze", color: "#b45309", bg: "#fef9ee", text: "#78350f", pct: "Demais 40%" },
};

const PIE_COLORS: Record<CrmTier, string> = {
  Ouro: "#f59e0b",
  Prata: "#9ca3af",
  Bronze: "#d97706",
};

function exportCustomers(crm: CrmData) {
  const cfg = TIER_CONFIG;
  const rows = crm.topCustomers.map((c) => ({
    "Cliente ID": c.customerId,
    "Tier": cfg[c.tier].label.replace(/^[^\s]+ /, ""),
    "Receita Total (R$)": c.receita,
    "Pedidos": c.pedidos,
    "Ticket Médio (R$)": Math.round(c.ticketMedio),
    "Última Compra": c.ultimaCompra,
  }));

  const ws = XLSX.utils.json_to_sheet(rows);
  ws["!cols"] = [{ wch: 12 }, { wch: 12 }, { wch: 20 }, { wch: 10 }, { wch: 20 }, { wch: 16 }];
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "Clientes CRM");
  XLSX.writeFile(wb, "clientes_crm.xlsx");
}

function CrmPage() {
  const [dataset, setDataset] = useState<SalesDataset | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadSalesDataset()
      .then((saved) => { if (saved) setDataset(saved); })
      .finally(() => setLoading(false));
  }, []);

  const crm: CrmData | null = useMemo(() => {
    if (!dataset) return null;
    return segmentCustomers(dataset, defaultFilters(dataset));
  }, [dataset]);

  if (loading) {
    return (
      <div className="mx-auto max-w-[1400px] space-y-6 p-6">
        <Skeleton className="h-16 w-full" />
        <div className="grid gap-4 md:grid-cols-3">
          {Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-44" />)}
        </div>
        <Skeleton className="h-80 w-full" />
      </div>
    );
  }

  if (!crm) {
    return (
      <div className="mx-auto flex min-h-[calc(100vh-3.5rem)] max-w-xl items-center px-6 py-12">
        <Card className="w-full border-dashed">
          <CardContent className="flex flex-col items-center px-6 py-14 text-center">
            <Users className="mb-4 h-10 w-10 text-muted-foreground" />
            <h2 className="text-xl font-semibold">Nenhuma base carregada</h2>
            <p className="mt-2 text-sm text-muted-foreground">
              Acesse o Dashboard de Vendas e carregue a planilha para visualizar a segmentação de clientes.
            </p>
          </CardContent>
        </Card>
      </div>
    );
  }

  const pieData = crm.segments.map((s) => ({ name: s.tier, value: s.receita }));

  return (
    <div className="mx-auto max-w-[1400px] space-y-5 p-4 sm:p-6">
      {/* Header */}
      <header className="relative overflow-hidden rounded-[28px] bg-[#231f20] px-6 py-7 text-[#e1dfd8] shadow-[0_24px_60px_-35px_rgba(35,31,32,0.9)] sm:px-8">
        <div className="absolute -right-12 -top-20 h-56 w-56 rounded-full bg-[#f59e0b]" />
        <div className="absolute right-24 top-20 h-24 w-24 rounded-full bg-[#d97706]/80" />
        <div className="relative z-[1]">
          <div className="mb-3 flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.22em] text-[#ffc675]">
            <span className="h-2 w-2 rounded-full bg-[#f59e0b]" />
            CRM · Segmentação de clientes
          </div>
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <h1 className="text-3xl font-semibold tracking-[-0.04em] sm:text-4xl">
                Ouro · Prata · Bronze
              </h1>
              <p className="mt-2 text-sm text-[#d2cec4]">
                Clientes classificados por valor acumulado de receita no período completo da base.
              </p>
            </div>
            <button
              onClick={() => exportCustomers(crm)}
              className="flex items-center gap-2 rounded-xl bg-[#ffc675] px-4 py-2 text-sm font-semibold text-[#231f20] hover:bg-[#ffd495] transition-colors"
            >
              <Download className="h-4 w-4" />
              Exportar planilha
            </button>
          </div>
        </div>
      </header>

      {/* KPIs gerais */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        {[
          { title: "Clientes Ativos", value: numFormatter.format(crm.totalClientes), detail: "com ao menos 1 pedido", icon: Users, tone: "dark" },
          { title: "Receita Total", value: formatBRL(crm.totalReceita), detail: "período completo da base", icon: Wallet, tone: "coral" },
          { title: "Ticket Médio Geral", value: formatBRL(crm.ticketMedioGeral), detail: "receita ÷ pedidos", icon: ShoppingCart, tone: "yellow" },
          { title: "Clientes Ouro", value: numFormatter.format(crm.segments[0].clientes), detail: `${crm.segments[0].receitaPct.toFixed(1)}% da receita total`, icon: TrendingUp, tone: "light" },
        ].map(({ title, value, detail, icon: Icon, tone }) => {
          const toneClass = { dark: "bg-[#231f20] text-[#e1dfd8]", coral: "bg-[#f4725c] text-[#231f20]", yellow: "bg-[#ffc675] text-[#231f20]", light: "bg-[#f7f5ef] text-[#231f20]" }[tone];
          const mutedClass = tone === "dark" ? "text-[#d2cec4]" : "text-[#5f5a57]";
          const iconClass = tone === "dark" ? "bg-[#f4725c] text-[#231f20]" : "bg-[#231f20] text-[#ffc675]";
          return (
            <Card key={title} className={`overflow-hidden border-0 shadow-[0_18px_40px_-28px_rgba(35,31,32,0.65)] ${toneClass}`}>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className={`text-xs font-semibold uppercase tracking-[0.16em] ${mutedClass}`}>{title}</CardTitle>
                <div className={`flex h-9 w-9 items-center justify-center rounded-xl ${iconClass}`}><Icon className="h-4 w-4" /></div>
              </CardHeader>
              <CardContent>
                <div className="text-3xl font-semibold tracking-[-0.04em]">{value}</div>
                <p className={`mt-2 text-xs ${mutedClass}`}>{detail}</p>
              </CardContent>
            </Card>
          );
        })}
      </div>

      {/* Cards por tier + pie */}
      <div className="grid gap-4 lg:grid-cols-5">
        <div className="space-y-4 lg:col-span-3">
          {crm.segments.map((seg) => {
            const cfg = TIER_CONFIG[seg.tier];
            return (
              <Card key={seg.tier} className="border-0 bg-[#f7f5ef] shadow-[0_18px_45px_-35px_rgba(35,31,32,0.7)]">
                <CardContent className="p-5">
                  <div className="flex items-start justify-between gap-4">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <span className="text-lg font-semibold">{cfg.label}</span>
                        <Badge style={{ background: cfg.bg, color: cfg.text }} className="border-0 text-xs">
                          {cfg.pct}
                        </Badge>
                      </div>
                      <p className="text-sm text-muted-foreground">
                        {numFormatter.format(seg.clientes)} clientes · {seg.receitaPct.toFixed(1)}% da receita
                      </p>
                    </div>
                    <div className="text-right">
                      <div className="text-xl font-semibold tracking-tight">{formatBRL(seg.receita)}</div>
                      <div className="text-xs text-muted-foreground">receita acumulada</div>
                    </div>
                  </div>
                  <Progress value={seg.receitaPct} className="mt-3 h-2" style={{ "--progress-color": cfg.color } as React.CSSProperties} />
                  <div className="mt-3 grid grid-cols-2 gap-3">
                    <div className="rounded-xl bg-white/70 px-3 py-2">
                      <div className="text-xs text-muted-foreground">Ticket médio</div>
                      <div className="font-semibold">{formatBRL(seg.ticketMedio)}</div>
                    </div>
                    <div className="rounded-xl bg-white/70 px-3 py-2">
                      <div className="text-xs text-muted-foreground">Pedidos médios/cliente</div>
                      <div className="font-semibold">{seg.pedidosMedio.toFixed(1)}</div>
                    </div>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>

        <Card className="border-0 bg-[#231f20] text-[#e1dfd8] shadow-[0_18px_45px_-35px_rgba(35,31,32,0.9)] lg:col-span-2">
          <CardHeader>
            <CardTitle>Distribuição de Receita</CardTitle>
            <p className="text-xs text-[#d2cec4]">por segmento</p>
          </CardHeader>
          <CardContent className="h-[300px]">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={pieData} dataKey="value" nameKey="name" innerRadius={70} outerRadius={110} paddingAngle={4} stroke="#231f20" strokeWidth={3}>
                  {pieData.map((entry) => (
                    <Cell key={entry.name} fill={PIE_COLORS[entry.name as CrmTier]} />
                  ))}
                </Pie>
                <Tooltip
                  contentStyle={{ background: "#f7f5ef", color: "#231f20", border: 0, borderRadius: 14 }}
                  formatter={(v: number) => formatBRL(v)}
                />
              </PieChart>
            </ResponsiveContainer>
            <div className="mt-2 space-y-2 px-2">
              {crm.segments.map((s) => (
                <div key={s.tier} className="flex items-center justify-between text-sm">
                  <div className="flex items-center gap-2">
                    <span className="h-2.5 w-2.5 rounded-full" style={{ background: PIE_COLORS[s.tier] }} />
                    <span>{TIER_CONFIG[s.tier].label}</span>
                  </div>
                  <span className="tabular-nums text-[#d2cec4]">{s.receitaPct.toFixed(1)}%</span>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Tabela top clientes */}
      <Card className="border-0 bg-[#f7f5ef] shadow-[0_18px_45px_-35px_rgba(35,31,32,0.7)]">
        <CardHeader>
          <div className="flex items-center justify-between gap-4">
            <div>
              <CardTitle>Top Clientes por Receita</CardTitle>
              <p className="mt-1 text-xs text-muted-foreground">
                Exibindo os 50 maiores · {numFormatter.format(crm.totalClientes)} clientes no total
              </p>
            </div>
            <button
              onClick={() => exportCustomers(crm)}
              className="flex items-center gap-2 rounded-xl border border-[#231f20]/20 bg-[#231f20] px-3 py-1.5 text-xs font-semibold text-[#ffc675] hover:bg-[#3a3535] transition-colors"
            >
              <Download className="h-3.5 w-3.5" />
              Exportar todos ({numFormatter.format(crm.totalClientes)})
            </button>
          </div>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-12">#</TableHead>
                <TableHead>Cliente ID</TableHead>
                <TableHead>Tier</TableHead>
                <TableHead className="text-right">Pedidos</TableHead>
                <TableHead className="text-right">Ticket Médio</TableHead>
                <TableHead className="text-right">Receita Total</TableHead>
                <TableHead>Última Compra</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {crm.topCustomers.slice(0, 50).map((c, i) => {
                const cfg = TIER_CONFIG[c.tier];
                return (
                  <TableRow key={c.customerId}>
                    <TableCell className="text-muted-foreground tabular-nums">{i + 1}</TableCell>
                    <TableCell className="font-medium tabular-nums">#{c.customerId}</TableCell>
                    <TableCell>
                      <Badge style={{ background: cfg.bg, color: cfg.text }} className="border-0 text-xs">
                        {cfg.label}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right tabular-nums">{numFormatter.format(c.pedidos)}</TableCell>
                    <TableCell className="text-right tabular-nums">{formatBRL(c.ticketMedio)}</TableCell>
                    <TableCell className="text-right tabular-nums font-semibold">{formatBRL(c.receita)}</TableCell>
                    <TableCell className="text-muted-foreground">
                      {dateFormatter.format(new Date(`${c.ultimaCompra}T12:00:00-03:00`))}
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
