export type SalesLine = {
  orderId: number;
  date: string;
  sellerId: number;
  storeId: number;
  skuId: number;
  units: number;
  listPrice: number;
  discountPct: number;
  netPrice: number;
  customerId: number;
};

export type Seller = {
  id: number;
  name: string;
  storeId: number;
};

export type Store = {
  id: number;
  name: string;
  level: string;
  region: string;
};

export type Sku = {
  id: number;
  productId: number;
  productName: string;
  category: string;
  collection: string;
};

export type SalesDataset = {
  version: 1;
  fileName: string;
  importedAt: string;
  minDate: string;
  maxDate: string;
  lines: SalesLine[];
  sellers: Seller[];
  stores: Store[];
  skus: Sku[];
};

export type CrmTier = "Ouro" | "Prata" | "Bronze";

export type CustomerMetrics = {
  customerId: number;
  receita: number;
  pedidos: number;
  ticketMedio: number;
  ultimaCompra: string;
  tier: CrmTier;
};

export type CrmSegment = {
  tier: CrmTier;
  clientes: number;
  receita: number;
  receitaPct: number;
  ticketMedio: number;
  pedidosMedio: number;
};

export type CrmData = {
  segments: CrmSegment[];
  topCustomers: CustomerMetrics[];
  totalClientes: number;
  totalReceita: number;
  ticketMedioGeral: number;
};

export type SalesFilters = {
  from: string;
  to: string;
  region: string;
  storeId: string;
  sellerId: string;
  category: string;
  collection: string;
};

export type DashboardData = {
  kpis: {
    netRevenue: number;
    orders: number;
    averageOrderValue: number;
    activeCustomers: number;
    items: number;
  };
  monthlyRevenue: Array<{ month: string; monthLabel: string; receita: number; pedidos: number }>;
  revenueByCategory: Array<{ category: string; receita: number }>;
  revenueByRegion: Array<{ region: string; receita: number }>;
  topProducts: Array<{ productId: number; productName: string; receita: number; items: number }>;
  topSellers: Array<{
    sellerId: number;
    sellerName: string;
    storeName: string;
    region: string;
    receita: number;
    pedidos: number;
  }>;
};
