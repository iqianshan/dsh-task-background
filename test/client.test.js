import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';

async function loadClient({ hostCall } = {}) {
  const source = await readFile(new URL('../lib/client.js', import.meta.url), 'utf8');
  let definition;
  const registrations = [];
  const effects = [];
  const dictionaries = [];
  const React = {
    createElement: (type, props, ...children) => ({ type, props, children }),
    useState: (initial) => [initial, () => {}],
    useEffect: () => {},
    useRef: (value) => ({ current: value }),
    useId: () => 'test-id',
    useMemo: (fn) => fn(),
    useCallback: (fn) => fn,
    useSyncExternalStore: (_subscribe, getSnapshot) => getSnapshot(),
  };
  const sandbox = {
    window: { __ModuleLoader__: { load: (value) => { definition = value; } } },
    document: {
      body: {},
      head: { appendChild: () => {} },
      createElement: () => ({ dataset: {}, textContent: '', remove: () => {} }),
    },
    host: { call: hostCall ?? (async () => ({ images: [], assignments: {}, limits: { maxBytes: 8388608, maxCount: 40 } })) },
    btoa: (value) => Buffer.from(value, 'binary').toString('base64'),
    console,
    URL,
    setTimeout,
    clearTimeout,
  };
  vm.runInNewContext(source, sandbox);
  const exports = definition.factory((id) => {
    if (id === 'react') return React;
    if (id === 'react-dom') return { createPortal: (children) => children };
    throw new Error(`Unexpected module: ${id}`);
  });
  const ctx = {
    connection: { rpc: { call: async (_channel, method, args) => {
      const value = await sandbox.host.call(method.split('/').pop(), args);
      return { ok: true, value };
    } } },
    slots: {
      inject: (_key, callback) => callback(),
      register: (declaration, component) => {
        registrations.push({ declaration, component });
        return () => {};
      },
    },
    locale: {
      register: (namespace, dicts) => { dictionaries.push({ namespace, dicts }); return () => {}; },
      bind: () => (key) => key,
      subscribe: () => () => {},
      getSnapshot: () => ({ active: 'zh-CN', revision: 0 }),
    },
    effect: (callback) => { const dispose = callback(); effects.push(dispose); return dispose; },
  };
  exports.apply(ctx);
  await new Promise((resolve) => setTimeout(resolve, 0));
  return { exports, registrations, dictionaries, effects, source };
}

test('client registers additive slots without replacing built-in UI', async () => {
  const { exports, registrations, dictionaries, source } = await loadClient();
  assert.deepEqual(Array.from(exports.inject), ['slots', 'locale', 'connection']);
  const slots = registrations.map(({ declaration }) => declaration.name).sort();
  assert.deepEqual(slots, ['conversation.hero.frame', 'conversation.input.left', 'settings.section', 'settings.section.icon']);
  assert.ok(registrations.every(({ declaration }) => declaration.id.startsWith('task-background')));
  assert.equal(dictionaries.length, 1);
  assert.equal(dictionaries[0].dicts.zh.nav, '任务背景图');
  assert.equal(dictionaries[0].dicts.en.nav, 'Task background');
  assert.match(source, /callback => localeService\.subscribe\(callback\)/);
  assert.match(source, /pointer-events:\s*none/);
  assert.doesNotMatch(source, /main\.conversation|conversation\.input\.permission/);
});

test('active session selection follows the retained main view', async () => {
  const { exports } = await loadClient();
  const rows = {
    hero: { id: 'hero', retainedBy: {} },
    active: { id: 'active', retainedBy: { mainView: 1 } },
    other: { id: 'other', retainedBy: { mainView: 0 } },
  };
  assert.equal(exports.__test.activeSessionId({ ids: Object.keys(rows), byId: rows, phase: 'ready', projectionsBySession: {} }), 'active');
  assert.equal(exports.__test.activeSessionId({ byId: {} }), null);
});

test('background style applies cover sizing and bounded blur', async () => {
  const { exports } = await loadClient();
  const style = exports.__test.backgroundStyle('data:image/png;base64,AAAA', 16);
  assert.equal(style.backgroundImage, 'url(data:image/png;base64,AAAA)');
  assert.equal(style.filter, 'blur(16px)');
  assert.equal(style.backgroundSize, 'cover');
  assert.equal(exports.__test.backgroundStyle('x', -5).filter, 'blur(0px)');
  assert.equal(exports.__test.backgroundStyle('x', 500).filter, 'blur(40px)');
});

test('formats image byte sizes for library cards', async () => {
  const { exports } = await loadClient();
  assert.equal(exports.__test.formatBytes(0), '0 B');
  assert.equal(exports.__test.formatBytes(1536), '1.5 KB');
  assert.equal(exports.__test.formatBytes(8 * 1024 * 1024), '8.0 MB');
});

test('refreshes the library after a partially successful batch upload', async () => {
  const stored = [];
  const { exports } = await loadClient({ hostCall: async (method, args) => {
    if (method === 'upload') {
      if (args.name === 'bad.png') throw new Error('invalid-image');
      const image = { id: `img_${stored.length}`, name: args.name, mediaType: args.mediaType, bytes: 3, createdAt: '2026-01-01' };
      stored.push(image);
      return image;
    }
    if (method === 'list') return { images: stored, assignments: {}, limits: { maxBytes: 8388608, maxCount: 40 } };
    throw new Error(`unexpected ${method}`);
  } });
  const file = (name) => ({ name, type: 'image/png', size: 3, arrayBuffer: async () => Uint8Array.from([1, 2, 3]).buffer });
  await exports.__test.uploadFiles([file('good.png'), file('bad.png')]);
  assert.equal(exports.__test.getSnapshot().images.length, 1);
  assert.equal(exports.__test.getSnapshot().images[0].name, 'good.png');
});

test('serializes assignment and clear operations for one session', async () => {
  const hostState = { assignments: {} };
  const calls = [];
  let releaseAssign;
  const gate = new Promise((resolve) => { releaseAssign = resolve; });
  const { exports } = await loadClient({ hostCall: async (method, args) => {
    if (method === 'assign') {
      calls.push('assign');
      await gate;
      hostState.assignments[args.sessionId] = { imageId: args.imageId, blur: args.blur };
      return hostState.assignments[args.sessionId];
    }
    if (method === 'clear') {
      calls.push('clear');
      delete hostState.assignments[args.sessionId];
      return { cleared: true };
    }
    if (method === 'list') return { images: [], assignments: hostState.assignments, limits: { maxBytes: 8388608, maxCount: 40 } };
    throw new Error(`unexpected ${method}`);
  } });
  const assigning = exports.__test.assign('session-a', 'img_a', 12);
  const clearing = exports.__test.clear('session-a');
  await new Promise((resolve) => setTimeout(resolve, 0));
  assert.deepEqual(calls, ['assign']);
  releaseAssign();
  await Promise.all([assigning, clearing]);
  assert.deepEqual(calls, ['assign', 'clear']);
  assert.equal(exports.__test.getSnapshot().assignments['session-a'], undefined);
});

test('shows recommended image dimensions and keeps the active badge inside the icon', async () => {
  const { source } = await loadClient();
  assert.match(source, /16:9/);
  assert.match(source, /1600/);
  assert.match(source, /top:3px/);
  assert.doesNotMatch(source, /bottom:1px/);
});

test('package is prebuilt, publishable, and includes bilingual metadata and icon', async () => {
  const manifest = JSON.parse(await readFile(new URL('../package.json', import.meta.url), 'utf8'));
  assert.equal(manifest.name, 'dsh-task-background');
  assert.equal(manifest.author, '谦山');
  assert.equal(manifest.type, 'module');
  assert.equal(manifest.exports['.'], './lib/index.js');
  assert.equal(manifest.exports['./client'], './lib/client.js');
  assert.equal(manifest.dsh.client.platform, 'web');
  assert.equal(manifest.dsh.client.immediately, true);
  assert.ok(manifest.dsh.client.inject.includes('@deepseek-ai/dsh-client-ui-settings-general'));
  assert.ok(!manifest.dsh.client.inject.includes('@deepseek-ai/dsh-client-ui-settings-shell'));
  assert.ok(manifest.files.includes('lib'));
  assert.ok(manifest.files.includes('assets'));
  assert.ok(manifest.files.includes('locale'));
  assert.ok(!manifest.scripts?.postinstall);
  const [readme, readmeEn, icon, zh, en] = await Promise.all([
    readFile(new URL('../README.md', import.meta.url), 'utf8'),
    readFile(new URL('../README.en.md', import.meta.url), 'utf8'),
    readFile(new URL('../assets/icon.svg', import.meta.url), 'utf8'),
    readFile(new URL('../locale/zh.json', import.meta.url), 'utf8'),
    readFile(new URL('../locale/en.json', import.meta.url), 'utf8'),
  ]);
  assert.match(readme, /任务背景图/);
  assert.match(readmeEn, /Task Background/);
  assert.match(icon, /<svg/);
  assert.deepEqual(Object.keys(JSON.parse(zh)).sort(), Object.keys(JSON.parse(en)).sort());
});
