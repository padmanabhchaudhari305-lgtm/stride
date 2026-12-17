/** Fractional indexing, same algorithm as the server. */
export function rankBetween(prev?: number | null, next?: number | null): number {
  if (prev == null && next == null) return 1024;
  if (prev == null) return next! / 2;
  if (next == null) return prev + 1024;
  return (prev + next) / 2;
}
