import { createFileRoute } from "@tanstack/react-router";
import {
  Area,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ComposedChart,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  CalendarRange,
  Database,
  DollarSign,
  Package,
  RefreshCw,
  ShoppingCart,
  Target,
  Upload,
  Users,
} from "lucide-react";
import {
  useDeferredValue,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type ReactNode,
} from "react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { aggregateDashboard, buildFilterOptions, defaultFilters } from "@/lib/sales-dashboard";
import { loadSalesDataset, saveSalesDataset } from "@/lib/sales-storage";
import type { SalesDataset, SalesFilters } from "@/lib/sales-types";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Dashboard de Vendas" },
      {
        name: "description",
        content: "Acompanhamento de receita, pedidos, produtos e performance comercial.",
      },
    ],
  }),
  component: DashboardPage,
});

const CHART_COLORS = [
  "var(--chart-1)",
  "var(--chart-2)",
  "var(--chart-3)",
  "var(--chart-4)",
  "var(--chart-5)",
];

const brlFormatter = new Intl.NumberFormat("pt-BR", {
  style: "currency",
  currency: "BRL",
  maximumFractionDigits: 0,
});
const numberFormatter = new Intl.NumberFormat("pt-BR");
const dateFormatter = new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Sao_Paulo" });
const dateTimeFormatter = new Intl.DateTimeFormat("pt-BR", {
  dateStyle: "short",
  timeStyle: "short",
  timeZone: "America/Sao_Paulo",
});

function formatBRL(value: number) {
  return brlFormatter.format(value);
}

function KpiCard({
  title,
  value,
  detail,
  icon: Icon,
  tone,
}: {
  title: string;
  value: string;
  detail: string;
  icon: React.ElementType;
  tone: "dark" | "coral" | "yellow" | "light";
}) {
  const toneClassName = {
    dark: "bg-[#231f20] text-[#e1dfd8]",
    coral: "bg-[#f4725c] text-[#231f20]",
    yellow: "bg-[#ffc675] text-[#231f20]",
    light: "bg-[#f7f5ef] text-[#231f20]",
  }[tone];
  const mutedClassName = tone === "dark" ? "text-[#d2cec4]" : "text-[#5f5a57]";
  const iconClassName =
    tone === "dark" ? "bg-[#f4725c] text-[#231f20]" : "bg-[#231f20] text-[#ffc675]";

  return (
    <Card
      className={`overflow-hidden border-0 shadow-[0_18px_40px_-28px_rgba(35,31,32,0.65)] ${toneClassName}`}
    >
      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
        <CardTitle
          className={`text-xs font-semibold uppercase tracking-[0.16em] ${mutedClassName}`}
        >
          {title}
        </CardTitle>
        <div className={`flex h-9 w-9 items-center justify-center rounded-xl ${iconClassName}`}>
          <Icon className="h-4 w-4" />
        </div>
      </CardHeader>
      <CardContent>
        <div className="text-3xl font-semibold tracking-[-0.04em]">{value}</div>
        <p className={`mt-2 text-xs ${mutedClassName}`}>{detail}</p>
      </CardContent>
    </Card>
  );
}

function FilterField({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="space-y-1.5">
      <span className="text-xs font-medium text-muted-foreground">{label}</span>
      {children}
    </label>
  );
}

const fieldClassName =
  "h-10 w-full rounded-xl border-0 bg-[#e1dfd8] px-3 text-sm text-[#231f20] outline-none transition focus:bg-white focus:ring-2 focus:ring-[#f4725c]/40 disabled:cursor-not-allowed disabled:opacity-50";

function EmptyDashboard({
  onUpload,
  inputRef,
  importing,
  error,
}: {
  onUpload: (event: ChangeEvent<HTMLInputElement>) => void;
  inputRef: React.RefObject<HTMLInputElement | null>;
  importing: boolean;
  error: string;
}) {
  return (
    <div className="mx-auto flex min-h-[calc(100vh-3.5rem)] max-w-3xl items-center px-6 py-12">
      <Card className="w-full border-dashed">
        <CardContent className="flex flex-col items-center px-6 py-14 text-center">
          <div className="mb-5 flex h-14 w-14 items-center justify-center rounded-2xl bg-primary/10">
            <Database className="h-7 w-7 text-primary" />
          </div>
          <h1 className="text-2xl font-semibold tracking-tight">Carregue a base de vendas</h1>
          <p className="mt-2 max-w-lg text-sm leading-6 text-muted-foreground">
            Selecione o arquivo Excel com as abas sales_history_rows, sales_org e catalog. A última
            carga ficará salva neste navegador.
          </p>
          <input
            ref={inputRef}
            className="hidden"
            type="file"
            accept=".xlsx,.xls"
            onChange={onUpload}
          />
          <Button
            className="mt-6"
            size="lg"
            disabled={importing}
            onClick={() => inputRef.current?.click()}
          >
            {importing ? (
              <>
                <RefreshCw className="animate-spin" />
                Processando planilha…
              </>
            ) : (
              <>
                <Upload />
                Selecionar planilha
              </>
            )}
          </Button>
          {error ? (
            <p role="alert" className="mt-4 max-w-lg text-sm text-destructive">
              {error}
            </p>
          ) : null}
          <p className="mt-6 text-xs text-muted-foreground">
            Custos e margens não são importados nesta etapa por causa das inconsistências
            identificadas na origem.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}

function DashboardPage() {
  const [dataset, setDataset] = useState<SalesDataset | null>(null);
  const [filters, setFilters] = useState<SalesFilters | null>(null);
  const [loading, setLoading] = useState(true);
  const [importing, setImporting] = useState(false);
  const [error, setError] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);
  const deferredFilters = useDeferredValue(filters);

  useEffect(() => {
    loadSalesDataset()
      .then((saved) => {
        if (saved) {
          setDataset(saved);
          setFilters(defaultFilters(saved));
        }
      })
      .catch(() => setError("Não foi possível recuperar a última base carregada."))
      .finally(() => setLoading(false));
  }, []);

  const options = useMemo(() => (dataset ? buildFilterOptions(dataset) : null), [dataset]);
  const dashboard = useMemo(
    () => (dataset && deferredFilters ? aggregateDashboard(dataset, deferredFilters) : null),
    [dataset, deferredFilters],
  );

  const availableStores = useMemo(() => {
    if (!options || !filters?.region) return options?.stores ?? [];
    return options.stores.filter((store) => store.region === filters.region);
  }, [filters?.region, options]);

  const availableSellers = useMemo(() => {
    if (!options || !filters) return [];
    const storeIds = new Set(availableStores.map((store) => store.id));
    return options.sellers.filter((seller) => {
      if (filters.storeId) return seller.storeId === Number(filters.storeId);
      if (filters.region) return storeIds.has(seller.storeId);
      return true;
    });
  }, [availableStores, filters, options]);

  function updateFilter<K extends keyof SalesFilters>(key: K, value: SalesFilters[K]) {
    setFilters((current) => (current ? { ...current, [key]: value } : current));
  }

  function handleRegionChange(value: string) {
    setFilters((current) =>
      current ? { ...current, region: value, storeId: "", sellerId: "" } : current,
    );
  }

  function handleStoreChange(value: string) {
    setFilters((current) => (current ? { ...current, storeId: value, sellerId: "" } : current));
  }

  async function handleUpload(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    if (!/\.xlsx?$/i.test(file.name)) {
      setError("Selecione um arquivo Excel no formato .xlsx ou .xls.");
      return;
    }

    setImporting(true);
    setError("");
    try {
      const buffer = await file.arrayBuffer();
      const worker = new Worker(new URL("../workers/sales-import.worker.ts", import.meta.url), {
        type: "module",
      });
      const imported = await new Promise<SalesDataset>((resolve, reject) => {
        worker.onmessage = (
          message: MessageEvent<{ ok: boolean; dataset?: SalesDataset; error?: string }>,
        ) => {
          worker.terminate();
          if (message.data.ok && message.data.dataset) resolve(message.data.dataset);
          else reject(new Error(message.data.error ?? "Não foi possível processar a planilha."));
        };
        worker.onerror = () => {
          worker.terminate();
          reject(new Error("O processamento da planilha foi interrompido."));
        };
        worker.postMessage({ buffer, fileName: file.name }, [buffer]);
      });
      await saveSalesDataset(imported);
      setDataset(imported);
      setFilters(defaultFilters(imported));
    } catch (uploadError) {
      setError(
        uploadError instanceof Error
          ? uploadError.message
          : "Não foi possível carregar a planilha.",
      );
    } finally {
      setImporting(false);
    }
  }

  if (loading) {
    return (
      <div className="mx-auto max-w-[1400px] space-y-6 p-6">
        <Skeleton className="h-16 w-full" />
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, index) => (
            <Skeleton key={index} className="h-32" />
          ))}
        </div>
        <Skeleton className="h-80 w-full" />
      </div>
    );
  }

  if (!dataset || !filters || !options || !dashboard) {
    return (
      <EmptyDashboard
        onUpload={handleUpload}
        inputRef={inputRef}
        importing={importing}
        error={error}
      />
    );
  }

  const periodLabel = `${dateFormatter.format(new Date(`${filters.from}T12:00:00-03:00`))} — ${dateFormatter.format(new Date(`${filters.to}T12:00:00-03:00`))}`;

  const maxProductRevenue = dashboard.topProducts[0]?.receita ?? 1;

  return (
    <div className="mx-auto max-w-[1480px] space-y-5 p-4 sm:p-6">
      <header className="relative overflow-hidden rounded-[28px] bg-[#231f20] px-6 py-7 text-[#e1dfd8] shadow-[0_24px_60px_-35px_rgba(35,31,32,0.9)] sm:px-8">
        <div className="absolute -right-12 -top-20 h-56 w-56 rounded-full bg-[#f4725c]" />
        <div className="absolute right-24 top-20 h-24 w-24 rounded-full bg-[#ffc675]/90" />
        <div className="relative z-[1] flex flex-wrap items-end justify-between gap-6">
          <div>
            <div className="mb-3 flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.22em] text-[#ffc675]">
              <span className="h-2 w-2 rounded-full bg-[#f4725c]" />
              Visão executiva
            </div>
            <h1 className="text-3xl font-semibold tracking-[-0.04em] sm:text-4xl">
              Dashboard de Vendas
            </h1>
            <p className="mt-2 max-w-xl text-sm text-[#d2cec4]">
              Receita, clientes e performance comercial em uma única visão.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Badge className="gap-2 border border-white/15 bg-white/10 px-3 py-2 text-[#e1dfd8] backdrop-blur">
              <CalendarRange className="h-3.5 w-3.5 text-[#ffc675]" />
              {periodLabel}
            </Badge>
            <input
              ref={inputRef}
              className="hidden"
              type="file"
              accept=".xlsx,.xls"
              onChange={handleUpload}
            />
            <Button
              className="bg-[#ffc675] text-[#231f20] hover:bg-[#ffd495]"
              size="sm"
              disabled={importing}
              onClick={() => inputRef.current?.click()}
            >
              {importing ? <RefreshCw className="animate-spin" /> : <Upload />}
              {importing ? "Processando…" : "Atualizar base"}
            </Button>
          </div>
        </div>
      </header>

      {error ? (
        <div
          role="alert"
          className="rounded-lg border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive"
        >
          {error}
        </div>
      ) : null}

      <Card className="border-0 bg-[#f7f5ef] shadow-[0_18px_45px_-35px_rgba(35,31,32,0.7)]">
        <CardHeader className="pb-1">
          <div className="flex items-center justify-between gap-3">
            <div>
              <CardTitle className="text-sm">Filtros da análise</CardTitle>
              <p className="mt-1 text-xs text-muted-foreground">
                Todos os indicadores respondem aos filtros abaixo.
              </p>
            </div>
            <Badge className="bg-[#231f20] text-[#ffc675]">Dados reais</Badge>
          </div>
        </CardHeader>
        <CardContent className="grid gap-3 pt-4 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-7">
          <FilterField label="De">
            <input
              className={fieldClassName}
              type="date"
              min={dataset.minDate}
              max={filters.to}
              value={filters.from}
              onChange={(event) => updateFilter("from", event.target.value)}
            />
          </FilterField>
          <FilterField label="Até">
            <input
              className={fieldClassName}
              type="date"
              min={filters.from}
              max={dataset.maxDate}
              value={filters.to}
              onChange={(event) => updateFilter("to", event.target.value)}
            />
          </FilterField>
          <FilterField label="Região / canal">
            <select
              className={fieldClassName}
              value={filters.region}
              onChange={(event) => handleRegionChange(event.target.value)}
            >
              <option value="">Todas</option>
              {options.regions.map((region) => (
                <option key={region} value={region}>
                  {region === "ONLINE" ? "E-commerce" : region}
                </option>
              ))}
            </select>
          </FilterField>
          <FilterField label="Loja">
            <select
              className={fieldClassName}
              value={filters.storeId}
              onChange={(event) => handleStoreChange(event.target.value)}
            >
              <option value="">Todas</option>
              {availableStores.map((store) => (
                <option key={store.id} value={store.id}>
                  {store.name}
                </option>
              ))}
            </select>
          </FilterField>
          <FilterField label="Vendedor">
            <select
              className={fieldClassName}
              value={filters.sellerId}
              onChange={(event) => updateFilter("sellerId", event.target.value)}
            >
              <option value="">Todos</option>
              {availableSellers.map((seller) => (
                <option key={seller.id} value={seller.id}>
                  {seller.name}
                </option>
              ))}
            </select>
          </FilterField>
          <FilterField label="Categoria">
            <select
              className={fieldClassName}
              value={filters.category}
              onChange={(event) => updateFilter("category", event.target.value)}
            >
              <option value="">Todas</option>
              {options.categories.map((category) => (
                <option key={category} value={category}>
                  {category}
                </option>
              ))}
            </select>
          </FilterField>
          <FilterField label="Coleção">
            <select
              className={fieldClassName}
              value={filters.collection}
              onChange={(event) => updateFilter("collection", event.target.value)}
            >
              <option value="">Todas</option>
              {options.collections.map((collection) => (
                <option key={collection} value={collection}>
                  {collection}
                </option>
              ))}
            </select>
          </FilterField>
        </CardContent>
      </Card>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <KpiCard
          title="Receita Líquida"
          value={formatBRL(dashboard.kpis.netRevenue)}
          detail="Soma do valor líquido dos itens"
          icon={DollarSign}
          tone="dark"
        />
        <KpiCard
          title="Pedidos"
          value={numberFormatter.format(dashboard.kpis.orders)}
          detail="Pedidos distintos no período"
          icon={ShoppingCart}
          tone="coral"
        />
        <KpiCard
          title="Ticket Médio"
          value={formatBRL(dashboard.kpis.averageOrderValue)}
          detail="Receita dividida por pedidos"
          icon={Target}
          tone="yellow"
        />
        <KpiCard
          title="Clientes Ativos"
          value={numberFormatter.format(dashboard.kpis.activeCustomers)}
          detail={`${numberFormatter.format(dashboard.kpis.items)} itens vendidos`}
          icon={Users}
          tone="light"
        />
      </div>

      <Card className="overflow-hidden border-0 bg-[#f7f5ef] shadow-[0_18px_45px_-35px_rgba(35,31,32,0.7)]">
        <CardHeader className="flex flex-row items-start justify-between gap-4">
          <div>
            <CardTitle className="text-lg">Evolução mensal</CardTitle>
            <p className="mt-1 text-xs text-muted-foreground">
              Receita líquida e volume de pedidos
            </p>
          </div>
          <Badge className="bg-[#f4725c] text-[#231f20]">
            {dashboard.monthlyRevenue.length} meses
          </Badge>
        </CardHeader>
        <CardContent className="h-[360px]">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={dashboard.monthlyRevenue} margin={{ top: 8, right: 8, left: 4 }}>
              <defs>
                <linearGradient id="revenueGradient" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#f4725c" stopOpacity={0.55} />
                  <stop offset="100%" stopColor="#f4725c" stopOpacity={0.04} />
                </linearGradient>
              </defs>
              <CartesianGrid vertical={false} stroke="#d2cec4" strokeDasharray="4 6" />
              <XAxis
                dataKey="monthLabel"
                axisLine={false}
                tickLine={false}
                tick={{ fill: "#6f6a66", fontSize: 12 }}
              />
              <YAxis
                yAxisId="revenue"
                axisLine={false}
                tickLine={false}
                tick={{ fill: "#6f6a66", fontSize: 11 }}
                tickFormatter={(value) => `${(value / 1_000_000).toFixed(1)} mi`}
              />
              <YAxis yAxisId="orders" orientation="right" hide />
              <Tooltip
                contentStyle={{
                  background: "#231f20",
                  color: "#e1dfd8",
                  border: 0,
                  borderRadius: 14,
                }}
                formatter={(value: number, name) =>
                  name === "Receita" ? formatBRL(value) : numberFormatter.format(value)
                }
              />
              <Area
                yAxisId="revenue"
                type="monotone"
                dataKey="receita"
                stroke="#f4725c"
                fill="url(#revenueGradient)"
                strokeWidth={3}
                dot={{ r: 4, fill: "#f4725c", stroke: "#f7f5ef", strokeWidth: 2 }}
                name="Receita"
              />
              <Bar
                yAxisId="orders"
                dataKey="pedidos"
                fill="#ffc675"
                opacity={0.7}
                radius={[5, 5, 0, 0]}
                maxBarSize={20}
                name="Pedidos"
              />
            </ComposedChart>
          </ResponsiveContainer>
        </CardContent>
      </Card>

      <div className="grid gap-4 xl:grid-cols-5">
        <Card className="border-0 bg-[#f7f5ef] shadow-[0_18px_45px_-35px_rgba(35,31,32,0.7)] xl:col-span-3">
          <CardHeader>
            <CardTitle className="text-lg">Receita por categoria</CardTitle>
            <p className="text-xs text-muted-foreground">Participação das linhas de produto</p>
          </CardHeader>
          <CardContent className="h-[320px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={dashboard.revenueByCategory} layout="vertical" margin={{ left: 20 }}>
                <CartesianGrid horizontal={false} stroke="#d2cec4" strokeDasharray="4 6" />
                <XAxis
                  type="number"
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: "#6f6a66", fontSize: 11 }}
                  tickFormatter={(value) => `${(value / 1_000_000).toFixed(1)} mi`}
                />
                <YAxis
                  type="category"
                  dataKey="category"
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: "#231f20", fontSize: 12, fontWeight: 600 }}
                  width={90}
                />
                <Tooltip
                  contentStyle={{
                    background: "#231f20",
                    color: "#e1dfd8",
                    border: 0,
                    borderRadius: 14,
                  }}
                  formatter={(value: number) => formatBRL(value)}
                />
                <Bar dataKey="receita" radius={[0, 10, 10, 0]} name="Receita" maxBarSize={34}>
                  {dashboard.revenueByCategory.map((item, index) => (
                    <Cell key={item.category} fill={CHART_COLORS[index % CHART_COLORS.length]} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card className="border-0 bg-[#231f20] text-[#e1dfd8] shadow-[0_18px_45px_-35px_rgba(35,31,32,0.9)] xl:col-span-2">
          <CardHeader>
            <CardTitle className="text-lg">Região & canal</CardTitle>
            <p className="text-xs text-[#d2cec4]">Distribuição da receita líquida</p>
          </CardHeader>
          <CardContent className="h-[320px]">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={dashboard.revenueByRegion}
                  dataKey="receita"
                  nameKey="region"
                  innerRadius={72}
                  outerRadius={108}
                  paddingAngle={4}
                  stroke="#231f20"
                  strokeWidth={3}
                >
                  {dashboard.revenueByRegion.map((item, index) => (
                    <Cell key={item.region} fill={CHART_COLORS[index % CHART_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip
                  contentStyle={{
                    background: "#f7f5ef",
                    color: "#231f20",
                    border: 0,
                    borderRadius: 14,
                  }}
                  formatter={(value: number) => formatBRL(value)}
                />
                <Legend wrapperStyle={{ color: "#e1dfd8", fontSize: 12 }} />
              </PieChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-4 xl:grid-cols-5">
        <Card className="border-0 bg-[#f7f5ef] shadow-[0_18px_45px_-35px_rgba(35,31,32,0.7)] xl:col-span-2">
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle className="text-lg">Top produtos</CardTitle>
              <p className="mt-1 text-xs text-muted-foreground">Ranking por receita</p>
            </div>
            <div className="rounded-xl bg-[#ffc675] p-2.5">
              <Package className="h-4 w-4 text-[#231f20]" />
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            {dashboard.topProducts.slice(0, 7).map((product, index) => (
              <div key={product.productId} className="space-y-2">
                <div className="flex items-center justify-between gap-3 text-sm">
                  <div className="flex min-w-0 items-center gap-2">
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-[#231f20] text-[10px] font-bold text-[#ffc675]">
                      {index + 1}
                    </span>
                    <span className="truncate font-medium">{product.productName}</span>
                  </div>
                  <span className="shrink-0 text-xs font-semibold">
                    {formatBRL(product.receita)}
                  </span>
                </div>
                <div className="h-1.5 overflow-hidden rounded-full bg-[#e1dfd8]">
                  <div
                    className="h-full rounded-full bg-[#f4725c]"
                    style={{ width: `${(product.receita / maxProductRevenue) * 100}%` }}
                  />
                </div>
              </div>
            ))}
          </CardContent>
        </Card>

        <Card className="border-0 bg-[#f7f5ef] shadow-[0_18px_45px_-35px_rgba(35,31,32,0.7)] xl:col-span-3">
          <CardHeader>
            <CardTitle className="text-lg">Top vendedores</CardTitle>
            <p className="text-xs text-muted-foreground">
              E-commerce tratado separadamente como canal
            </p>
          </CardHeader>
          <CardContent className="h-[390px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={dashboard.topSellers.slice(0, 8)}
                layout="vertical"
                margin={{ left: 20, right: 16 }}
              >
                <CartesianGrid horizontal={false} stroke="#d2cec4" strokeDasharray="4 6" />
                <XAxis
                  type="number"
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: "#6f6a66", fontSize: 11 }}
                  tickFormatter={(value) => `${Math.round(value / 1000)}k`}
                />
                <YAxis
                  type="category"
                  dataKey="sellerName"
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: "#231f20", fontSize: 11, fontWeight: 600 }}
                  width={90}
                />
                <Tooltip
                  contentStyle={{
                    background: "#231f20",
                    color: "#e1dfd8",
                    border: 0,
                    borderRadius: 14,
                  }}
                  formatter={(value: number) => formatBRL(value)}
                />
                <Bar
                  dataKey="receita"
                  name="Receita"
                  fill="#231f20"
                  radius={[0, 10, 10, 0]}
                  maxBarSize={28}
                />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      </div>

      <footer className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-[#d2cec4] px-4 py-3 text-xs text-[#5f5a57]">
        <span>
          Base: {dataset.fileName} · atualizada em{" "}
          {dateTimeFormatter.format(new Date(dataset.importedAt))}
        </span>
        <span>America/Sao_Paulo</span>
      </footer>
    </div>
  );
}
