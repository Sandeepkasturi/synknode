export const LIMITS = {
  MAX_FILE_SIZE_BYTES: 100 * 1024 * 1024,
  MAX_BATCH_SIZE_BYTES: 5 * 1024 * 1024 * 1024,
  DEFAULT_DAILY_LIMIT_GB: 50,
} as const;

export const P2P_LIMITS = {
  /** Hard 5 GB per-file limit (enforced in frontend + SQL CHECK file_size <= 5368709120) */
  MAX_FILE_SIZE_BYTES: 5_368_709_120,
  /** Maximum total bytes allowed if WebRTC falls back to a paid TURN relay server */
  TURN_RELAY_MAX_BYTES: 500 * 1024 * 1024,
} as const;

export interface ValidationResult {
  valid: boolean;
  errors: string[];
  totalBytes: number;
}

export function validateTransferBatch(files: readonly Pick<File, "name" | "size">[]): ValidationResult {
  const errors: string[] = [];
  let totalBytes = 0;

  if (files.length === 0) return { valid: false, errors: ["No files selected."], totalBytes: 0 };

  for (const file of files) {
    totalBytes += file.size;
    if (file.size > LIMITS.MAX_FILE_SIZE_BYTES) {
      errors.push(`"${file.name}" exceeds the 100 MB limit (${(file.size / (1024 * 1024)).toFixed(1)} MB).`);
    }
    if (file.size === 0) errors.push(`"${file.name}" is empty (0 bytes).`);
  }

  if (totalBytes > LIMITS.MAX_BATCH_SIZE_BYTES) {
    errors.push(`Total batch size (${(totalBytes / (1024 * 1024 * 1024)).toFixed(2)} GB) exceeds the 5 GB maximum limit.`);
  }

  return { valid: errors.length === 0, errors, totalBytes };
}

/**
 * Validates an unlimited-length P2P streaming queue where each individual file
 * is capped at 5 GB (5,368,709,120 bytes), allowing 100+ files (500 GB+) per session.
 */
export function validateP2PBatch(files: readonly Pick<File, "name" | "size">[]): ValidationResult {
  const errors: string[] = [];
  let totalBytes = 0;

  if (files.length === 0) return { valid: false, errors: ["No files selected."], totalBytes: 0 };

  for (const file of files) {
    totalBytes += file.size;
    if (file.size > P2P_LIMITS.MAX_FILE_SIZE_BYTES) {
      errors.push(
        `"${file.name}" exceeds the 5.0 GB per-file limit (${(file.size / (1024 ** 3)).toFixed(2)} GB).`,
      );
    }
    if (file.size <= 0) {
      errors.push(`"${file.name}" is empty (0 bytes).`);
    }
  }

  return { valid: errors.length === 0, errors, totalBytes };
}
