const memoryLocalFallback = new Map<string, string>();
const memorySessionFallback = new Map<string, string>();

/**
 * Generates an RFC 4122 v4 UUID safely across secure and insecure contexts
 * (e.g. non-HTTPS local IPs, older mobile WebViews, iOS Safari < 15.4).
 */
export function createUuid(): string {
  try {
    if (typeof globalThis !== "undefined" && globalThis.crypto) {
      if (typeof globalThis.crypto.randomUUID === "function") {
        return globalThis.crypto.randomUUID();
      }
      if (typeof globalThis.crypto.getRandomValues === "function") {
        const bytes = new Uint8Array(16);
        globalThis.crypto.getRandomValues(bytes);
        bytes[6] = (bytes[6] & 0x0f) | 0x40;
        bytes[8] = (bytes[8] & 0x3f) | 0x80;
        const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, "0"));
        return `${hex.slice(0, 4).join("")}-${hex.slice(4, 6).join("")}-${hex.slice(6, 8).join("")}-${hex.slice(8, 10).join("")}-${hex.slice(10, 16).join("")}`;
      }
    }
  } catch {
    // Fall through to Math.random UUID
  }

  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === "x" ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

function getBackingStore(kind: "local" | "session"): { storage: Storage | null; memory: Map<string, string> } {
  const memory = kind === "local" ? memoryLocalFallback : memorySessionFallback;
  if (typeof window === "undefined") {
    return { storage: null, memory };
  }
  try {
    const storage = kind === "local" ? window.localStorage : window.sessionStorage;
    return { storage: storage ?? null, memory };
  } catch {
    return { storage: null, memory };
  }
}

export function safeLocalGet(key: string): string | null {
  const { storage, memory } = getBackingStore("local");
  try {
    if (storage) return storage.getItem(key);
  } catch {
    // Fallback to in-memory store when private browsing / WebView blocks storage
  }
  return memory.get(key) ?? null;
}

export function safeLocalSet(key: string, value: string): void {
  const { storage, memory } = getBackingStore("local");
  memory.set(key, value);
  try {
    if (storage) storage.setItem(key, value);
  } catch {
    // Ignore SecurityError / QuotaExceededError
  }
}

export function safeLocalRemove(key: string): void {
  const { storage, memory } = getBackingStore("local");
  memory.delete(key);
  try {
    if (storage) storage.removeItem(key);
  } catch {
    // Ignore blocked storage
  }
}

export function safeSessionGet(key: string): string | null {
  const { storage, memory } = getBackingStore("session");
  try {
    if (storage) return storage.getItem(key);
  } catch {
    // Fallback to in-memory store
  }
  return memory.get(key) ?? null;
}

export function safeSessionSet(key: string, value: string): void {
  const { storage, memory } = getBackingStore("session");
  memory.set(key, value);
  try {
    if (storage) storage.setItem(key, value);
  } catch {
    // Ignore SecurityError / QuotaExceededError
  }
}

export function safeSessionRemove(key: string): void {
  const { storage, memory } = getBackingStore("session");
  memory.delete(key);
  try {
    if (storage) storage.removeItem(key);
  } catch {
    // Ignore blocked storage
  }
}
