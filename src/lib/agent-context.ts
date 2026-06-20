import { aggregateDashboard, buildFilterOptions, defaultFilters, segmentCustomers } from "@/lib/sales-dashboard";
import type { SalesDataset, SalesFilters } from "@/lib/sales-types";

const brl = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL", maximumFractionDigits: 0 });
const num = new Intl.NumberFormat("pt-BR");

function fmt(v: number) { return brl.format(v); }

export function buildAgentContext(dataset: SalesDataset, filters: SalesFilters): string {
  const dash = aggregateDashboard(dataset, filters);
  const crm = segmentCustomers(dataset, filters);
  const opts = buildFilterOptions(dataset);

  const lines: string[] = [];

  lines.push("=== CONTEXTO DE DADOS DO DASHBOARD ===");
  lines.push(`Base: ${dataset.fileName} | Importada em: ${new Date(dataset.importedAt).toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo" })}`);
  lines.push(`Período completo disponível: ${dataset.minDate} até ${dataset.maxDate}`);
  lines.push(`Filtros ativos: de=${filters.from} até=${filters.to}` +
    (filters.region ? ` | região=${filters.region}` : "") +
    (filters.storeId ? ` | loja=${filters.storeId}` : "") +
    (filters.sellerId ? ` | vendedor=${filters.sellerId}` : "") +
    (filters.category ? ` | categoria=${filters.category}` : "") +
    (filters.collection ? ` | coleção=${filters.collection}` : ""));

  lines.push("\n--- KPIs PRINCIPAIS ---");
  lines.push(`Receita líquida: ${fmt(dash.kpis.netRevenue)}`);
  lines.push(`Pedidos: ${num.format(dash.kpis.orders)}`);
  lines.push(`Ticket médio: ${fmt(dash.kpis.averageOrderValue)}`);
  lines.push(`Clientes ativos: ${num.format(dash.kpis.activeCustomers)}`);
  lines.push(`Itens vendidos: ${num.format(dash.kpis.items)}`);

  lines.push("\n--- RECEITA MENSAL ---");
  for (const m of dash.monthlyRevenue) {
    lines.push(`${m.monthLabel}: ${fmt(m.receita)} | ${num.format(m.pedidos)} pedidos`);
  }

  lines.push("\n--- RECEITA POR CATEGORIA ---");
  for (const c of dash.revenueByCategory) {
    lines.push(`${c.category}: ${fmt(c.receita)}`);
  }

  lines.push("\n--- RECEITA POR REGIÃO ---");
  for (const r of dash.revenueByRegion) {
    const label = r.region === "E-commerce" ? "ONLINE (E-commerce)" : r.region;
    lines.push(`${label}: ${fmt(r.receita)}`);
  }

  lines.push("\n--- TOP 10 PRODUTOS ---");
  for (const [i, p] of dash.topProducts.entries()) {
    lines.push(`${i + 1}. ${p.productName}: ${fmt(p.receita)} | ${num.format(p.items)} itens`);
  }

  lines.push("\n--- TOP 10 VENDEDORES (excluindo e-commerce) ---");
  for (const [i, s] of dash.topSellers.entries()) {
    lines.push(`${i + 1}. ${s.sellerName} (${s.storeName} / ${s.region}): ${fmt(s.receita)} | ${num.format(s.pedidos)} pedidos`);
  }

  lines.push("\n--- SEGMENTAÇÃO CRM ---");
  for (const seg of crm.segments) {
    const pct = { Ouro: "Top 20%", Prata: "20–60%", Bronze: "Demais 40%" }[seg.tier];
    lines.push(`${seg.tier} (${pct}): ${num.format(seg.clientes)} clientes | ${fmt(seg.receita)} (${seg.receitaPct.toFixed(1)}%) | ticket médio ${fmt(seg.ticketMedio)} | ${seg.pedidosMedio.toFixed(1)} pedidos/cliente`);
  }

  lines.push("\n--- DIMENSÕES DISPONÍVEIS PARA FILTRO ---");
  lines.push(`Regiões: ${opts.regions.map((r) => (r === "ONLINE" ? "ONLINE (E-commerce)" : r)).join(", ")}`);
  lines.push(`Categorias: ${opts.categories.join(", ")}`);
  lines.push(`Coleções: ${opts.collections.join(", ")}`);
  lines.push(`Total de lojas: ${opts.stores.length} | Total de vendedores: ${opts.sellers.length}`);

  lines.push("\n=== FIM DO CONTEXTO ===");

  return lines.join("\n");
}
