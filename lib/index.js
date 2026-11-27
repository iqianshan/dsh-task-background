import { mkdir, readFile, rename, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { dshHomePath } from '@deepseek-ai/dsh-home-paths';

export const name = 'dsh-task-background';
export const inject = ['connection', 'webServer', 'storage', 'storage.backend.json', 'attachments'];

const MAX_BYTES = 8 * 1024 * 1024;
const MAX_COUNT = 40;
const DEFAULT_BLUR = 14;
const MEDIA_TYPES = new Set(['image/png', 'image/jpeg', 'image/webp', 'image/gif']);

function fail(code) {
  return new Error(code);
}
function isAlreadyOpen(error) {
  const code = typeof error?.code === 'string' ? error.code : '';
  const message = error instanceof Error ? error.message : String(error);
  return code === 'already-open' || /already[ -]open/i.test(message);
}

function decodeBase64(value) {
  if (typeof value !== 'string' || value.length > Math.ceil(MAX_BYTES / 3) * 4 + 8) throw fail('invalid-image');
  const source = value.replace(/[\r\n\t ]/g, '');
  if (!source.length || source.length % 4 !== 0 || !/^[A-Za-z0-9+/]*={0,2}$/.test(source)) throw fail('invalid-image');
  const padding = source.endsWith('==') ? 2 : source.endsWith('=') ? 1 : 0;
  const size = source.length / 4 * 3 - padding;
  if (size <= 0 || size > MAX_BYTES) throw fail('invalid-image');
  const output = new Uint8Array(size);
  let cursor = 0;
  for (let index = 0; index < source.length; index += 4) {
    const a = source.charCodeAt(index);
    const b = source.charCodeAt(index + 1);
    const c = source.charCodeAt(index + 2);
    const d = source.charCodeAt(index + 3);
    const decode = (code) => {
      if (code >= 65 && code <= 90) return code - 65;
      if (code >= 97 && code <= 122) return code - 71;
      if (code >= 48 && code <= 57) return code + 4;
      if (code === 43) return 62;
      if (code === 47) return 63;
      return 0;
    };
    const bits = (decode(a) << 18) | (decode(b) << 12) | (decode(c) << 6) | decode(d);
    if (cursor < size) output[cursor++] = (bits >>> 16) & 255;
    if (cursor < size) output[cursor++] = (bits >>> 8) & 255;
    if (cursor < size) output[cursor++] = bits & 255;
  }
  return output;
}

function encodeSessionKey(sessionId) {
  if (typeof sessionId !== 'string' || !sessionId) throw fail('invalid-session');
  const bytes = new TextEncoder().encode(sessionId);
  if (!bytes.length || bytes.length > 128) throw fail('invalid-session');
  let result = '';
  for (let index = 0; index < bytes.length; index += 3) {
    const a = bytes[index];
    const b = index + 1 < bytes.length ? bytes[index + 1] : 0;
    const c = index + 2 < bytes.length ? bytes[index + 2] : 0;
    const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
    result += chars[a >> 2];
    result += chars[((a & 3) << 4) | (b >> 4)];
    if (index + 1 < bytes.length) result += chars[((b & 15) << 2) | (c >> 6)];
    if (index + 2 < bytes.length) result += chars[c & 63];
  }
  return `s${result}`;
}

function metadata(record) {
  return {
    id: record.id,
    name: record.name,
    mediaType: record.mediaType,
    bytes: record.bytes,
    createdAt: record.createdAt,
    thumbnail: record.thumbnail ?? null,
  };
}

function validId(value) {
  return typeof value === 'string' && /^img_[a-z0-9_]+$/.test(value);
}

const EXTENSIONS = { 'image/png': '.png', 'image/jpeg': '.jpg', 'image/webp': '.webp', 'image/gif': '.gif' };
function imagePath(id, mediaType) {
  if (!validId(id) || !EXTENSIONS[mediaType]) throw fail('unknown-image');
  return dshHomePath('storages', 'task_background_images', `${id}${EXTENSIONS[mediaType]}`);
}
async function writeImageFile(id, mediaType, data) {
  const path = imagePath(id, mediaType);
  await mkdir(join(path, '..'), { recursive: true, mode: 0o700 });
  const temporary = `${path}.${process.pid}.${Math.random().toString(36).slice(2)}.tmp`;
  try {
    await writeFile(temporary, data, { mode: 0o600 });
    await rename(temporary, path);
  } finally {
    await rm(temporary, { force: true }).catch(() => {});
  }
  return path;
}
async function migrateEmbeddedImages(unit, snapshot) {
  for (const [id, record] of Object.entries(snapshot.tables.images ?? {})) {
    if (!record.data) continue;
    const data = decodeBase64(record.data);
    await writeImageFile(id, record.mediaType, data);
    const { data: _legacyBytes, ...metadataRecord } = record;
    await unit.putRecord('images', id, metadataRecord);
  }
}
async function migrateLegacy(backend, unit) {
  let legacy;
  try {
    legacy = await backend.kv.open({
      name: 'task_background',
      version: 1,
      tables: ['images', 'assignments'],
      hasGlobal: false,
      layout: 'per-record',
    });
  } catch (error) {
    const code = typeof error?.code === 'string' ? error.code : '';
    const message = error instanceof Error ? error.message : String(error);
    if (code === 'ENOENT' || code === 'not-found' || /^ENOENT\b/i.test(message) || message === 'not-found') return;
    throw error;
  }
  try {
    const [oldSnapshot, currentSnapshot] = await Promise.all([legacy.loadAll(), unit.loadAll()]);
    const currentImages = currentSnapshot.tables.images ?? {};
    for (const [id, record] of Object.entries(oldSnapshot.tables.images ?? {})) {
      if (currentImages[id] || !record.data) continue;
      const data = decodeBase64(record.data);
      await writeImageFile(id, record.mediaType, data);
      const { data: _legacyBytes, ...metadataRecord } = record;
      await unit.putRecord('images', id, metadataRecord);
    }
    const currentAssignments = currentSnapshot.tables.assignments ?? {};
    for (const [key, assignment] of Object.entries(oldSnapshot.tables.assignments ?? {})) {
      if (!currentAssignments[key]) await unit.putRecord('assignments', key, assignment);
    }
  } finally {
    await legacy.close();
  }
}

export function apply(ctx) {
  const storageKey = Symbol.for('dsh-task-background.storage');
  const shared = globalThis[storageKey] ??= {
    unitPromise: null,
    migrationPromise: null,
    migrationPending: false,
    backend: null,
    closePromise: null,
    owners: 0,
    queue: Promise.resolve(),
    cachedState: null,
  };
  shared.owners += 1;
  let disposed = false;
  const getUnit = async () => {
    if (disposed) throw fail('storage-unavailable');
    if (shared.closePromise) await shared.closePromise;
    if (disposed) throw fail('storage-unavailable');
    if (!shared.unitPromise) {
      shared.unitPromise = (async () => {
        const backend = await ctx.storage.backend.get('json');
        if (!backend.kv) throw fail('storage-unavailable');
        shared.backend = backend;
        return backend.kv.open({
          name: 'task_background_store',
          version: 1,
          tables: ['images', 'assignments'],
          hasGlobal: false,
          layout: 'per-record',
        });
      })();
      shared.unitPromise.catch(() => {
        shared.unitPromise = null;
        shared.migrationPromise = null;
        shared.cachedState = null;
      });
    }
    const unit = await shared.unitPromise;
    const retryingMigration = shared.migrationPending;
    shared.migrationPromise ??= migrateLegacy(shared.backend, unit);
    try {
      await shared.migrationPromise;
      if (retryingMigration) shared.cachedState = null;
      shared.migrationPending = false;
    } catch (error) {
      shared.migrationPromise = null;
      if (isAlreadyOpen(error)) {
        shared.migrationPending = true;
        return unit;
      }
      shared.migrationPending = false;
      await unit.close();
      throw error;
    }
    return unit;
  };
  ctx.effect(() => async () => {
    disposed = true;
    shared.owners = Math.max(0, shared.owners - 1);
    if (shared.owners > 0) return;
    const pendingQueue = shared.queue;
    const pendingUnit = shared.unitPromise;
    shared.unitPromise = null;
    shared.migrationPromise = null;
    shared.closePromise = (async () => {
      try {
        await pendingQueue;
        if (pendingUnit) {
          const unit = await pendingUnit;
          await unit.close();
        }
      } catch {} finally {
        shared.cachedState = null;
        shared.backend = null;
        shared.migrationPending = false;
      }
    })();
    await shared.closePromise;
    shared.closePromise = null;
  }, 'dsh-task-background: close storage');
  const serialize = (operation) => {
    const result = shared.queue.then(operation, operation);
    shared.queue = result.then(() => undefined, () => undefined);
    return result;
  };
  const readState = async (unit) => {
    if (shared.cachedState) return shared.cachedState;
    const snapshot = await unit.loadAll();
    await migrateEmbeddedImages(unit, snapshot);
    shared.cachedState = {
      images: { ...(snapshot.tables.images ?? {}) },
      assignments: { ...(snapshot.tables.assignments ?? {}) },
    };
    return shared.cachedState;
  };
  const publicState = (state) => ({
    images: Object.values(state.images).sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt))).map(metadata),
    assignments: Object.fromEntries(Object.values(state.assignments).map((assignment) => [assignment.sessionId, {
      imageId: assignment.imageId,
      blur: assignment.blur,
      updatedAt: assignment.updatedAt,
    }])),
    limits: { maxBytes: MAX_BYTES, maxCount: MAX_COUNT },
    migrationPending: shared.migrationPending,
  });
  const handlers = new Map();
  const handle = (method, operation) => handlers.set(`taskBackground/${method}`, operation);

  handle('list', () => serialize(async () => publicState(await readState(await getUnit()))));

  handle('getImage', ({ id } = {}) => serialize(async () => {
    if (!validId(id)) throw fail('unknown-image');
    const state = await readState(await getUnit());
    const image = state.images[id];
    if (!image) throw fail('unknown-image');
    try {
      const bytes = await readFile(imagePath(id, image.mediaType));
      return { dataUrl: `data:${image.mediaType};base64,${bytes.toString('base64')}` };
    } catch {
      throw fail('unknown-image');
    }
  }));

  handle('upload', (input = {}) => serialize(async () => {
    const mediaType = input.mediaType;
    if (!MEDIA_TYPES.has(mediaType) || typeof input.name !== 'string') throw fail('invalid-image');
    const data = decodeBase64(input.data);
    try {
      await ctx.attachments.validateImage({ data, mediaType, name: input.name });
    } catch {
      throw fail('invalid-image');
    }
    const unit = await getUnit();
    const state = await readState(unit);
    if (Object.keys(state.images).length >= MAX_COUNT) throw fail('library-full');
    const id = `img_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
    const record = {
      id,
      name: input.name.trim().slice(0, 120) || 'Untitled image',
      mediaType,
      bytes: data.byteLength,
      thumbnail: typeof input.thumbnail === 'string' && input.thumbnail.length <= 400000 && /^data:image\/(jpeg|png);base64,[A-Za-z0-9+/=]+$/.test(input.thumbnail) ? input.thumbnail : null,
      createdAt: new Date().toISOString(),
    };
    await writeImageFile(id, mediaType, data);
    try {
      await unit.putRecord('images', id, record);
    } catch (error) {
      await rm(imagePath(id, mediaType), { force: true }).catch(() => {});
      throw error;
    }
    state.images[id] = record;
    return metadata(record);
  }));

  handle('assign', ({ sessionId, imageId, blur } = {}) => serialize(async () => {
    const key = encodeSessionKey(sessionId);
    if (!validId(imageId)) throw fail('unknown-image');
    if (blur !== undefined && (typeof blur !== 'number' || !Number.isFinite(blur))) throw fail('invalid-blur');
    const unit = await getUnit();
    const state = await readState(unit);
    if (!state.images[imageId]) throw fail('unknown-image');
    const assignment = {
      sessionId,
      imageId,
      blur: Math.max(0, Math.min(40, Math.round(blur ?? DEFAULT_BLUR))),
      updatedAt: new Date().toISOString(),
    };
    await unit.putRecord('assignments', key, assignment);
    state.assignments[key] = assignment;
    return assignment;
  }));

  handle('clear', ({ sessionId } = {}) => serialize(async () => {
    const key = encodeSessionKey(sessionId);
    const unit = await getUnit();
    const state = await readState(unit);
    const existed = Boolean(state.assignments[key]);
    if (existed) {
      await unit.deleteRecord('assignments', key);
      delete state.assignments[key];
    }
    return { cleared: existed };
  }));

  handle('remove', ({ id } = {}) => serialize(async () => {
    if (!validId(id)) throw fail('unknown-image');
    const unit = await getUnit();
    const state = await readState(unit);
    if (!state.images[id]) throw fail('unknown-image');
    const image = state.images[id];
    const removedAssignments = Object.entries(state.assignments).filter(([, assignment]) => assignment.imageId === id);
    const keys = removedAssignments.map(([key]) => key);
    const path = imagePath(id, image.mediaType);
    const deleting = `${path}.deleting`;
    await rename(path, deleting);
    try {
      if (keys.length) await unit.deleteRecords('assignments', keys);
      await unit.deleteRecord('images', id);
    } catch (error) {
      try {
        for (const [key, assignment] of removedAssignments) await unit.putRecord('assignments', key, assignment);
        await rename(deleting, path);
      } catch {
        shared.cachedState = null;
      }
      throw error;
    }
    await rm(deleting, { force: true }).catch(() => {});
    for (const key of keys) delete state.assignments[key];
    delete state.images[id];
    return { removed: true, clearedSessions: keys.length };
  }));

  const dispatch = async (endpoint, payload) => {
    const operation = handlers.get(endpoint);
    if (!operation) return {
      ok: false,
      error: { code: 'dsh-task-background/not-found', message: `Unknown method: ${endpoint}`, details: {} },
    };
    try {
      return { ok: true, value: await operation(payload) };
    } catch (error) {
      return {
        ok: false,
        error: {
          code: 'dsh-task-background/operation',
          message: error instanceof Error ? error.message : String(error),
          details: {},
        },
      };
    }
  };
  ctx.effect(() => ctx.webServer.register({
    kind: 'prefix',
    path: '/dsh-task-background',
    handler: async (req, res) => {
      const rejection = ctx.connection.requestRejection(req);
      if (rejection !== undefined) {
        res.writeHead(rejection);
        res.end(rejection === 401 ? 'unauthorized' : 'forbidden');
        return;
      }
      if (req.method !== 'POST') {
        res.writeHead(405, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: 'expected POST' }));
        return;
      }
      const pathname = new URL(req.url ?? '/', 'http://dsh.internal').pathname;
      const prefix = '/dsh-task-background/';
      const endpoint = pathname.startsWith(prefix) ? pathname.slice(prefix.length) : '';
      if (!endpoint) {
        res.writeHead(404);
        res.end();
        return;
      }
      const declaredLength = Number(req.headers['content-length'] ?? '');
      if (Number.isFinite(declaredLength) && declaredLength > 12 * 1024 * 1024) {
        res.writeHead(413, { connection: 'close' });
        res.end();
        return;
      }
      const chunks = [];
      let received = 0;
      for await (const chunk of req) {
        received += chunk.byteLength;
        if (received > 12 * 1024 * 1024) {
          res.writeHead(413, { connection: 'close' });
          res.end();
          req.destroy();
          return;
        }
        chunks.push(chunk);
      }
      let envelope;
      try {
        envelope = JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}');
      } catch {
        res.writeHead(400, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: 'body is not JSON' }));
        return;
      }
      if (envelope?.type !== 'client-request' || typeof envelope.rpcId !== 'string' || envelope.method !== endpoint) {
        res.writeHead(400, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: 'invalid client-request envelope' }));
        return;
      }
      const result = await dispatch(endpoint, envelope.payload);
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ type: 'server-response', rpcId: envelope.rpcId, result }));
    },
  }), 'dsh-task-background: authenticated RPC route');

}

export const __test = { decodeBase64, encodeSessionKey };
