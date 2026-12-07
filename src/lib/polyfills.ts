/**
 * Lightweight browser compatibility guards imported first in main.tsx so
 * older mobile browsers / WebViews (iOS Safari < 15.4, Android Chrome < 93)
 * and non-HTTPS origins do not crash with a blank screen before React mounts.
 */

const objWithHasOwn = Object as unknown as {
  hasOwn?: (target: object, prop: PropertyKey) => boolean;
};

if (typeof objWithHasOwn.hasOwn !== "function") {
  Object.defineProperty(Object, "hasOwn", {
    configurable: true,
    writable: true,
    value(target: object, prop: PropertyKey): boolean {
      if (target === null || target === undefined) {
        throw new TypeError("Cannot convert undefined or null to object");
      }
      return Object.prototype.hasOwnProperty.call(Object(target), prop);
    },
  });
}

if (typeof (Array.prototype as unknown as { at?: unknown }).at !== "function") {
  Object.defineProperty(Array.prototype, "at", {
    configurable: true,
    writable: true,
    value<T>(this: T[], index: number): T | undefined {
      const len = this.length >>> 0;
      const n = Math.trunc(index) || 0;
      const k = n >= 0 ? n : len + n;
      return k >= 0 && k < len ? this[k] : undefined;
    },
  });
}

if (typeof (String.prototype as unknown as { at?: unknown }).at !== "function") {
  Object.defineProperty(String.prototype, "at", {
    configurable: true,
    writable: true,
    value(this: string, index: number): string | undefined {
      const len = this.length;
      const n = Math.trunc(index) || 0;
      const k = n >= 0 ? n : len + n;
      return k >= 0 && k < len ? this.charAt(k) : undefined;
    },
  });
}

function fallbackUuidV4(): `${string}-${string}-${string}-${string}-${string}` {
  const bytes = new Uint8Array(16);
  const cryptoObj = typeof globalThis !== "undefined" ? globalThis.crypto : undefined;
  if (cryptoObj && typeof cryptoObj.getRandomValues === "function") {
    cryptoObj.getRandomValues(bytes);
  } else {
    for (let i = 0; i < 16; i++) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, "0"));
  return `${hex.slice(0, 4).join("")}-${hex.slice(4, 6).join("")}-${hex.slice(6, 8).join("")}-${hex.slice(8, 10).join("")}-${hex.slice(10, 16).join("")}` as `${string}-${string}-${string}-${string}-${string}`;
}

try {
  if (typeof globalThis !== "undefined" && globalThis.crypto && typeof globalThis.crypto.randomUUID !== "function") {
    Object.defineProperty(globalThis.crypto, "randomUUID", {
      configurable: true,
      writable: true,
      value: fallbackUuidV4,
    });
  }
} catch {
  // Ignore if crypto object is non-extensible; modules should also call createUuid()
}
