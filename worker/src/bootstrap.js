export const bootstrapScript = String.raw`(() => {
  'use strict';
  /*
   * AD SLOT README
   * The ad slot loads a worker-origin shell, never the advertiser URL directly. If the
   * server-side probe allows framing, the shell fills the slot with the Direct Link and
   * layers the Adsterra Social Bar on the right. A rejected Direct Link is omitted; its
   * X-Frame-Options/frame-ancestors restrictions are never removed.
   * Popups and top navigation stay disallowed. The shell runs on our own origin because
   * the Social Bar script needs real storage, and it reports boot/ready/empty/error via
   * postMessage while remaining isolated from the player DOM.
   * State table: loading -> spinner; loaded -> safe Direct Link and/or Social Bar;
   * failed/empty -> break closes silently and playback resumes.
   * Test: open a watch page, open DevTools, and check the Network panel for the outer shell,
   * the frame-safe Direct Link, and https://bancadeltempoidea.org.
   * Test: confirm postMessage states drive data-state and that an empty shell resumes the video.
   * Test: verify no popup/new tab appears and the player keeps its original layout.
   */
  const config = window.__AKWAM_BRIDGE__ || {};
  const isSmartphone = window.navigator?.userAgentData?.mobile === true ||
    /iPhone|iPod|Android.*Mobile|Windows Phone|IEMobile|BlackBerry|BB10/i.test(window.navigator?.userAgent || '');
  const lang = String(config.lang || 'ar');
  const parentOrigin = String(config.parentOrigin || '');
  const adFrameParentOrigin = String(config.adFrameParentOrigin || parentOrigin || '');
  const workerOrigin = String(config.workerOrigin || location.origin);
  const upstreamHost = String(config.upstreamHost || 'akwam.ss');
  const seoMode = config.seoMode === true;
  const routePath = (seoMode ? '/catalog/' : '/site/') + lang;
  document.documentElement?.classList?.toggle?.('akwam-platform-embedded', Boolean(parentOrigin && !seoMode));
  const pagePath = location.pathname.startsWith(routePath)
    ? location.pathname.slice(routePath.length)
    : location.pathname;
  const episodePage = /^\/episode\/\d+(?:\/|$)/.test(pagePath);
  const seriesPage = /^\/series\/\d+(?:\/|$)/.test(pagePath);
  const prefix = location.origin + routePath;
  const originalFetch = window.fetch.bind(window);

  function internal(path) {
    return path === '/health' || path.startsWith('/api/') || path.startsWith('/__bridge/');
  }

  function proxyUrl(input) {
    const raw = input instanceof Request ? input.url : String(input);
    let url;
    try { url = new URL(raw, location.href); }
    catch (_) { return raw; }
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return raw;
    if (url.hostname === upstreamHost) {
      url = new URL(prefix + url.pathname + url.search + url.hash);
    } else if (url.origin === location.origin) {
      if (internal(url.pathname)) return raw;
      if (url.pathname !== routePath && !url.pathname.startsWith(routePath + '/')) {
        url = new URL(prefix + url.pathname + url.search + url.hash);
      }
    } else {
      return raw;
    }
    if (parentOrigin && !seoMode) url.searchParams.set('__parent', parentOrigin);
    return url.href;
  }

  window.fetch = function (input, init) {
    const rewritten = proxyUrl(input);
    return input instanceof Request
      ? originalFetch(new Request(rewritten, input), init)
      : originalFetch(rewritten, init);
  };

  const xhrOpen = XMLHttpRequest.prototype.open;
  XMLHttpRequest.prototype.open = function (method, url, ...rest) {
    return xhrOpen.call(this, method, proxyUrl(url), ...rest);
  };

  const historyPush = history.pushState.bind(history);
  const historyReplace = history.replaceState.bind(history);
  history.pushState = (state, title, url) => historyPush(state, title, url == null ? url : proxyUrl(url));
  history.replaceState = (state, title, url) => historyReplace(state, title, url == null ? url : proxyUrl(url));

  window.open = (url, target) => {
    if (!url) return null;
    try {
      const destination = new URL(String(url), location.href);
      if (destination.protocol !== 'http:' && destination.protocol !== 'https:') return null;
      const routed = new URL(proxyUrl(destination.href), location.href);
      const internalPath = routePath;
      const isInternal = routed.origin === location.origin &&
        (routed.pathname === internalPath || routed.pathname.startsWith(internalPath + '/'));
      if (isInternal || String(target || '').toLowerCase() === '_self') {
        location.assign(routed.href);
        return window;
      }
    } catch (_) {}
    return null;
  };

  window.__AKWAM_BRIDGE__ = {lang, parentOrigin, upstreamHost, post};
  function post(type, detail) {
    if (!parentOrigin) return;
    window.parent.postMessage(Object.assign({source:'akwam-gemini-bridge', type}, detail || {}), parentOrigin);
  }

  function installPlatformStyles() {
    if (!document.createElement || !document.head?.appendChild || document.getElementById?.('akwam-platform-theme')) return;
    const style = document.createElement('style');
    style.id = 'akwam-platform-theme';
    style.textContent = [
      'html,body{background:#141414!important;color:#f5f5f1!important;color-scheme:dark!important;font-family:"Noto Sans Arabic",Arial,sans-serif!important;direction:' + (['ar','fa','ur','he'].includes(lang) ? 'rtl' : 'ltr') + '!important}',
      'body{padding-top:0!important}',
      'a{color:inherit}',
      '.main-header{z-index:1000!important;height:70px!important;background:linear-gradient(180deg,#080808 0%,#080808e8 70%,#080808b8 100%)!important;box-shadow:none!important}',
      '.main-header .container{max-width:1440px!important}',
      '.main-logo img{display:none!important}',
      '.main-logo a{text-decoration:none!important}',
      '.main-logo a:after{content:"TURKIFY";color:#e50914;font:900 23px/1 Arial,sans-serif;letter-spacing:1px}',
      '.menu-toggle,.recently-container a,.main-header .text-white{color:#f5f5f1!important}',
      '.search-form,.search-form form,.search-form label{border:1px solid #ffffff40!important;border-radius:4px!important;background:#181818!important}',
      '.search-form input{color:#fff!important;background:transparent!important}',
      '.search-form input::placeholder{color:#b3b3b3!important}',
      '.main-menu{background:#111!important}',
      '.main-menu a:hover,.main-menu .active{color:#e50914!important}',
      'html.akwam-platform-embedded .main-header{display:none!important}',
      'html.akwam-platform-embedded body{padding-top:0!important}',
      '.page,.page-archive,.page-movie,.main-content{background:#141414!important;color:#f5f5f1!important}',
      '.container{max-width:1440px!important}',
      '.archive-cover{height:clamp(380px,49vw,500px)!important;margin:0!important;overflow:hidden!important;background-color:#171717!important;background-position:center 34%!important;background-size:cover!important}',
      '.archive-cover:after{position:absolute!important;inset:0!important;z-index:0!important;background:linear-gradient(0deg,#141414 0%,#141414a8 22%,transparent 63%),linear-gradient(90deg,#141414b8 0%,#14141420 70%)!important;content:"";pointer-events:none}',
      '.archive-cover .container{position:relative!important;z-index:2!important;display:flex!important;height:100%!important;align-items:flex-end!important;padding-bottom:38px!important}',
      '.archive-cover .row.pb-3{display:flex!important;align-items:stretch!important;width:100%!important;height:100%!important;padding:0 24px!important}',
      '.archive-cover .row.pb-3>.col-12{display:flex!important;width:100%!important;height:100%!important;flex-direction:column!important;align-items:flex-start!important;justify-content:flex-end!important;gap:12px!important;margin:0!important;padding:0!important}',
      '.archive-cover .row.pb-3>.col-12>.row{display:grid!important;grid-template-columns:minmax(0,1fr)!important;gap:12px!important;width:100%!important;margin:0!important}',
      '.archive-cover .row.pb-3>.col-12>.row>.col-md-auto,.archive-cover .row.pb-3>.col-12>.row>.col-md{width:100%!important;max-width:900px!important;margin:0!important;padding:0!important}',
      '.archive-cover .main-category{display:block!important;height:auto!important;padding:0!important;background:transparent!important;text-align:start!important}',
      '.archive-cover .main-category .icn{display:none!important}',
      '.archive-cover .main-category h1{margin:0 0 16px!important;color:#fff!important;font-size:clamp(34px,4.2vw,60px)!important;font-weight:850!important;line-height:1.05!important;letter-spacing:-1.5px!important;text-shadow:0 2px 18px #0009!important}',
      '#filter{width:100%!important;max-width:900px!important;margin:0!important}',
      '#filter>.row{display:grid!important;grid-template-columns:repeat(3,minmax(0,1fr))!important;gap:8px!important;margin:0!important}',
      '#filter>.row>div{width:auto!important;max-width:none!important;margin:0!important;padding:0!important}',
      '#filter .select2-selection{height:40px!important;border:1px solid #ffffff42!important;border-radius:4px!important;background:#181818e8!important}',
      '#filter .select2-selection__rendered{color:#f5f5f1!important;line-height:38px!important;text-align:start!important}',
      '#filter .select2-selection__arrow b{border-color:#f5f5f1 transparent transparent!important}',
      '.select2-dropdown{border:1px solid #414141!important;background:#181818!important;color:#fff!important}',
      '.select2-results__option{color:#eee!important}.select2-results__option--highlighted{background:#e50914!important}',
      '.page-archive>.container{padding-top:24px!important}',
      '.page-archive .widget-body.row.flex-wrap{display:grid!important;grid-template-columns:repeat(auto-fill,minmax(190px,1fr))!important;gap:25px 17px!important;margin:0!important;padding:0 0 30px!important}',
      '.page-archive .widget-body.row.flex-wrap>[class*="col-"]{width:auto!important;max-width:none!important;margin:0!important;padding:0!important}',
      '.entry-box-1{position:relative!important;overflow:visible!important;border:0!important;border-radius:5px!important;background:transparent!important;transition:transform .24s ease,filter .24s ease!important}',
      '.entry-box-1:hover,.entry-box-1:focus-within{z-index:4!important;filter:brightness(1.08)!important;transform:scale(1.045)!important}',
      '.entry-image{position:relative!important;width:100%!important;height:auto!important;aspect-ratio:2/3!important;overflow:hidden!important;border-radius:4px!important;background:#222!important}',
      '.entry-image>a.box,.entry-image picture,.entry-image img{display:block!important;width:100%!important;height:100%!important}',
      '.entry-image img{object-fit:cover!important;transition:transform .35s ease!important}',
      '.entry-box-1:hover .entry-image img{transform:scale(1.07)!important}',
      '.akwam-poster-translation{inset:auto 0 0!important;min-height:50px!important;padding:24px 9px 8px!important;border:0!important;border-radius:0 0 4px 4px!important;background:linear-gradient(transparent,#000e)!important;box-shadow:none!important;backdrop-filter:none!important;font-size:13px!important;line-height:1.35!important}',
      '.entry-box-1 .labels{position:absolute!important;top:8px!important;right:8px!important;left:8px!important;z-index:2!important;gap:4px!important;justify-content:flex-start!important;pointer-events:none!important}',
      '.entry-box-1 .labels .ml-auto{display:none!important}',
      '.entry-box-1 .label{padding:4px 6px!important;border:0!important;border-radius:3px!important;color:#fff!important;background:#111d!important;font-size:10px!important;font-weight:750!important;line-height:1.1!important}',
      '.entry-box-1 .label.rating{color:#fff!important;background:#e50914!important}',
      '.entry-box-1 .entry-body{position:absolute!important;inset:auto 0 0!important;z-index:3!important;width:100%!important;padding:40px 9px 10px!important;background:linear-gradient(transparent,#050505f5)!important;visibility:hidden!important;opacity:0!important;pointer-events:none!important;transition:opacity .2s ease!important}',
      '.entry-box-1:hover .entry-body,.entry-box-1:focus-within .entry-body{visibility:visible!important;opacity:1!important;pointer-events:auto!important}',
      '.entry-box-1 .entry-title,.entry-box-1 .entry-title a{color:#fff!important;font-size:13px!important;font-weight:750!important;line-height:1.35!important}',
      '.entry-box-1 .actions a{color:#fff!important}',
      '.entry-box-1 .actions .play{padding:7px 10px!important;border-radius:4px!important;background:#e50914!important}',
      '.pagination{gap:5px!important;padding:12px 0 36px!important}',
      '.pagination .page-link{min-width:36px!important;border:1px solid #444!important;border-radius:4px!important;color:#fff!important;background:#202020!important}',
      '.pagination .active .page-link,.pagination .page-link:hover{border-color:#e50914!important;background:#e50914!important}',
      '.movie-cover{position:relative!important;min-height:500px!important;margin-bottom:0!important;overflow:hidden!important;background:#111!important}',
      '.movie-cover>svg{position:absolute!important;inset:0!important;z-index:0!important;width:100%!important;height:100%!important;opacity:.43!important;transform:none!important}',
      '.movie-cover.without-cover:after{position:absolute!important;inset:0!important;z-index:1!important;background:linear-gradient(0deg,#141414 0%,#14141432 58%,#08080852 100%),linear-gradient(90deg,#141414d6 0%,#14141440 74%)!important;content:""}',
      '.movie-cover .container{position:relative!important;z-index:2!important}',
      '.movie-cover .row{display:grid!important;grid-template-columns:minmax(160px,230px) minmax(0,1fr) minmax(150px,210px)!important;gap:clamp(16px,2.5vw,36px)!important;align-items:center!important;margin:0!important;padding:42px 0!important}',
      '.movie-cover .row>[class*="col-"]{width:auto!important;max-width:none!important;flex:none!important;margin:0!important;padding:0!important}',
      '.movie-cover .row>.col-lg-3,.movie-cover .row>.col-lg-7,.movie-cover .row>.col-lg-2{min-width:0!important}',
      '.movie-cover .row>.col-lg-3{text-align:center!important}',
      '.movie-cover picture img{max-width:230px!important;border:1px solid #ffffff25!important;border-radius:5px!important;box-shadow:0 18px 55px #0009!important}',
      '.movie-cover .entry-title{color:#fff!important;font-size:clamp(30px,3.4vw,48px)!important;font-weight:850!important;line-height:1.1!important;letter-spacing:-1px!important;text-align:start!important}',
      '.movie-cover .badge-info{border:1px solid #ffffff2b!important;color:#eee!important;background:#242424!important}',
      '.movie-cover .text-orange,.movie-cover .icon-star{color:#e50914!important}',
      '.movie-cover .btn-share,.movie-cover .btn-favorite{border:1px solid #ffffff24!important;color:#fff!important;background:#242424!important}',
      '.movie-cover .movie-rating .like,.movie-cover .movie-rating .unlike{border:1px solid #ffffff30!important;border-radius:999px!important;color:#fff!important;background:#242424!important}',
      '.movie-cover .movie-rating .like:hover,.movie-cover .movie-rating .unlike:hover{border-color:#e50914!important;background:#e50914!important}',
      '.movie-cover .btn-orange,.btn-orange{border:0!important;border-radius:4px!important;color:#fff!important;background:#e50914!important;box-shadow:none!important}',
      '.movie-cover .btn-orange:hover,.btn-orange:hover{background:#b20710!important}',
      '.movie-cover .btn-pill{border-radius:4px!important}',
      '.movie-cover .badge,.movie-cover .bg-primary,.movie-cover .text-primary{color:#fff!important;background:#e50914!important}',
      '.widget-header{margin-bottom:18px!important;padding-bottom:12px!important;border-bottom:1px solid #ffffff26!important}',
      '.widget-header .header-title,.widget-header .header-link{color:#fff!important;font-size:22px!important;font-weight:750!important}',
      '.widget-header .header-img{display:none!important}',
      '#series-episodes .widget-body>.row>div{margin:5px!important;border:1px solid #ffffff19!important;border-radius:5px!important;background:#1e1e1e!important;transition:border-color .18s ease,background .18s ease!important}',
      '#series-episodes .widget-body>.row>div:hover{border-color:#e50914!important;background:#242424!important}',
      '#series-episodes h2 a,#series-episodes a{color:#f5f5f1!important}',
      '.page-movie .entry-box-3{height:100%!important;border:1px solid #ffffff14!important;border-radius:5px!important;background:#1b1b1b!important}',
      '.page-movie .entry-box-3:hover{border-color:#e50914!important}',
      '.akwam-platform-embedded .breadcrumb{display:none!important}',
      '.breadcrumb{color:#c6c6c6!important;background:transparent!important}',
      '.breadcrumb a{color:#eee!important}',
      '.btn-primary,.btn-danger,.bg-primary,.bg-primary2{background-color:#e50914!important;border-color:#e50914!important}',
      '.form-control{border:1px solid #444!important;border-radius:4px!important;color:#fff!important;background:#202020!important}',
      '.main-footer{border-top:1px solid #ffffff1c!important;background:#101010!important;color:#bdbdbd!important}',
      '.plyr--video .plyr__control--overlaid{border-radius:50%!important;color:#fff!important;background:#e50914!important}',
      '.plyr--video .plyr__controls{background:linear-gradient(transparent,#000d)!important}',
      '@media(max-width:700px){.archive-cover{height:430px!important}.archive-cover .container{position:relative!important;display:block!important;padding:0 16px 16px!important}.archive-cover .row.pb-3{position:absolute!important;top:auto!important;right:16px!important;bottom:14px!important;left:16px!important;display:block!important;width:auto!important;height:auto!important;padding:0!important}.archive-cover .row.pb-3>.col-12,.archive-cover .row.pb-3>.col-12>.row{display:block!important;width:100%!important;height:auto!important;margin:0!important;padding:0!important}.archive-cover .row.pb-3 .col-md-auto,.archive-cover .row.pb-3 .col-md{width:100%!important;max-width:none!important;margin:0!important;padding:0!important}.archive-cover .main-category h1{font-size:34px!important;margin-bottom:10px!important}#filter{max-width:none!important}#filter>.row{display:flex!important;flex-wrap:nowrap!important;gap:8px!important;overflow-x:auto!important;margin:0!important;padding:0 0 4px!important;scrollbar-width:none!important}#filter>.row::-webkit-scrollbar{display:none!important}#filter>.row>div{width:46%!important;max-width:none!important;flex:0 0 46%!important;margin:0!important;padding:0!important}#filter .select2-container{width:100%!important}.page-archive>.container{padding:18px 16px 0!important}.page-archive .widget-body.row.flex-wrap{grid-template-columns:repeat(3,minmax(0,1fr))!important;gap:20px 10px!important}.entry-box-1 .labels{top:5px!important;right:5px!important;left:5px!important;gap:2px!important;flex-wrap:nowrap!important}.entry-box-1 .label{padding:3px!important;font-size:8px!important;white-space:nowrap!important}.akwam-poster-translation{min-height:42px!important;padding:20px 6px 6px!important;font-size:11px!important}.movie-cover{min-height:0!important}.movie-cover .row{grid-template-columns:minmax(105px,34%) minmax(0,1fr)!important;gap:15px!important;align-items:start!important;padding:62px 16px 22px!important}.movie-cover .row>.col-lg-2{grid-column:1/-1!important;width:100%!important}.movie-cover .row>.col-lg-7>.d-flex{flex-wrap:wrap!important;gap:6px!important}.movie-cover .badge-info{max-width:100%!important;white-space:normal!important}.movie-cover picture img{max-width:130px!important}.movie-cover .entry-title{font-size:23px!important}.widget-header .header-title,.widget-header .header-link{font-size:19px!important}}',
      '@media(max-width:700px){#filter>.row{display:flex!important;flex-flow:row nowrap!important;align-items:stretch!important;gap:8px!important;overflow-x:auto!important;overflow-y:hidden!important;overscroll-behavior-x:contain!important;scroll-snap-type:x proximity!important;scrollbar-width:thin!important;scrollbar-color:#e50914 #272727!important;margin:0!important;padding:0 0 6px!important}#filter>.row::-webkit-scrollbar{display:block!important;height:4px!important}#filter>.row::-webkit-scrollbar-thumb{border-radius:4px!important;background:#e50914!important}#filter>.row>div{width:auto!important;min-width:0!important;max-width:none!important;flex:0 0 min(40%,220px)!important;margin:0!important;padding:0!important;scroll-snap-align:start!important}#filter .select2-selection__rendered{overflow:hidden!important;text-overflow:ellipsis!important;white-space:nowrap!important}.entry-box-1 .entry-body{position:static!important;inset:auto!important;width:100%!important;padding:8px 2px 0!important;background:none!important;opacity:1!important;pointer-events:auto!important;transform:none!important;transition:none!important}.entry-box-1:hover{filter:none!important;transform:none!important}.entry-box-1:hover .entry-image img{transform:none!important}#series-episodes .widget-body>.row>div{width:calc(100% - 10px)!important;max-width:calc(100% - 10px)!important;box-sizing:border-box!important}}',
      '@media(max-width:700px){.entry-box-1 .actions .play{position:static!important;opacity:1!important;visibility:visible!important;pointer-events:auto!important;transform:none!important;transition:none!important}}',
      '@media(max-width:700px){.entry-box-1 .entry-body{position:absolute!important;inset:auto 0 0!important;visibility:hidden!important;opacity:0!important;pointer-events:none!important;transform:none!important}.entry-box-1:hover .entry-body{visibility:hidden!important;opacity:0!important;pointer-events:none!important}.entry-box-1:focus-within .entry-body{visibility:visible!important;opacity:1!important;pointer-events:auto!important}}',
      '@media(max-width:480px){.page-archive .widget-body.row.flex-wrap{grid-template-columns:repeat(2,minmax(0,1fr))!important;gap:20px 14px!important}}',
      '@media(prefers-reduced-motion:reduce){.entry-box-1,.entry-image img{transition:none!important}}'
    ].join('');
    (document.head || document.documentElement).appendChild(style);
  }

  installPlatformStyles();

  function rewriteAttributes(root) {
    const nodes = [];
    if (root.nodeType === 1) nodes.push(root);
    if (root.querySelectorAll) nodes.push(...root.querySelectorAll('[href],[src],[action]'));
    for (const node of nodes) {
      for (const attr of ['href','src','action']) {
        const value = node.getAttribute?.(attr);
        if (!value || /^(?:#|javascript:|data:|mailto:|tel:|blob:)/i.test(value)) continue;
        const rewritten = proxyUrl(value);
        if (rewritten !== value) node.setAttribute(attr, rewritten);
      }
      if (node.tagName === 'A' && node.hasAttribute('target') && node.getAttribute('target') !== '_self') {
        try {
          const destination = new URL(node.getAttribute('href'), location.href);
          if (destination.origin === location.origin &&
              (destination.pathname === routePath || destination.pathname.startsWith(routePath + '/'))) {
            node.setAttribute('target', '_self');
          }
        } catch (_) {}
      }
    }
  }

  const watchProgressStoragePrefix = 'akwam-watch-progress-v1:';
  let activeWatchProgress = null;
  const userPlaybackRequested = new WeakSet();
  const userProgressInteraction = new WeakSet();

  function readWatchProgress(seriesId) {
    try {
      const raw = localStorage.getItem(watchProgressStoragePrefix + seriesId) || '';
      if (!raw) return null;
      if (/^\/(?:episode\/\d+|watch\/\d+\/\d+)(?:\/|$)/.test(raw)) {
        return {episodePath:raw,episodeNumber:0,currentTime:0,duration:0};
      }
      const saved = JSON.parse(raw);
      if (typeof saved?.episodePath !== 'string' || !/^\/(?:episode\/\d+|watch\/\d+\/\d+)(?:\/|$)/.test(saved.episodePath)) return null;
      const currentTime = Number(saved.currentTime);
      const duration = Number(saved.duration);
      return {
        episodePath:saved.episodePath,
        episodeNumber:Number.isSafeInteger(Number(saved.episodeNumber)) ? Number(saved.episodeNumber) : 0,
        currentTime:Number.isFinite(currentTime) ? Math.max(0,currentTime) : 0,
        duration:Number.isFinite(duration) ? Math.max(0,duration) : 0
      };
    } catch (_) {
      return null;
    }
  }

  function writeWatchProgress(progress) {
    if (!progress) return;
    const now = Date.now();
    try {
      localStorage.setItem(progress.key, JSON.stringify({
        version:2,
        episodePath:progress.episodePath,
        episodeNumber:progress.episodeNumber,
        currentTime:Math.max(0,Number(progress.currentTime) || 0),
        duration:Math.max(0,Number(progress.duration) || 0),
        updatedAt:now
      }));
      progress.lastSavedAt = now;
    } catch (_) {}
  }

  function saveWatchProgress(video, force=false) {
    const progress = activeWatchProgress;
    const currentTime = Number(video.currentTime);
    const now = Date.now();
    if (!progress || !Number.isFinite(currentTime) || currentTime < 0 ||
        (!userPlaybackRequested.has(video) && !userProgressInteraction.has(video))) return;
    if (!force && now - progress.lastSavedAt < 5000) return;
    progress.currentTime = currentTime;
    const duration = Number(video.duration);
    if (Number.isFinite(duration) && duration > 0) progress.duration = duration;
    writeWatchProgress(progress);
  }

  function installWatchProgress() {
    const episodePath = location.pathname.slice(routePath.length) || '/';
    const episodePage = /^\/episode\/\d+(?:\/|$)/.test(episodePath);
    const watchPage = /^\/watch\/\d+\/\d+(?:\/|$)/.test(episodePath);
    const seriesLink = document.querySelector('.breadcrumb a[href*="/series/"], h1 a[href*="/series/"], a[href*="/series/"]');
    const seriesId = seriesLink && new URL(seriesLink.href, location.href).pathname.match(/\/series\/(\d+)(?:\/|$)/)?.[1];

    if ((episodePage || watchPage) && seriesId) {
      const episodeLink = episodePage
        ? null
        : document.querySelector('.breadcrumb a[href*="/episode/"], h2 a[href*="/episode/"], a[href*="/episode/"]');
      const episodeUrl = new URL(episodeLink?.href || location.href, location.href);
      const episodeRoute = watchPage
        ? location.pathname.match(/^\/(?:site|catalog)\/[^/]+(\/watch\/\d+\/\d+(?:\/.*)?)$/)
        : episodeUrl.pathname.match(/^\/(?:site|catalog)\/[^/]+(\/episode\/\d+(?:\/.*)?)$/);
      if (episodeRoute) {
        const saved = readWatchProgress(seriesId);
        const isSameEpisode = saved?.episodePath === episodeRoute[1];
        const labelNumber = String(episodeLink?.innerText || '').match(/\d+/g)?.at(-1);
        const pathNumber = episodeRoute[1].match(/episode[-_\s]*(\d+)/i)?.[1];
        activeWatchProgress = {
          key:watchProgressStoragePrefix + seriesId,
          seriesId,
          episodePath:episodeRoute[1],
          episodeNumber:Number(labelNumber || pathNumber || (isSameEpisode ? saved.episodeNumber : 0)) || 0,
          currentTime:isSameEpisode ? saved.currentTime : 0,
          duration:isSameEpisode ? saved.duration : 0,
          lastSavedAt:0
        };
        writeWatchProgress(activeWatchProgress);
      }
    }

    document.addEventListener('click', event => {
      const target = event.target?.nodeType === 1 ? event.target : event.target?.parentElement;
      const link = target?.closest?.('a[href]');
      if (!link) return;

      let destination;
      try { destination = new URL(link.href, location.href); }
      catch (_) { return; }
      if (destination.origin !== location.origin || episodePage || watchPage) return;
      const targetSeriesId = destination.pathname.match(/\/series\/(\d+)(?:\/|$)/)?.[1];
      if (!targetSeriesId) return;
      const saved = readWatchProgress(targetSeriesId);

      if (saved?.episodePath) {
        event.preventDefault();
        const resumeUrl = new URL(routePath + saved.episodePath, location.origin);
        if (parentOrigin && !seoMode) resumeUrl.searchParams.set('__parent', parentOrigin);
        location.assign(resumeUrl.href);
        return;
      }
      if (destination.hash !== '#series-episodes') return;

      const episodes = document.querySelector('#series-episodes') || document;
      const links = [...episodes.querySelectorAll('a[href*="/episode/"]')]
        .map(anchor => {
          try {
            const url = new URL(anchor.href, location.href);
            const segment = decodeURIComponent(url.pathname.split('/').filter(Boolean).at(-1) || '');
            const number = Number(segment.match(/\d+(?!.*\d)/)?.[0]);
            return {url, number};
          } catch (_) {
            return null;
          }
        })
        .filter(item => item && item.url.origin === location.origin &&
          item.url.pathname.includes('/episode/'));
      const firstEpisode = links.filter(item => Number.isFinite(item.number))
        .sort((a, b) => a.number - b.number)[0]?.url || links.at(-1)?.url;
      if (firstEpisode) {
        event.preventDefault();
        location.assign(proxyUrl(firstEpisode.href));
      }
    }, true);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', installWatchProgress, {once:true});
  } else {
    installWatchProgress();
  }

  const watchPage = /\/watch\/\d+\/\d+(?:\/|$)/.test(location.pathname);
  post('player-page', {watch:watchPage});
  if (watchPage) window.addEventListener('pagehide', () => post('player-immersive', {active:false}));

  if (watchPage) {
    const attachedVideos = new WeakSet();
    const adBreakVideos = new WeakSet();
    const adBreakStates = new WeakMap();
    const adBreakControllers = new Set();
    const startPositionApplied = new WeakSet();
    const advancedVideos = new WeakSet();
    const lastPlaybackPositions = new WeakMap();
    const seekGraceUntil = new WeakMap();
    const seekGraceMs = 1500;
    const nativeFullscreenUnavailable = new WeakSet();
    let nativeFullscreenPlayer = null;
    const adBreakIntervalSeconds = 10 * 60;
    const adBreakDurationSeconds = 45;
    const openingAdDurationSeconds = 15;
    const adFrameWatchdogTimeoutMs = 16000;
    const adFrameProbeTimeoutMs = 6000;
    const adErrorRetryDelayMs = 1200;
    const adMaxErrorRetries = 1;
    document.addEventListener('click', event => {
      const target = event.target?.nodeType === 1 ? event.target : event.target?.parentElement;
      const link = target?.closest?.('a[target="_blank"]');
      if (!link) return;
      event.preventDefault();
      event.stopImmediatePropagation();
    }, true);
    let nextEpisodeUrl = '';
    const screenOrientation = (() => {
      try { return typeof screen !== 'undefined' && screen && screen.orientation ? screen.orientation : null; }
      catch (_) { return null; }
    })();
    let playerWasFullscreen = false;
    let portraitHoldUntil = 0;

    function lockOrientation(mode) {
      if (!isSmartphone || !screenOrientation || typeof screenOrientation.lock !== 'function') return Promise.resolve(false);
      try {
        return Promise.resolve(screenOrientation.lock(mode)).then(() => true, () => false);
      } catch (_) {
        return Promise.resolve(false);
      }
    }

    function lockFullscreenLandscape() {
      portraitHoldUntil = 0;
      lockOrientation('landscape');
    }

    // Exiting fullscreen releases the orientation lock, so the platform must ask for
    // portrait again: once immediately (while the fullscreen document still holds the
    // lock) and again across the next frames, when the unlock has actually happened.
    function restorePlatformPortrait(duration = 2400) {
      if (!isSmartphone) return;
      portraitHoldUntil = Math.max(portraitHoldUntil, Date.now() + duration);
      lockOrientation('portrait');
      if (typeof setTimeout !== 'function') return;
      for (const delay of [180, 520, 1000, 1800]) {
        setTimeout(() => {
          if (Date.now() <= portraitHoldUntil && !document.fullscreenElement) lockOrientation('portrait');
        }, delay);
      }
    }

    function reassertPlatformPortrait() {
      if (!isSmartphone || Date.now() > portraitHoldUntil) return;
      if (document.fullscreenElement) return;
      if (/^portrait/.test(String(screenOrientation?.type || ''))) return;
      lockOrientation('portrait');
    }

    if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
      window.addEventListener('orientationchange', reassertPlatformPortrait);
      window.addEventListener('resize', reassertPlatformPortrait);
      try { screenOrientation?.addEventListener?.('change', reassertPlatformPortrait); } catch (_) {}
    }

    let episodeNeighbors = null;

    // Resolve the previous/next episode links once the watch page has rendered them.
    // Both the automatic end-of-episode advance and the manual transport buttons read
    // from here so they can never disagree about which episode comes next.
    function resolveEpisodeNeighbors() {
      if (episodeNeighbors && (episodeNeighbors.prev || episodeNeighbors.next)) return episodeNeighbors;
      if (document.readyState === 'loading') return {prev:'',next:''};

      const neighbors = {prev:'',next:''};
      for (const anchor of document.querySelectorAll('a[href*="/watch/"]')) {
        const label = String(anchor.innerText || '') + ' ' + String(anchor.getAttribute('aria-label') || '');
        const classList = anchor.classList;
        let direction = '';
        if (classList?.contains?.('justify-content-md-start') || /\bprev(?:ious)?\b|السابق|السابقة/i.test(label)) direction = 'prev';
        else if (classList?.contains?.('justify-content-md-end') || /\bnext\b|التالي|التالية/i.test(label)) direction = 'next';
        if (!direction || neighbors[direction]) continue;
        try {
          const url = new URL(anchor.href, location.href);
          if (url.origin === location.origin && url.pathname.startsWith(routePath + '/watch/')) {
            neighbors[direction] = url.href;
          }
        } catch (_) {}
      }
      episodeNeighbors = neighbors;
      return neighbors;
    }

    function resolveNextEpisode() {
      if (nextEpisodeUrl) return nextEpisodeUrl;
      if (document.readyState === 'loading') return '';
      nextEpisodeUrl = resolveEpisodeNeighbors().next;
      return nextEpisodeUrl;
    }

    function resolvePreviousEpisode() {
      if (document.readyState === 'loading') return '';
      return resolveEpisodeNeighbors().prev;
    }

    function markSeekGrace(video) {
      seekGraceUntil.set(video, Date.now() + seekGraceMs);
    }

    function seekGraceActive(video) {
      return (seekGraceUntil.get(video) || 0) > Date.now();
    }

    function advanceEpisode(video, ended=false) {
      if (advancedVideos.has(video)) return;
      const adBreak = adBreakStates.get(video);
      if (adBreak) {
        adBreak.updatePlaybackProgress(ended);
        if (adBreak.isActive()) return;
      }
      const currentPosition = Number(video.currentTime);
      if (!Number.isFinite(currentPosition)) return;
      const previousPosition = lastPlaybackPositions.get(video);
      lastPlaybackPositions.set(video,currentPosition);
      if (!ended) {
        if (video.seeking || seekGraceActive(video)) return;
        const threshold = video.duration - 70;
        const crossedThresholdDuringPlayback = Number.isFinite(video.duration) && video.duration > 70 &&
          Number.isFinite(previousPosition) && previousPosition < threshold && currentPosition >= threshold &&
          video.paused === false && !video.seeking;
        if (!crossedThresholdDuringPlayback) return;
      }
      if (!ended && adBreak?.willOccurBeforeEnd()) return;
      const nextUrl = resolveNextEpisode();
      if (!nextUrl) return;
      advancedVideos.add(video);
      location.assign(nextUrl);
    }

    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', resolveNextEpisode, {once:true});
    } else {
      resolveNextEpisode();
    }

    const immersiveStyle = document.createElement('style');
    immersiveStyle.textContent = '.akwam-immersive-page{overflow:hidden!important;background:#000!important}' +
      '.akwam-immersive-player{position:fixed!important;inset:0!important;z-index:2147483647!important;width:100vw!important;height:100vh!important;height:100dvh!important;max-width:none!important;max-height:none!important;margin:0!important;background:#000!important;box-sizing:border-box!important}' +
      '.akwam-immersive-player .plyr__video-wrapper{position:absolute!important;inset:0!important;width:100%!important;height:100%!important;padding:0!important;aspect-ratio:auto!important;border-radius:0!important;background:#000!important}' +
      '.akwam-immersive-player .plyr__video-wrapper video{position:absolute!important;inset:0!important;width:100%!important;height:100%!important;max-width:none!important;max-height:none!important;aspect-ratio:auto!important;object-fit:contain!important}' +
      '.akwam-immersive-player button[data-plyr="fullscreen"] .icon--not-pressed,.akwam-immersive-player button[data-plyr="fullscreen"] .label--not-pressed{display:none!important}' +
      '.akwam-immersive-player button[data-plyr="fullscreen"] .icon--pressed,.akwam-immersive-player button[data-plyr="fullscreen"] .label--pressed{display:block!important}' +
      '.akwam-ad-supported:not(.akwam-immersive-player){position:relative!important}' +
      '.akwam-ad-break{position:absolute!important;inset:0!important;z-index:2147483646!important;display:grid!important;place-items:center!important;overflow:hidden!important;background:radial-gradient(circle at 50% 35%,#1b2740,#07090f 68%)!important}' +
      '.akwam-ad-break-immersive{position:fixed!important;inset:0!important;z-index:2147483647!important}' +
      // The slot is hidden instead of unmounted so the loaded Social Bar stays alive
      // between breaks; unmounting the iframe would reload it and burn the network cap.
      '.akwam-ad-break.akwam-ad-idle{opacity:0!important;visibility:hidden!important;pointer-events:none!important}' +
      '.akwam-ad-frame-shell{position:absolute!important;inset:0!important;overflow:hidden!important;border:0!important;border-radius:0!important;background:transparent!important;box-shadow:none!important}' +
      '.akwam-ad-frame{display:block!important;width:100%!important;height:100%!important;border:0!important;background:transparent!important}' +
      '.akwam-ad-state{position:absolute!important;inset:0!important;z-index:3!important;display:grid!important;place-content:center!important;gap:12px!important;padding:24px!important;color:#fff!important;background:#07090fe8!important;text-align:center!important;font:500 14px/1.5 system-ui,sans-serif!important}' +
      '.akwam-ad-state[hidden]{display:none!important}' +
      '.akwam-ad-state[data-state="loaded"]{pointer-events:none!important}' +
      '.akwam-ad-spinner{width:28px!important;height:28px!important;margin:auto!important;border:3px solid #ffffff55!important;border-top-color:#e50914!important;border-radius:50%!important;animation:akwam-ad-spin .8s linear infinite!important}' +
      '@keyframes akwam-ad-spin{to{transform:rotate(360deg)}}' +
      '.akwam-ad-countdown{position:absolute!important;top:14px!important;left:14px!important;z-index:4!important;padding:8px 12px!important;border:1px solid #ffffff30!important;border-radius:8px!important;color:#fff!important;background:#000b!important;font:600 14px/1.4 system-ui,sans-serif!important;pointer-events:none!important}' +
      '.akwam-ad-progress{position:absolute!important;left:0!important;right:0!important;bottom:0!important;z-index:5!important;height:9px!important;overflow:hidden!important;background:#ffffffaa!important;box-shadow:0 0 14px #000b!important;pointer-events:none!important}' +
      '.akwam-ad-progress-fill{display:block!important;width:0;height:100%!important;background:linear-gradient(90deg,#ffbd00,#fff06a)!important;box-shadow:0 0 12px #ffcf33cc!important;transition:width 1s linear!important}' +
      '.akwam-ad-navigation{position:absolute!important;top:14px!important;right:14px!important;z-index:6!important;display:flex!important;gap:8px!important;direction:rtl!important;pointer-events:auto!important}' +
      '.akwam-ad-navigation[hidden]{display:none!important}' +
      '.akwam-ad-navigation button{padding:9px 12px!important;border:1px solid #ffffff45!important;border-radius:999px!important;color:#fff!important;background:#10150df2!important;box-shadow:0 4px 16px #0008!important;font:600 13px/1.2 system-ui,sans-serif!important;cursor:pointer!important}' +
      '.akwam-ad-navigation button:focus-visible{outline:2px solid #e50914!important;outline-offset:2px!important}' +
      '@media(max-width:600px){.akwam-ad-countdown{top:12px!important;left:12px!important;padding:6px 9px!important;font-size:12px!important}.akwam-ad-progress{height:8px!important}.akwam-ad-navigation{top:10px!important;right:10px!important;gap:6px!important}.akwam-ad-navigation button{padding:8px 10px!important;font-size:12px!important}}';
    (document.head || document.documentElement).appendChild(immersiveStyle);

    function setImmersive(player, active) {
      player.classList.toggle('akwam-immersive-player', active);
      document.documentElement.classList.toggle('akwam-immersive-page', active);
      const button = player.querySelector('button[data-plyr="fullscreen"]');
      if (button) button.setAttribute('aria-pressed', String(active));
      const customButton = player.querySelector('.akwam-player-fullscreen');
      if (customButton) {
        const label = active ? 'إنهاء ملء الشاشة' : 'ملء الشاشة';
        customButton.setAttribute('aria-label',label);
        customButton.setAttribute('aria-pressed',String(active));
        customButton.title = label;
      }
      post('player-immersive', {active});
      for (const controller of adBreakControllers) controller.syncPlacement();
    }

    function exitNativeFullscreen() {
      try {
        const exit = document.exitFullscreen();
        if (exit && typeof exit.catch === 'function') exit.catch(() => {});
      } catch (_) {}
    }

    function exitPlayerFullscreen(player) {
      // Ask the parent frame to rotate too; it is the top-level document and can hold
      // the orientation lock even when the player lives inside the iframe.
      post('player-orientation', {mode:'portrait'});
      let settled = false;
      let fallbackTimer;
      const isPortrait = () => /^portrait/.test(String(screenOrientation?.type || ''));
      const finish = () => {
        if (settled) return;
        settled = true;
        if (fallbackTimer) clearTimeout(fallbackTimer);
        try { screenOrientation?.removeEventListener?.('change', onOrientationChange); } catch (_) {}
        if (document.fullscreenElement === player) exitNativeFullscreen();
        else setImmersive(player,false);
        // Order matters: request portrait before exitNativeFullscreen() finishes, then
        // keep re-asserting it while the browser tears fullscreen down and unlocks.
        restorePlatformPortrait(2600);
      };
      const onOrientationChange = () => {
        if (isPortrait()) finish();
      };
      if (!screenOrientation || typeof screenOrientation.lock !== 'function' || typeof setTimeout !== 'function') {
        finish();
        return;
      }
      try { screenOrientation.addEventListener?.('change', onOrientationChange); } catch (_) {}
      // Keep fullscreen active until the device reports portrait. A lock can resolve
      // before a slow device has finished rotating, so use the change event as the cue.
      fallbackTimer = setTimeout(finish, 1600);
      lockOrientation('portrait').then(locked => {
        if (locked && isPortrait()) finish();
      });
    }

    function togglePlayerFullscreen(player) {
      if (document.fullscreenElement === player) {
        exitPlayerFullscreen(player);
        return;
      }
      if (nativeFullscreenPlayer === player) return;
      if (nativeFullscreenUnavailable.has(player)) {
        nativeFullscreenUnavailable.delete(player);
        setImmersive(player,false);
        restorePlatformPortrait();
        return;
      }

      const requestFullscreen = player.requestFullscreen;
      if (typeof requestFullscreen !== 'function') {
        const active = player.classList.contains('akwam-immersive-player');
        setImmersive(player,!active);
        if (active) {
          restorePlatformPortrait();
        }
        return;
      }

      setImmersive(player,true);
      nativeFullscreenPlayer = player;
      try {
        const request = requestFullscreen.call(player,{navigationUI:'hide'});
        if (request && typeof request.catch === 'function') {
          request.catch(() => {
            if (nativeFullscreenPlayer === player) nativeFullscreenPlayer = null;
            nativeFullscreenUnavailable.add(player);
          });
        }
      } catch (_) {
        nativeFullscreenPlayer = null;
        nativeFullscreenUnavailable.add(player);
      }
    }

    document.addEventListener('fullscreenchange', () => {
      if (document.fullscreenElement) {
        const element = document.fullscreenElement;
        const player = nativeFullscreenPlayer === element || element.classList?.contains('plyr') ? element : null;
        if (player) {
          playerWasFullscreen = true;
          lockFullscreenLandscape();
        }
        return;
      }
      if (!playerWasFullscreen) return;
      playerWasFullscreen = false;
      const player = nativeFullscreenPlayer;
      nativeFullscreenPlayer = null;
      if (player) {
        nativeFullscreenUnavailable.delete(player);
        setImmersive(player,false);
      }
      restorePlatformPortrait();
    }, true);

    document.addEventListener('click', event => {
      const target = event.target?.nodeType === 1 ? event.target : event.target?.parentElement;
      const button = target?.closest?.('button[data-plyr="fullscreen"]');
      const player = button?.closest?.('.plyr');
      if (!player) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      togglePlayerFullscreen(player);
    }, true);

    document.addEventListener('keydown', event => {
      if (event.key !== 'Escape') return;
      const player = document.querySelector('.plyr.akwam-immersive-player');
      if (!player) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      if (document.fullscreenElement === player) {
        exitPlayerFullscreen(player);
      } else {
        nativeFullscreenUnavailable.delete(player);
        setImmersive(player, false);
        restorePlatformPortrait();
      }
    }, true);

    function applyEpisodeStartPosition(video) {
      if (!userPlaybackRequested.has(video) || startPositionApplied.has(video) || video.readyState < 1) return;
      const duration = Number(video.duration);
      if (!Number.isFinite(duration) || duration <= 0) return;
      const savedTime = activeWatchProgress?.currentTime || 0;
      const requestedTime = savedTime > 0 ? savedTime : (duration > 85 ? 85 : 0);
      const target = Math.min(requestedTime, Math.max(0,duration - 0.25));
      startPositionApplied.add(video);
      if (Math.abs(Number(video.currentTime) - target) < 1) {
        return;
      }
      try {
        video.currentTime = target;
        lastPlaybackPositions.set(video,target);
        if (activeWatchProgress) activeWatchProgress.currentTime = target;
      } catch (_) {
        startPositionApplied.delete(video);
      }
    }

    function installAdBreak(video) {
      const player = video.closest('.plyr');
      if (!player || adBreakVideos.has(video)) return;
      adBreakVideos.add(video);
      player.classList.add('akwam-ad-supported');

      const overlay = document.createElement('div');
      overlay.className = 'akwam-ad-break akwam-ad-idle';
      overlay.setAttribute('role','region');
      overlay.setAttribute('aria-label','إعلان');

      const adFrameShell = document.createElement('div');
      adFrameShell.className = 'akwam-ad-frame-shell';
      let adFrame = null;
      const adState = document.createElement('div');
      adState.className = 'akwam-ad-state';
      adState.setAttribute('role','status');
      adState.setAttribute('aria-live','polite');
      adState.hidden = true;
      const adSpinner = document.createElement('span');
      adSpinner.className = 'akwam-ad-spinner';
      adSpinner.setAttribute('aria-hidden','true');
      const adStateMessage = document.createElement('span');
      adState.append(adSpinner,adStateMessage);
      adFrameShell.appendChild(adState);
      const adProgress = document.createElement('div');
      adProgress.className = 'akwam-ad-progress';
      adProgress.setAttribute('role','progressbar');
      adProgress.setAttribute('aria-label','تقدم الإعلان');
      adProgress.setAttribute('aria-valuemin','0');
      adProgress.setAttribute('aria-valuemax','100');
      adProgress.setAttribute('aria-valuenow','0');
      const adProgressFill = document.createElement('span');
      adProgressFill.className = 'akwam-ad-progress-fill';
      adProgress.appendChild(adProgressFill);
      adFrameShell.appendChild(adProgress);

      const adNavigation = document.createElement('div');
      adNavigation.className = 'akwam-ad-navigation';
      adNavigation.hidden = true;
      adNavigation.setAttribute('aria-label','التنقل داخل الإعلان');
      const adReturnButton = document.createElement('button');
      adReturnButton.type = 'button';
      adReturnButton.textContent = 'العودة للإعلان';
      adReturnButton.setAttribute('aria-label','العودة إلى إعلان Social Bar');
      const adContinueButton = document.createElement('button');
      adContinueButton.type = 'button';
      adContinueButton.textContent = 'متابعة الفيديو';
      adContinueButton.setAttribute('aria-label','إغلاق الإعلان ومتابعة الفيديو');
      adNavigation.append(adReturnButton,adContinueButton);
      adFrameShell.appendChild(adNavigation);

      const countdownLabel = document.createElement('div');
      countdownLabel.className = 'akwam-ad-countdown';
      countdownLabel.setAttribute('aria-live','assertive');
      overlay.appendChild(adFrameShell);
      overlay.appendChild(countdownLabel);

      let nextAdBreakAt = adBreakIntervalSeconds;
      let consecutiveAdFailures = 0;
      let secondsRemaining = 0;
      let adDurationSeconds = 0;
      let savedPosition = 0;
      let shouldResume = false;
      let adActive = false;
      let adReady = false;
      let openingAdShown = false;
      let openingAdPendingPlayback = false;
      let adStateName = 'loading';
      let adWatchdogTimer = null;
      let adRetryTimer = null;
      let adErrorRetries = 0;
      let adSettled = false;
      let adNavigationActive = false;
      let adReturning = false;

      function clearAdTimers() {
        if (adWatchdogTimer !== null) clearTimeout(adWatchdogTimer);
        adWatchdogTimer = null;
        if (adRetryTimer !== null) clearTimeout(adRetryTimer);
        adRetryTimer = null;
      }

      function setAdState(name,message) {
        adStateName = name;
        adState.setAttribute('data-state',name);
        adState.hidden = name === 'loaded';
        adStateMessage.textContent = message;
      }

      function makeAdFrame(sandbox) {
        const frame = document.createElement('iframe');
        frame.className = 'akwam-ad-frame';
        frame.setAttribute('title','إعلان ممول');
        frame.setAttribute('loading','eager');
        frame.setAttribute('referrerpolicy','strict-origin-when-cross-origin');
        frame.setAttribute('sandbox',sandbox);
        return frame;
      }

      // The worker serves one persistent Social Bar slot. While it has a visible
      // creative the frame is reused, so later breaks do not reload the network
      // script and burn the per-visitor cap. When a break produced no creative the
      // next show message asks the shell to reload instead of leaving a dead slot.
      function adFrameUrl() {
        try {
          const url = new URL('/__bridge/ad-frame', workerOrigin);
          if (adFrameParentOrigin) url.searchParams.set('p', adFrameParentOrigin);
          return url.href;
        } catch (_) {
          return '';
        }
      }

      function ensureAdFrame() {
        if (adFrame) return adFrame;
        const src = adFrameUrl();
        if (!src) return null;
        const frame = makeAdFrame('allow-scripts allow-same-origin allow-forms allow-popups allow-popups-to-escape-sandbox');
        adFrame = frame;
        window.removeEventListener?.('message',handleAdMessage);
        window.addEventListener('message',handleAdMessage);
        frame.addEventListener('error',() => {
          if (adFrame === frame) {
            adReady = false;
            if (adActive) settleAd('failed');
          }
        });
        frame.src = src;
        adFrameShell.insertBefore(frame,adState);
        return frame;
      }

      function askForAd() {
        const frame = ensureAdFrame();
        if (!frame) return false;
        try {
          frame.contentWindow?.postMessage({source:'akwam-ad-host',action:'show'},'*');
        } catch (_) {}
        return true;
      }

      function settleAd(outcome) {
        if (outcome === 'ready' || outcome === 'loaded') {
          const wasReady = adReady;
          adSettled = true;
          clearAdTimers();
          consecutiveAdFailures = 0;
          adReady = true;
          setAdState('loaded','');
          if (adActive && !wasReady) {
            updateCountdown();
            restartTicker();
          }
          return;
        }
        if (!adActive) return;
        adSettled = true;
        clearAdTimers();
        consecutiveAdFailures++;
        const retryDelaySeconds = Math.min(adBreakIntervalSeconds, 60 * 2 ** (consecutiveAdFailures - 1));
        if (Number.isFinite(savedPosition)) nextAdBreakAt = savedPosition + retryDelaySeconds;
        closeAdBreak();
      }

      // A script error is usually transient (blocked request, flaky mobile network,
      // slow CDN). Give the shell one short retry inside the same break before the
      // slot closes silently, so a single failed request no longer costs the break.
      function retryAdAfterError() {
        if (!adActive || adReady) return;
        adErrorRetries++;
        if (adErrorRetries > adMaxErrorRetries) {
          settleAd('failed');
          return;
        }
        clearAdTimers();
        adReady = false;
        setAdState('loading','جارٍ إعادة محاولة تحميل الإعلان…');
        updateCountdown();
        adRetryTimer = setTimeout(() => {
          adRetryTimer = null;
          if (!adActive || adReady) return;
          askForAd();
          adWatchdogTimer = setTimeout(() => {
            if (adActive && !adReady) settleAd('failed');
          }, adFrameProbeTimeoutMs);
        }, adErrorRetryDelayMs);
      }

      function handleAdMessage(event) {
        if (!adFrame || event.source !== adFrame.contentWindow) return;
        const data = event.data;
        if (!data || data.source !== 'akwam-ad-frame') return;
        if (data.state === 'navigation') {
          if (!adSettled && adActive) settleAd('ready');
          adReturning = false;
          adNavigationActive = true;
          adNavigation.hidden = false;
          if (adActive) updateCountdown();
        } else if (data.state === 'ready') {
          if (adReturning) {
            adReturning = false;
            adNavigationActive = false;
            adNavigation.hidden = true;
            adReady = true;
            setAdState('loaded','');
            if (adActive) updateCountdown();
          } else {
            settleAd('ready');
          }
        } else if (data.state === 'empty' || data.state === 'error') {
          if (adReturning) {
            adReturning = false;
            adNavigationActive = true;
            adNavigation.hidden = false;
            setAdState('error','تعذر إعادة تحميل الإعلان. يمكنك متابعة الفيديو.');
            if (adActive) updateCountdown();
          } else if (data.state === 'error') {
            adReady = false;
            if (adActive) retryAdAfterError();
          } else {
            // No creative to show: never hold playback on a blank slot.
            adReady = false;
            if (adActive) settleAd('failed');
          }
        } else if (data.state === 'boot') {
          if (adActive) setAdState('loading',adReturning ? 'جارٍ العودة إلى الإعلان…' : 'جارٍ تحميل الإعلان…');
        }
      }

      function finishSeeking() {
        const currentPosition = Number(video.currentTime);
        if (!Number.isFinite(currentPosition)) return;
        if (adActive || !openingAdShown || currentPosition < nextAdBreakAt) return;
        nextAdBreakAt = currentPosition + adBreakIntervalSeconds;
        openAdBreak();
      }

      function updateCountdown() {
        if (adNavigationActive) {
          adProgress.setAttribute('aria-valuetext','موقع المعلن مفتوح داخل إطار الإعلان');
          countdownLabel.textContent = 'تتصفح موقع المعلن داخل مشغل الفيديو';
          return;
        }
        if (!adReady) {
          adProgressFill.style.width = '0%';
          adProgress.setAttribute('aria-valuenow','0');
          adProgress.setAttribute('aria-valuetext','جارٍ تحميل الإعلان');
          countdownLabel.textContent = 'إعلان ممول — جارٍ تحميل الإعلان…';
          return;
        }
        const progress = adDurationSeconds > 0
          ? Math.max(0,Math.min(1,(adDurationSeconds - secondsRemaining) / adDurationSeconds))
          : 0;
        adProgressFill.style.width = (progress * 100).toFixed(1) + '%';
        adProgress.setAttribute('aria-valuenow',String(Math.round(progress * 100)));
        adProgress.setAttribute('aria-valuetext','تبقى ' + Math.max(0,secondsRemaining) + ' ثانية');
        countdownLabel.textContent = 'إعلان ممول — سيستأنف الفيديو خلال ' + secondsRemaining + ' ثوانٍ';
      }

      function resumePlayback() {
        try {
          const playback = video.play();
          if (playback && typeof playback.catch === 'function') playback.catch(() => {});
        } catch (_) {}
      }

      function closeAdBreak() {
        clearAdTimers();
        adNavigationActive = false;
        adReturning = false;
        adNavigation.hidden = true;
        // Keep the iframe mounted and loaded; only the curtain goes away.
        overlay.className = 'akwam-ad-break akwam-ad-idle';
        adActive = false;
        adSettled = false;
        if (openingAdPendingPlayback) {
          openingAdPendingPlayback = false;
          resumePlayback();
          return;
        }
        if (!shouldResume) {
          if (video.ended) advanceEpisode(video,true);
          return;
        }
        try { video.currentTime = savedPosition; }
        catch (_) {}
        resumePlayback();
      }

      function openAdBreak(durationSeconds=adBreakDurationSeconds) {
        const firstLoad = !adFrame;
        adActive = true;
        adSettled = false;
        adErrorRetries = 0;
        adNavigationActive = false;
        adReturning = false;
        adNavigation.hidden = true;
        savedPosition = Number.isFinite(video.currentTime) ? video.currentTime : 0;
        shouldResume = video.paused === false && !video.ended;
        if (shouldResume) video.pause();
        adDurationSeconds = Math.max(0,Math.floor(Number(durationSeconds) || 0));
        secondsRemaining = adDurationSeconds;
        overlay.className = 'akwam-ad-break';
        if (overlay.parentElement !== player) {
          try { overlay.remove(); } catch (_) {}
          player.appendChild(overlay);
        }
        syncPlacement();
        setAdState(adReady ? 'loaded' : 'loading', adReady ? '' : 'جارٍ تحميل الإعلان…');
        askForAd();
        updateCountdown();
        clearAdTimers();
        adWatchdogTimer = setTimeout(() => {
          if (adActive && !adReady) settleAd('failed');
        }, firstLoad ? adFrameWatchdogTimeoutMs : adFrameProbeTimeoutMs);
        restartTicker();
      }

      // Keep an active ad attached to the player subtree: that is the only subtree the
      // browser renders during native fullscreen.
      function syncPlacement() {
        if (!adActive) return;
        const immersive = document.fullscreenElement === player || player.classList.contains('akwam-immersive-player');
        overlay.className = immersive ? 'akwam-ad-break akwam-ad-break-immersive' : 'akwam-ad-break';
      }

      // The fifteen-second preroll is shown once, before the episode itself starts, so
      // skipping the intro can never bypass it.
      function showOpeningAd() {
        if (openingAdShown || adActive) return false;
        openingAdShown = true;
        openingAdPendingPlayback = true;
        openAdBreak(openingAdDurationSeconds);
        return true;
      }

      function updatePlaybackProgress(endedEvent=false) {
        if (adActive) return;
        const currentPosition = Number(video.currentTime);
        if (video.ended) {
          if (endedEvent && Number.isFinite(currentPosition) && currentPosition >= nextAdBreakAt) {
            nextAdBreakAt = currentPosition + adBreakIntervalSeconds;
            openAdBreak();
          }
          return;
        }
        if (video.seeking) return;
        if (video.paused !== false || video.readyState < 2) {
          return;
        }
        if (!openingAdShown) {
          showOpeningAd();
          return;
        }
        if (currentPosition >= nextAdBreakAt) {
          nextAdBreakAt = currentPosition + adBreakIntervalSeconds;
          openAdBreak();
        }
      }

      function willOccurBeforeEnd() {
        if (adActive || !openingAdShown || video.paused !== false || video.ended || video.seeking || !Number.isFinite(video.duration)) return false;
        const remainingMediaSeconds = video.duration - Number(video.currentTime);
        const playbackRate = Number(video.playbackRate) || 1;
        const remainingPlaybackSeconds = remainingMediaSeconds / playbackRate;
        const remainingAdSeconds = nextAdBreakAt - Number(video.currentTime);
        return remainingMediaSeconds > 0 && remainingAdSeconds > 0 && remainingAdSeconds <= remainingPlaybackSeconds;
      }

      const controller = {
        updatePlaybackProgress,
        showOpeningAd,
        syncPlacement,
        isActive:() => adActive,
        willOccurBeforeEnd
      };
      adBreakStates.set(video, controller);
      adBreakControllers.add(controller);

      video.addEventListener('seeked',finishSeeking);

      let tickHandle = null;
      function tick() {
        if (adActive) {
          if (!adReady || adNavigationActive) return;
          secondsRemaining = Math.max(0,secondsRemaining - 1);
          updateCountdown();
          if (secondsRemaining === 0) closeAdBreak();
          return;
        }
        updatePlaybackProgress();
      }
      // Restart the one-second ticker whenever an ad opens so its first tick —
      // and therefore its first countdown step — is a full second away.
      function restartTicker() {
        if (tickHandle !== null && typeof clearInterval === 'function') {
          try { clearInterval(tickHandle); } catch (_) {}
        }
        tickHandle = setInterval(tick,1000);
      }
      restartTicker();

      adReturnButton.addEventListener('click',() => {
        if (!adFrame || !adActive) return;
        adReturning = true;
        adNavigationActive = true;
        adReady = false;
        adNavigation.hidden = false;
        setAdState('loading','جارٍ العودة إلى الإعلان…');
        const src = adFrameUrl();
        if (src) adFrame.src = src;
        else setAdState('error','تعذر إعادة تحميل الإعلان. يمكنك متابعة الفيديو.');
        updateCountdown();
      });
      adContinueButton.addEventListener('click',closeAdBreak);
    }

    let customPlayerStyle;

    function installCustomPlayer(video) {
      const player = video.closest('.plyr');
      if (!player || player.dataset?.akwamCustomReady === '1') return;
      if (!player.querySelector('.plyr__video-wrapper')) return;

      if (!customPlayerStyle) {
        customPlayerStyle = document.createElement('style');
        customPlayerStyle.textContent = '.akwam-custom-player .plyr__controls,.akwam-custom-player .plyr__control--overlaid{display:none!important}' +
          '.akwam-custom-player:not(.akwam-immersive-player){position:relative!important}' +
          '.akwam-custom-player .akwam-player-ui{position:absolute;inset:0;z-index:20;color:#fff;font:500 14px/1.4 system-ui,sans-serif;direction:rtl;pointer-events:none}' +
          '.akwam-player-title{position:absolute;top:0;left:0;right:0;padding:16px 20px 34px;background:linear-gradient(#000b,transparent);font-size:15px;font-weight:700;text-align:right;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}' +
          '.akwam-player-center{position:absolute;inset:0;z-index:2;display:flex;align-items:center;justify-content:center;pointer-events:none}' +
          '.akwam-player-cluster{display:flex;align-items:center;justify-content:center;gap:12px;direction:ltr;pointer-events:none;transition:opacity .22s ease}' +
          '.akwam-custom-player .akwam-player-button{width:40px!important;height:40px!important;display:grid;place-items:center;padding:0;border:0;border-radius:50%;background:transparent;color:inherit;cursor:pointer;pointer-events:auto;transition:background .15s ease,transform .15s ease}' +
          '.akwam-custom-player .akwam-player-button:hover{background:#ffffff22;transform:scale(1.06)}' +
          '.akwam-custom-player .akwam-player-button:focus{outline:none}' +
          '.akwam-custom-player .akwam-player-button:focus-visible{outline:2px solid #e50914;outline-offset:3px}' +
          '.akwam-custom-player .akwam-player-button svg{width:20px;height:20px;fill:none;stroke:currentColor;stroke-width:1.9;stroke-linecap:round;stroke-linejoin:round}' +
          '.akwam-custom-player .akwam-player-button[disabled]{opacity:.32!important;cursor:default;pointer-events:none}' +
          '.akwam-custom-player .akwam-player-button:active{transform:scale(.94)}' +
          '.akwam-custom-player .akwam-player-skip{width:auto!important;min-width:46px!important;gap:2px;padding:0 7px!important;border-radius:10px!important;grid-auto-flow:column;grid-auto-columns:auto;justify-content:center}' +
          '.akwam-custom-player .akwam-player-skip svg{width:17px;height:17px}' +
          '.akwam-custom-player .akwam-skip-amount{font-size:10px;font-weight:700;letter-spacing:.2px}' +
          '.akwam-player-flash{position:absolute;top:50%;z-index:5;display:grid;place-items:center;width:88px;height:88px;border-radius:50%;background:#080c08c9;border:1px solid #ffffff2b;box-shadow:0 10px 30px #0007;color:#fff;pointer-events:none;opacity:0;transform:translate(-50%,-50%) scale(.85);transition:opacity .16s ease,transform .16s ease;backdrop-filter:blur(4px)}' +
          '.akwam-player-flash.is-visible{opacity:1;transform:translate(-50%,-50%) scale(1)}' +
          '.akwam-player-flash svg{width:30px;height:30px;margin-top:12px;fill:none;stroke:currentColor;stroke-width:1.9;stroke-linecap:round;stroke-linejoin:round}' +
          '.akwam-player-flash span{font-size:10px;font-weight:600;margin-bottom:12px;white-space:nowrap}' +
          '.akwam-player-center .akwam-player-button{background:#0a0f0ad6;border:1px solid #ffffff2e;box-shadow:0 8px 22px #0007;backdrop-filter:blur(6px)}' +
          '.akwam-player-center .akwam-player-button:hover{background:#ffffff26}' +
          '.akwam-player-center .akwam-player-center-button{background:#e50914;border:0;color:#fff}' +
          '.akwam-player-center .akwam-player-center-button:hover{background:#b20710}' +
          '.akwam-custom-player .akwam-player-center-button{width:76px!important;height:76px!important;background:#e50914;color:#fff;box-shadow:0 8px 32px #0008}' +
          '.akwam-custom-player .akwam-player-center-button:hover{background:#b20710}' +
          '.akwam-custom-player .akwam-player-center-button svg{width:32px;height:32px}' +
          '.akwam-player-center-button[hidden],.akwam-player-button[hidden]{display:none!important}' +
          '.akwam-player-controls{position:absolute;left:0;right:0;bottom:0;display:flex;flex-direction:column;gap:8px;padding:28px 18px calc(12px + env(safe-area-inset-bottom));background:linear-gradient(transparent,#000d 34%,#000e);pointer-events:auto;opacity:1;transition:opacity .22s ease}' +
          '.akwam-custom-player .akwam-player-seek{width:100%!important;height:6px!important;margin:0!important;appearance:none!important;border:0!important;border-radius:9px!important;background:linear-gradient(to right,#e50914 0%,#e50914 var(--akwam-progress,0%),#ffffff66 var(--akwam-progress,0%),#ffffff66 100%)!important;cursor:pointer;direction:ltr}' +
          '.akwam-custom-player .akwam-player-seek::-webkit-slider-thumb{width:13px;height:13px;appearance:none;border:0;border-radius:50%;background:#e50914;box-shadow:0 1px 5px #0008}' +
          '.akwam-custom-player .akwam-player-seek::-moz-range-thumb{width:13px;height:13px;border:0;border-radius:50%;background:#e50914;box-shadow:0 1px 5px #0008}' +
          '.akwam-player-row{display:flex;align-items:center;gap:8px;min-height:40px;direction:ltr}' +
          '.akwam-player-time{min-width:94px;color:#fff;font-size:12px;font-variant-numeric:tabular-nums;text-align:center;direction:ltr}' +
          '.akwam-player-spacer{flex:1}' +
          '.akwam-player-volume{display:flex;align-items:center;gap:4px}' +
          '.akwam-custom-player .akwam-player-volume-range{width:82px!important;height:4px!important;appearance:none!important;accent-color:#e50914;cursor:pointer}' +
          '.akwam-player-settings{position:absolute;right:18px;bottom:86px;z-index:2;width:min(270px,calc(100% - 36px));padding:12px;border:1px solid #ffffff20;border-radius:12px;background:#10130ff2;box-shadow:0 10px 35px #0009;pointer-events:auto;backdrop-filter:blur(12px)}' +
          '.akwam-player-settings[hidden]{display:none!important}' +
          '.akwam-player-settings-title{margin:0 0 8px;color:#e50914;font-size:13px;font-weight:700}' +
          '.akwam-player-setting{display:flex;align-items:center;justify-content:space-between;gap:14px;padding:6px 0;color:#fff;font-size:13px}' +
          '.akwam-player-setting select{max-width:132px;padding:7px 9px;border:1px solid #ffffff24;border-radius:7px;background:#22271f;color:#fff;font:inherit;direction:ltr}' +
          '.akwam-custom-player.akwam-controls-hidden .akwam-player-controls,.akwam-custom-player.akwam-controls-hidden .akwam-player-title,.akwam-custom-player.akwam-controls-hidden .akwam-player-center{opacity:0;pointer-events:none}' +
          '.akwam-custom-player.akwam-controls-hidden .akwam-player-center .akwam-player-button{pointer-events:none}' +
          '@media(max-width:600px){.akwam-player-controls{gap:6px;padding:24px 10px calc(8px + env(safe-area-inset-bottom))}.akwam-player-row{gap:2px;min-height:36px}.akwam-custom-player .akwam-player-button{width:34px!important;height:34px!important}.akwam-custom-player .akwam-player-button svg{width:19px;height:19px}.akwam-custom-player .akwam-player-skip{min-width:38px!important;padding:0 4px!important}.akwam-custom-player .akwam-player-skip svg{width:15px;height:15px}.akwam-custom-player .akwam-skip-amount{font-size:9px}.akwam-player-time{min-width:58px;font-size:10px}.akwam-custom-player .akwam-player-volume,.akwam-custom-player .akwam-player-pip{display:none!important}.akwam-player-cluster{gap:6px}.akwam-custom-player .akwam-player-center .akwam-player-button{width:38px!important;height:38px!important}.akwam-custom-player .akwam-player-center .akwam-player-button svg{width:18px;height:18px}.akwam-player-center .akwam-player-skip{min-width:42px!important;padding:0 4px!important}.akwam-player-center .akwam-player-skip svg{width:15px;height:15px}.akwam-custom-player .akwam-player-center .akwam-player-center-button{width:58px!important;height:58px!important}.akwam-custom-player .akwam-player-center .akwam-player-center-button svg{width:28px;height:28px}.akwam-player-flash{width:64px;height:64px}.akwam-player-flash svg{width:24px;height:24px;margin-top:8px}.akwam-player-flash span{margin-bottom:8px;font-size:8px}.akwam-player-settings{right:10px;bottom:76px}}' +
          '@media(prefers-reduced-motion:reduce){.akwam-player-button,.akwam-player-controls{transition:none}}';
        (document.head || document.documentElement).appendChild(customPlayerStyle);
      }

      player.dataset.akwamCustomReady = '1';
      player.classList.add('akwam-custom-player');
      const ui = document.createElement('div');
      ui.className = 'akwam-player-ui';
      ui.setAttribute('dir','rtl');

      const heading = document.createElement('div');
      heading.className = 'akwam-player-title';
      const titleParts = [document.querySelector('h1')?.textContent,document.querySelector('h2')?.textContent]
        .map(value => String(value || '').trim()).filter(Boolean);
      heading.textContent = titleParts.join(' - ') || document.title.split('|')[0].trim();

      const playPath = '<path d="M9 5.5v13L19 12 9 5.5Z" fill="currentColor" stroke="none"/>';
      const pausePath = '<path d="M7.5 5h3.5v14H7.5zM14 5h3.5v14H14z" fill="currentColor" stroke="none"/>';
      function makeButton(name,label,path) {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'akwam-player-button akwam-player-' + name;
        button.setAttribute('aria-label',label);
        button.title = label;
        button.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true">' + path + '</svg>';
        return button;
      }

      // YouTube-style ten-second skip: two chevrons plus the amount so the jump is
      // readable at a glance without relying on tooltips.
      const back10Path = '<path d="M11 7 6.5 12 11 17"/><path d="M17 7l-4.5 5 4.5 5"/>';
      const forward10Path = '<g transform="translate(24 0) scale(-1 1)"><path d="M11 7 6.5 12 11 17"/><path d="M17 7l-4.5 5 4.5 5"/></g>';
      const previousEpisodePath = '<path d="M7 5v14"/><path d="M19 5 9.5 12 19 19Z" fill="currentColor" stroke="none"/>';
      const nextEpisodePath = '<path d="M17 5v14"/><path d="M5 5l9.5 7L5 19Z" fill="currentColor" stroke="none"/>';
      function makeSkipButton(name,label,path) {
        const button = makeButton(name,label,path);
        button.classList.add('akwam-player-skip');
        const amount = document.createElement('span');
        amount.className = 'akwam-skip-amount';
        amount.textContent = '10';
        button.appendChild(amount);
        return button;
      }

      // The coloured play button anchors a centre cluster: the episode neighbours and
      // the ten-second skips sit on either side of it, over the picture, instead of
      // crowding the bottom bar.
      const center = document.createElement('div');
      center.className = 'akwam-player-center';
      const cluster = document.createElement('div');
      cluster.className = 'akwam-player-cluster';
      cluster.setAttribute('role','group');
      cluster.setAttribute('aria-label','أزرار التشغيل والتنقل');
      const previousButton = makeButton('previous-episode','الحلقة السابقة',previousEpisodePath);
      const back10Button = makeSkipButton('back-10','رجوع 10 ثوانٍ',back10Path);
      const centerButton = makeButton('center-button','تشغيل الفيديو',playPath);
      centerButton.classList.add('akwam-player-center-button');
      centerButton.classList.add('akwam-player-play');
      const forward10Button = makeSkipButton('forward-10','تقديم 10 ثوانٍ',forward10Path);
      const nextButton = makeButton('next-episode','الحلقة التالية',nextEpisodePath);
      cluster.append(previousButton,back10Button,centerButton,forward10Button,nextButton);
      center.appendChild(cluster);

      const controls = document.createElement('div');
      controls.className = 'akwam-player-controls';
      const seek = document.createElement('input');
      seek.className = 'akwam-player-seek';
      seek.type = 'range';
      seek.min = '0';
      seek.max = '1000';
      seek.step = '1';
      seek.value = '0';
      seek.setAttribute('aria-label','موضع التشغيل');

      const row = document.createElement('div');
      row.className = 'akwam-player-row';
      const time = document.createElement('span');
      time.className = 'akwam-player-time';
      time.textContent = '00:00 / 00:00';
      const volume = document.createElement('div');
      volume.className = 'akwam-player-volume';
      const muteButton = makeButton('mute','تشغيل الصوت','<path d="M4 9v6h4l5 4V5L8 9H4Z" fill="currentColor" stroke="none"/><path d="M16 9l5 6m0-6-5 6"/>');
      const volumeRange = document.createElement('input');
      volumeRange.className = 'akwam-player-volume-range';
      volumeRange.type = 'range';
      volumeRange.min = '0';
      volumeRange.max = '1';
      volumeRange.step = '0.05';
      volumeRange.value = '1';
      volumeRange.setAttribute('aria-label','مستوى الصوت');
      volume.append(muteButton,volumeRange);
      const spacer = document.createElement('span');
      spacer.className = 'akwam-player-spacer';
      const settingsButton = makeButton('settings-toggle','إعدادات المشغل','<path d="M12 8.5a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7Z"/><path d="m19.4 15 .1.1a1.7 1.7 0 1 1-2.4 2.4l-.1-.1a1.7 1.7 0 0 0-2.9 1.2v.2a1.7 1.7 0 1 1-3.4 0v-.2a1.7 1.7 0 0 0-2.9-1.2l-.1.1a1.7 1.7 0 1 1-2.4-2.4l.1-.1a1.7 1.7 0 0 0-1.2-2.9H4a1.7 1.7 0 1 1 0-3.4h.2a1.7 1.7 0 0 0 1.2-2.9l-.1-.1a1.7 1.7 0 1 1 2.4-2.4l.1.1a1.7 1.7 0 0 0 2.9-1.2V2a1.7 1.7 0 1 1 3.4 0v.2a1.7 1.7 0 0 0 2.9 1.2l.1-.1a1.7 1.7 0 1 1 2.4 2.4l.1.1a1.7 1.7 0 0 0 1.2 2.9h.2a1.7 1.7 0 1 1 0 3.4h-.2a1.7 1.7 0 0 0-1.2 2.9Z" transform="translate(1 3) scale(.85)"/>');
      settingsButton.setAttribute('aria-expanded','false');
      const pipButton = makeButton('pip','نافذة عائمة','<rect x="3" y="5" width="18" height="14" rx="2"/><rect x="12" y="11" width="7" height="5" rx="1" fill="currentColor" stroke="none"/>');
      const fullscreenButton = makeButton('fullscreen','ملء الشاشة','<path d="M8 4H4v4m12-4h4v4M4 16v4h4m12-4v4h-4"/>');
      row.append(time,volume,spacer,settingsButton,pipButton,fullscreenButton);
      controls.append(seek,row);

      const settings = document.createElement('div');
      settings.className = 'akwam-player-settings';
      settings.hidden = true;
      settings.setAttribute('aria-label','إعدادات المشغل');
      const settingsTitle = document.createElement('div');
      settingsTitle.className = 'akwam-player-settings-title';
      settingsTitle.textContent = 'إعدادات المشغل';
      settings.appendChild(settingsTitle);
      function addSetting(labelText,options) {
        const label = document.createElement('label');
        label.className = 'akwam-player-setting';
        const caption = document.createElement('span');
        caption.textContent = labelText;
        const select = document.createElement('select');
        select.setAttribute('aria-label',labelText);
        for (const item of options) {
          const option = document.createElement('option');
          option.value = String(item.value);
          option.textContent = item.label;
          select.appendChild(option);
        }
        label.append(caption,select);
        settings.appendChild(label);
        return select;
      }
      const speedOptions = [
        {value:0.5,label:'0.5×'},{value:0.75,label:'0.75×'},{value:1,label:'عادي'},
        {value:1.25,label:'1.25×'},{value:1.5,label:'1.5×'},{value:1.75,label:'1.75×'},
        {value:2,label:'2×'},{value:4,label:'4×'}
      ];
      const speedSelect = addSetting('سرعة التشغيل',speedOptions);
      speedSelect.value = String(video.playbackRate || 1);
      speedSelect.addEventListener('change',() => { video.playbackRate = Number(speedSelect.value); });
      let qualitySelect = null;
      let captionsSelect = null;
      function refreshOptionalSettings() {
        const engine = video.plyr;
        const qualities = Array.isArray(engine?.options?.quality)
          ? [...new Set(engine.options.quality.map(Number).filter(Number.isFinite))].sort((a,b) => a-b)
          : [];
        if (qualities.length > 1 && !qualitySelect) {
          qualitySelect = addSetting('جودة الفيديو',qualities.map(value => ({value,label:value + 'p'})));
          qualitySelect.addEventListener('change',() => {
            try { if (video.plyr) video.plyr.quality = Number(qualitySelect.value); }
            catch (_) {}
          });
        }
        if (qualitySelect && engine) qualitySelect.value = String(engine.quality || qualities[qualities.length - 1]);

        const tracks = Array.from(video.textTracks || []);
        if (tracks.length && !captionsSelect) {
          const captionOptions = [{value:'off',label:'إيقاف'}].concat(tracks.map((track,index) => ({
            value:index,
            label:track.label || track.language || ('ترجمة ' + (index + 1))
          })));
          captionsSelect = addSetting('الترجمة',captionOptions);
          captionsSelect.addEventListener('change',() => {
            for (let index = 0; index < tracks.length; index++) {
              tracks[index].mode = captionsSelect.value === String(index) ? 'showing' : 'disabled';
            }
          });
        }
      }

      let lastVolume = video.volume || 1;
      function updatePlayState() {
        const paused = video.paused || video.ended;
        const icon = paused ? playPath : pausePath;
        const label = paused ? 'تشغيل' : 'إيقاف مؤقت';
        centerButton.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true">' + icon + '</svg>';
        centerButton.setAttribute('aria-label',label);
        centerButton.title = label;
        player.classList.toggle('akwam-player-playing',!paused);
      }
      function updateVolume() {
        const muted = video.muted || video.volume === 0;
        const icon = muted
          ? '<path d="M4 9v6h4l5 4V5L8 9H4Z" fill="currentColor" stroke="none"/><path d="M16 9l5 6m0-6-5 6"/>'
          : '<path d="M4 9v6h4l5 4V5L8 9H4Z" fill="currentColor" stroke="none"/><path d="M16 9a5 5 0 0 1 0 6m2-9a9 9 0 0 1 0 12"/>';
        muteButton.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true">' + icon + '</svg>';
        muteButton.setAttribute('aria-label',muted ? 'تشغيل الصوت' : 'كتم الصوت');
        muteButton.title = muted ? 'تشغيل الصوت' : 'كتم الصوت';
        muteButton.setAttribute('aria-pressed',String(muted));
        volumeRange.value = muted ? '0' : String(video.volume);
        if (!muted && video.volume > 0) lastVolume = video.volume;
      }
      function updateFullscreenState() {
        const active = player.classList.contains('akwam-immersive-player');
        const label = active ? 'إنهاء ملء الشاشة' : 'ملء الشاشة';
        fullscreenButton.setAttribute('aria-label',label);
        fullscreenButton.setAttribute('aria-pressed',String(active));
        fullscreenButton.title = label;
      }
      function formatTime(value) {
        if (!Number.isFinite(value) || value < 0) return '00:00';
        const seconds = Math.floor(value);
        const hours = Math.floor(seconds / 3600);
        const minutes = Math.floor(seconds / 60) % 60;
        const remainder = seconds % 60;
        const pad = number => String(number).padStart(2,'0');
        return hours ? hours + ':' + pad(minutes) + ':' + pad(remainder) : minutes + ':' + pad(remainder);
      }
      function updateProgress() {
        const duration = video.duration;
        const fraction = Number.isFinite(duration) && duration > 0 ? Math.max(0,Math.min(1,video.currentTime / duration)) : 0;
        seek.value = String(Math.round(fraction * 1000));
        seek.style.setProperty('--akwam-progress',(fraction * 100) + '%');
        time.textContent = formatTime(video.currentTime) + ' / ' + formatTime(duration);
      }
      const flash = document.createElement('div');
      flash.className = 'akwam-player-flash';
      flash.setAttribute('aria-hidden','true');
      let flashTimer = 0;
      function showSeekFlash(delta) {
        flash.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true">' + (delta < 0 ? back10Path : forward10Path) + '</svg><span>' +
          Math.abs(delta) + ' ثوانٍ' + (delta < 0 ? ' للخلف' : ' للأمام') + '</span>';
        const width = Number(player.clientWidth) || 0;
        const clusterWidth = Number(cluster.offsetWidth) || 0;
        const radius = width && width < 600 ? 32 : 44;
        const sideRoom = width && clusterWidth ? width / 2 - clusterWidth / 2 - radius - 12 : 0;
        if (width && clusterWidth && sideRoom >= radius + 4) {
          const side = Math.min(width * 0.27,sideRoom);
          flash.style.left = (delta < 0 ? side : width - side) + 'px';
          flash.style.top = '50%';
        } else if (width && clusterWidth) {
          const height = Number(player.clientHeight) || 0;
          const clusterHeight = Number(cluster.offsetHeight) || 0;
          flash.style.left = '50%';
          flash.style.top = Math.max(radius + 4,height / 2 - clusterHeight / 2 - radius - 14) + 'px';
        } else {
          flash.style.left = delta < 0 ? '26%' : '74%';
          flash.style.top = '50%';
        }
        flash.className = 'akwam-player-flash';
        void flash.offsetWidth;
        flash.className = 'akwam-player-flash is-visible';
        clearTimeout(flashTimer);
        flashTimer = setTimeout(() => { flash.className = 'akwam-player-flash'; },650);
      }
      // A single seek path for the progress bar, the ten-second buttons, the keyboard
      // and the double-tap gesture: every jump keeps the ad scheduler and the
      // end-of-episode guard in sync by marking the seek grace period first.
      function seekTo(position) {
        const duration = Number(video.duration);
        if (!Number.isFinite(duration) || duration <= 0) return false;
        const target = Math.max(0,Math.min(duration,Number(position) || 0));
        userProgressInteraction.add(video);
        markSeekGrace(video);
        lastPlaybackPositions.set(video,target);
        video.currentTime = target;
        updateProgress();
        return true;
      }
      function seekBy(delta) {
        if (!Number.isFinite(Number(video.duration)) || video.duration <= 0) return;
        seekTo(Number(video.currentTime) + delta);
        showSeekFlash(delta);
      }
      function updateEpisodeButtons() {
        const neighbors = resolveEpisodeNeighbors();
        for (const [button,url,label] of [
          [previousButton,neighbors.prev,'الحلقة السابقة'],
          [nextButton,neighbors.next,'الحلقة التالية']
        ]) {
          const available = Boolean(url);
          button.disabled = !available;
          button.setAttribute('aria-disabled',String(!available));
          button.title = available ? label : label + ' غير متاحة';
        }
      }
      function goToEpisode(direction) {
        const url = direction === 'previous' ? resolvePreviousEpisode() : resolveNextEpisode();
        if (!url) { updateEpisodeButtons(); return; }
        if (adBreakStates.get(video)?.isActive()) return;
        saveWatchProgress(video,true);
        advancedVideos.add(video);
        location.assign(url);
      }
      function togglePlayback() {
        if (video.paused || video.ended) {
          const adBreak = adBreakStates.get(video);
          if (adBreak?.isActive()) return;
          userPlaybackRequested.add(video);
          const player = video.closest('.plyr');
          if (player && document.fullscreenElement !== player && !player.classList.contains('akwam-immersive-player')) {
            togglePlayerFullscreen(player);
          }
          applyEpisodeStartPosition(video);
          if (adBreak?.showOpeningAd()) return;
          try { const playback = video.play(); if (playback?.catch) playback.catch(() => {}); }
          catch (_) {}
        } else {
          video.pause();
        }
      }
      function closeSettings() {
        settings.hidden = true;
        settingsButton.setAttribute('aria-expanded','false');
      }

      settingsButton.addEventListener('click',() => {
        settings.hidden = !settings.hidden;
        settingsButton.setAttribute('aria-expanded',String(!settings.hidden));
        if (!settings.hidden) refreshOptionalSettings();
      });
      centerButton.addEventListener('click',event => { event.stopPropagation?.(); togglePlayback(); });
      previousButton.addEventListener('click',() => goToEpisode('previous'));
      nextButton.addEventListener('click',() => goToEpisode('next'));
      back10Button.addEventListener('click',() => seekBy(-10));
      forward10Button.addEventListener('click',() => seekBy(10));
      muteButton.addEventListener('click',() => {
        if (video.muted || video.volume === 0) {
          video.muted = false;
          if (video.volume === 0) video.volume = lastVolume || 1;
        } else {
          lastVolume = video.volume || 1;
          video.muted = true;
        }
      });
      volumeRange.addEventListener('input',() => {
        const value = Number(volumeRange.value);
        video.volume = value;
        video.muted = value === 0;
        if (value > 0) lastVolume = value;
      });
      seek.addEventListener('input',() => {
        const duration = Number(video.duration);
        if (!Number.isFinite(duration) || duration <= 0) return;
        seekTo(duration * Number(seek.value) / 1000);
      });
      fullscreenButton.addEventListener('click',() => {
        togglePlayerFullscreen(player);
      });
      const pipAvailable = Boolean(document.pictureInPictureEnabled && typeof video.requestPictureInPicture === 'function');
      pipButton.addEventListener('click',async () => {
        try {
          if (document.pictureInPictureElement === video) await document.exitPictureInPicture();
          else await video.requestPictureInPicture();
        } catch (_) {}
      });
      function isPlayerSurface(target) {
        if (!target || target.nodeType !== 1) return false;
        return !target.closest?.('button,input,select,.akwam-player-controls,.akwam-player-settings,.akwam-player-title,.akwam-ad-break');
      }
      let surfaceClickTimer = 0;
      // Capture the surface click before the upstream Plyr instance can react to it,
      // otherwise one tap would toggle playback twice and cancel itself out.
      player.addEventListener('click',event => {
        if (!settings.contains(event.target) && !settingsButton.contains(event.target)) closeSettings();
        if (!isPlayerSurface(event.target) || adBreakStates.get(video)?.isActive()) return;
        event.stopPropagation?.();
        clearTimeout(surfaceClickTimer);
        surfaceClickTimer = setTimeout(() => {
          surfaceClickTimer = 0;
          togglePlayback();
        },200);
      },true);
      // Double-click (double-tap) the left or right side of the picture to jump ten
      // seconds, exactly like YouTube; the centre keeps the play/pause behaviour.
      player.addEventListener('dblclick',event => {
        if (!isPlayerSurface(event.target) || adBreakStates.get(video)?.isActive()) return;
        event.preventDefault?.();
        event.stopPropagation?.();
        event.stopImmediatePropagation?.();
        if (surfaceClickTimer) {
          clearTimeout(surfaceClickTimer);
          surfaceClickTimer = 0;
        }
        const rect = player.getBoundingClientRect?.();
        const width = Number(rect?.width) || 0;
        const offset = Number(event.clientX) - Number(rect?.left);
        if (!width || !Number.isFinite(offset)) return;
        const ratio = offset / width;
        if (ratio <= 0.35) seekBy(-10);
        else if (ratio >= 0.65) seekBy(10);
        else togglePlayback();
      },true);
      player.addEventListener('keydown',event => {
        if (event.target?.closest?.('button,input,select')) return;
        const key = String(event.key || '');
        if (event.code === 'Space' || key === 'k' || key === 'K') { event.preventDefault(); togglePlayback(); }
        else if (key === 'ArrowRight' || key === 'l' || key === 'L') { event.preventDefault(); seekBy(10); }
        else if (key === 'ArrowLeft' || key === 'j' || key === 'J') { event.preventDefault(); seekBy(-10); }
        else if (event.shiftKey && (key === 'N' || key === 'n')) { event.preventDefault(); goToEpisode('next'); }
        else if (event.shiftKey && (key === 'P' || key === 'p')) { event.preventDefault(); goToEpisode('previous'); }
      });

      ui.append(heading,center,controls,settings,flash);
      player.appendChild(ui);
      if (!pipAvailable) pipButton.remove();
      refreshOptionalSettings();
      updatePlayState();
      updateVolume();
      updateProgress();
      updateFullscreenState();
      updateEpisodeButtons();
      if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded',updateEpisodeButtons,{once:true});
      }
      // The watch page can finish rendering its previous/next links after the player
      // mounts, so refresh the transport state once more shortly afterwards.
      setTimeout(updateEpisodeButtons,1500);

      let hideTimer = 0;
      function revealControls() {
        player.classList.remove('akwam-controls-hidden');
        clearTimeout(hideTimer);
        if (!video.paused) hideTimer = setTimeout(() => player.classList.add('akwam-controls-hidden'),2800);
      }
      player.addEventListener('pointermove',revealControls,{passive:true});
      player.addEventListener('pointerdown',revealControls,{passive:true});
      for (const eventName of ['play','playing']) video.addEventListener(eventName,() => { updatePlayState(); revealControls(); });
      video.addEventListener('pause',() => { updatePlayState(); revealControls(); });
      video.addEventListener('ended',() => { updatePlayState(); revealControls(); });
      for (const eventName of ['timeupdate','loadedmetadata','durationchange','seeked']) video.addEventListener(eventName,updateProgress);
      video.addEventListener('volumechange',updateVolume);
      video.addEventListener('ratechange',() => { speedSelect.value = String(video.playbackRate); });
      video.addEventListener('loadedmetadata',refreshOptionalSettings);
      revealControls();
    }

    function watchVideo(video) {
      if (video.tagName !== "VIDEO") return;
      const alreadyAttached = attachedVideos.has(video);
      if (!alreadyAttached) {
        try {
          video.autoplay = false;
          video.preload = 'metadata';
          video.removeAttribute?.('autoplay');
        } catch (_) {}
      }
      installCustomPlayer(video);
      installAdBreak(video);
      if (alreadyAttached) return;
      attachedVideos.add(video);
      window.addEventListener('pagehide',() => saveWatchProgress(video,true));
      lastPlaybackPositions.set(video,Number(video.currentTime));
      video.addEventListener("seeking", () => {
        markSeekGrace(video);
        lastPlaybackPositions.set(video,Number(video.currentTime));
        saveWatchProgress(video,true);
      });
      video.addEventListener("seeked", () => {
        markSeekGrace(video);
        lastPlaybackPositions.set(video,Number(video.currentTime));
        saveWatchProgress(video,true);
      });
      video.addEventListener("play", () => {
        if (adBreakStates.get(video)?.isActive() || !userPlaybackRequested.has(video)) video.pause();
      });
      video.addEventListener("timeupdate", () => saveWatchProgress(video));
      video.addEventListener("pause", () => saveWatchProgress(video,true));
      video.addEventListener("timeupdate", () => advanceEpisode(video));
      video.addEventListener("ended", () => {
        saveWatchProgress(video,true);
        advanceEpisode(video,true);
      });
      for (const eventName of ["loadedmetadata","durationchange","loadeddata"]) {
        video.addEventListener(eventName,() => applyEpisodeStartPosition(video));
      }
      if (video.paused === false) video.pause();
    }

    function watchVideos(root) {
      if (root.nodeType === 1) watchVideo(root);
      if (root.querySelectorAll) root.querySelectorAll("video").forEach(watchVideo);
    }

    watchVideos(document.documentElement);
    new MutationObserver(records => {
      for (const record of records) {
        if (record.type === "attributes") {
          const player = record.target.closest?.(".plyr");
          if (player) watchVideos(player);
          continue;
        }
        for (const node of record.addedNodes) watchVideos(node);
      }
    }).observe(document.documentElement, {subtree:true,childList:true,attributes:true,attributeFilter:["class"]});
  }
  function installMobileSearch() {
    const row = document.querySelector('.main-header .row');
    const searchBox = document.querySelector('.search-box');
    const searchToggle = searchBox?.querySelector('.search-toggle');
    const input = searchBox?.querySelector('input[type="search"]');
    if (!row || !searchToggle || !input || document.querySelector('.akwam-mobile-search-button')) return;

    const labels = {
      ar:'بحث',en:'Search',tr:'Ara',fr:'Rechercher',de:'Suchen',es:'Buscar',it:'Cerca',pt:'Pesquisar',
      ru:'Поиск',fa:'جستجو',ur:'تلاش',hi:'खोजें',id:'Cari',ja:'検索',ko:'검색','zh-CN':'搜索'
    };
    const label = labels[lang] || 'Search';
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'akwam-mobile-search-button';
    button.setAttribute('aria-label', label);
    button.setAttribute('title', label);
    button.setAttribute('data-akwam-generated-ui', 'true');
    button.innerHTML = '<svg aria-hidden="true" viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="7"></circle><path d="m20 20-4-4"></path></svg>';
    button.addEventListener('click', () => {
      searchToggle.click();
      input.focus({preventScroll:true});
    });

    const style = document.createElement('style');
    style.textContent = '.akwam-mobile-search-button{display:none;align-items:center;justify-content:center;width:44px;height:44px;margin:0 2px;padding:0;border:0;border-radius:50%;background:transparent;color:#fff;cursor:pointer;flex:0 0 auto}' +
      '.akwam-mobile-search-button:focus-visible{outline:2px solid currentColor;outline-offset:2px}' +
      '@media(max-width:767px){.akwam-mobile-search-button{display:inline-flex!important}}';
    document.head.appendChild(style);
    row.insertBefore(button, document.querySelector('.user-profile-container'));
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', installMobileSearch, {once:true});
  } else {
    installMobileSearch();
  }

  const footerBrands = {
    ar:'مسلسلات توركيفاي',
    en:'Turkify Series',
    tr:'Turkify Dizileri',
    fr:'Séries Turkify',
    de:'Turkify-Serien',
    es:'Series de Turkify',
    it:'Serie Turkify',
    pt:'Séries Turkify',
    ru:'Сериалы Turkify',
    fa:'سریال‌های تورکیفای',
    ur:'ترکیفائی سیریز',
    hi:'टर्किफ़ाई सीरीज़',
    id:'Serial Turkify',
    ja:'Turkifyシリーズ',
    ko:'Turkify 시리즈',
    'zh-CN':'Turkify 剧集'
  };
  const footerCopyrights = {
    ar:'جميع الحقوق محفوظة لـ {brand} © {year}',
    en:'All rights reserved to {brand} © {year}',
    tr:'Tüm hakları saklıdır: {brand} © {year}',
    fr:'Tous droits réservés à {brand} © {year}',
    de:'Alle Rechte vorbehalten für {brand} © {year}',
    es:'Todos los derechos reservados para {brand} © {year}',
    it:'Tutti i diritti riservati a {brand} © {year}',
    pt:'Todos os direitos reservados a {brand} © {year}',
    ru:'Все права защищены: {brand} © {year}',
    fa:'تمامی حقوق برای {brand} محفوظ است © {year}',
    ur:'{brand} کے تمام حقوق محفوظ ہیں © {year}',
    hi:'{brand} के सर्वाधिकार सुरक्षित © {year}',
    id:'Hak cipta {brand} dilindungi © {year}',
    ja:'{brand} の全著作権を保有します © {year}',
    ko:'{brand} 판권 소유 © {year}',
    'zh-CN':'版权所有：{brand} © {year}'
  };
  const footerBrand = footerBrands[lang] || footerBrands.en;

  function isFooterBrand(value) {
    return /^(?:شبكة\s*)?(?:[اأإآ]?كوام|akwam(?:\s+network)?)$/i.test(String(value || '').replace(/\s+/g, ' ').trim());
  }

  function blockFooterAction(event) {
    event.preventDefault();
    event.stopImmediatePropagation();
  }

  function updateFooter() {
    const footer = document.querySelector?.('footer');
    if (!footer) return;

    if (footer.getAttribute('data-turkify-actions-blocked') !== 'true') {
      for (const eventName of ['click','auxclick','dblclick','keydown','submit']) {
        footer.addEventListener(eventName, blockFooterAction, true);
      }
      footer.setAttribute('data-turkify-actions-blocked', 'true');
    }

    const walker = document.createTreeWalker(footer, NodeFilter.SHOW_TEXT);
    const labels = [];
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      if (isFooterBrand(node.nodeValue)) labels.push(node);
    }
    for (const node of labels) {
      node.nodeValue = footerBrand;
      node.parentElement?.setAttribute('data-akwam-generated-ui', 'true');
    }

    const copyright = footer.querySelector('.copyright');
    if (copyright) {
      const year = copyright.textContent.match(/\b\d{4}\b/)?.[0] || String(new Date().getFullYear());
      const template = footerCopyrights[lang] || footerCopyrights.en;
      const localized = template.replace('{brand}', footerBrand).replace('{year}', year);
      if (copyright.textContent !== localized) copyright.textContent = localized;
      if (copyright.getAttribute('data-akwam-generated-ui') !== 'true') {
        copyright.setAttribute('data-akwam-generated-ui', 'true');
      }
    }

    for (const control of footer.querySelectorAll('a,area,button,input,select,textarea,[role="button"],[role="link"],[tabindex]')) {
      if (control.hasAttribute('href')) control.removeAttribute('href');
      if (control.hasAttribute('target')) control.removeAttribute('target');
      if (control.hasAttribute('download')) control.removeAttribute('download');
      if (control.hasAttribute('onclick')) control.removeAttribute('onclick');
      if ('disabled' in control) control.disabled = true;
      if (control.getAttribute('aria-disabled') !== 'true') control.setAttribute('aria-disabled', 'true');
      if (control.getAttribute('tabindex') !== '-1') control.setAttribute('tabindex', '-1');
      if (control.style) {
        control.style.pointerEvents = 'none';
        control.style.cursor = 'default';
      }
    }
  }

  function normalizeEpisodeTitle(value) {
    const normalizeDigits = digits => digits.replace(/[٠-٩۰-۹]/g, digit => {
      const code = digit.codePointAt(0);
      return String(code - (code >= 0x6f0 ? 0x6f0 : 0x660));
    });
    const sameNumber = (first, repeated) => normalizeDigits(first) === normalizeDigits(repeated);
    const adjacentDuplicate = String(value || '').replace(
      /((?:ال)?حلقة|\bepisode\b)(\s*[:：]?\s*)([0-9٠-٩۰-۹]+)\s+([0-9٠-٩۰-۹]+)(?![0-9٠-٩۰-۹])/gi,
      (match, label, separator, number, repeated) =>
        sameNumber(number, repeated) ? label + separator + number : match
    );
    return adjacentDuplicate.replace(
      /((?:ال)?حلقة)(\s*[:：]?\s*)([0-9٠-٩۰-۹]+)(\s*[:：]\s*مسلسل\s+[\s\S]*?\S)\s+([0-9٠-٩۰-۹]+)(?![0-9٠-٩۰-۹])$/gi,
      (match, label, separator, number, title, repeated) =>
        sameNumber(number, repeated) ? label + separator + number + title : match
    );
  }

  function normalizeEpisodeTitles(root) {
    if (!episodePage && !seriesPage && !watchPage) return;
    const scope = root?.nodeType === 3 ? root.parentElement : root;
    if (!scope) return;

    const titles = new Set();
    const containingTitle = scope.closest?.('title, .entry-title, a[href*="/episode/"]');
    if (containingTitle) titles.add(containingTitle);
    if (scope.matches?.('title, .entry-title, a[href*="/episode/"]')) titles.add(scope);
    scope.querySelectorAll?.('title, .entry-title, a[href*="/episode/"]').forEach(title => titles.add(title));

    for (const title of titles) {
      const current = title.textContent || '';
      const normalized = normalizeEpisodeTitle(current);
      if (normalized !== current) title.textContent = normalized;
    }
  }

  function watchEpisodeTitles() {
    if (!episodePage && !seriesPage && !watchPage) return;
    normalizeEpisodeTitles(document.documentElement);
    new MutationObserver(records => {
      for (const record of records) {
        if (record.type === 'characterData') normalizeEpisodeTitles(record.target);
        else for (const node of record.addedNodes) normalizeEpisodeTitles(node);
      }
    }).observe(document.documentElement, {subtree:true,childList:true,characterData:true});
  }

  watchEpisodeTitles();
  rewriteAttributes(document.documentElement);
  updateFooter();
  new MutationObserver(records => {
    for (const record of records) {
      if (record.type === 'attributes') rewriteAttributes(record.target);
      else for (const node of record.addedNodes) rewriteAttributes(node);
    }
    updateFooter();
  }).observe(document.documentElement, {
    subtree:true,
    childList:true,
    attributes:true,
    attributeFilter:['href','src','action','target']
  });
})();`;
