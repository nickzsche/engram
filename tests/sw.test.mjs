import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import vm from 'node:vm';

const source = readFileSync(new URL('../public/sw.js', import.meta.url), 'utf8');

test('activation only removes obsolete Engram caches', async () => {
  const removed = [];
  const handlers = {};
  vm.runInNewContext(source, {
    self: { clients: { claim() {} }, addEventListener(type, handler) { handlers[type] = handler; } },
    caches: {
      keys: async () => ['engram-v0-static', 'engram-v1-static', 'other-app-static'],
      delete: async (key) => removed.push(key),
    },
  });
  let cleanup;
  handlers.activate({ waitUntil(promise) { cleanup = promise; } });
  await cleanup;
  assert.deepEqual(removed, ['engram-v0-static']);
});
