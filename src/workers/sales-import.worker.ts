/// <reference lib="webworker" />

import * as XLSX from "xlsx";

import type { SalesDataset, SalesLine, Seller, Sku, Store } from "@/lib/sales-types";

type Row = Record<string, unknown>;

const requiredColumns = {
  sales_history_rows: [
    "order_id",
    "order_datetime",
    "seller_id",
    "store_id",
    "sku_id",
    "units",
    "list_price",
    "discount_pct",
    "net_price",
    "customer_id",
  ],
  sales_org: ["seller_id", "seller_name", "store_id", "store_name", "store_level", "region"],
  catalog: ["product_id", "sku_id", "product_name", "category", "collection"],
} as const;

function numberValue(value: unknown, field: string): number {
  const parsed = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(parsed)) throw new Error(`Valor inválido em "${field}".`);
  return parsed;
}

const dateFormatter = new Intl.DateTimeFormat("en-CA", {
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  timeZone: "America/Sao_Paulo",
});

function dateValue(value: unknown): string {
  const date = value instanceof Date ? value : new Date(String(value));
  if (Number.isNaN(date.getTime())) throw new Error("Data de pedido inválida.");
  return dateFormatter.format(date);
}

function rowsFromSheet(workbook: XLSX.WorkBook, sheetName: string): Row[] {
  const sheet = workbook.Sheets[sheetName];
  if (!sheet) throw new Error(`A aba obrigatória "${sheetName}" não foi encontrada.`);
  const rows = XLSX.utils.sheet_to_json<Row>(sheet, { raw: true, defval: null });
  const columns = rows[0] ? new Set(Object.keys(rows[0])) : new Set<string>();
  const missing = requiredColumns[sheetName as keyof typeof requiredColumns].filter(
    (column) => !columns.has(column),
  );
  if (missing.length) {
    throw new Error(`A aba "${sheetName}" não contém: ${missing.join(", ")}.`);
  }
  return rows;
}

self.onmessage = (event: MessageEvent<{ buffer: ArrayBuffer; fileName: string }>) => {
  try {
    const workbook = XLSX.read(event.data.buffer, { type: "array", cellDates: true });
    const salesRows = rowsFromSheet(workbook, "sales_history_rows");
    const orgRows = rowsFromSheet(workbook, "sales_org");
    const catalogRows = rowsFromSheet(workbook, "catalog");

    const lines: SalesLine[] = salesRows.map((row) => ({
      orderId: numberValue(row.order_id, "order_id"),
      date: dateValue(row.order_datetime),
      sellerId: numberValue(row.seller_id, "seller_id"),
      storeId: numberValue(row.store_id, "store_id"),
      skuId: numberValue(row.sku_id, "sku_id"),
      units: numberValue(row.units, "units"),
      listPrice: numberValue(row.list_price, "list_price"),
      discountPct: numberValue(row.discount_pct, "discount_pct"),
      netPrice: numberValue(row.net_price, "net_price"),
      customerId: numberValue(row.customer_id, "customer_id"),
    }));

    const sellers: Seller[] = orgRows.map((row) => ({
      id: numberValue(row.seller_id, "seller_id"),
      name: String(row.seller_name),
      storeId: numberValue(row.store_id, "store_id"),
    }));

    const storeMap = new Map<number, Store>();
    for (const row of orgRows) {
      const id = numberValue(row.store_id, "store_id");
      storeMap.set(id, {
        id,
        name: String(row.store_name),
        level: String(row.store_level),
        region: String(row.region),
      });
    }

    const skus: Sku[] = catalogRows.map((row) => ({
      id: numberValue(row.sku_id, "sku_id"),
      productId: numberValue(row.product_id, "product_id"),
      productName: String(row.product_name),
      category: String(row.category),
      collection: String(row.collection),
    }));

    const dates = lines.map((line) => line.date).sort();
    const dataset: SalesDataset = {
      version: 1,
      fileName: event.data.fileName,
      importedAt: new Date().toISOString(),
      minDate: dates[0],
      maxDate: dates.at(-1) ?? dates[0],
      lines,
      sellers,
      stores: [...storeMap.values()],
      skus,
    };

    self.postMessage({ ok: true, dataset });
  } catch (error) {
    self.postMessage({
      ok: false,
      error: error instanceof Error ? error.message : "Não foi possível processar a planilha.",
    });
  }
};
