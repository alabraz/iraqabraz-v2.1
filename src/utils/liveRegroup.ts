/**
 * Pure client-side grouping helpers for LiveRegroup.
 * Preserves original item references/IDs, omits empty groups, and avoids duplicate entries.
 */

export interface RegroupGroupDef<T> {
  id: string;
  label: string;
  getKey: (item: T) => string;
  getGroupLabel?: (key: string, sampleItem: T) => string;
  sortGroups?: (a: { key: string; label: string; count: number }, b: { key: string; label: string; count: number }) => number;
}

export interface RegroupBucket<T> {
  key: string;
  label: string;
  items: T[];
}

export function groupItemsForRegroup<T>(
  items: readonly T[],
  getItemId: (item: T) => string,
  def: RegroupGroupDef<T>,
  fallbackLabel = 'Other'
): RegroupBucket<T>[] {
  const seenIds = new Set<string>();
  const map = new Map<string, RegroupBucket<T>>();

  for (const item of items) {
    const id = getItemId(item);
    if (seenIds.has(id)) continue;
    seenIds.add(id);

    const rawKey = def.getKey(item);
    const key = typeof rawKey === 'string' && rawKey.trim() ? rawKey.trim() : '__other__';
    const existing = map.get(key);
    if (existing) {
      existing.items.push(item);
    } else {
      const label =
        key === '__other__'
          ? fallbackLabel
          : def.getGroupLabel
          ? def.getGroupLabel(key, item)
          : key;
      map.set(key, {
        key,
        label,
        items: [item],
      });
    }
  }

  const buckets = Array.from(map.values()).filter((b) => b.items.length > 0);
  if (def.sortGroups) {
    buckets.sort((a, b) =>
      def.sortGroups!(
        { key: a.key, label: a.label, count: a.items.length },
        { key: b.key, label: b.label, count: b.items.length }
      )
    );
  }
  return buckets;
}
