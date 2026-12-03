import { createStore, del, get, set } from "idb-keyval";
import { getFileSecurityIssue } from "@/utils/fileTransfer.utils";
import { USER_SPACE_QUOTA_BYTES } from "@/lib/quota";

export { USER_SPACE_QUOTA_BYTES };

export interface UserFile {
  id: string;
  owner_id: string;
  storage_path: string;
  file_name: string;
  file_type: string | null;
  file_size: number;
  created_at: string;
}

interface StoredLocalFileRecord {
  meta: UserFile;
  blob: Blob;
}

const LOCAL_SPACE_INDEX_KEY = "synknode_local_my_space_index_v1";
const localSpaceStore = createStore("synknode-my-space-db", "files");

export const remainingQuota = (usedBytes: number) =>
  Math.max(0, USER_SPACE_QUOTA_BYTES - usedBytes);

function readIndex(): UserFile[] {
  try {
    const raw = localStorage.getItem(LOCAL_SPACE_INDEX_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as UserFile[]) : [];
  } catch {
    return [];
  }
}

function writeIndex(files: UserFile[]): void {
  localStorage.setItem(LOCAL_SPACE_INDEX_KEY, JSON.stringify(files));
}

/**
 * Lists files stored locally inside the user's own browser (IndexedDB).
 * Nothing in My Space is persisted on SynkNode servers.
 */
export async function listUserFiles(): Promise<UserFile[]> {
  const index = readIndex();
  const valid: UserFile[] = [];
  for (const meta of index) {
    try {
      const record = await get<StoredLocalFileRecord>(meta.id, localSpaceStore);
      if (record?.blob) {
        valid.push(record.meta);
      }
    } catch {
      // Skip unreadable entry
    }
  }
  valid.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
  if (valid.length !== index.length) {
    writeIndex(valid);
  }
  return valid;
}

/** Saves a file strictly inside local browser IndexedDB storage. */
export async function saveToUserSpace(ownerId: string, file: File): Promise<UserFile> {
  const issue = getFileSecurityIssue(file);
  if (issue) throw new Error(`${issue}: ${file.name}`);

  const current = await listUserFiles();
  const used = current.reduce((sum, f) => sum + f.file_size, 0);
  if (used + file.size > USER_SPACE_QUOTA_BYTES) {
    throw new Error("Your 2 GB local My Space is full. Remove unused files first.");
  }

  const id = crypto.randomUUID();
  const meta: UserFile = {
    id,
    owner_id: ownerId || "local-device",
    storage_path: `local://${id}/${file.name}`,
    file_name: file.name,
    file_type: file.type || "application/octet-stream",
    file_size: file.size,
    created_at: new Date().toISOString(),
  };

  await set(id, { meta, blob: file } satisfies StoredLocalFileRecord, localSpaceStore);
  writeIndex([meta, ...current]);
  return meta;
}

export async function deleteUserFile(f: UserFile): Promise<void> {
  await del(f.id, localSpaceStore);
  const current = readIndex().filter((item) => item.id !== f.id);
  writeIndex(current);
}

export async function getUserFileBlob(f: UserFile): Promise<File> {
  const record = await get<StoredLocalFileRecord>(f.id, localSpaceStore);
  if (!record?.blob) {
    throw new Error(`"${f.file_name}" is no longer available in this browser's local storage.`);
  }
  return new File([record.blob], f.file_name, {
    type: f.file_type || record.blob.type || "application/octet-stream",
  });
}

export async function getBrowserStorageEstimate(): Promise<{ usage: number; quota: number } | null> {
  try {
    if (typeof navigator !== "undefined" && navigator.storage?.estimate) {
      const est = await navigator.storage.estimate();
      return {
        usage: Number(est.usage || 0),
        quota: Number(est.quota || USER_SPACE_QUOTA_BYTES),
      };
    }
  } catch {
    // Ignore unsupported storage estimator
  }
  return null;
}

export const formatBytes = (b: number) => {
  if (b < 1024) return `${b} B`;
  const u = ["KB", "MB", "GB"];
  let v = b / 1024;
  let i = 0;
  while (v >= 1024 && i < u.length - 1) {
    v /= 1024;
    i++;
  }
  return `${v.toFixed(v < 10 ? 1 : 0)} ${u[i]}`;
};
