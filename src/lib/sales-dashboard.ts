import type {
  CrmData,
  CrmSegment,
  CrmTier,
  DashboardData,
  SalesDataset,
  SalesFilters,
  SalesLine,
  Seller,
  Sku,
  Store,
} from "@/lib/sales-types";

const monthFormatter = new Intl.DateTimeFormat("pt-BR", {
  month: "short",
  year: "2-digit",
  timeZone: "America/Sao_Paulo",
});

function labelMonth(month: string) {
  const [year, monthNumber] = month.split("-").map(Number);
  return monthFormatter
    .format(new Date(Date.UTC(year, monthNumber - 1, 15)))
    .replace(".", "")
    .replace(" de ", " ");
}

export function defaultFilters(dataset: SalesDataset): SalesFilters {
  return {
    from: dataset.minDate,
    to: dataset.maxDate,
    region: "",
    storeId: "",
    sellerId: "",
    category: "",
    collection: "",
  };
}

export function buildFilterOptions(dataset: SalesDataset) {
  const storeById = new Map(dataset.stores.map((store) => [store.id, store]));
  return {
    regions: [...new Set(dataset.stores.map((store) => store.region))].sort(),
    stores: [...dataset.stores].sort((a, b) =>
      a.name.localeCompare(b.name, "pt-BR", { numeric: true }),
    ),
    sellers: dataset.sellers
      .filter((seller) => storeById.get(seller.storeId)?.level !== "ONLINE")
      .sort((a, b) => a.name.localeCompare(b.name, "pt-BR", { numeric: true })),
    categories: [...new Set(dataset.skus.map((sku) => sku.category))].sort(),
    collections: [...new Set(dataset.skus.map((sku) => sku.collection))].sort(),
  };
}

function makeLineMatcher(
  filters: SalesFilters,
  storeById: Map<number, Store>,
  skuById: Map<number, Sku>,
) {
  const selectedStore = filters.storeId ? Number(filters.storeId) : null;
  const selectedSeller = filters.sellerId ? Number(filters.sellerId) : null;
  return function matches(line: SalesLine): boolean {
    if (line.date < filters.from || line.date > filters.to) return false;
    if (selectedStore !== null && line.storeId !== selectedStore) return false;
    if (selectedSeller !== null && line.sellerId !== selectedSeller) return false;
    const store = storeById.get(line.storeId);
    if (filters.region && store?.region !== filters.region) return false;
    const sku = skuById.get(line.skuId);
    if (filters.category && sku?.category !== filters.category) return false;
    if (filters.collection && sku?.collection !== filters.collection) return false;
    return true;
  };
}

export function segmentCustomers(dataset: SalesDataset, filters: SalesFilters): CrmData {
  const storeById = new Map<number, Store>(dataset.stores.map((s) => [s.id, s]));
  const skuById = new Map<number, Sku>(dataset.skus.map((s) => [s.id, s]));
  const matches = makeLineMatcher(filters, storeById, skuById);

  const customerMap = new Map<number, { receita: number; orders: Set<number>; ultimaCompra: string }>();
  for (const line of dataset.lines) {
    if (!matches(line)) continue;
    const c = customerMap.get(line.customerId) ?? { receita: 0, orders: new Set<number>(), ultimaCompra: "" };
    c.receita += line.netPrice;
    c.orders.add(line.orderId);
    if (!c.ultimaCompra || line.date > c.ultimaCompra) c.ultimaCompra = line.date;
    customerMap.set(line.customerId, c);
  }

  const sorted = [...customerMap.entries()].sort(([, a], [, b]) => b.receita - a.receita);
  const total = sorted.length;
  const ouroEnd = Math.max(1, Math.ceil(total * 0.2));
  const prataEnd = Math.max(ouroEnd + 1, Math.ceil(total * 0.6));

  const tierOf = (_: number, index: number): CrmTier =>
    index < ouroEnd ? "Ouro" : index < prataEnd ? "Prata" : "Bronze";

  const customers = sorted.map(([customerId, c], i) => ({
    customerId,
    receita: c.receita,
    pedidos: c.orders.size,
    ticketMedio: c.receita / c.orders.size,
    ultimaCompra: c.ultimaCompra,
    tier: tierOf(customerId, i),
  }));

  const totalReceita = customers.reduce((s, c) => s + c.receita, 0);
  const totalPedidos = customers.reduce((s, c) => s + c.pedidos, 0);

  const tiers: CrmTier[] = ["Ouro", "Prata", "Bronze"];
  const segments: CrmSegment[] = tiers.map((tier) => {
    const group = customers.filter((c) => c.tier === tier);
    const receita = group.reduce((s, c) => s + c.receita, 0);
    const pedidos = group.reduce((s, c) => s + c.pedidos, 0);
    return {
      tier,
      clientes: group.length,
      receita,
      receitaPct: totalReceita > 0 ? (receita / totalReceita) * 100 : 0,
      ticketMedio: group.length > 0 ? receita / pedidos : 0,
      pedidosMedio: group.length > 0 ? pedidos / group.length : 0,
    };
  });

  return {
    segments,
    topCustomers: customers,
    totalClientes: total,
    totalReceita,
    ticketMedioGeral: totalPedidos > 0 ? totalReceita / totalPedidos : 0,
  };
}

export function aggregateDashboard(dataset: SalesDataset, filters: SalesFilters): DashboardData {
  const sellerById = new Map<number, Seller>(dataset.sellers.map((seller) => [seller.id, seller]));
  const storeById = new Map<number, Store>(dataset.stores.map((store) => [store.id, store]));
  const skuById = new Map<number, Sku>(dataset.skus.map((sku) => [sku.id, sku]));

  const orderIds = new Set<number>();
  const customerIds = new Set<number>();
  const monthly = new Map<string, { receita: number; orders: Set<number> }>();
  const categories = new Map<string, number>();
  const regions = new Map<string, number>();
  const products = new Map<number, { productName: string; receita: number; items: number }>();
  const sellers = new Map<number, { receita: number; orders: Set<number> }>();
  let netRevenue = 0;
  let items = 0;

  const matches = makeLineMatcher(filters, storeById, skuById);

  for (const line of dataset.lines) {
    if (!matches(line)) continue;
    const store = storeById.get(line.storeId);
    const sku = skuById.get(line.skuId);
    const month = line.date.slice(0, 7);

    netRevenue += line.netPrice;
    items += line.units;
    orderIds.add(line.orderId);
    customerIds.add(line.customerId);

    const monthData = monthly.get(month) ?? { receita: 0, orders: new Set<number>() };
    monthData.receita += line.netPrice;
    monthData.orders.add(line.orderId);
    monthly.set(month, monthData);

    const category = sku?.category ?? "Sem categoria";
    categories.set(category, (categories.get(category) ?? 0) + line.netPrice);

    const region =
      store?.level === "ONLINE" || store?.region === "ONLINE"
        ? "E-commerce"
        : (store?.region ?? "Sem região");
    regions.set(region, (regions.get(region) ?? 0) + line.netPrice);

    if (sku) {
      const product = products.get(sku.productId) ?? {
        productName: sku.productName,
        receita: 0,
        items: 0,
      };
      product.receita += line.netPrice;
      product.items += line.units;
      products.set(sku.productId, product);
    }

    if (store?.level !== "ONLINE") {
      const seller = sellers.get(line.sellerId) ?? {
        receita: 0,
        orders: new Set<number>(),
      };
      seller.receita += line.netPrice;
      seller.orders.add(line.orderId);
      sellers.set(line.sellerId, seller);
    }
  }

  const orders = orderIds.size;
  return {
    kpis: {
      netRevenue,
      orders,
      averageOrderValue: orders ? netRevenue / orders : 0,
      activeCustomers: customerIds.size,
      items,
    },
    monthlyRevenue: [...monthly.entries()]
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([month, value]) => ({
        month,
        monthLabel: labelMonth(month),
        receita: value.receita,
        pedidos: value.orders.size,
      })),
    revenueByCategory: [...categories.entries()]
      .map(([category, receita]) => ({ category, receita }))
      .sort((a, b) => b.receita - a.receita),
    revenueByRegion: [...regions.entries()]
      .map(([region, receita]) => ({ region, receita }))
      .sort((a, b) => b.receita - a.receita),
    topProducts: [...products.entries()]
      .map(([productId, value]) => ({ productId, ...value }))
      .sort((a, b) => b.receita - a.receita)
      .slice(0, 10),
    topSellers: [...sellers.entries()]
      .map(([sellerId, value]) => {
        const seller = sellerById.get(sellerId);
        const store = seller ? storeById.get(seller.storeId) : undefined;
        return {
          sellerId,
          sellerName: seller?.name ?? `Vendedor #${sellerId}`,
          storeName: store?.name ?? "—",
          region: store?.region ?? "—",
          receita: value.receita,
          pedidos: value.orders.size,
        };
      })
      .sort((a, b) => b.receita - a.receita)
      .slice(0, 10),
  };
}
