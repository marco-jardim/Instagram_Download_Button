// ==UserScript==
// @name                Instagram Download Button
// @name:zh-TW          Instagram 下載器
// @name:zh-CN          Instagram 下载器
// @name:ja             Instagram ダウンローダー
// @name:ko             Instagram 다운로더
// @name:es             Descargador de Instagram
// @name:pt             Baixador do Instagram
// @name:pt-BR          Baixador do Instagram
// @name:fr             Téléchargeur Instagram
// @name:hi             इंस्टाग्राम डाउनलोडर
// @name:ru             Загрузчик Instagram
// @namespace           https://github.com/marco-jardim/Instagram_Download_Button
// @version             2.0.1
// @compatible          chrome
// @description         Add download, open, download-all and copy-link buttons to posts, reels, stories, highlights and profile pictures on Instagram
// @description:zh-TW   在Instagram頁面加入下載按鈕與開啟按鈕，透過這些按鈕可以下載或開啟大頭貼與貼文、限時動態、Highlight中的照片或影片
// @description:zh-CN   在Instagram页面加入下载按钮与开启按钮，透过这些按钮可以下载或开启大头贴与贴文、限时动态、Highlight中的照片或影片
// @description:ja      メディアをダウンロードまたは開くためのボタンを追加します
// @description:ko      미디어를 다운로드하거나 여는 버튼을 추가합니다
// @description:es      Agregue botones para descargar o abrir medios
// @description:pt      Adiciona botões para baixar ou abrir mídias
// @description:pt-BR   Adiciona botões para baixar ou abrir mídias
// @description:fr      Ajoutez des boutons pour télécharger ou ouvrir des médias
// @description:hi      मीडिया को डाउनलोड या खोलने के लिए बटन जोड़ें।
// @description:ru      Добавьте кнопки для загрузки или открытия медиа
// @author              ZhiYu (original), marco-jardim (fork)
// @homepageURL         https://github.com/marco-jardim/Instagram_Download_Button
// @supportURL          https://github.com/marco-jardim/Instagram_Download_Button/issues
// @match               https://www.instagram.com/*
// @icon                https://www.google.com/s2/favicons?sz=64&domain=instagram.com
// @run-at              document-start
// @grant               GM_download
// @grant               GM_getValue
// @grant               GM_setValue
// @grant               GM_registerMenuCommand
// @grant               GM_setClipboard
// @grant               unsafeWindow
// @connect             cdninstagram.com
// @connect             fbcdn.net
// @license             MIT
// @downloadURL https://raw.githubusercontent.com/marco-jardim/Instagram_Download_Button/master/instagram-dl.user.js
// @updateURL https://raw.githubusercontent.com/marco-jardim/Instagram_Download_Button/master/instagram-dl.user.js
// ==/UserScript==

(function () {
    'use strict';

    // the page's own window: needed to hook its network calls (the userscript sandbox has a wrapper)
    const PAGE = typeof unsafeWindow !== 'undefined' ? unsafeWindow : window;
    // in Violentmonkey's content mode the page's network calls cannot be hooked (no stealth, no live capture)
    const PAGE_MODE = !(typeof GM_info !== 'undefined' && GM_info.injectInto === 'content');
    const LOG = '[IDB]';

    // ==================
    // =    Settings    =
    // ==================
    // File name placeholders: %id% (poster), %datetime% (upload time), %medianame% (original file name),
    // %postId% (post code), %mediaIndex% (index in a carousel or story), %type% (video|image).
    // A "/" creates folders only when Violentmonkey's download mode is set to "browser API"; otherwise it becomes "_".
    // Datetime placeholders: %y% %m% %d% %H% %M% %S%
    const DEFAULT_SETTINGS = {
        filenameTemplate: '%id%-%datetime%-%medianame%',
        datetimeTemplate: '%y%%m%%d%_%H%%M%%S%',
        replaceJpegWithJpg: false,
        hoverPrefetch: true,
        saveCaption: false,
        showCopyButton: true,
        showAllButton: true,
        downloadDelayMs: 400,
        stealthStories: true,
        debug: false,
    };
    let settings = loadSettings();

    function loadSettings() {
        let stored = {};
        try {
            stored = typeof GM_getValue === 'function'
                ? GM_getValue('settings', {})
                : JSON.parse(localStorage.getItem('idb-settings') || '{}');
        } catch (e) {
            console.warn(LOG, 'cannot read settings, using defaults', e);
        }
        return { ...DEFAULT_SETTINGS, ...stored };
    }

    function saveSettings(next) {
        settings = { ...DEFAULT_SETTINGS, ...next };
        if (typeof GM_setValue === 'function') GM_setValue('settings', settings);
        else localStorage.setItem('idb-settings', JSON.stringify(settings));
    }

    function debug(...args) {
        if (settings.debug) console.debug(LOG, ...args);
    }

    // ==================
    // =      i18n      =
    // ==================
    const STRINGS = {
        en: {
            open: 'Open in new tab', download: 'Download', all: 'Download all', copy: 'Copy media link',
            stories: 'Download stories without viewing', gate: 'Download all without viewing',
            hdPic: 'Download profile picture (HD)', copied: 'Link copied', notFound: 'Media not found',
            downloading: 'Downloading {done}/{total}…', done: '{n} file(s) downloaded',
            partial: '{ok} downloaded, {fail} failed',
            noReel: 'Story list unavailable. Open the story link directly (reload the page) and try again.',
            noIndex: 'Carousel position not detected; using the first item',
            settings: 'Instagram Download Button — settings', save: 'Save', cancel: 'Cancel',
            fFilename: 'File name template', fFilenameHelp: '%id% %datetime% %medianame% %postId% %mediaIndex% %type% — "/" makes folders only with Violentmonkey download mode "browser API"',
            fDatetime: 'Date/time template', fDatetimeHelp: '%y% %m% %d% %H% %M% %S%',
            fCaption: 'Also save the caption as .txt', fCopy: 'Show the copy-link button',
            fAll: 'Show the download-all button', fHover: 'Resolve the link on hover (enables middle-click)',
            fJpg: 'Use .jpg instead of .jpeg', fDelay: 'Delay between downloads (ms)', fDebug: 'Debug log in the console',
            fStealth: 'Stealth mode: watch stories without marking them as seen',
            stealthOn: 'Stealth on: stories are not marked as seen (click to turn off)',
            stealthOff: 'Stealth off: stories are marked as seen (click to turn on)',
            stealthBlocked: 'Stealth mode: this view was not sent to Instagram',
            stealthUnavailable: 'Stealth mode needs the script injected into the page (Violentmonkey: inject into page); views are being sent',
            gateHint: 'Stealth on: you can press View story without being seen',
        },
        pt: {
            open: 'Abrir em nova aba', download: 'Baixar', all: 'Baixar todos', copy: 'Copiar link da mídia',
            stories: 'Baixar stories sem visualizar', gate: 'Baixar todos sem visualizar',
            hdPic: 'Baixar foto de perfil (HD)', copied: 'Link copiado', notFound: 'Mídia não encontrada',
            downloading: 'Baixando {done}/{total}…', done: '{n} arquivo(s) baixado(s)',
            partial: '{ok} baixado(s), {fail} falha(s)',
            noReel: 'Lista de stories indisponível. Abra o link do story diretamente (recarregue a página) e tente de novo.',
            noIndex: 'Posição do carrossel não detectada; usando o primeiro item',
            settings: 'Baixador do Instagram — configurações', save: 'Salvar', cancel: 'Cancelar',
            fFilename: 'Modelo do nome do arquivo', fFilenameHelp: '%id% %datetime% %medianame% %postId% %mediaIndex% %type% — "/" cria pastas só com o modo de download "browser API" do Violentmonkey',
            fDatetime: 'Modelo de data/hora', fDatetimeHelp: '%y% %m% %d% %H% %M% %S%',
            fCaption: 'Salvar também a legenda em .txt', fCopy: 'Mostrar o botão de copiar link',
            fAll: 'Mostrar o botão de baixar todos', fHover: 'Buscar o link ao passar o mouse (permite clique do meio)',
            fJpg: 'Usar .jpg em vez de .jpeg', fDelay: 'Intervalo entre downloads (ms)', fDebug: 'Log de depuração no console',
            fStealth: 'Modo stealth: ver stories sem marcar como visto',
            stealthOn: 'Stealth ligado: stories não são marcados como vistos (clique para desligar)',
            stealthOff: 'Stealth desligado: stories são marcados como vistos (clique para ligar)',
            stealthBlocked: 'Modo stealth: esta visualização não foi enviada ao Instagram',
            stealthUnavailable: 'O modo stealth precisa do script injetado na página (Violentmonkey: injetar na página); as visualizações estão sendo enviadas',
            gateHint: 'Stealth ligado: pode clicar em Ver story sem ser visto',
        },
    };
    const LANG = (navigator.language || 'en').toLowerCase().startsWith('pt') ? 'pt' : 'en';
    function t(key, vars = {}) {
        let text = STRINGS[LANG][key] || STRINGS.en[key] || key;
        for (const [k, v] of Object.entries(vars)) text = text.replace(`{${k}}`, v);
        return text;
    }

    // aria-labels are localized; the svg shapes below are the fallback when a label changes
    const LABELS = {
        save: ['Salvar', 'Save', 'Guardar', 'Remover', 'Remove', 'Eliminar'],
        pausePlay: ['Pausar', 'Pause', 'Reproduzir', 'Play', 'Reproducir'],
        next: ['Avançar', 'Next', 'Siguiente'],
        prev: ['Voltar', 'Go back', 'Back', 'Atrás', 'Volver'],
        gate: ['Ver story', 'View story', 'Ver historia', 'Ver história', 'Ver stories', 'View stories'],
    };
    const SAVE_SHAPES = 'polygon[points="20 21 12 13.44 4 21 4 3 20 3 20 21"], path[d^="M20 22a.999.999 0 0 1-.687-.273L12 14.815"]';
    const PAUSE_PLAY_SHAPES = 'path[d^="M15 1c-3.3 0-6 1.3-6 3v40"], path[d^="M5.888 22.5a3.46 3.46 0 0 1-1.721-.46"]';
    const RESERVED_PATHS = new Set(['explore', 'reels', 'reel', 'p', 'tv', 'stories', 'direct', 'accounts', 'about', 'legal', 'developer']);

    // ==================
    // =     Caches     =
    // ==================
    // CDN links expire after a few hours, so every cache has a TTL and a size cap
    class TtlCache {
        constructor(max, ttlMs) {
            this.max = max;
            this.ttl = ttlMs;
            this.map = new Map();
        }
        get(key) {
            const entry = this.map.get(key);
            if (!entry) return undefined;
            if (Date.now() - entry.t > this.ttl) {
                this.map.delete(key);
                return undefined;
            }
            return entry.v;
        }
        set(key, value) {
            this.map.delete(key);
            this.map.set(key, { v: value, t: Date.now() });
            if (this.map.size > this.max) this.map.delete(this.map.keys().next().value);
        }
    }
    const TTL = 50 * 60 * 1000;
    const mediaStore = new TtlCache(3000, TTL); // media pk -> item (from the page's own responses, SSR data or the info api)
    const reelStore = new TtlCache(300, TTL); // "user:<name>" | "highlight:<id>" | reel id -> ordered media pks
    const ownerStore = new TtlCache(3000, TTL); // media pk -> username of the reel it came from (highlight items have no user)
    const userIdCache = new TtlCache(200, 24 * 60 * 60 * 1000);
    const inflight = new Map(); // media id -> pending info request

    // ==================
    // =  Data capture  =
    // ==================
    function mediaPk(item) {
        return String(item.pk != null ? item.pk : String(item.id).split('_')[0]);
    }

    function isMediaItem(o) {
        return o && typeof o === 'object' && (o.pk != null || o.id != null) && (o.image_versions2 || o.video_versions);
    }

    function ingest(root) {
        const stack = [root];
        let visited = 0;
        while (stack.length && visited++ < 300000) {
            const o = stack.pop();
            if (!o || typeof o !== 'object') continue;
            if (Array.isArray(o)) {
                for (const x of o) if (x && typeof x === 'object') stack.push(x);
                continue;
            }
            if (isMediaItem(o)) mediaStore.set(mediaPk(o), o);
            if (Array.isArray(o.items) && o.items.length > 0 && o.items.every(isMediaItem)) {
                const pks = o.items.map(mediaPk);
                if (o.id != null) reelStore.set(String(o.id), pks);
                const username = o.user && o.user.username;
                if (username && !String(o.id).startsWith('highlight:')) reelStore.set('user:' + username, pks);
                if (username) pks.forEach(pk => ownerStore.set(pk, username));
            }
            for (const key in o) {
                const v = o[key];
                if (v && typeof v === 'object') stack.push(v);
            }
        }
    }

    function ingestText(text) {
        if (!text || text.indexOf('image_versions2') === -1) return;
        // some endpoints send several JSON documents separated by newlines, sometimes behind "for (;;);"
        for (const chunk of text.replace(/^for \(;;\);/, '').split(/\n(?=\{)/)) {
            try {
                ingest(JSON.parse(chunk));
            } catch (e) {
                debug('skipped a non-JSON response chunk', e.message);
            }
        }
    }

    function ingestPageScripts() {
        for (const script of document.querySelectorAll('script[type="application/json"]')) {
            if (script.textContent.indexOf('image_versions2') !== -1) ingestText(script.textContent);
        }
    }

    // ==================
    // =    Stealth     =
    // ==================
    // The web app marks each story item as seen with one GraphQL mutation (PolarisStoriesV3SeenMutation);
    // the older REST endpoint is covered too. Holding these requests back keeps the stories unseen while
    // the viewer itself works as usual.
    const SEEN_URL = /\/api\/v1\/stories\/reel\/seen|\/api\/v2\/media\/seen/;
    const SEEN_NAME = /fb_api_req_friendly_name=[^&]*Stor(?:y|ies)[^&]*Seen/i;
    let blockedSeen = 0;

    function bodyText(body) {
        if (typeof body === 'string') return body;
        if (body instanceof PAGE.URLSearchParams) return body.toString();
        if (body instanceof PAGE.FormData) {
            const name = body.get('fb_api_req_friendly_name');
            return name ? `fb_api_req_friendly_name=${name}` : '';
        }
        return '';
    }

    function isSeenRequest(url, body) {
        if (!settings.stealthStories) return false;
        return SEEN_URL.test(url || '') || SEEN_NAME.test(bodyText(body));
    }

    function onSeenBlocked() {
        blockedSeen++;
        debug(`stealth: held back seen request #${blockedSeen}`);
        if (blockedSeen === 1) showToast(t('stealthBlocked'), 'ok', 4000);
    }

    function installNetworkHooks() {
        const watched = url => /graphql|\/api\/v1\//.test(url || '');
        try {
            const proto = PAGE.XMLHttpRequest.prototype;
            const open = proto.open;
            const send = proto.send;
            proto.open = function (method, url) {
                this.__idbUrl = String(url);
                return open.apply(this, arguments);
            };
            proto.send = function (body) {
                if (isSeenRequest(this.__idbUrl, body)) {
                    // never sent: aborting would surface an error the app may retry
                    onSeenBlocked();
                    return undefined;
                }
                if (watched(this.__idbUrl)) {
                    this.addEventListener('load', function () {
                        if (this.responseType === '' || this.responseType === 'text') ingestText(this.responseText);
                    });
                }
                return send.apply(this, arguments);
            };
            const pageFetch = PAGE.fetch;
            PAGE.fetch = function (input, init) {
                const url = typeof input === 'string' ? input : (input && input.url) || '';
                if (isSeenRequest(url, init && init.body)) {
                    onSeenBlocked();
                    return new PAGE.Promise(() => {});
                }
                const promise = pageFetch.apply(this, arguments);
                if (watched(url)) {
                    promise.then(resp => resp.clone().text()).then(ingestText)
                        .catch(e => debug('could not read a fetch response', e.message));
                }
                return promise;
            };
        } catch (e) {
            console.warn(LOG, 'network hooks unavailable; stories opened inside the app may need a reload', e);
        }
    }

    // ==================
    // =   Media info   =
    // ==================
    const SHORTCODE_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
    function shortcodeToId(code) {
        // a shortcode is the media id in base64url; private-post codes append extra characters after the first 11
        let id = 0n;
        for (const c of code.slice(0, 11)) {
            const value = SHORTCODE_ALPHABET.indexOf(c);
            if (value < 0) return null;
            id = id * 64n + BigInt(value);
        }
        return id.toString();
    }

    const CODE_PATTERN = /^\/(?:[\w.]+\/)?(?:p|reel|reels|tv)\/([\w-]+)/;
    function codeFromPath(path) {
        const match = path.match(CODE_PATTERN);
        return match && match[1] !== 'audio' ? match[1] : null;
    }

    function getAppId() {
        for (const script of document.querySelectorAll('script')) {
            const match = script.textContent.match(/"X-IG-App-ID":"(\d+)"/);
            if (match) return match[1];
        }
        return '936619743392459';
    }

    async function fetchMediaInfo(mediaId) {
        if (inflight.has(mediaId)) return inflight.get(mediaId);
        const request = (async () => {
            const resp = await fetch(`https://www.instagram.com/api/v1/media/${mediaId}/info/`, {
                headers: { Accept: '*/*', 'X-IG-App-ID': getAppId(), 'X-Requested-With': 'XMLHttpRequest' },
                credentials: 'include',
            });
            if (resp.status !== 200) throw new Error(`info API HTTP ${resp.status}`);
            const json = await resp.json();
            if (json.status !== 'ok' || !Array.isArray(json.items) || json.items.length === 0) {
                throw new Error(`info API: ${json.message || json.status}`);
            }
            const item = json.items[0];
            ingest(item);
            mediaStore.set(String(mediaId), item);
            return item;
        })();
        inflight.set(mediaId, request);
        try {
            return await request;
        } finally {
            inflight.delete(mediaId);
        }
    }

    async function getMediaItem(mediaId) {
        const stored = mediaStore.get(String(mediaId));
        // some page fragments carry only part of the media (no upload time, no caption): use the api for those
        if (stored && stored.taken_at) return stored;
        return fetchMediaInfo(String(mediaId));
    }

    function bestVersion(list) {
        return (list || []).slice().sort((a, b) => (b.width || 0) * (b.height || 0) - (a.width || 0) * (a.height || 0))[0];
    }

    function makeDescriptor(d) {
        const file = d.url.split('?')[0].split('/').pop() || 'media';
        const dot = file.lastIndexOf('.');
        let ext = dot > 0 ? file.slice(dot + 1).toLowerCase() : (d.isVideo ? 'mp4' : 'jpg');
        if (settings.replaceJpegWithJpg && ext === 'jpeg') ext = 'jpg';
        return { ...d, mediaName: dot > 0 ? file.slice(0, dot) : file, ext };
    }

    function describe(item, parent, index, extra = {}) {
        const isVideo = Array.isArray(item.video_versions) && item.video_versions.length > 0;
        const version = isVideo ? bestVersion(item.video_versions) : bestVersion(item.image_versions2 && item.image_versions2.candidates);
        if (!version || !version.url) throw new Error(t('notFound'));
        const owner = parent || item;
        return makeDescriptor({
            url: version.url,
            isVideo,
            username: (item.user && item.user.username) || (owner.user && owner.user.username) || ownerStore.get(mediaPk(item)) || extra.username || 'unknown',
            takenAt: item.taken_at || owner.taken_at || null,
            postId: owner.code || extra.code || mediaPk(owner),
            index,
            caption: owner.caption && owner.caption.text,
        });
    }

    function describeItem(item, index, extra) {
        if (Array.isArray(item.carousel_media) && item.carousel_media.length > 0) {
            return item.carousel_media.map((child, i) => describe(child, item, i, extra));
        }
        return [describe(item, item, index, extra)];
    }

    // ==================
    // =  DOM helpers   =
    // ==================
    function hasLabel(el, list) {
        return list.includes(el.getAttribute('aria-label'));
    }

    function largestImage(root) {
        let best = null;
        let bestWidth = 100; // skips avatars and icons
        for (const img of root.querySelectorAll('img')) {
            if (img.closest('.idb-bar')) continue;
            const width = img.getBoundingClientRect().width;
            if (width > bestWidth) {
                best = img;
                bestWidth = width;
            }
        }
        return best;
    }

    function fiberVideoUrl(video) {
        // the web player keeps the progressive mp4 urls (hdSrc/sdSrc) of the playing video in its React props
        try {
            const key = Object.keys(video).find(k => k.startsWith('__reactFiber$'));
            let fiber = key ? video[key] : null;
            for (let depth = 0; fiber && depth < 30; depth++, fiber = fiber.return) {
                const props = fiber.memoizedProps;
                if (!props || typeof props !== 'object') continue;
                const implementations = Array.isArray(props.implementations) ? props.implementations : [props.implementation];
                for (const impl of implementations) {
                    const data = impl && impl.data;
                    if (data && (data.hdSrc || data.sdSrc)) return data.hdSrc || data.sdSrc;
                }
            }
        } catch (e) {
            debug('cannot read the player props', e.message);
        }
        return null;
    }

    function usernameFrom(root) {
        for (const a of root.querySelectorAll('a[href^="/"]')) {
            const match = a.getAttribute('href').match(/^\/([\w.]+)\/(?:reels\/)?$/);
            if (match && !RESERVED_PATHS.has(match[1])) return match[1];
        }
        return 'unknown';
    }

    function domFallback(root) {
        const video = root.querySelector('video');
        if (video) {
            const url = fiberVideoUrl(video) || (video.src && !video.src.startsWith('blob:') ? video.src : null);
            if (url) return [makeDescriptor({ url, isVideo: true, username: usernameFrom(root), index: 0, takenAt: null })];
        }
        const img = largestImage(root);
        if (img) return [makeDescriptor({ url: img.currentSrc || img.src, isVideo: false, username: usernameFrom(root), index: 0, takenAt: null })];
        throw new Error(t('notFound'));
    }

    // ==================
    // =  Post & reels  =
    // ==================
    function findShortcode(container) {
        const fromLocation = codeFromPath(location.pathname);
        if (fromLocation && location.pathname !== '/') return fromLocation;
        for (const a of container.querySelectorAll('a[href]')) {
            const code = codeFromPath(a.getAttribute('href'));
            if (code) return code;
        }
        return null;
    }

    function carouselIndex(container) {
        const dots = Array.from(container.querySelectorAll('div._acnb'));
        const active = dots.findIndex(dot => dot.classList.length >= 2);
        if (active >= 0) return active;
        // the slide under the center of the carousel; slides are positioned with translateX(index * width)
        const slides = Array.from(container.querySelectorAll('li[style*="translateX"]'));
        const viewport = slides.length && slides[0].parentElement && slides[0].parentElement.parentElement;
        if (viewport) {
            const box = viewport.getBoundingClientRect();
            const centerX = box.left + box.width / 2;
            const slide = slides.find(li => {
                const r = li.getBoundingClientRect();
                return r.left <= centerX && r.right >= centerX;
            });
            const offset = slide && slide.style.transform.match(/translateX\((-?[\d.]+)px\)/);
            const width = slide && slide.getBoundingClientRect().width;
            if (offset && width) return Math.max(0, Math.round(Number(offset[1]) / width));
        }
        const fromUrl = location.search.match(/[?&]img_index=(\d+)/);
        if (fromUrl && location.pathname !== '/') return Number(fromUrl[1]) - 1;
        showToast(t('noIndex'), 'error', 3000);
        return 0;
    }

    async function resolvePost(container, all) {
        const code = findShortcode(container);
        if (code) {
            try {
                const item = await getMediaItem(shortcodeToId(code));
                const list = describeItem(item, 0, { code, username: usernameFrom(container) });
                if (all || list.length === 1) return list;
                return [list[Math.min(carouselIndex(container), list.length - 1)]];
            } catch (e) {
                console.warn(LOG, 'post lookup failed, falling back to the page', e);
            }
        }
        return domFallback(container);
    }

    async function resolveReel(container) {
        const video = container.querySelector('video');
        const code = codeFromPath(location.pathname);
        // the url only names the reel being played
        if (code && video && (!video.paused || location.pathname.startsWith('/reel/'))) {
            try {
                return describeItem(await getMediaItem(shortcodeToId(code)), 0, { code });
            } catch (e) {
                console.warn(LOG, 'reel lookup failed, falling back to the player', e);
            }
        }
        return domFallback(container);
    }

    // ==================
    // =    Stories     =
    // ==================
    function storyContext() {
        const path = location.pathname;
        const highlight = path.match(/^\/stories\/highlights\/(\d+)/);
        if (highlight) return { reelKey: 'highlight:' + highlight[1], username: null, mediaId: null };
        const user = path.match(/^\/stories\/([\w.]+)\/(?:(\d+)\/)?/);
        if (user) return { reelKey: 'user:' + user[1], username: user[1], mediaId: user[2] || null };
        return { reelKey: null, username: null, mediaId: null };
    }

    function storyProgress(section) {
        const bar = (section && section.querySelector('div[style^="transform"]')) || document.querySelector('div[style^="transform"]');
        if (!bar || !bar.parentElement || !bar.parentElement.parentElement) return null;
        const all = Array.from(bar.parentElement.parentElement.children);
        return { count: all.length, index: all.indexOf(bar.parentElement) };
    }

    function idFromImageCacheKey(section) {
        // story images carry their media id, base64-encoded, in the ig_cache_key url param
        const img = largestImage(section);
        if (!img) return null;
        try {
            const key = new URL(img.currentSrc || img.src).searchParams.get('ig_cache_key');
            const id = key ? atob(key.split('.')[0]) : null;
            return id && /^\d+$/.test(id) ? id : null;
        } catch (e) {
            debug('cannot read ig_cache_key', e.message);
            return null;
        }
    }

    async function resolveStory(section, all) {
        const ctx = storyContext();
        if (all) return resolveStoryAll();
        let mediaId = ctx.mediaId;
        if (!mediaId && ctx.reelKey) {
            const pks = reelStore.get(ctx.reelKey);
            const progress = storyProgress(section);
            if (pks && progress && pks.length === progress.count && progress.index >= 0) mediaId = pks[progress.index];
        }
        if (!mediaId) mediaId = idFromImageCacheKey(section);
        if (mediaId) {
            try {
                const progress = storyProgress(section);
                return [describe(await getMediaItem(mediaId), null, progress ? progress.index : 0, { username: ctx.username })];
            } catch (e) {
                console.warn(LOG, 'story lookup failed, falling back to the page', e);
            }
        }
        const list = domFallback(section);
        if (ctx.username) list.forEach(d => { if (d.username === 'unknown') d.username = ctx.username; });
        return list;
    }

    async function resolveStoryAll() {
        const ctx = storyContext();
        const pks = ctx.reelKey && reelStore.get(ctx.reelKey);
        if (!pks || pks.length === 0) throw new Error(t('noReel'));
        const items = await Promise.all(pks.map(pk => getMediaItem(pk)));
        return items.map((item, i) => describe(item, null, i, { username: ctx.username }));
    }

    // ==================
    // =    Profile     =
    // ==================
    function profileUsername() {
        const match = location.pathname.match(/^\/([\w.]+)\//);
        return match && !RESERVED_PATHS.has(match[1]) ? match[1] : null;
    }

    async function getProfileData(username) {
        const cached = userIdCache.get(username);
        if (cached) return cached;
        const html = await (await fetch(`https://www.instagram.com/${username}/`, { credentials: 'include' })).text();
        const id = html.match(/"profilePage_(\d+)"/);
        const hd = html.match(/"profile_pic_url_hd":("(?:[^"\\]|\\.)*")/);
        const data = { id: id ? id[1] : null, picture: hd ? JSON.parse(hd[1]) : null };
        userIdCache.set(username, data);
        return data;
    }

    let profileApiBlocked = false; // the user info api is often rate limited (HTTP 429); stop asking after a failure
    async function resolveProfilePicture() {
        const username = profileUsername() || 'profile';
        const describePicture = url => [makeDescriptor({ url, isVideo: false, username, index: 0, takenAt: null, postId: 'profile' })];
        let data = null;
        try {
            data = await getProfileData(username);
            if (data.id && !profileApiBlocked) {
                const resp = await fetch(`https://www.instagram.com/api/v1/users/${data.id}/info/`, {
                    headers: { 'X-IG-App-ID': getAppId(), 'X-Requested-With': 'XMLHttpRequest' },
                    credentials: 'include',
                });
                if (resp.ok) {
                    const user = (await resp.json()).user || {};
                    const hd = user.hd_profile_pic_url_info || bestVersion(user.hd_profile_pic_versions);
                    if (hd && hd.url) return describePicture(hd.url);
                } else {
                    profileApiBlocked = true;
                    console.warn(LOG, `profile API HTTP ${resp.status}; using the largest picture in the page data`);
                }
            }
        } catch (e) {
            console.warn(LOG, 'profile data unavailable; using the picture shown on the page', e);
        }
        if (data && data.picture) return describePicture(data.picture);
        const img = document.querySelector('header img');
        if (!img) throw new Error(t('notFound'));
        return [makeDescriptor({ url: img.currentSrc || img.src, isVideo: false, username, index: 0, takenAt: null, postId: 'profile' })];
    }

    // ==================
    // =   Downloads    =
    // ==================
    function pad(n) {
        return String(n).padStart(2, '0');
    }

    function formatDatetime(date) {
        return settings.datetimeTemplate
            .replace(/%y%/g, date.getFullYear())
            .replace(/%m%/g, pad(date.getMonth() + 1))
            .replace(/%d%/g, pad(date.getDate()))
            .replace(/%H%/g, pad(date.getHours()))
            .replace(/%M%/g, pad(date.getMinutes()))
            .replace(/%S%/g, pad(date.getSeconds()));
    }

    function buildFilename(d) {
        const name = settings.filenameTemplate
            .replace(/%id%/g, d.username || 'unknown')
            .replace(/%datetime%/g, formatDatetime(d.takenAt ? new Date(d.takenAt * 1000) : new Date()))
            .replace(/%medianame%/g, d.mediaName)
            .replace(/%postId%/g, d.postId || '')
            .replace(/%mediaIndex%/g, String(d.index || 0))
            .replace(/%type%/g, d.isVideo ? 'video' : 'image');
        // keep "/" for folders, drop characters Windows rejects
        return name.replace(/[\\:*?"<>|\u0000-\u001f]/g, '_').replace(/\/{2,}/g, '/').replace(/^\/+|\/+$/g, '');
    }

    function saveBlob(blob, filename) {
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = filename.replace(/\//g, '_');
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 60000);
    }

    function downloadOne(d) {
        const filename = `${buildFilename(d)}.${d.ext}`;
        if (typeof GM_download === 'function') {
            // fetched by the extension: no CORS, no page memory, progress handled by the browser
            return new Promise((resolve, reject) => {
                GM_download({
                    url: d.url,
                    name: filename,
                    onload: () => resolve(),
                    onerror: e => reject(new Error(`GM_download: ${(e && (e.error || e.details)) || 'failed'}`)),
                    ontimeout: () => reject(new Error('GM_download: timeout')),
                });
            });
        }
        return fetch(d.url)
            .then(resp => {
                if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
                return resp.blob();
            })
            .then(blob => saveBlob(blob, filename));
    }

    const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

    async function runDownloads(list) {
        const total = list.length;
        let ok = 0;
        let fail = 0;
        const toast = showToast(t('downloading', { done: 0, total }), 'info', 0);
        for (const d of list) {
            try {
                await downloadOne(d);
                ok++;
            } catch (e) {
                fail++;
                console.error(LOG, 'download failed', d.url, e);
            }
            toast.update(t('downloading', { done: ok + fail, total }));
            if (total > 1) await sleep(settings.downloadDelayMs);
        }
        if (settings.saveCaption) {
            const seen = new Set();
            for (const d of list) {
                if (!d.caption || seen.has(d.postId)) continue;
                seen.add(d.postId);
                saveBlob(new Blob([d.caption], { type: 'text/plain;charset=utf-8' }), `${buildFilename({ ...d, mediaName: 'caption', index: 0 })}.txt`);
            }
        }
        toast.update(fail ? t('partial', { ok, fail }) : t('done', { n: ok }), fail ? 'error' : 'ok');
        toast.close(4000);
    }

    function openUrl(url) {
        const a = document.createElement('a');
        a.href = url;
        a.target = '_blank';
        a.rel = 'noopener';
        document.body.appendChild(a);
        a.click();
        a.remove();
    }

    async function copyText(text) {
        if (typeof GM_setClipboard === 'function') GM_setClipboard(text, 'text/plain');
        else await navigator.clipboard.writeText(text);
    }

    // ==================
    // =       UI       =
    // ==================
    const ICONS = {
        open: '<svg viewBox="0 0 482.239 482.239" width="22" height="22" fill="currentColor"><path d="m465.016 0h-344.456c-9.52 0-17.223 7.703-17.223 17.223v86.114h-86.114c-9.52 0-17.223 7.703-17.223 17.223v344.456c0 9.52 7.703 17.223 17.223 17.223h344.456c9.52 0 17.223-7.703 17.223-17.223v-86.114h86.114c9.52 0 17.223-7.703 17.223-17.223v-344.456c0-9.52-7.703-17.223-17.223-17.223zm-120.56 447.793h-310.01v-310.01h310.011v310.01zm103.337-103.337h-68.891v-223.896c0-9.52-7.703-17.223-17.223-17.223h-223.896v-68.891h310.011v310.01z"/></svg>',
        download: '<svg viewBox="0 0 477.867 477.867" width="22" height="22" fill="currentColor"><path d="M443.733,307.2c-9.426,0-17.067,7.641-17.067,17.067v102.4c0,9.426-7.641,17.067-17.067,17.067H68.267c-9.426,0-17.067-7.641-17.067-17.067v-102.4c0-9.426-7.641-17.067-17.067-17.067s-17.067,7.641-17.067,17.067v102.4c0,28.277,22.923,51.2,51.2,51.2H409.6c28.277,0,51.2-22.923,51.2-51.2v-102.4C460.8,314.841,453.159,307.2,443.733,307.2z"/><path d="M335.947,295.134c-6.614-6.387-17.099-6.387-23.712,0L256,351.334V17.067C256,7.641,248.359,0,238.933,0s-17.067,7.641-17.067,17.067v334.268l-56.201-56.201c-6.78-6.548-17.584-6.36-24.132,0.419c-6.388,6.614-6.388,17.099,0,23.713l85.333,85.333c6.657,6.673,17.463,6.687,24.136,0.031c0.01-0.01,0.02-0.02,0.031-0.031l85.333-85.333C342.915,312.486,342.727,301.682,335.947,295.134z"/></svg>',
        all: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="7" y="2" width="14" height="14" rx="2"/><path d="M3 7v12a2 2 0 0 0 2 2h12"/><path d="M14 6v6m-3-3 3 3 3-3"/></svg>',
        copy: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/></svg>',
        stealthOn: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"/><path d="m1 1 22 22"/></svg>',
        stealthOff: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>',
        stories: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10" stroke-dasharray="4 2"/><path d="M12 7v8m-3-3 3 3 3-3"/></svg>',
    };

    function injectStyle() {
        const style = document.createElement('style');
        style.textContent = `
            .idb-bar { display: inline-flex; align-items: center; gap: 10px; margin-left: 12px; z-index: 999; }
            .idb-bar.idb-vertical { flex-direction: column; margin: 12px 0 0 0; }
            .idb-bar.idb-story { color: #fff; margin-left: 8px; }
            .idb-btn { display: inline-flex; cursor: pointer; color: inherit; opacity: .9; }
            .idb-btn:hover { opacity: 1; transform: scale(1.08); }
            .idb-btn.idb-busy { opacity: .4; pointer-events: none; }
            .idb-btn.idb-error { color: #ed4956 !important; }
            .idb-gatebar { flex-direction: column; gap: 6px; margin: 0; }
            .idb-hint { color: #a8a8a8; font-size: 12px; text-align: center; }
            .idb-btn.idb-warn { color: #f5a623 !important; }
            .idb-gate { margin-top: 12px; padding: 8px 16px; border-radius: 8px; border: 0; cursor: pointer;
                        background: #0095f6; color: #fff; font-weight: 600; font-size: 14px; }
            .idb-toasts { position: fixed; right: 16px; bottom: 16px; z-index: 2147483647; display: flex; flex-direction: column; gap: 8px; }
            .idb-toast { background: #262626; color: #fff; padding: 10px 14px; border-radius: 8px; font: 14px/1.3 system-ui, sans-serif;
                         box-shadow: 0 4px 12px rgba(0,0,0,.3); max-width: 360px; border-left: 4px solid #0095f6; }
            .idb-toast.idb-ok { border-left-color: #58c322; }
            .idb-toast.idb-error { border-left-color: #ed4956; }
            .idb-modal { position: fixed; inset: 0; background: rgba(0,0,0,.6); z-index: 2147483646; display: flex; align-items: center; justify-content: center; }
            /* Instagram's theme variables hold "r, g, b" triplets and follow its light/dark setting */
            .idb-panel { background: rgb(var(--ig-elevated-background, 255, 255, 255)); color: rgb(var(--ig-primary-text, 38, 38, 38));
                         border-radius: 12px; padding: 20px; width: min(520px, 92vw); font: 14px/1.4 system-ui, sans-serif; color-scheme: light; }
            .__fb-dark-mode .idb-panel { color-scheme: dark; }
            .idb-panel h2 { margin: 0 0 12px; font-size: 16px; color: inherit; }
            .idb-panel label { display: block; margin: 10px 0 4px; font-weight: 600; color: inherit; }
            .idb-panel input[type=text], .idb-panel input[type=number] { width: 100%; box-sizing: border-box; padding: 6px 8px; border-radius: 6px;
                         border: 1px solid rgb(var(--ig-stroke, 219, 219, 219)); background: rgb(var(--ig-secondary-background, 250, 250, 250)); color: inherit; }
            .idb-panel small { color: rgb(var(--ig-secondary-text, 115, 115, 115)); }
            .idb-panel .idb-check { display: flex; gap: 8px; align-items: center; font-weight: 400; }
            .idb-panel .idb-actions { display: flex; justify-content: flex-end; gap: 8px; margin-top: 16px; }
            .idb-panel button { padding: 6px 14px; border-radius: 8px; border: 0; cursor: pointer; font-weight: 600;
                         background: rgb(var(--ig-secondary-button-background, 239, 239, 239)); color: inherit; }
            .idb-panel .idb-primary { background: #0095f6; color: #fff; }
        `;
        (document.head || document.documentElement).appendChild(style);
    }

    let toastHost = null;
    function showToast(message, type = 'info', timeout = 3000) {
        if (!toastHost || !toastHost.isConnected) {
            toastHost = document.createElement('div');
            toastHost.className = 'idb-toasts';
            document.body.appendChild(toastHost);
        }
        const el = document.createElement('div');
        el.className = `idb-toast idb-${type}`;
        el.textContent = message;
        toastHost.appendChild(el);
        const toast = {
            update(text, nextType) {
                el.textContent = text;
                if (nextType) el.className = `idb-toast idb-${nextType}`;
            },
            close(delay = 0) {
                setTimeout(() => el.remove(), delay);
            },
        };
        if (timeout > 0) toast.close(timeout);
        return toast;
    }

    function makeButton(action, title) {
        const btn = document.createElement('a');
        btn.className = 'idb-btn';
        btn.dataset.action = action;
        btn.title = title;
        btn.setAttribute('role', 'button');
        btn.innerHTML = ICONS[action] || ICONS.download;
        return btn;
    }

    function makeBar(kind, resolve, actions) {
        const bar = document.createElement('span');
        bar.className = `idb-bar idb-${kind}`;
        bar.__idbResolve = resolve;
        const titles = { open: t('open'), download: kind === 'profile' ? t('hdPic') : t('download'), all: t('all'), copy: t('copy'), stories: t('stories') };
        for (const action of actions) {
            if (action === 'stealth') bar.appendChild(makeStealthButton());
            else bar.appendChild(makeButton(action, titles[action]));
        }
        // keep Instagram's own handlers (story tap-to-advance, post double-tap) away from the buttons
        for (const type of ['pointerdown', 'pointerup', 'mousedown', 'mouseup', 'dblclick']) {
            bar.addEventListener(type, e => e.stopPropagation());
        }
        bar.addEventListener('click', e => {
            const btn = e.target.closest('.idb-btn');
            if (!btn) return;
            e.preventDefault();
            e.stopPropagation();
            handleAction(bar, btn.dataset.action, btn);
        });
        if (settings.hoverPrefetch && actions.includes('open')) {
            bar.addEventListener('mouseenter', () => {
                const openBtn = bar.querySelector('[data-action="open"]');
                Promise.resolve(resolve(false))
                    .then(list => { if (list && list[0]) openBtn.href = list[0].url; })
                    .catch(e => debug('hover prefetch failed', e.message));
            });
        }
        return bar;
    }

    function stealthActive() {
        return settings.stealthStories && PAGE_MODE;
    }

    function makeStealthButton() {
        const btn = makeButton('stealth', '');
        renderStealthButton(btn);
        return btn;
    }

    function renderStealthButton(btn) {
        btn.innerHTML = settings.stealthStories ? ICONS.stealthOn : ICONS.stealthOff;
        btn.title = !PAGE_MODE ? t('stealthUnavailable') : (settings.stealthStories ? t('stealthOn') : t('stealthOff'));
        btn.classList.toggle('idb-warn', settings.stealthStories && !PAGE_MODE);
    }

    function toggleStealth() {
        saveSettings({ ...settings, stealthStories: !settings.stealthStories });
        document.querySelectorAll('.idb-btn[data-action="stealth"]').forEach(renderStealthButton);
        const message = !PAGE_MODE ? t('stealthUnavailable') : (settings.stealthStories ? t('stealthOn') : t('stealthOff'));
        showToast(message, stealthActive() ? 'ok' : 'error', 3500);
    }

    async function handleAction(bar, action, btn) {
        if (btn.classList.contains('idb-busy')) return;
        if (action === 'stealth') {
            toggleStealth();
            return;
        }
        if (action === 'stories') {
            const username = profileUsername();
            // a full page load shows the "view story" prompt, which keeps the stories unseen
            if (username) location.assign(`/stories/${username}/`);
            return;
        }
        btn.classList.add('idb-busy');
        try {
            const list = await bar.__idbResolve(action === 'all');
            if (!list || list.length === 0) throw new Error(t('notFound'));
            if (action === 'open') openUrl(list[0].url);
            else if (action === 'copy') {
                await copyText(list[0].url);
                showToast(t('copied'), 'ok', 2000);
            } else await runDownloads(action === 'all' ? list : [list[0]]);
        } catch (e) {
            console.error(LOG, e);
            btn.classList.add('idb-error');
            setTimeout(() => btn.classList.remove('idb-error'), 2500);
            showToast(String((e && e.message) || e), 'error', 5000);
        } finally {
            btn.classList.remove('idb-busy');
        }
    }

    function barActions(multi) {
        const actions = ['open', 'download'];
        if (multi && settings.showAllButton) actions.push('all');
        if (settings.showCopyButton) actions.push('copy');
        return actions;
    }

    // ==================
    // =    Scanning    =
    // ==================
    function outermostWrapper(el) {
        // climb out of single-child wrappers so the bar lands in the row with the other action buttons
        while (el.parentElement && el.parentElement.children.length === 1 && el.parentElement.tagName !== 'SECTION') el = el.parentElement;
        return el;
    }

    function containerWithVideo(el) {
        for (let node = el; node && node !== document.body; node = node.parentElement) {
            if (node.querySelector('video')) return node;
        }
        return null;
    }

    function scanSaveButtons() {
        const svgs = new Set();
        document.querySelectorAll('svg[aria-label]').forEach(svg => { if (hasLabel(svg, LABELS.save)) svgs.add(svg); });
        document.querySelectorAll(SAVE_SHAPES).forEach(shape => { const svg = shape.closest('svg'); if (svg) svgs.add(svg); });
        for (const svg of svgs) {
            const button = svg.closest('[role="button"], button');
            if (!button || (button.__idbBar && button.__idbBar.isConnected)) continue;
            const container = button.closest('article') || button.closest('[role="dialog"]');
            let bar = null;
            if (container || /^\/(?:[\w.]+\/)?(?:p|tv)\//.test(location.pathname)) {
                const root = container || button.closest('main');
                if (!root) continue;
                bar = makeBar('post', all => resolvePost(root, all), barActions(true));
            } else if (/^\/(?:reels?)\//.test(location.pathname)) {
                const root = containerWithVideo(button);
                if (!root) continue;
                bar = makeBar('reel', () => resolveReel(root), barActions(false));
                bar.classList.add('idb-vertical');
            } else {
                continue;
            }
            outermostWrapper(button).after(bar);
            button.__idbBar = bar;
        }
    }

    function scanProfile() {
        if (!profileUsername()) return;
        const header = document.querySelector('header');
        const ring = header && header.querySelector('section svg circle');
        if (!ring || (header.__idbBar && header.__idbBar.isConnected)) return;
        const bar = makeBar('profile', () => resolveProfilePicture(), ['open', 'download', 'stories']);
        const anchor = ring.parentNode && ring.parentNode.parentNode && ring.parentNode.parentNode.parentNode;
        if (!anchor) return;
        anchor.appendChild(bar);
        header.__idbBar = bar;
    }

    function scanStoryViewer() {
        const candidates = new Set();
        document.querySelectorAll('svg[aria-label]').forEach(svg => { if (hasLabel(svg, LABELS.pausePlay)) candidates.add(svg); });
        document.querySelectorAll(PAUSE_PLAY_SHAPES).forEach(shape => { const svg = shape.closest('svg'); if (svg) candidates.add(svg); });
        for (const svg of candidates) {
            const section = svg.closest('section');
            if (!section || (section.__idbBar && section.__idbBar.isConnected)) continue;
            const anchor = svg.parentNode && svg.parentNode.parentNode && svg.parentNode.parentNode.parentNode && svg.parentNode.parentNode.parentNode.parentNode;
            if (!anchor) continue;
            const bar = makeBar('story', all => resolveStory(section, all), barActions(true).concat('stealth'));
            anchor.appendChild(bar);
            section.__idbBar = bar;
        }
    }

    function scanStoryGate() {
        for (const el of document.querySelectorAll('[role="button"], button')) {
            if (!LABELS.gate.includes(el.textContent.trim()) || (el.__idbGate && el.__idbGate.isConnected)) continue;
            const gate = document.createElement('button');
            gate.className = 'idb-gate';
            gate.type = 'button';
            gate.textContent = '⬇ ' + t('gate');
            const bar = makeBar('gatebar', () => resolveStoryAll(), []);
            bar.appendChild(gate);
            if (stealthActive()) {
                const hint = document.createElement('small');
                hint.className = 'idb-hint';
                hint.textContent = t('gateHint');
                bar.appendChild(hint);
            }
            gate.classList.add('idb-btn');
            gate.dataset.action = 'all';
            el.after(bar);
            el.__idbGate = bar;
        }
    }

    function scan() {
        if (!document.body) return;
        if (location.pathname.startsWith('/stories/')) {
            scanStoryGate();
            scanStoryViewer();
            return;
        }
        scanSaveButtons();
        scanProfile();
    }

    let scanTimer = null;
    let lastScan = 0;
    function scheduleScan() {
        if (scanTimer) return;
        scanTimer = setTimeout(() => {
            scanTimer = null;
            lastScan = Date.now();
            try {
                scan();
            } catch (e) {
                console.error(LOG, 'scan failed', e);
            }
        }, Math.max(0, 250 - (Date.now() - lastScan)));
    }

    // ==================
    // =    Settings    =
    // ==================
    function openSettings() {
        if (document.querySelector('.idb-modal')) return;
        const modal = document.createElement('div');
        modal.className = 'idb-modal';
        const panel = document.createElement('div');
        panel.className = 'idb-panel';
        modal.appendChild(panel);
        const title = document.createElement('h2');
        title.textContent = t('settings');
        panel.appendChild(title);
        const inputs = {};
        const addText = (key, label, help, type = 'text') => {
            const l = document.createElement('label');
            l.textContent = label;
            const input = document.createElement('input');
            input.type = type;
            input.value = settings[key];
            const small = document.createElement('small');
            small.textContent = help || '';
            panel.append(l, input, small);
            inputs[key] = input;
        };
        const addCheck = (key, label) => {
            const l = document.createElement('label');
            l.className = 'idb-check';
            const input = document.createElement('input');
            input.type = 'checkbox';
            input.checked = !!settings[key];
            l.append(input, document.createTextNode(label));
            panel.appendChild(l);
            inputs[key] = input;
        };
        addText('filenameTemplate', t('fFilename'), t('fFilenameHelp'));
        addText('datetimeTemplate', t('fDatetime'), t('fDatetimeHelp'));
        addText('downloadDelayMs', t('fDelay'), '', 'number');
        addCheck('stealthStories', t('fStealth'));
        addCheck('saveCaption', t('fCaption'));
        addCheck('showAllButton', t('fAll'));
        addCheck('showCopyButton', t('fCopy'));
        addCheck('hoverPrefetch', t('fHover'));
        addCheck('replaceJpegWithJpg', t('fJpg'));
        addCheck('debug', t('fDebug'));
        const actions = document.createElement('div');
        actions.className = 'idb-actions';
        const cancel = document.createElement('button');
        cancel.textContent = t('cancel');
        const save = document.createElement('button');
        save.textContent = t('save');
        save.className = 'idb-primary';
        actions.append(cancel, save);
        panel.appendChild(actions);
        cancel.onclick = () => modal.remove();
        modal.addEventListener('click', e => { if (e.target === modal) modal.remove(); });
        save.onclick = () => {
            const next = {};
            for (const [key, input] of Object.entries(inputs)) {
                if (input.type === 'checkbox') next[key] = input.checked;
                else if (input.type === 'number') next[key] = Math.max(0, Number(input.value) || 0);
                else next[key] = input.value.trim() || DEFAULT_SETTINGS[key];
            }
            saveSettings(next);
            modal.remove();
            // rebuild the bars with the new options
            document.querySelectorAll('.idb-bar').forEach(bar => bar.remove());
            scheduleScan();
        };
        document.body.appendChild(modal);
    }

    // ==================
    // =   Shortcuts    =
    // ==================
    function mostVisible(elements) {
        const centerY = window.innerHeight / 2;
        let best = null;
        let bestDistance = Infinity;
        for (const el of elements) {
            const rect = el.getBoundingClientRect();
            if (rect.width === 0 && rect.height === 0) continue;
            const distance = Math.abs(rect.top + rect.height / 2 - centerY);
            if (distance < bestDistance) {
                best = el;
                bestDistance = distance;
            }
        }
        return best;
    }

    function clickLabeled(labels) {
        const buttons = Array.from(document.querySelectorAll('button[aria-label], [role="button"][aria-label]'))
            .filter(el => labels.includes(el.getAttribute('aria-label')));
        const svgButtons = Array.from(document.querySelectorAll('svg[aria-label]'))
            .filter(svg => labels.includes(svg.getAttribute('aria-label')))
            .map(svg => svg.closest('button, [role="button"]'))
            .filter(Boolean);
        const target = mostVisible(buttons.concat(svgButtons));
        if (target) target.click();
    }

    function onKeyDown(event) {
        if (!event.altKey || event.ctrlKey || event.metaKey) return;
        const key = event.code;
        if (key === 'KeyO') {
            event.preventDefault();
            openSettings();
            return;
        }
        if (key === 'KeyL') return clickLabeled(LABELS.next);
        if (key === 'KeyJ') return clickLabeled(LABELS.prev);
        if (key !== 'KeyK' && key !== 'KeyI') return;
        const bar = mostVisible(document.querySelectorAll('.idb-bar:not(.idb-gatebar)'));
        const btn = bar && bar.querySelector(`[data-action="${key === 'KeyK' ? 'download' : 'open'}"]`);
        if (btn) {
            event.preventDefault();
            handleAction(bar, btn.dataset.action, btn);
        }
    }

    // ==================
    // =      Boot      =
    // ==================
    installNetworkHooks();
    document.addEventListener('keydown', onKeyDown);
    if (typeof GM_registerMenuCommand === 'function') GM_registerMenuCommand(t('settings'), openSettings);

    function start() {
        injectStyle();
        ingestPageScripts();
        new MutationObserver(scheduleScan).observe(document.body, { childList: true, subtree: true });
        scheduleScan();
    }

    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start, { once: true });
    else start();
})();
