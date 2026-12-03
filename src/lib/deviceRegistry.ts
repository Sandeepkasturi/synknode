import { get, set } from "idb-keyval";
import { supabase } from "@/integrations/supabase/client";

export interface DeviceIdentity {
  deviceId: string;
  username: string;
  ipAddress: string;
  avatarId: string;
  deviceLabel: string;
  registeredAt: string;
  updatedAt: string;
  syncedToDb: boolean;
}

export interface RegisteredDeviceSummary {
  id: string;
  deviceId: string;
  username: string;
  ipAddress: string | null;
  avatarId: string;
  deviceLabel: string | null;
  lastSeenAt: string;
  transferCount?: number;
}

export interface UsernameAvailabilityResult {
  available: boolean;
  isCurrentDevice?: boolean;
  normalized: string;
  reason: string;
  suggestions: string[];
  source: "database" | "fallback";
}

const LOCAL_IDENTITY_KEY = "synknode_device_identity_v1";
const IDB_IDENTITY_KEY = "synknode-device-identity-v1";
const DEVICE_UUID_KEY = "synknode_device_id_v1";
const IP_CACHE_KEY = "synknode_detected_ip_v1";

const RESERVED_NAMES = new Set(["srgec", "admin", "system", "synknode", "anonymous"]);
const USERNAME_REGEX = /^[a-zA-Z0-9][a-zA-Z0-9._ -]{0,26}[a-zA-Z0-9]$/;

export function normalizeUsername(raw: string): string {
  return raw.trim().replace(/\s+/g, " ");
}

export function validateUsernameFormat(raw: string): string | null {
  const clean = normalizeUsername(raw);
  if (clean.length < 2) return "Username must be at least 2 characters.";
  if (clean.length > 28) return "Username must be 28 characters or fewer.";
  if (!USERNAME_REGEX.test(clean)) {
    return "Start and end with a letter or number; only letters, numbers, spaces, ., _, - allowed.";
  }
  if (RESERVED_NAMES.has(clean.toLowerCase())) {
    return `"${clean}" is a reserved system name. Please choose another username.`;
  }
  return null;
}

export function buildUsernameSuggestions(baseRaw: string, takenLowerSet: Set<string>): string[] {
  const base = normalizeUsername(baseRaw)
    .toLowerCase()
    .replace(/[^a-z0-9._-]+/g, "_")
    .replace(/^[_.-]+|[_.-]+$/g, "")
    .slice(0, 18) || "user";

  const candidates = [
    `${base}_01`,
    `${base}_24`,
    `${base}_node`,
    `${base}_${Math.floor(10 + Math.random() * 89)}`,
    `${base}_dev`,
    `${base}_${Math.floor(100 + Math.random() * 899)}`,
  ];

  const unique: string[] = [];
  for (const cand of candidates) {
    const lower = cand.toLowerCase();
    if (!takenLowerSet.has(lower) && !RESERVED_NAMES.has(lower) && !unique.includes(cand)) {
      unique.push(cand);
    }
    if (unique.length >= 3) break;
  }
  return unique;
}

export function getOrCreateDeviceId(): string {
  let id = localStorage.getItem(DEVICE_UUID_KEY);
  if (!id || id.length < 8) {
    id = `dev_${crypto.randomUUID()}`;
    localStorage.setItem(DEVICE_UUID_KEY, id);
  }
  return id;
}

export function detectDeviceLabel(): string {
  if (typeof navigator === "undefined") return "Browser Device";
  const ua = navigator.userAgent;
  const os = /Android/i.test(ua)
    ? "Android"
    : /iPhone|iPad|iPod/i.test(ua)
      ? "iOS"
      : /Windows/i.test(ua)
        ? "Windows"
        : /Mac OS X/i.test(ua)
          ? "macOS"
          : /Linux/i.test(ua)
            ? "Linux"
            : "Device";

  const browser = /Edg\//i.test(ua)
    ? "Edge"
    : /Chrome|CriOS/i.test(ua)
      ? "Chrome"
      : /Firefox|FxiOS/i.test(ua)
        ? "Firefox"
        : /Safari/i.test(ua)
          ? "Safari"
          : "Web";

  const standalone =
    typeof window !== "undefined" &&
    (window.matchMedia?.("(display-mode: standalone)").matches ||
      (navigator as Navigator & { standalone?: boolean }).standalone === true);

  return standalone ? `${os} · PWA` : `${os} · ${browser}`;
}

export async function detectDeviceIpAddress(forceRefresh = false): Promise<string> {
  if (!forceRefresh) {
    const cached = sessionStorage.getItem(IP_CACHE_KEY);
    if (cached) return cached;
  }

  const endpoints = [
    { url: "https://api64.ipify.org?format=json", pick: (d: Record<string, unknown>) => d.ip },
    { url: "https://api.ipify.org?format=json", pick: (d: Record<string, unknown>) => d.ip },
    { url: "https://ipwho.is/", pick: (d: Record<string, unknown>) => d.ip },
  ];

  for (const ep of endpoints) {
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 2400);
    try {
      const res = await fetch(ep.url, { signal: controller.signal });
      window.clearTimeout(timer);
      if (!res.ok) continue;
      const json = (await res.json()) as Record<string, unknown>;
      const ip = typeof ep.pick(json) === "string" ? String(ep.pick(json)).trim() : "";
      if (ip) {
        sessionStorage.setItem(IP_CACHE_KEY, ip);
        return ip;
      }
    } catch {
      window.clearTimeout(timer);
    }
  }

  const stored = readStoredDeviceIdentitySync();
  return stored?.ipAddress || "Local Network";
}

export function readStoredDeviceIdentitySync(): DeviceIdentity | null {
  try {
    const raw = localStorage.getItem(LOCAL_IDENTITY_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as DeviceIdentity;
    if (!parsed?.deviceId || !parsed?.username) return null;
    return parsed;
  } catch {
    return null;
  }
}

export async function readStoredDeviceIdentity(): Promise<DeviceIdentity | null> {
  const sync = readStoredDeviceIdentitySync();
  if (sync) return sync;
  try {
    const fromIdb = await get<DeviceIdentity>(IDB_IDENTITY_KEY);
    if (fromIdb?.deviceId && fromIdb?.username) {
      localStorage.setItem(LOCAL_IDENTITY_KEY, JSON.stringify(fromIdb));
      localStorage.setItem("sender_name", fromIdb.username);
      localStorage.setItem(DEVICE_UUID_KEY, fromIdb.deviceId);
      return fromIdb;
    }
  } catch {
    // Ignore IDB unavailable
  }
  return null;
}

export async function persistDeviceIdentityLocally(identity: DeviceIdentity): Promise<void> {
  localStorage.setItem(LOCAL_IDENTITY_KEY, JSON.stringify(identity));
  localStorage.setItem("sender_name", identity.username);
  localStorage.setItem(DEVICE_UUID_KEY, identity.deviceId);
  try {
    await set(IDB_IDENTITY_KEY, identity);
  } catch {
    // Best-effort IDB backup
  }
}

async function gatherTakenUsernamesFallback(candidateLower: string, ownDeviceId?: string): Promise<{
  taken: boolean;
  reason: string;
  takenSet: Set<string>;
}> {
  const takenSet = new Set<string>();
  let taken = false;
  let reason = "Username is available!";

  // Try registered_devices table directly in case RPC is missing
  try {
    const { data, error } = await supabase
      .from("registered_devices")
      .select("device_id, username");
    if (!error && data) {
      for (const row of data) {
        const lower = (row.username || "").trim().toLowerCase();
        if (!lower) continue;
        takenSet.add(lower);
        if (lower === candidateLower && row.device_id !== ownDeviceId) {
          taken = true;
          reason = "This username is already registered to another device.";
        }
      }
    }
  } catch {
    // Table may not exist yet before migration
  }

  // Also inspect authorized_receivers and active pending_transfers
  const [authRes, pendingRes] = await Promise.all([
    supabase.from("authorized_receivers").select("username"),
    supabase.from("pending_transfers").select("sender_name").eq("downloaded", false),
  ]);

  if (!authRes.error && authRes.data) {
    for (const row of authRes.data) {
      const lower = (row.username || "").trim().toLowerCase();
      if (!lower) continue;
      takenSet.add(lower);
      if (!taken && lower === candidateLower) {
        taken = true;
        reason = "This username belongs to an authorized receiver.";
      }
    }
  }

  const ownIdentity = readStoredDeviceIdentitySync();
  if (!pendingRes.error && pendingRes.data) {
    for (const row of pendingRes.data) {
      const lower = (row.sender_name || "").trim().toLowerCase();
      if (!lower) continue;
      takenSet.add(lower);
      const isOwnedByMe = ownIdentity?.username.toLowerCase() === lower;
      if (!taken && lower === candidateLower && !isOwnedByMe) {
        taken = true;
        reason = "Someone is currently active in the queue with this username.";
      }
    }
  }

  return { taken, reason, takenSet };
}

export async function checkUsernameAvailability(
  candidateRaw: string,
  deviceId = getOrCreateDeviceId(),
): Promise<UsernameAvailabilityResult> {
  const normalized = normalizeUsername(candidateRaw);
  const formatIssue = validateUsernameFormat(normalized);
  if (formatIssue) {
    return {
      available: false,
      normalized,
      reason: formatIssue,
      suggestions: buildUsernameSuggestions(normalized, new Set()),
      source: "fallback",
    };
  }

  const current = readStoredDeviceIdentitySync();
  const isCurrent = Boolean(
    current && current.deviceId === deviceId && current.username.toLowerCase() === normalized.toLowerCase(),
  );

  // First try atomic Supabase RPC
  try {
    const { data, error } = await supabase.rpc("check_username_availability", {
      p_username: normalized,
      p_device_id: deviceId,
    });

    if (!error && data && typeof data === "object" && !Array.isArray(data)) {
      const record = data as Record<string, unknown>;
      const available = Boolean(record.available);
      const reason = typeof record.reason === "string"
        ? record.reason
        : available ? "Username is available!" : "Username is already taken.";

      let suggestions: string[] = [];
      if (!available) {
        const { takenSet } = await gatherTakenUsernamesFallback(normalized.toLowerCase(), deviceId);
        takenSet.add(normalized.toLowerCase());
        suggestions = buildUsernameSuggestions(normalized, takenSet);
      }

      return {
        available,
        isCurrentDevice: isCurrent,
        normalized,
        reason: isCurrent ? "This is already your registered username." : reason,
        suggestions,
        source: "database",
      };
    }
  } catch {
    // Fall back below
  }

  const { taken, reason, takenSet } = await gatherTakenUsernamesFallback(normalized.toLowerCase(), deviceId);
  if (taken) takenSet.add(normalized.toLowerCase());

  return {
    available: !taken,
    isCurrentDevice: isCurrent,
    normalized,
    reason: isCurrent ? "This is already your registered username." : reason,
    suggestions: taken ? buildUsernameSuggestions(normalized, takenSet) : [],
    source: "fallback",
  };
}

export async function registerDeviceIdentity(params: {
  username: string;
  avatarId?: string;
  ipAddress?: string;
  deviceId?: string;
}): Promise<{ ok: boolean; identity?: DeviceIdentity; reason?: string; suggestions?: string[] }> {
  const deviceId = params.deviceId || getOrCreateDeviceId();
  const normalized = normalizeUsername(params.username);
  const formatIssue = validateUsernameFormat(normalized);
  if (formatIssue) {
    return { ok: false, reason: formatIssue };
  }

  const availability = await checkUsernameAvailability(normalized, deviceId);
  if (!availability.available) {
    return {
      ok: false,
      reason: availability.reason,
      suggestions: availability.suggestions,
    };
  }

  const ipAddress = params.ipAddress || (await detectDeviceIpAddress());
  const deviceLabel = detectDeviceLabel();
  const avatarId = params.avatarId || readStoredDeviceIdentitySync()?.avatarId || "avatar-1";
  const nowIso = new Date().toISOString();
  const existing = readStoredDeviceIdentitySync();

  let syncedToDb = false;

  try {
    const { data, error } = await supabase.rpc("register_device_identity", {
      p_device_id: deviceId,
      p_username: normalized,
      p_ip_address: ipAddress,
      p_avatar_id: avatarId,
      p_device_label: deviceLabel,
      p_user_agent: typeof navigator !== "undefined" ? navigator.userAgent.slice(0, 500) : "",
    });

    if (!error && data && typeof data === "object" && !Array.isArray(data)) {
      const payload = data as Record<string, unknown>;
      if (payload.ok === true) {
        syncedToDb = true;
      } else if (payload.ok === false) {
        const reason = typeof payload.reason === "string" ? payload.reason : "Username unavailable.";
        const { takenSet } = await gatherTakenUsernamesFallback(normalized.toLowerCase(), deviceId);
        takenSet.add(normalized.toLowerCase());
        return {
          ok: false,
          reason,
          suggestions: buildUsernameSuggestions(normalized, takenSet),
        };
      }
    }
  } catch {
    // Try direct table upsert if RPC is missing
  }

  if (!syncedToDb) {
    try {
      const { error } = await supabase.from("registered_devices").upsert(
        {
          device_id: deviceId,
          username: normalized,
          ip_address: ipAddress,
          avatar_id: avatarId,
          device_label: deviceLabel,
          user_agent: typeof navigator !== "undefined" ? navigator.userAgent.slice(0, 500) : "",
          last_seen_at: nowIso,
          updated_at: nowIso,
        },
        { onConflict: "device_id" },
      );

      if (!error) {
        syncedToDb = true;
      } else if (error.code === "23505") {
        const { takenSet } = await gatherTakenUsernamesFallback(normalized.toLowerCase(), deviceId);
        takenSet.add(normalized.toLowerCase());
        return {
          ok: false,
          reason: "This username is already taken by another device.",
          suggestions: buildUsernameSuggestions(normalized, takenSet),
        };
      }
    } catch {
      // Fallback to local device storage if table hasn't been migrated yet
    }
  }

  const identity: DeviceIdentity = {
    deviceId,
    username: normalized,
    ipAddress,
    avatarId,
    deviceLabel,
    registeredAt: existing?.registeredAt || nowIso,
    updatedAt: nowIso,
    syncedToDb,
  };

  await persistDeviceIdentityLocally(identity);
  return { ok: true, identity };
}

export async function listRegisteredDevices(limit = 16): Promise<RegisteredDeviceSummary[]> {
  // Query real activity counts per sender from transfer_events + pending_transfers
  const countsMap = new Map<string, { count: number; lastAt: string }>();
  try {
    const [{ data: events }, { data: pending }] = await Promise.all([
      supabase
        .from("transfer_events")
        .select("sender_name, created_at")
        .order("created_at", { ascending: false })
        .limit(120),
      supabase
        .from("pending_transfers")
        .select("sender_name, created_at")
        .eq("downloaded", false)
        .order("created_at", { ascending: false })
        .limit(60),
    ]);

    for (const row of [...(pending || []), ...(events || [])]) {
      const clean = row.sender_name?.trim();
      if (!clean) continue;
      const key = clean.toLowerCase();
      const prev = countsMap.get(key);
      if (!prev) {
        countsMap.set(key, { count: 1, lastAt: row.created_at });
      } else {
        prev.count++;
        if (row.created_at > prev.lastAt) prev.lastAt = row.created_at;
      }
    }
  } catch {
    // Ignore transient telemetry query failures
  }

  // Primary: registered_devices table when migration is deployed
  try {
    const { data, error } = await supabase
      .from("registered_devices")
      .select("id, device_id, username, ip_address, avatar_id, device_label, last_seen_at")
      .order("last_seen_at", { ascending: false })
      .limit(limit);

    if (!error && data && data.length > 0) {
      return data.map((row) => ({
        id: row.id,
        deviceId: row.device_id,
        username: row.username,
        ipAddress: row.ip_address,
        avatarId: row.avatar_id || "avatar-1",
        deviceLabel: row.device_label,
        lastSeenAt: row.last_seen_at,
        transferCount: countsMap.get(row.username.trim().toLowerCase())?.count ?? 0,
      }));
    }
  } catch {
    // Table not yet migrated; build purely from real DB transfer activity below
  }

  // Pure real-time DB activity from pending_transfers + transfer_events (zero mock data)
  try {
    const [{ data: pending }, { data: events }] = await Promise.all([
      supabase
        .from("pending_transfers")
        .select("sender_name, created_at")
        .order("created_at", { ascending: false })
        .limit(50),
      supabase
        .from("transfer_events")
        .select("sender_name, created_at")
        .order("created_at", { ascending: false })
        .limit(80),
    ]);

    const seen = new Set<string>();
    const list: RegisteredDeviceSummary[] = [];
    for (const row of [...(pending || []), ...(events || [])]) {
      const name = row.sender_name?.trim();
      if (!name || seen.has(name.toLowerCase())) continue;
      seen.add(name.toLowerCase());
      const stats = countsMap.get(name.toLowerCase());
      list.push({
        id: name.toLowerCase(),
        deviceId: `db_${name.toLowerCase()}`,
        username: name,
        ipAddress: null,
        avatarId: `avatar-${(list.length % 6) + 1}`,
        deviceLabel: `${stats?.count ?? 1} transfer${(stats?.count ?? 1) === 1 ? "" : "s"}`,
        lastSeenAt: stats?.lastAt || row.created_at,
        transferCount: stats?.count ?? 1,
      });
      if (list.length >= limit) break;
    }
    return list;
  } catch {
    return [];
  }
}

export function maskIpForDisplay(ip: string | null | undefined): string {
  if (!ip) return "Local Network";
  return ip;
}
