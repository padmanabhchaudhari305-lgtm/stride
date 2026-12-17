/**
 * Fractional indexing: place an item between two neighbours by averaging ranks.
 * Moving a card touches exactly one row instead of renumbering the column.
 */
export function rankBetween(prev?: number | null, next?: number | null): number {
  if (prev == null && next == null) return 1024;
  if (prev == null) return next! / 2;
  if (next == null) return prev + 1024;
  return (prev + next) / 2;
}
