export const LIMITS = {
  IS_UNLIMITED: true,
  MAX_FILE_SIZE_BYTES: Number.POSITIVE_INFINITY,
  MAX_BATCH_SIZE_BYTES: Number.POSITIVE_INFINITY,
  DEFAULT_DAILY_LIMIT_GB: Number.POSITIVE_INFINITY,
} as const;

export interface ValidationResult {
  valid: boolean;
  errors: string[];
  totalBytes: number;
}

/**
 * Validates SRGEC upload batches: unlimited file count and unlimited file size.
 * Rejects only empty selections or zero-byte files.
 */
export function validateTransferBatch(files: readonly Pick<File, "name" | "size">[]): ValidationResult {
  const errors: string[] = [];
  let totalBytes = 0;

  if (files.length === 0) return { valid: false, errors: ["No files selected."], totalBytes: 0 };

  for (const file of files) {
    totalBytes += file.size;
    if (file.size <= 0) {
      errors.push(`"${file.name}" is empty (0 bytes).`);
    }
  }

  return { valid: errors.length === 0, errors, totalBytes };
}
