// DeepSeek Harness client bundle · 0.1.6
window.__ModuleLoader__.load({
  id: 'dsh-task-background',
  factory: (require) => {
    const module = { exports: {} };
    const exports = module.exports;
    const React = require('react');
    const ReactDOM = require('react-dom');
    let connection;
    const host = {
      call: async (method, args) => {
        if (!connection) throw new Error('rpc-unavailable');
        const response = await connection.rpc.call('/dsh-task-background', `taskBackground/${method}`, args);
        if (response?.ok === true) return response.value;
        throw new Error(response?.error?.message ?? 'rpc-failed');
      },
    };
    const h = React.createElement;
    const NS = 'taskBackground';
    const SECTION_ID = 'task-background';

    const zh = {
      nav: '任务背景图',
      eyebrow: '任务氛围',
      title: '为每个任务，留一片合适的风景',
      subtitle: '统一维护图片，在每次对话中独立选择与调整。图片仅保存在当前 DSH 环境中。',
      library: '图片库',
      imageCount: '张图片',
      upload: '上传图片',
      uploading: '正在上传…',
      dropTitle: '拖入图片，或点击浏览',
      dropDescription: '推荐 16:9，至少 1600 × 900 · PNG、JPEG、WebP 或 GIF · 单张不超过 8 MB · 最多 40 张',
      emptyTitle: '图片库还是空的',
      emptyDescription: '上传第一张图片，然后到对话输入框旁的图片按钮中使用。',
      usedBy: '个任务使用',
      notUsed: '尚未使用',
      delete: '删除',
      deleteTitle: '从图片库删除？',
      deleteDescription: '删除后，使用这张图片的任务会恢复默认背景。此操作无法撤销。',
      cancel: '取消',
      confirmDelete: '删除图片',
      pickerTitle: '当前任务背景',
      pickerDescription: '选择一张图片作为此任务的背景，不会影响其他对话。',
      restoreDefault: '恢复默认背景',
      blur: '背景模糊度',
      blurHint: '数值越高，背景越柔和。所有背景都会叠加一层当前主题色的可读性遮罩。',
      current: '使用中',
      noImages: '还没有可选图片',
      noImagesHint: '请先前往“设置 → 任务背景图”上传图片。',
      close: '关闭',
      loading: '正在加载图片库…',
      errorGeneric: '操作未完成，请重试。',
      'error.invalid-image': '图片格式无效、已损坏或超过大小限制。',
      'error.library-full': '图片库已达到 40 张上限，请先删除不需要的图片。',
      'error.unknown-image': '这张图片已不存在，请刷新后重试。',
      'error.invalid-session': '无法识别当前任务，请重新打开对话后重试。',
      'error.invalid-blur': '模糊度设置无效。',
      'error.storage-unavailable': '本地存储暂不可用。',
      footerTip: '使用方式：在任务输入框“工作区内修改”右侧点击图片按钮，选择并调整当前任务的背景。',
    };
    const en = {
      nav: 'Task background',
      eyebrow: 'Task atmosphere',
      title: 'A fitting backdrop for every task',
      subtitle: 'Maintain one image library, then choose and tune each conversation independently. Images stay in this DSH environment.',
      library: 'Image library',
      imageCount: 'images',
      upload: 'Upload images',
      uploading: 'Uploading…',
      dropTitle: 'Drop images here, or click to browse',
      dropDescription: 'Recommended: 16:9, at least 1600 × 900 · PNG, JPEG, WebP or GIF · Up to 8 MB each · 40 images maximum',
      emptyTitle: 'Your library is empty',
      emptyDescription: 'Upload your first image, then use the image button beside the conversation composer.',
      usedBy: 'tasks use this',
      notUsed: 'Not in use',
      delete: 'Delete',
      deleteTitle: 'Delete from library?',
      deleteDescription: 'Tasks using this image will return to the default background. This cannot be undone.',
      cancel: 'Cancel',
      confirmDelete: 'Delete image',
      pickerTitle: 'Background for this task',
      pickerDescription: 'Choose an image for this conversation only. Other tasks are not affected.',
      restoreDefault: 'Restore default background',
      blur: 'Background blur',
      blurHint: 'Higher values make the backdrop softer. A theme-colored wash keeps conversation content readable.',
      current: 'In use',
      noImages: 'No images available',
      noImagesHint: 'Go to “Settings → Task Background” to upload an image first.',
      close: 'Close',
      loading: 'Loading image library…',
      errorGeneric: 'The operation could not be completed. Please try again.',
      'error.invalid-image': 'The image format is invalid, damaged, or exceeds the size limit.',
      'error.library-full': 'The 40-image library limit has been reached. Delete an image first.',
      'error.unknown-image': 'This image no longer exists. Refresh and try again.',
      'error.invalid-session': 'The current task could not be identified. Reopen the conversation and try again.',
      'error.invalid-blur': 'The blur setting is invalid.',
      'error.storage-unavailable': 'Local storage is temporarily unavailable.',
      footerTip: 'To use: click the image button to the right of “Workspace changes” in the task composer, then choose and tune this task’s background.',
    };

    let translate = (key) => zh[key] ?? en[key] ?? key;
    let localeService = null;
    let snapshot = { status: 'idle', images: [], assignments: {}, limits: { maxBytes: 8388608, maxCount: 40 }, urls: new Map(), busy: 0, error: null };
    const listeners = new Set();
    const urlCache = new Map();
    const pendingUrls = new Map();
    let refreshPromise = null;
    let refreshGeneration = 0;
    const sessionMutations = new Map();

    function emit(patch) {
      snapshot = { ...snapshot, ...patch };
      for (const listener of [...listeners]) listener();
    }
    function subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    }
    function getSnapshot() { return snapshot; }
    function useStore() { return React.useSyncExternalStore(subscribe, getSnapshot, getSnapshot); }
    function useLocale() {
      if (localeService) React.useSyncExternalStore(
        callback => localeService.subscribe(callback),
        () => localeService.getSnapshot(),
        () => localeService.getSnapshot(),
      );
      return translate;
    }
    function errorMessage(error, t) {
      const code = error && typeof error.message === 'string' ? error.message : '';
      if (t(`error.${code}`) !== `error.${code}`) return t(`error.${code}`);
      return code ? `${t('errorGeneric')} ${code}` : t('errorGeneric');
    }
    async function refresh() {
      const generation = ++refreshGeneration;
      emit({ status: snapshot.images.length ? 'ready' : 'loading', error: null });
      refreshPromise = host.call('list').then((state) => {
        if (generation === refreshGeneration) emit({ ...state, status: 'ready', error: null });
      }).catch((error) => {
        if (generation === refreshGeneration) emit({ status: 'ready', error });
      }).finally(() => {
        if (generation === refreshGeneration) refreshPromise = null;
      });
      return refreshPromise;
    }
    async function ensureImage(id) {
      if (!id || urlCache.has(id)) return;
      if (pendingUrls.has(id)) return pendingUrls.get(id);
      const request = host.call('getImage', { id }).then(({ dataUrl }) => {
        if (urlCache.size >= 3 && !urlCache.has(id)) {
          const oldest = urlCache.keys().next().value;
          if (oldest) urlCache.delete(oldest);
        }
        urlCache.set(id, dataUrl);
        emit({ urls: new Map(urlCache) });
      }).catch((error) => emit({ error })).finally(() => pendingUrls.delete(id));
      pendingUrls.set(id, request);
      return request;
    }
    async function perform(operation) {
      emit({ busy: snapshot.busy + 1, error: null });
      let result;
      let failure = null;
      try {
        result = await operation();
      } catch (error) {
        failure = error;
      }
      await refresh();
      if (failure) {
        emit({ error: failure });
        emit({ busy: Math.max(0, snapshot.busy - 1) });
        return undefined;
      }
      emit({ busy: Math.max(0, snapshot.busy - 1) });
      return result;
    }
    function mutateSession(sessionId, operation) {
      const previous = sessionMutations.get(sessionId) ?? Promise.resolve();
      const next = previous.then(() => perform(operation));
      const tracked = next.finally(() => {
        if (sessionMutations.get(sessionId) === tracked) sessionMutations.delete(sessionId);
      });
      sessionMutations.set(sessionId, tracked);
      return next;
    }
    function assign(sessionId, imageId, blur) {
      return mutateSession(sessionId, () => host.call('assign', { sessionId, imageId, blur }));
    }
    function clear(sessionId) {
      return mutateSession(sessionId, () => host.call('clear', { sessionId }));
    }
    function remove(id) {
      return perform(() => host.call('remove', { id })).then((result) => {
        if (result) {
          urlCache.delete(id);
          emit({ urls: new Map(urlCache) });
        }
        return result;
      });
    }
    function arrayBufferToBase64(buffer) {
      const bytes = new Uint8Array(buffer);
      let binary = '';
      for (let offset = 0; offset < bytes.length; offset += 32768) {
        binary += String.fromCharCode(...bytes.subarray(offset, offset + 32768));
      }
      return btoa(binary);
    }
    async function createThumbnail(file) {
      if (typeof createImageBitmap !== 'function') return null;
      try {
        const bitmap = await createImageBitmap(file);
        const scale = Math.min(1, 480 / Math.max(bitmap.width, bitmap.height));
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(bitmap.width * scale));
        canvas.height = Math.max(1, Math.round(bitmap.height * scale));
        const context = canvas.getContext('2d');
        context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
        bitmap.close();
        return canvas.toDataURL('image/jpeg', 0.76);
      } catch {
        return null;
      }
    }
    async function uploadFiles(fileList) {
      const files = Array.from(fileList ?? []);
      if (!files.length) return;
      if (files.some((file) => !['image/png', 'image/jpeg', 'image/webp', 'image/gif'].includes(file.type) || file.size <= 0 || file.size > snapshot.limits.maxBytes)) {
        emit({ error: new Error('invalid-image') });
        return;
      }
      if (snapshot.images.length + files.length > snapshot.limits.maxCount) {
        emit({ error: new Error('library-full') });
        return;
      }
      return perform(async () => {
        for (const file of files) {
          const data = arrayBufferToBase64(await file.arrayBuffer());
          const thumbnail = await createThumbnail(file);
          await host.call('upload', { name: file.name, mediaType: file.type, data, thumbnail });
        }
      });
    }
    function useLibrary() {
      const state = useStore();
      React.useEffect(() => { void refresh(); }, []);
      return state;
    }

    function Icon({ name, size = 20, strokeWidth = 1.8 }) {
      const paths = {
        image: [h('rect', { key: 'a', x: 3, y: 3, width: 18, height: 18, rx: 4 }), h('circle', { key: 'b', cx: 8.5, cy: 8.5, r: 1.5 }), h('path', { key: 'c', d: 'm4 17 4.5-4.5a2 2 0 0 1 2.8 0L16 17m-1.5-1.5 1.6-1.6a2 2 0 0 1 2.8 0L21 16' })],
        upload: [h('path', { key: 'a', d: 'M12 16V4m-4 4 4-4 4 4M5 14v4a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-4' })],
        plus: [h('path', { key: 'a', d: 'M12 5v14M5 12h14' })],
        trash: [h('path', { key: 'a', d: 'M4 7h16m-10 4v6m4-6v6M9 7V4h6v3m-9 0 1 14h10l1-14' })],
        close: [h('path', { key: 'a', d: 'm6 6 12 12M18 6 6 18' })],
        check: [h('path', { key: 'a', d: 'm5 12 4 4L19 6' })],
        reset: [h('path', { key: 'a', d: 'M4 10a8 8 0 1 1 2 7m-2 3v-6h6' })],
      };
      return h('svg', { width: size, height: size, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': 'true' }, ...(paths[name] ?? paths.image));
    }

    function Modal({ title, description, onClose, children, wide = false }) {
      const t = useLocale();
      const id = React.useId();
      const titleId = `dtb-${id}-title`;
      const descriptionId = `dtb-${id}-description`;
      const panel = React.useRef(null);
      React.useEffect(() => {
        const previous = document.activeElement;
        const node = panel.current;
        const first = node?.querySelector('button, input, [tabindex="0"]');
        first?.focus();
        function onKeyDown(event) {
          if (event.key === 'Escape') { event.preventDefault(); onClose(); return; }
          if (event.key !== 'Tab' || !node) return;
          const items = [...node.querySelectorAll('button:not(:disabled), input:not(:disabled), [tabindex="0"]')];
          if (!items.length) return;
          const firstItem = items[0];
          const lastItem = items[items.length - 1];
          if (event.shiftKey && document.activeElement === firstItem) { event.preventDefault(); lastItem.focus(); }
          else if (!event.shiftKey && document.activeElement === lastItem) { event.preventDefault(); firstItem.focus(); }
        }
        document.addEventListener('keydown', onKeyDown);
        return () => { document.removeEventListener('keydown', onKeyDown); previous?.focus?.(); };
      }, [onClose]);
      return ReactDOM.createPortal(h('div', { className: 'dtb-modal-backdrop', onMouseDown: (event) => { if (event.target === event.currentTarget) onClose(); } },
        h('section', { ref: panel, className: `dtb-modal${wide ? ' dtb-modal-wide' : ''}`, role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': titleId, 'aria-describedby': description ? descriptionId : undefined },
          h('header', { className: 'dtb-modal-header' },
            h('div', null, h('h2', { id: titleId }, title), description ? h('p', { id: descriptionId }, description) : null),
            h('button', { type: 'button', className: 'dtb-icon-button', onClick: onClose, 'aria-label': t('close'), title: t('close') }, h(Icon, { name: 'close' }))),
          children)), document.body);
    }

    function ErrorNotice({ error }) {
      const t = useLocale();
      if (!error) return null;
      return h('div', { className: 'dtb-error', role: 'alert' }, errorMessage(error, t));
    }

    function useImageUrls(images) {
      React.useEffect(() => {
        for (const image of images) if (!image.thumbnail && !urlCache.has(image.id)) void ensureImage(image.id);
      }, [images]);
    }

    function SettingsSection() {
      const state = useLibrary();
      const t = useLocale();
      const input = React.useRef(null);
      const [dragging, setDragging] = React.useState(false);
      const [deleteTarget, setDeleteTarget] = React.useState(null);
      const closeDelete = React.useCallback(() => setDeleteTarget(null), []);
      useImageUrls(state.images);
      const usage = (id) => Object.values(state.assignments).filter((item) => item.imageId === id).length;
      const full = state.images.length >= state.limits.maxCount;
      const uploadDisabled = state.busy > 0 || full;
      const receive = (files) => { void uploadFiles(files); if (input.current) input.current.value = ''; };

      return h('div', { className: 'dtb-settings' },
        h('header', { className: 'dtb-hero' },
          h('div', { className: 'dtb-eyebrow' }, t('eyebrow')),
          h('h1', null, t('title')),
          h('p', null, t('subtitle'))),
        h('input', { ref: input, className: 'dtb-visually-hidden', type: 'file', accept: 'image/png,image/jpeg,image/webp,image/gif', multiple: true, disabled: uploadDisabled, onChange: (event) => receive(event.target.files) }),
        h('button', {
          type: 'button', className: `dtb-dropzone${dragging ? ' is-dragging' : ''}`, disabled: uploadDisabled,
          onClick: () => input.current?.click(),
          onDragEnter: (event) => { event.preventDefault(); if (!uploadDisabled) setDragging(true); },
          onDragOver: (event) => { event.preventDefault(); },
          onDragLeave: (event) => { event.preventDefault(); if (!event.relatedTarget || !event.currentTarget.contains(event.relatedTarget)) setDragging(false); },
          onDrop: (event) => { event.preventDefault(); setDragging(false); if (!uploadDisabled) receive(event.dataTransfer.files); },
        },
          h('span', { className: 'dtb-upload-icon' }, h(Icon, { name: 'upload', size: 25 })),
          h('span', { className: 'dtb-drop-copy' }, h('strong', null, state.busy ? t('uploading') : full ? t('error.library-full') : t('dropTitle')), h('small', null, t('dropDescription'))),
          h('span', { className: 'dtb-browse' }, h(Icon, { name: 'plus', size: 16 }), state.busy ? t('uploading') : t('upload'))),
        h(ErrorNotice, { error: state.error }),
        h('div', { className: 'dtb-library-heading' }, h('h2', null, t('library')), h('span', null, `${state.images.length} / ${state.limits.maxCount} ${t('imageCount')}`)),
        state.status === 'loading' ? h('div', { className: 'dtb-loading' }, t('loading')) :
          state.images.length === 0 ? h('div', { className: 'dtb-empty' }, h(Icon, { name: 'image', size: 30 }), h('h3', null, t('emptyTitle')), h('p', null, t('emptyDescription'))) :
            h('div', { className: 'dtb-library-grid' }, state.images.map((image) => {
              const count = usage(image.id);
              const url = image.thumbnail ?? state.urls.get(image.id);
              return h('article', { className: 'dtb-image-card', key: image.id },
                h('div', { className: 'dtb-image-preview' }, url ? h('img', { src: url, alt: image.name, loading: 'lazy' }) : h('div', { className: 'dtb-image-placeholder' }, h(Icon, { name: 'image' })), h('span', { className: 'dtb-format' }, image.mediaType.replace('image/', '').toUpperCase())),
                h('div', { className: 'dtb-image-info' },
                  h('div', { className: 'dtb-image-copy' }, h('h3', { title: image.name }, image.name), h('p', null, `${formatBytes(image.bytes)} · ${count ? `${count} ${t('usedBy')}` : t('notUsed')}`)),
                  h('button', { type: 'button', className: 'dtb-icon-button dtb-delete-button', onClick: () => setDeleteTarget(image), 'aria-label': `${t('delete')}: ${image.name}`, title: t('delete') }, h(Icon, { name: 'trash', size: 18 }))));
            })),
        h('aside', { className: 'dtb-tip' }, h('span', null, h(Icon, { name: 'image', size: 18 })), h('p', null, t('footerTip'))),
        deleteTarget ? h(Modal, { title: t('deleteTitle'), description: t('deleteDescription'), onClose: closeDelete },
          h(ErrorNotice, { error: state.error }),
          h('div', { className: 'dtb-delete-summary' }, h('img', { src: deleteTarget.thumbnail ?? state.urls.get(deleteTarget.id), alt: '' }), h('div', null, h('strong', null, deleteTarget.name), h('span', null, `${usage(deleteTarget.id)} ${t('usedBy')}`))),
          h('div', { className: 'dtb-modal-actions' }, h('button', { type: 'button', className: 'dtb-button', onClick: closeDelete }, t('cancel')), h('button', { type: 'button', className: 'dtb-button dtb-danger', disabled: state.busy > 0, onClick: async () => { const result = await remove(deleteTarget.id); if (result) closeDelete(); } }, t('confirmDelete')))) : null);
    }

    function PickerDialog({ sessionId, onClose }) {
      const state = useLibrary();
      const t = useLocale();
      const current = state.assignments[sessionId];
      const blurId = React.useId();
      const [blur, setBlur] = React.useState(current?.blur ?? 14);
      useImageUrls(state.images);
      React.useEffect(() => { setBlur(current?.blur ?? 14); }, [current?.imageId, current?.blur]);
      const commitBlur = () => {
        if (current && blur !== current.blur) void assign(sessionId, current.imageId, blur);
      };

      return h(Modal, { title: t('pickerTitle'), description: t('pickerDescription'), onClose, wide: true },
        h(ErrorNotice, { error: state.error }),
        state.status === 'loading' ? h('div', { className: 'dtb-loading' }, t('loading')) :
          state.images.length === 0 ? h('div', { className: 'dtb-empty dtb-picker-empty' }, h(Icon, { name: 'image', size: 28 }), h('h3', null, t('noImages')), h('p', null, t('noImagesHint'))) :
            h('div', { className: 'dtb-picker-grid' }, state.images.map((image) => {
              const selected = current?.imageId === image.id;
              const url = image.thumbnail ?? state.urls.get(image.id);
              return h('button', { type: 'button', key: image.id, className: `dtb-picker-card${selected ? ' is-selected' : ''}`, 'aria-pressed': selected, disabled: state.busy > 0, onClick: () => { void assign(sessionId, image.id, blur); } },
                h('span', { className: 'dtb-picker-preview' }, url ? h('img', { src: url, alt: '' }) : h(Icon, { name: 'image' }), selected ? h('span', { className: 'dtb-selected-badge' }, h(Icon, { name: 'check', size: 13 }), t('current')) : null),
                h('span', { className: 'dtb-picker-name' }, image.name));
            })),
        current ? h('div', { className: 'dtb-blur-control' },
          h('div', { className: 'dtb-blur-label' }, h('label', { htmlFor: blurId }, t('blur')), h('output', { htmlFor: blurId }, `${blur} px`)),
          h('input', { id: blurId, type: 'range', min: 0, max: 40, step: 1, value: blur, disabled: state.busy > 0, onChange: (event) => setBlur(Number(event.target.value)), onPointerUp: commitBlur, onKeyUp: commitBlur, onBlur: commitBlur }),
          h('p', null, t('blurHint')),
          h('button', { type: 'button', className: 'dtb-restore', disabled: state.busy > 0, onClick: () => { void clear(sessionId); } }, h(Icon, { name: 'reset', size: 16 }), t('restoreDefault'))) : null);
    }

    function PickerButton({ sessionId, useSessions }) {
      const t = useLocale();
      const state = useStore();
      const mainSessionId = useSessions(activeSessionId);
      const [open, setOpen] = React.useState(false);
      const close = React.useCallback(() => setOpen(false), []);
      if (sessionId !== mainSessionId) return null;
      return h(React.Fragment, null,
        h('button', { type: 'button', className: `dtb-picker-trigger${state.assignments[sessionId] ? ' has-background' : ''}`, onClick: () => setOpen(true), title: t('pickerTitle'), 'aria-label': t('pickerTitle'), 'aria-haspopup': 'dialog' }, h(Icon, { name: 'image', size: 18 })),
        open ? h(PickerDialog, { sessionId, onClose: close }) : null);
    }

    function activeSessionId(rows) {
      return Object.values(rows?.byId ?? {}).find((row) => (row.retainedBy?.mainView ?? 0) > 0)?.id ?? null;
    }
    function backgroundStyle(dataUrl, blur) {
      const bounded = Math.max(0, Math.min(40, Number.isFinite(blur) ? blur : 14));
      return { backgroundImage: `url(${dataUrl})`, backgroundSize: 'cover', backgroundPosition: 'center', filter: `blur(${bounded}px)` };
    }
    function formatBytes(bytes) {
      if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
      if (bytes < 1024) return `${bytes} B`;
      if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
      return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
    }
    function useReducedMotion() {
      const [reduced, setReduced] = React.useState(() => typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
      React.useEffect(() => {
        if (typeof window.matchMedia !== 'function') return undefined;
        const query = window.matchMedia('(prefers-reduced-motion: reduce)');
        const update = () => setReduced(query.matches);
        query.addEventListener?.('change', update);
        return () => query.removeEventListener?.('change', update);
      }, []);
      return reduced;
    }
    function BackgroundFrame({ children, useSessions }) {
      const state = useLibrary();
      const reducedMotion = useReducedMotion();
      const sessionId = useSessions(activeSessionId);
      const assignment = sessionId ? state.assignments[sessionId] : null;
      const image = assignment ? state.images.find((item) => item.id === assignment.imageId) : null;
      const staticGif = reducedMotion && image?.mediaType === 'image/gif' ? image.thumbnail : null;
      const dataUrl = assignment ? staticGif ?? state.urls.get(assignment.imageId) : null;
      React.useEffect(() => { if (assignment && !staticGif) void ensureImage(assignment.imageId); }, [assignment?.imageId, staticGif]);
      return h('div', { className: 'dtb-frame' },
        dataUrl ? h('div', { className: 'dtb-background', 'aria-hidden': 'true' }, h('div', { className: 'dtb-background-image', style: backgroundStyle(dataUrl, assignment.blur) }), h('div', { className: 'dtb-background-wash' })) : null,
        h('div', { className: 'dtb-frame-content' }, children));
    }
    function SettingsIcon({ size = 16 }) { return h(Icon, { name: 'image', size }); }

    const css = `
.dtb-frame{position:relative;display:flex;flex:1;min-height:0;flex-direction:column}
.dtb-frame-content{position:relative;display:flex;flex:1;min-height:0;flex-direction:column}
.dtb-background{position:absolute;inset:0;z-index:0;overflow:hidden;pointer-events:none;border-radius:inherit}
.dtb-background-image{position:absolute;inset:-28px;background-repeat:no-repeat;transform:scale(1.03);pointer-events:none}
.dtb-background-wash{position:absolute;inset:0;background:color-mix(in srgb,var(--dsw-alias-bg-base) 72%,transparent);pointer-events:none}
.dtb-picker-trigger{position:relative;display:inline-flex;align-items:center;justify-content:center;flex:0 0 auto;width:28px;height:28px;padding:0;border:0;border-radius:50%;corner-shape:round;background:transparent;color:var(--dsw-alias-label-secondary);cursor:pointer;transition:background-color .16s ease,color .16s ease,transform .16s ease}
.dtb-picker-trigger:hover{background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-primary)}
.dtb-picker-trigger:active{transform:scale(.94)}
.dtb-picker-trigger.has-background{color:var(--dsw-alias-brand-primary)}
.dtb-picker-trigger.has-background::after{content:'';position:absolute;top:3px;right:3px;width:5px;height:5px;border-radius:50%;background:var(--dsw-alias-brand-primary);box-shadow:0 0 0 1.5px var(--dsw-alias-bg-base);pointer-events:none}
.dtb-settings{box-sizing:border-box;width:100%;max-width:1120px;margin:0 auto;padding:36px 38px 56px;color:var(--dsw-alias-label-primary)}
.dtb-settings *{box-sizing:border-box}
.dtb-hero{max-width:720px;margin-bottom:28px}
.dtb-eyebrow{margin-bottom:10px;color:var(--dsw-alias-brand-primary);font-size:11px;font-weight:650;letter-spacing:.17em}
.dtb-hero h1{margin:0 0 10px;font-size:26px;font-weight:620;line-height:1.28;letter-spacing:-.025em}
.dtb-hero p{margin:0;color:var(--dsw-alias-label-secondary);font-size:13px;line-height:1.75}
.dtb-dropzone{display:flex;align-items:center;gap:16px;width:100%;min-height:104px;padding:20px 22px;border:1px dashed var(--dsw-alias-border-l2);border-radius:16px;background:color-mix(in srgb,var(--dsw-alias-bg-layer-1) 72%,transparent);color:var(--dsw-alias-label-primary);font:inherit;text-align:left;cursor:pointer;transition:border-color .18s ease,background-color .18s ease,transform .18s ease}
.dtb-dropzone:hover:not(:disabled),.dtb-dropzone.is-dragging{border-color:var(--dsw-alias-brand-primary);background:color-mix(in srgb,var(--dsw-alias-brand-primary) 6%,var(--dsw-alias-bg-layer-1))}
.dtb-dropzone.is-dragging{transform:scale(.995)}
.dtb-dropzone:disabled{cursor:not-allowed;opacity:.58}
.dtb-upload-icon{display:grid;place-items:center;flex:0 0 auto;width:48px;height:48px;border:1px solid var(--dsw-alias-border-l1);border-radius:13px;background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-brand-primary)}
.dtb-drop-copy{display:flex;flex:1;min-width:0;flex-direction:column;gap:6px}
.dtb-drop-copy strong{font-size:13px;font-weight:580}
.dtb-drop-copy small{color:var(--dsw-alias-label-secondary);font-size:11px;line-height:1.5}
.dtb-browse{display:inline-flex;align-items:center;gap:5px;flex:0 0 auto;padding:7px 11px;border:1px solid var(--dsw-alias-border-l1);border-radius:8px;background:var(--dsw-alias-bg-layer-2);font-size:12px;font-weight:540}
.dtb-library-heading{display:flex;align-items:center;justify-content:space-between;margin:28px 0 14px}
.dtb-library-heading h2{margin:0;font-size:14px;font-weight:620}
.dtb-library-heading>span{color:var(--dsw-alias-label-secondary);font-size:11px}
.dtb-library-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(210px,1fr));gap:16px}
.dtb-image-card{min-width:0;overflow:hidden;border:1px solid var(--dsw-alias-border-l1);border-radius:14px;background:var(--dsw-alias-bg-layer-1);transition:border-color .18s ease,transform .18s ease,box-shadow .18s ease}
.dtb-image-card:hover{border-color:var(--dsw-alias-border-l2);transform:translateY(-1px);box-shadow:0 8px 24px color-mix(in srgb,var(--dsw-alias-bg-base) 16%,transparent)}
.dtb-image-preview{position:relative;aspect-ratio:16/10;overflow:hidden;background:var(--dsw-alias-bg-layer-2)}
.dtb-image-preview img{display:block;width:100%;height:100%;object-fit:cover}
.dtb-image-placeholder{display:grid;place-items:center;width:100%;height:100%;color:var(--dsw-alias-label-secondary)}
.dtb-format{position:absolute;right:8px;bottom:8px;padding:3px 6px;border:1px solid color-mix(in srgb,var(--dsw-alias-border-l1) 60%,transparent);border-radius:5px;background:color-mix(in srgb,var(--dsw-alias-bg-overlay) 78%,transparent);color:var(--dsw-alias-label-primary);font-size:9px;font-weight:650;letter-spacing:.06em;backdrop-filter:blur(8px)}
.dtb-image-info{display:flex;align-items:center;gap:8px;padding:12px}
.dtb-image-copy{flex:1;min-width:0}
.dtb-image-copy h3{overflow:hidden;margin:0 0 5px;font-size:12px;font-weight:560;text-overflow:ellipsis;white-space:nowrap}
.dtb-image-copy p{margin:0;color:var(--dsw-alias-label-secondary);font-size:10px}
.dtb-icon-button{display:inline-grid;place-items:center;flex:0 0 auto;width:32px;height:32px;padding:0;border:0;border-radius:8px;background:transparent;color:var(--dsw-alias-label-secondary);cursor:pointer;transition:background-color .15s ease,color .15s ease}
.dtb-icon-button:hover{background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-primary)}
.dtb-delete-button:hover{background:color-mix(in srgb,var(--dsw-alias-state-error-primary) 10%,transparent);color:var(--dsw-alias-state-error-primary)}
.dtb-empty{display:flex;align-items:center;flex-direction:column;justify-content:center;min-height:190px;padding:30px;border:1px solid var(--dsw-alias-border-l1);border-radius:14px;background:color-mix(in srgb,var(--dsw-alias-bg-layer-1) 55%,transparent);color:var(--dsw-alias-label-secondary);text-align:center}
.dtb-empty h3{margin:14px 0 6px;color:var(--dsw-alias-label-primary);font-size:13px;font-weight:580}
.dtb-empty p{max-width:390px;margin:0;font-size:11px;line-height:1.65}
.dtb-loading{display:grid;place-items:center;min-height:160px;color:var(--dsw-alias-label-secondary);font-size:12px}
.dtb-tip{display:flex;align-items:flex-start;gap:10px;margin-top:22px;padding:13px 15px;border-radius:10px;background:var(--dsw-alias-bg-layer-1);color:var(--dsw-alias-label-secondary)}
.dtb-tip>span{flex:0 0 auto;margin-top:1px;color:var(--dsw-alias-brand-primary)}
.dtb-tip p{margin:0;font-size:11px;line-height:1.65}
.dtb-error{margin:14px 0;padding:11px 13px;border:1px solid color-mix(in srgb,var(--dsw-alias-state-error-primary) 32%,transparent);border-radius:9px;background:color-mix(in srgb,var(--dsw-alias-state-error-primary) 8%,transparent);color:var(--dsw-alias-state-error-primary);font-size:11px;line-height:1.55}
.dtb-modal-backdrop{position:fixed;inset:0;z-index:10000;display:grid;place-items:center;padding:24px;background:color-mix(in srgb,var(--dsw-alias-bg-overlay) 68%,transparent);backdrop-filter:blur(10px);animation:dtb-fade-in .16s ease-out}
.dtb-modal{box-sizing:border-box;width:min(430px,100%);max-height:min(760px,calc(100vh - 48px));overflow:auto;border:1px solid var(--dsw-alias-border-l1);border-radius:18px;background:var(--dsw-alias-bg-base);color:var(--dsw-alias-label-primary);box-shadow:0 24px 80px color-mix(in srgb,var(--dsw-alias-bg-overlay) 72%,transparent);animation:dtb-rise-in .2s ease-out}
.dtb-modal-wide{width:min(650px,100%)}
.dtb-modal-header{display:flex;align-items:flex-start;gap:20px;padding:22px 22px 16px}
.dtb-modal-header>div{flex:1;min-width:0}
.dtb-modal-header h2{margin:0 0 7px;font-size:17px;font-weight:620;letter-spacing:-.01em}
.dtb-modal-header p{margin:0;color:var(--dsw-alias-label-secondary);font-size:11px;line-height:1.6}
.dtb-picker-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px;padding:4px 22px 20px}
.dtb-picker-card{min-width:0;overflow:hidden;padding:0;border:1px solid var(--dsw-alias-border-l1);border-radius:11px;background:var(--dsw-alias-bg-layer-1);color:var(--dsw-alias-label-primary);font:inherit;text-align:left;cursor:pointer;transition:border-color .16s ease,transform .16s ease}
.dtb-picker-card:hover:not(:disabled){border-color:var(--dsw-alias-brand-primary);transform:translateY(-1px)}
.dtb-picker-card.is-selected{border-color:var(--dsw-alias-brand-primary);box-shadow:0 0 0 1px var(--dsw-alias-brand-primary)}
.dtb-picker-card:disabled{cursor:wait;opacity:.72}
.dtb-picker-preview{position:relative;display:grid;place-items:center;aspect-ratio:16/10;overflow:hidden;background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-secondary)}
.dtb-picker-preview img{width:100%;height:100%;object-fit:cover}
.dtb-picker-name{display:block;overflow:hidden;padding:9px 10px;font-size:10px;text-overflow:ellipsis;white-space:nowrap}
.dtb-selected-badge{position:absolute;top:7px;right:7px;display:inline-flex;align-items:center;gap:3px;padding:4px 6px;border-radius:6px;background:var(--dsw-alias-brand-primary);color:var(--dsw-alias-bg-base);font-size:9px;font-weight:600}
.dtb-blur-control{margin:0 22px 22px;padding:15px;border:1px solid var(--dsw-alias-border-l1);border-radius:12px;background:var(--dsw-alias-bg-layer-1)}
.dtb-blur-label{display:flex;align-items:center;justify-content:space-between;margin-bottom:12px;font-size:12px;font-weight:550}
.dtb-blur-label output{color:var(--dsw-alias-brand-primary);font-size:11px;font-variant-numeric:tabular-nums}
.dtb-blur-control input[type=range]{width:100%;accent-color:var(--dsw-alias-brand-primary);cursor:pointer}
.dtb-blur-control>p{margin:8px 0 14px;color:var(--dsw-alias-label-secondary);font-size:10px;line-height:1.6}
.dtb-restore{display:inline-flex;align-items:center;gap:6px;padding:0;border:0;background:transparent;color:var(--dsw-alias-label-secondary);font:inherit;font-size:11px;cursor:pointer}
.dtb-restore:hover{color:var(--dsw-alias-label-primary)}
.dtb-modal-actions{display:flex;justify-content:flex-end;gap:9px;padding:4px 22px 22px}
.dtb-button{padding:8px 14px;border:1px solid var(--dsw-alias-border-l1);border-radius:8px;background:var(--dsw-alias-bg-layer-1);color:var(--dsw-alias-label-primary);font:inherit;font-size:12px;cursor:pointer}
.dtb-button:hover:not(:disabled){background:var(--dsw-alias-bg-layer-2)}
.dtb-button:disabled{cursor:not-allowed;opacity:.55}
.dtb-danger{border-color:var(--dsw-alias-state-error-primary);background:var(--dsw-alias-state-error-primary);color:var(--dsw-alias-bg-base)}
.dtb-delete-summary{display:flex;align-items:center;gap:12px;margin:0 22px 20px;padding:12px;border-radius:10px;background:var(--dsw-alias-bg-layer-1)}
.dtb-delete-summary img{width:62px;height:46px;border-radius:7px;object-fit:cover}
.dtb-delete-summary>div{display:flex;min-width:0;flex-direction:column;gap:4px}
.dtb-delete-summary strong{overflow:hidden;font-size:12px;text-overflow:ellipsis;white-space:nowrap}
.dtb-delete-summary span{color:var(--dsw-alias-label-secondary);font-size:10px}
.dtb-visually-hidden{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0,0,0,0);white-space:nowrap;clip-path:inset(50%)}
.dtb-settings button:focus-visible,.dtb-modal button:focus-visible,.dtb-modal input:focus-visible,.dtb-picker-trigger:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:2px}
@keyframes dtb-fade-in{from{opacity:0}to{opacity:1}}
@keyframes dtb-rise-in{from{opacity:0;transform:translateY(8px) scale(.99)}to{opacity:1;transform:translateY(0) scale(1)}}
@media(max-width:640px){.dtb-settings{padding:26px 20px 40px}.dtb-hero h1{font-size:22px}.dtb-dropzone{align-items:flex-start;flex-wrap:wrap;padding:17px}.dtb-browse{margin-left:64px}.dtb-library-grid{grid-template-columns:repeat(auto-fill,minmax(160px,1fr))}.dtb-picker-grid{grid-template-columns:repeat(2,minmax(0,1fr))}.dtb-modal-backdrop{padding:12px}.dtb-modal{max-height:calc(100vh - 24px)}}
@media(prefers-reduced-motion:reduce){.dtb-modal-backdrop,.dtb-modal{animation:none}.dtb-image-card,.dtb-picker-card,.dtb-picker-trigger,.dtb-dropzone{transition:none}}
`;

    function apply(ctx) {
      connection = ctx.connection;
      localeService = ctx.locale;
      translate = ctx.locale.bind(NS);
      ctx.effect(() => ctx.locale.register(NS, { zh, en }), 'dsh-task-background: locales');
      ctx.effect(() => {
        const element = document.createElement('style');
        element.dataset.plugin = 'dsh-task-background';
        element.textContent = css;
        document.head.appendChild(element);
        return () => element.remove();
      }, 'dsh-task-background: styles');
      ctx.effect(() => ctx.slots.inject('conversation.hero.frame', () => ctx.slots.register({ name: 'conversation.hero.frame', id: 'task-background-frame', order: -20 }, BackgroundFrame)), 'dsh-task-background: background frame');
      ctx.effect(() => ctx.slots.inject('conversation.input.left', () => ctx.slots.register({ name: 'conversation.input.left', id: 'task-background-picker', order: 20, label: () => translate('pickerTitle') }, PickerButton)), 'dsh-task-background: composer button');
      ctx.effect(() => ctx.slots.inject('settings.section', () => ctx.slots.register({ name: 'settings.section', id: SECTION_ID, order: 45, label: () => translate('nav'), locale: NS }, SettingsSection)), 'dsh-task-background: settings section');
      ctx.effect(() => ctx.slots.inject('settings.section.icon', () => ctx.slots.register({ name: 'settings.section.icon', id: SECTION_ID, order: 45 }, SettingsIcon)), 'dsh-task-background: settings icon');
    }

    exports.name = 'dsh-task-background';
    exports.inject = ['slots', 'locale', 'connection'];
    exports.apply = apply;
    exports.__test = { activeSessionId, backgroundStyle, formatBytes, uploadFiles, assign, clear, getSnapshot };
    return module.exports;
  },
});
