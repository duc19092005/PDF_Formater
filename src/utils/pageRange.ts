/**
 * Parse 1-based page range strings like "1-3, 5, 7-9" into deduplicated 0-based indices.
 * Empty or whitespace-only input returns all pages [0 .. maxPages - 1].
 */
export function parsePageRange(input: string, maxPages: number): number[] {
  if (maxPages <= 0) {
    return [];
  }

  const trimmed = input.trim();
  if (!trimmed) {
    return Array.from({ length: maxPages }, (_, idx) => idx);
  }

  const parts = trimmed
    .split(/[,;]+/)
    .map((part) => part.trim())
    .filter(Boolean);

  if (parts.length === 0) {
    return Array.from({ length: maxPages }, (_, idx) => idx);
  }

  const result: number[] = [];
  const seen = new Set<number>();

  for (const part of parts) {
    const rangeMatch = part.match(/^(\d+)\s*-\s*(\d+)$/);
    if (rangeMatch) {
      const start = Number.parseInt(rangeMatch[1], 10);
      const end = Number.parseInt(rangeMatch[2], 10);

      if (start < 1 || end < 1 || start > maxPages || end > maxPages) {
        throw new Error(
          `Khoảng trang "${part}" vượt quá phạm vi của file (1–${maxPages}).`,
        );
      }
      if (start > end) {
        throw new Error(
          `Khoảng trang "${part}" không hợp lệ (trang đầu phải nhỏ hơn hoặc bằng trang cuối).`,
        );
      }

      for (let p = start; p <= end; p += 1) {
        const zeroBased = p - 1;
        if (!seen.has(zeroBased)) {
          seen.add(zeroBased);
          result.push(zeroBased);
        }
      }
      continue;
    }

    if (/^\d+$/.test(part)) {
      const pageNum = Number.parseInt(part, 10);
      if (pageNum < 1 || pageNum > maxPages) {
        throw new Error(
          `Trang "${pageNum}" vượt quá tổng số trang của file (1–${maxPages}).`,
        );
      }
      const zeroBased = pageNum - 1;
      if (!seen.has(zeroBased)) {
        seen.add(zeroBased);
        result.push(zeroBased);
      }
      continue;
    }

    throw new Error(
      `Định dạng "${part}" không hợp lệ. Ví dụ đúng: 1-3, 5, 7-9`,
    );
  }

  return result;
}
