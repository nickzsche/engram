import { describe, expect, test } from 'bun:test';
import { parseBackup, backupSummary } from '@/lib/backup';

const space = { id: 's', name: 'Work', icon: 'folder', color: '#fff', order: 0, createdAt: 1, updatedAt: 1 };
const page = { id: 'p', spaceId: 's', parentId: null, title: 'Note', content: JSON.stringify({ type: 'doc', content: [] }), order: 0, isFavorite: false, isTrashed: false, tagIds: [], createdAt: 1, updatedAt: 1, lastEditedAt: 1 };
const valid = { version: 1, exportedAt: 1, spaces: [space], pages: [page], tags: [], templates: [], settings: [], blocks: [] };

describe('backup import validation', () => {
  test('round-trips a real version 1 backup', () => {
    const parsed = parseBackup(JSON.stringify(valid));
    expect(parsed.pages).toEqual([page]);
    expect(backupSummary(parsed)).toContain('1 notes');
  });

  test('accepts an older backup without blocks', () => {
    expect(parseBackup(JSON.stringify({ ...valid, blocks: undefined })).blocks).toBeUndefined();
  });

  test('rejects malformed and duplicate records before writes', () => {
    for (const value of [null, {}, { ...valid, version: 2 }, { ...valid, pages: null },
      { ...valid, pages: [{ ...page, content: 'not JSON' }] },
      { ...valid, pages: [{ ...page, content: '{"type":"paragraph"}' }] },
      { ...valid, pages: [{ ...page, isFavorite: 'false' }] },
      { ...valid, pages: [page, page] }, { ...valid, spaces: [null] },
      { ...valid, tags: {} }, { ...valid, settings: [{ id: 'x', key: 'x', updatedAt: 1 }] },
      { ...valid, blocks: [null] }]) {
      expect(() => parseBackup(JSON.stringify(value))).toThrow();
    }
  });
});
