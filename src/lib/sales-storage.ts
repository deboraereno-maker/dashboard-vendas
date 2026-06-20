import type { SalesDataset } from "@/lib/sales-types";

const DATABASE_NAME = "sales-dashboard";
const STORE_NAME = "datasets";
const ACTIVE_DATASET_KEY = "active";

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DATABASE_NAME, 1);
    request.onupgradeneeded = () => {
      if (!request.result.objectStoreNames.contains(STORE_NAME)) {
        request.result.createObjectStore(STORE_NAME);
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () =>
      reject(request.error ?? new Error("Não foi possível abrir o armazenamento local."));
  });
}

export async function loadSalesDataset(): Promise<SalesDataset | null> {
  const database = await openDatabase();
  try {
    return await new Promise((resolve, reject) => {
      const transaction = database.transaction(STORE_NAME, "readonly");
      const request = transaction.objectStore(STORE_NAME).get(ACTIVE_DATASET_KEY);
      request.onsuccess = () => resolve((request.result as SalesDataset | undefined) ?? null);
      request.onerror = () =>
        reject(request.error ?? new Error("Não foi possível carregar a base."));
    });
  } finally {
    database.close();
  }
}

export async function saveSalesDataset(dataset: SalesDataset): Promise<void> {
  const database = await openDatabase();
  try {
    await new Promise<void>((resolve, reject) => {
      const transaction = database.transaction(STORE_NAME, "readwrite");
      transaction.objectStore(STORE_NAME).put(dataset, ACTIVE_DATASET_KEY);
      transaction.oncomplete = () => resolve();
      transaction.onerror = () =>
        reject(transaction.error ?? new Error("Não foi possível salvar a base."));
      transaction.onabort = () =>
        reject(transaction.error ?? new Error("O armazenamento da base foi interrompido."));
    });
  } finally {
    database.close();
  }
}
