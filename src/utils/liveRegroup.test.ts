import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { groupItemsForRegroup } from './liveRegroup.ts';

interface SampleItem {
  id: string;
  title: string;
  category: string;
  year: string;
}

const ITEMS: SampleItem[] = [
  { id: 'p1', title: 'Alpha ERP', category: 'erp', year: '2026' },
  { id: 'p2', title: 'Beta Web', category: 'web', year: '2025' },
  { id: 'p3', title: 'Gamma ERP', category: 'erp', year: '2026' },
  { id: 'p1', title: 'Duplicate Alpha', category: 'web', year: '2024' },
  { id: 'p4', title: 'Delta Misc', category: '   ', year: '2025' },
];

describe('groupItemsForRegroup', () => {
  it('groups items without mutating originals and deduplicates by ID', () => {
    const buckets = groupItemsForRegroup(
      ITEMS,
      (x) => x.id,
      {
        id: 'category',
        label: 'Category',
        getKey: (x) => x.category,
        getGroupLabel: (k) => (k === 'erp' ? 'ERP Systems' : 'Web Platforms'),
      },
      'Uncategorized'
    );

    assert.equal(buckets.length, 3);
    const erp = buckets.find((b) => b.key === 'erp');
    const web = buckets.find((b) => b.key === 'web');
    const other = buckets.find((b) => b.key === '__other__');

    assert.equal(erp?.label, 'ERP Systems');
    assert.deepEqual(erp?.items.map((x) => x.id), ['p1', 'p3']);
    assert.deepEqual(web?.items.map((x) => x.id), ['p2']);
    assert.equal(other?.label, 'Uncategorized');
    assert.deepEqual(other?.items.map((x) => x.id), ['p4']);
    // Confirm original reference preserved
    assert.equal(erp?.items[0], ITEMS[0]);
  });

  it('supports custom group sorting and returns empty array for empty input', () => {
    const sorted = groupItemsForRegroup(
      ITEMS,
      (x) => x.id,
      {
        id: 'year',
        label: 'Year',
        getKey: (x) => x.year,
        sortGroups: (a, b) => b.key.localeCompare(a.key),
      }
    );
    assert.deepEqual(sorted.map((b) => b.key), ['2026', '2025']);

    const empty = groupItemsForRegroup([], (x: SampleItem) => x.id, {
      id: 'year',
      label: 'Year',
      getKey: (x) => x.year,
    });
    assert.deepEqual(empty, []);
  });
});
