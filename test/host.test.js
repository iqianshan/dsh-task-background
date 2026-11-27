import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, rmSync } from 'node:fs';
import { join, resolve } from 'node:path';

const TEST_HOME = resolve('.test-home');
after(() => rmSync(TEST_HOME, { recursive: true, force: true }));

const { apply, inject, __test } = await import('../lib/index.js');

function createHarness(options = {}) {
  if (!options.preserveShared) {
    Reflect.deleteProperty(globalThis, Symbol.for('dsh-task-background.storage'));
    rmSync(TEST_HOME, { recursive: true, force: true });
  }
  process.env.DSH_HOME = TEST_HOME;
  const channels = new Map();
  const effects = [];
  const records = new Map([['images', new Map()], ['assignments', new Map()]]);
  for (const [table, values] of Object.entries(options.currentRecords ?? {})) {
    for (const [key, value] of Object.entries(values)) records.get(table).set(key, value);
  }
  const legacyRecords = new Map([['images', new Map()], ['assignments', new Map()]]);
  for (const [table, values] of Object.entries(options.legacyRecords ?? {})) {
    for (const [key, value] of Object.entries(values)) legacyRecords.get(table).set(key, value);
  }
  const validationCalls = [];
  const stats = { backendReads: 0, opens: 0, closes: 0, loads: 0, puts: 0, legacyAttempts: 0 };
  const makeUnit = (tables, legacy = false) => ({
    async loadAll() {
      if (!legacy) stats.loads += 1;
      return {
        tables: Object.fromEntries([...tables].map(([table, rows]) => [table, Object.fromEntries(rows)])),
        global: undefined,
      };
    },
    async putRecord(table, key, value) {
      stats.puts += 1;
      if (options.delayFirstPut && stats.puts === 1) {
        options.onPutStart?.();
        await options.delayFirstPut;
      }
      tables.get(table).set(key, structuredClone(value));
    },
    async deleteRecord(table, key) {
      tables.get(table).delete(key);
    },
    async deleteRecords(table, keys) {
      for (const key of keys) tables.get(table).delete(key);
    },
    async close() { if (!legacy) stats.closes += 1; },
  });
  const unit = makeUnit(records);
  const legacyUnit = makeUnit(legacyRecords, true);
  const ctx = {
    connection: { requestRejection: () => undefined },
    webServer: { register: (route) => {
      channels.set(route.path, route.handler);
      return () => channels.delete(route.path);
    } },
    storage: { backend: { get: (name) => {
      assert.equal(name, 'json');
      stats.backendReads += 1;
      if (options.failFirstBackend && stats.backendReads === 1) throw new Error('backend-not-found');
      return { kv: { open: async (descriptor) => {
        if (descriptor.name === 'task_background') {
          stats.legacyAttempts += 1;
          if (options.failLegacyOpenOnce && stats.legacyAttempts === 1) throw new Error("unit 'task_background' is already open");
        }
        if (descriptor.name === 'task_background' && !options.legacyRecords) throw new Error('ENOENT');
        stats.opens += 1;
        assert.match(descriptor.name, /^[a-z][a-z0-9_]*$/);
        assert.deepEqual(descriptor.tables, ['images', 'assignments']);
        assert.equal(descriptor.layout, 'per-record');
        return descriptor.name === 'task_background' ? legacyUnit : unit;
      } } };
    } } },
    attachments: {
      validateImage: async (input) => {
        validationCalls.push(input);
        if (options.rejectImages || input.data[0] === 0) throw new Error('invalid image');
      },
    },
    effect: (fn) => {
      const dispose = fn();
      effects.push(dispose);
      return dispose;
    },
  };
  apply(ctx);
  const callRaw = async (method, args) => {
    const handler = channels.get('/dsh-task-background');
    assert.ok(handler, 'static RPC route is not registered');
    const endpoint = `taskBackground/${method}`;
    const req = {
      method: 'POST',
      url: `/dsh-task-background/${endpoint}`,
      headers: { 'content-type': 'application/json' },
      async *[Symbol.asyncIterator]() {
        yield Buffer.from(JSON.stringify({ type: 'client-request', rpcId: 'test-rpc', method: endpoint, payload: args }));
      },
    };
    const res = {
      status: 200,
      body: '',
      writeHead(status) { this.status = status; },
      end(body = '') { this.body = body; },
    };
    await handler(req, res);
    assert.equal(res.status, 200);
    return JSON.parse(res.body).result;
  };
  const call = async (method, args) => {
    const result = await callRaw(method, args);
    assert.equal(result.ok, true, result.error?.message);
    return result.value;
  };
  return { call, callRaw, channels, records, validationCalls, effects, stats };
}

const png = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]).toString('base64');
const upload = (name = 'forest.png') => ({ name, mediaType: 'image/png', data: png });

test('declares only the host services it uses and registers a static RPC channel', () => {
  assert.deepEqual(inject, ['connection', 'webServer', 'storage', 'storage.backend.json', 'attachments']);
  const { channels } = createHarness();
  assert.deepEqual([...channels.keys()], ['/dsh-task-background']);
});

test('opens storage lazily and retries after the backend becomes available', async () => {
  const { call, callRaw, stats } = createHarness({ failFirstBackend: true });
  assert.equal(stats.opens, 0);
  const failed = await callRaw('list');
  assert.equal(failed.ok, false);
  assert.equal(stats.opens, 0);
  const state = await call('list');
  assert.deepEqual(state.images, []);
  assert.equal(stats.opens, 1);
});

test('closes an opened unit during effect cleanup and rejects later operations', async () => {
  const { call, callRaw, effects, stats } = createHarness();
  await call('list');
  assert.equal(stats.opens, 1);
  assert.ok(effects.length > 0);
  await effects[0]();
  assert.equal(stats.closes, 1);
  const result = await callRaw('list');
  assert.equal(result.ok, false);
  assert.equal(result.error.message, 'storage-unavailable');
  assert.equal(stats.opens, 1);
});

test('loads the persisted library once and applies mutations to the cached state', async () => {
  const { call, stats } = createHarness();
  const image = await call('upload', upload());
  await call('list');
  await call('getImage', { id: image.id });
  await call('assign', { sessionId: 'session-a', imageId: image.id });
  await call('clear', { sessionId: 'session-a' });
  await call('remove', { id: image.id });
  assert.equal(stats.loads, 1);
});

test('shares one storage handle across overlapping plugin generations', async () => {
  const first = createHarness();
  await first.call('list');
  const second = createHarness({ preserveShared: true });
  await second.call('list');
  assert.equal(first.stats.opens, 1);
  assert.equal(second.stats.opens, 0);
  await first.effects[0]();
  assert.equal(first.stats.closes, 0);
  await second.call('list');
  await second.effects[0]();
  assert.equal(first.stats.closes, 1);
  const afterDispose = await second.callRaw('list');
  assert.equal(afterDispose.ok, false);
});

test('waits for an in-flight write before closing the last shared handle', async () => {
  let releaseWrite;
  const delayFirstPut = new Promise((resolve) => { releaseWrite = resolve; });
  let notifyPutStart;
  const putStarted = new Promise((resolve) => { notifyPutStart = resolve; });
  const { call, effects, stats } = createHarness({ delayFirstPut, onPutStart: notifyPutStart });
  const uploading = call('upload', upload());
  await putStarted;
  const closing = effects[0]();
  await new Promise((resolve) => setTimeout(resolve, 0));
  assert.equal(stats.closes, 0);
  releaseWrite();
  await Promise.all([uploading, closing]);
  assert.equal(stats.closes, 1);
});

test('migrates legacy base64 records into metadata and per-image files', async () => {
  const legacyImage = { id: 'img_legacy', name: 'legacy.png', mediaType: 'image/png', bytes: 8, data: png, thumbnail: null, createdAt: '2026-01-01' };
  const assignment = { sessionId: 'legacy-session', imageId: 'img_legacy', blur: 9, updatedAt: '2026-01-01' };
  const currentImage = { ...legacyImage, id: 'img_current', name: 'current.png' };
  const { call, records } = createHarness({
    currentRecords: { images: { img_current: currentImage } },
    legacyRecords: {
      images: { img_legacy: legacyImage },
      assignments: { legacyKey: assignment },
    },
  });
  const state = await call('list');
  assert.equal(state.images.length, 2);
  assert.ok(state.images.some((image) => image.id === 'img_current'));
  assert.equal(records.get('images').get('img_current').data, undefined);
  assert.ok(state.images.some((image) => image.id === 'img_legacy'));
  assert.equal(state.images[0].data, undefined);
  assert.equal(state.assignments['legacy-session'].blur, 9);
  assert.equal(records.get('images').get('img_legacy').data, undefined);
  const result = await call('getImage', { id: 'img_legacy' });
  assert.equal(result.dataUrl, `data:image/png;base64,${png}`);
});

test('keeps the new library usable while a busy legacy unit retries migration', async () => {
  const legacyImage = { id: 'img_legacy', name: 'legacy.png', mediaType: 'image/png', bytes: 8, data: png, thumbnail: null, createdAt: '2026-01-01' };
  const { call } = createHarness({
    failLegacyOpenOnce: true,
    legacyRecords: { images: { img_legacy: legacyImage } },
  });
  const deferred = await call('list');
  assert.equal(deferred.migrationPending, true);
  assert.deepEqual(deferred.images, []);
  const migrated = await call('list');
  assert.equal(migrated.migrationPending, false);
  assert.equal(migrated.images[0].id, 'img_legacy');
});

test('upload validates binary data, stores it privately, and list omits base64', async () => {
  const { call, records, validationCalls } = createHarness();
  const image = await call('upload', upload());
  assert.match(image.id, /^img_[a-z0-9_]+$/);
  assert.equal(image.name, 'forest.png');
  assert.equal(image.mediaType, 'image/png');
  assert.equal(image.bytes, 8);
  assert.equal(image.data, undefined);
  assert.equal(validationCalls.length, 1);
  assert.ok(validationCalls[0].data instanceof Uint8Array);
  assert.deepEqual([...validationCalls[0].data], [137, 80, 78, 71, 13, 10, 26, 10]);
  assert.equal(records.get('images').get(image.id).data, undefined);
  const stored = readFileSync(join(TEST_HOME, 'storages', 'task_background_images', `${image.id}.png`));
  assert.deepEqual([...stored], [137, 80, 78, 71, 13, 10, 26, 10]);

  const state = await call('list');
  assert.equal(state.images.length, 1);
  assert.equal(state.images[0].data, undefined);
  assert.equal(state.limits.maxCount, 40);
  assert.equal(state.limits.maxBytes, 8 * 1024 * 1024);
  const result = await call('getImage', { id: image.id });
  assert.equal(result.dataUrl, `data:image/png;base64,${png}`);
});

test('rejects malformed or invalid images without creating a record', async () => {
  const { call, records } = createHarness();
  await assert.rejects(call('upload', { ...upload(), data: 'not base64!' }), /invalid-image/);
  await assert.rejects(call('upload', { ...upload(), mediaType: 'image/svg+xml' }), /invalid-image/);
  await assert.rejects(call('upload', { ...upload(), data: Buffer.from([0, 1, 2]).toString('base64') }), /invalid-image/);
  assert.equal(records.get('images').size, 0);
});

test('enforces the image library capacity', async () => {
  const { call } = createHarness();
  for (let index = 0; index < 40; index += 1) await call('upload', upload(`image-${index}.png`));
  await assert.rejects(call('upload', upload('one-too-many.png')), /library-full/);
});

test('assigns independent backgrounds per session and clamps blur safely', async () => {
  const { call } = createHarness();
  const first = await call('upload', upload('first.png'));
  const second = await call('upload', upload('second.png'));
  const a = await call('assign', { sessionId: 'session/a:一', imageId: first.id });
  const b = await call('assign', { sessionId: 'session-b', imageId: second.id, blur: 999 });
  assert.equal(a.blur, 14);
  assert.equal(b.blur, 40);
  const state = await call('list');
  assert.equal(state.assignments['session/a:一'].imageId, first.id);
  assert.equal(state.assignments['session-b'].imageId, second.id);
  assert.equal(state.assignments['session-b'].blur, 40);

  await call('clear', { sessionId: 'session/a:一' });
  const cleared = await call('list');
  assert.equal(cleared.assignments['session/a:一'], undefined);
  assert.equal(cleared.assignments['session-b'].imageId, second.id);
});

test('rejects unknown images and invalid assignment inputs', async () => {
  const { call } = createHarness();
  const image = await call('upload', upload());
  await assert.rejects(call('assign', { sessionId: 'session-a', imageId: 'missing' }), /unknown-image/);
  await assert.rejects(call('assign', { sessionId: '', imageId: 'missing' }), /invalid-session/);
  await assert.rejects(call('assign', { sessionId: null, imageId: image.id }), /invalid-session/);
  await assert.rejects(call('assign', { sessionId: 'session-a', imageId: image.id, blur: Number.NaN }), /invalid-blur/);
  await assert.rejects(call('clear', { sessionId: '' }), /invalid-session/);
});

test('removing a library image also removes every assignment that references it', async () => {
  const { call, records } = createHarness();
  const image = await call('upload', upload());
  await call('assign', { sessionId: 'a', imageId: image.id });
  await call('assign', { sessionId: 'b', imageId: image.id, blur: 8 });
  const removed = await call('remove', { id: image.id });
  assert.equal(removed.removed, true);
  assert.equal(removed.clearedSessions, 2);
  assert.equal(records.get('images').size, 0);
  assert.equal(records.get('assignments').size, 0);
  await assert.rejects(call('getImage', { id: image.id }), /unknown-image/);
});

test('session storage keys are path-safe and deterministic', () => {
  const key = __test.encodeSessionKey('session/a:一');
  assert.match(key, /^[a-zA-Z0-9_-]+$/);
  assert.equal(key, __test.encodeSessionKey('session/a:一'));
  assert.notEqual(key, __test.encodeSessionKey('session/a:二'));
});
