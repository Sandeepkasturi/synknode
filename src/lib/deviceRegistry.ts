import { get, set } from "idb-keyval";
import { supabase } from "@/integrations/supabase/client";
import { createUuid, safeLocalGet, safeLocalSet } from "@/lib/safeRuntime";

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
  let id = safeLocalGet(DEVICE_UUID_KEY);
  if (!id || id.length < 8) {
    id = `dev_${createUuid()}`;
    safeLocalSet(DEVICE_UUID_KEY, id);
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

export async function detectDeviceIpAddress(_forceRefresh = false): Promise<string> {
  // User IP addresses are intentionally hidden from public UI visibility across SynkNode.
  return "Private (Hidden)";
}

export function readStoredDeviceIdentitySync(): DeviceIdentity | null {
  try {
    const raw = safeLocalGet(LOCAL_IDENTITY_KEY);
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
      safeLocalSet(LOCAL_IDENTITY_KEY, JSON.stringify(fromIdb));
      safeLocalSet("sender_name", fromIdb.username);
      safeLocalSet(DEVICE_UUID_KEY, fromIdb.deviceId);
      return fromIdb;
    }
  } catch {
    // Ignore IDB unavailable
  }
  return null;
}

export async function persistDeviceIdentityLocally(identity: DeviceIdentity): Promise<void> {
  safeLocalSet(LOCAL_IDENTITY_KEY, JSON.stringify(identity));
  safeLocalSet("sender_name", identity.username);
  safeLocalSet(DEVICE_UUID_KEY, identity.deviceId);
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

  // Check the existing receiver and queue records; registered_devices is not part of this project's schema.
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

  const ipAddress = "hidden";
  const deviceLabel = detectDeviceLabel();
  const avatarId = params.avatarId || readStoredDeviceIdentitySync()?.avatarId || "avatar-1";
  const nowIso = new Date().toISOString();
  const existing = readStoredDeviceIdentitySync();

  // Device identities are stored locally; no registered_devices table or registration RPC exists in the live schema.
  const syncedToDb = false;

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

export function maskIpForDisplay(_ip: string | null | undefined): string {
  return "Private (Hidden)";
}
