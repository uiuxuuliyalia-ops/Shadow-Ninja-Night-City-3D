/**
 * PlayGameFree Unified Micro-SDK (pgf-sdk.js)
 * Features:
 *  - SafeSave v2 atomic persistence (key: playgamefree-<slug>-save-v2, -tmp staging, -corrupt-backup quarantine)
 *  - Auto-flush on visibilitychange, pagehide, beforeunload
 *  - Bidirectional portal sync (PLAYGAMEFREE_SAVE_DATA, PGF_SAVE, PGF_SYNC, PGF_LOAD_STATE, PLAYGAMEFREE_LOAD_SAVE, GAME_LOADING, PGF_READY, GAME_STARTED, PGF_EXIT)
 *  - Live RU / EN / ZH language synchronization (?lang=..., playgamefree-locale, gamehaven-locale, PGF_LOCALE, PLAYGAMEFREE_SET_LANGUAGE)
 *  - Built-in portal glossary & [data-pgf] auto-translator (safe outside React #root)
 *  - Unified Rewarded Ad & Payments bridges
 */
(function (win, doc) {
  'use strict';

  var scriptEl = doc.currentScript || (function () {
    var scripts = doc.getElementsByTagName('script');
    return scripts[scripts.length - 1] || null;
  })();

  var SLUG = (scriptEl && scriptEl.getAttribute('data-game')) || 'shadow-ninja';
  var GAME_VERSION = (scriptEl && scriptEl.getAttribute('data-version')) || '1.0.0';
  var GAME_ID = 'playgamefree-' + SLUG;
  var SAVE_KEY = GAME_ID + '-save-v2';
  var TMP_KEY = SAVE_KEY + '-tmp';
  var BACKUP_KEY = SAVE_KEY + '-corrupt-backup';
  var MAX_BYTES = 150 * 1024;
  var LOCALE_STORAGE_KEY = 'gamehaven-locale';
  var PGF_LOCALE_STORAGE_KEY = 'playgamefree-locale';
  var SUPPORTED_LANGS = ['ru', 'en', 'zh'];

  var GLOSSARY = {
    ru: {
      play: 'Играть',
      continue: 'Продолжить',
      resume: 'Продолжить',
      pause: 'Пауза',
      restart: 'Заново',
      shop: 'Магазин',
      settings: 'Настройки',
      sound: 'Звук',
      record: 'Рекорд',
      coins: 'Монеты',
      level: 'Уровень',
      score: 'Счёт',
      exit: 'Выход'
    },
    en: {
      play: 'Play',
      continue: 'Continue',
      resume: 'Resume',
      pause: 'Pause',
      restart: 'Restart',
      shop: 'Shop',
      settings: 'Settings',
      sound: 'Sound',
      record: 'Best',
      coins: 'Coins',
      level: 'Level',
      score: 'Score',
      exit: 'Exit'
    },
    zh: {
      play: '开始游戏',
      continue: '继续',
      resume: '继续',
      pause: '暂停',
      restart: '重开',
      shop: '商店',
      settings: '设置',
      sound: '声音',
      record: '最高分',
      coins: '金币',
      level: '等级',
      score: '分数',
      exit: '退出'
    }
  };

  function normalizeLang(raw) {
    if (!raw || typeof raw !== 'string') return null;
    var code = raw.trim().toLowerCase().slice(0, 2);
    if (code === 'cn') code = 'zh';
    return SUPPORTED_LANGS.indexOf(code) !== -1 ? code : null;
  }

  function safeGetStorage(key) {
    try {
      return win.localStorage.getItem(key);
    } catch (_) {
      return null;
    }
  }

  function safeSetStorage(key, val) {
    try {
      win.localStorage.setItem(key, val);
      return true;
    } catch (_) {
      return false;
    }
  }

  function safeRemoveStorage(key) {
    try {
      win.localStorage.removeItem(key);
    } catch (_) {}
  }

  function detectInitialLang() {
    try {
      var params = new URLSearchParams(win.location.search || '');
      var urlLang = normalizeLang(params.get('lang'));
      if (urlLang) return urlLang;
    } catch (_) {}
    var pgfPortalLang = normalizeLang(safeGetStorage(PGF_LOCALE_STORAGE_KEY));
    if (pgfPortalLang) return pgfPortalLang;
    var portalLang = normalizeLang(safeGetStorage(LOCALE_STORAGE_KEY));
    if (portalLang) return portalLang;
    var legacyLang = normalizeLang(safeGetStorage('ninja_lang'));
    if (legacyLang) return legacyLang;
    return 'ru';
  }

  var currentLang = detectInitialLang();
  var langListeners = [];
  var syncListeners = [];
  var adRewardListeners = [];
  var purchaseListeners = [];
  var autoSaveGetter = null;
  var readySent = false;

  function postToParent(message) {
    try {
      if (win.parent && win.parent !== win) {
        win.parent.postMessage(message, '*');
      }
    } catch (_) {}
  }

  function applyDomTranslations() {
    try {
      doc.documentElement.lang = currentLang === 'zh' ? 'zh-CN' : currentLang;
      var rootEl = doc.getElementById('root');
      var nodes = doc.querySelectorAll('[data-pgf]');
      for (var i = 0; i < nodes.length; i++) {
        var el = nodes[i];
        if (rootEl && rootEl.contains(el)) continue;
        var key = el.getAttribute('data-pgf');
        if (key) {
          el.textContent = tr(key);
        }
      }
    } catch (_) {}
  }

  function setLang(nextRaw, skipAck) {
    var next = normalizeLang(nextRaw);
    if (!next) return currentLang;
    var changed = next !== currentLang;
    currentLang = next;
    safeSetStorage(PGF_LOCALE_STORAGE_KEY, next);
    safeSetStorage(LOCALE_STORAGE_KEY, next);
    safeSetStorage('ninja_lang', next);
    applyDomTranslations();

    if (changed) {
      for (var i = 0; i < langListeners.length; i++) {
        try {
          langListeners[i](currentLang);
        } catch (_) {}
      }
    }

    if (!skipAck) {
      postToParent({
        type: 'PGF_LOCALE_ACK',
        gameId: GAME_ID,
        slug: SLUG,
        lang: currentLang,
        locale: currentLang
      });
      postToParent({
        type: 'GAME_LANGUAGE_CHANGED',
        gameId: GAME_ID,
        slug: SLUG,
        lang: currentLang,
        language: currentLang
      });
    }
    return currentLang;
  }

  function tr(key, fallback) {
    var dict = GLOSSARY[currentLang] || GLOSSARY.en;
    if (dict && Object.prototype.hasOwnProperty.call(dict, key)) {
      return dict[key];
    }
    if (GLOSSARY.en && Object.prototype.hasOwnProperty.call(GLOSSARY.en, key)) {
      return GLOSSARY.en[key];
    }
    return fallback !== undefined ? fallback : key;
  }

  function addDict(customDict) {
    if (!customDict || typeof customDict !== 'object') return;
    for (var i = 0; i < SUPPORTED_LANGS.length; i++) {
      var l = SUPPORTED_LANGS[i];
      if (customDict[l] && typeof customDict[l] === 'object') {
        GLOSSARY[l] = GLOSSARY[l] || {};
        var keys = Object.keys(customDict[l]);
        for (var j = 0; j < keys.length; j++) {
          GLOSSARY[l][keys[j]] = customDict[l][keys[j]];
        }
      }
    }
    applyDomTranslations();
  }

  function buildEnvelope(data) {
    var now = Date.now();
    return {
      gameId: GAME_ID,
      slug: SLUG,
      schemaVersion: 2,
      gameVersion: GAME_VERSION,
      updatedAt: now,
      meta: {
        hasProgress: true,
        updatedIso: new Date(now).toISOString()
      },
      payload: data,
      state: data
    };
  }

  function validateEnvelope(raw) {
    if (!raw || typeof raw !== 'object') return null;
    if (raw.schemaVersion === 2 && (raw.payload !== undefined || raw.state !== undefined)) {
      return raw.payload !== undefined ? raw.payload : raw.state;
    }
    return null;
  }

  function parseCandidate(rawStr) {
    if (!rawStr) return null;
    try {
      var parsed = JSON.parse(rawStr);
      return { parsed: parsed, data: validateEnvelope(parsed) };
    } catch (_) {
      return null;
    }
  }

  function save(data, options) {
    if (data === undefined || data === null) return false;
    var env = buildEnvelope(data);
    var json;
    try {
      json = JSON.stringify(env);
    } catch (_) {
      return false;
    }

    if (json.length > MAX_BYTES) {
      return false;
    }

    // Two-phase atomic SafeSave v2 write: -tmp -> verify -> primary -> cleanup -tmp
    if (!safeSetStorage(TMP_KEY, json)) {
      return false;
    }
    var verify = parseCandidate(safeGetStorage(TMP_KEY));
    if (!verify || verify.data === null) {
      safeRemoveStorage(TMP_KEY);
      return false;
    }
    var committed = safeSetStorage(SAVE_KEY, json);
    if (committed) {
      safeRemoveStorage(TMP_KEY);
    }

    if (!options || !options.silentPortal) {
      postToParent({
        type: 'PLAYGAMEFREE_SAVE_DATA',
        gameId: GAME_ID,
        slug: SLUG,
        save: env,
        state: env.payload,
        timestamp: env.updatedAt
      });
      postToParent({
        type: 'PGF_SAVE',
        gameId: GAME_ID,
        slug: SLUG,
        payload: env,
        timestamp: env.updatedAt
      });
    }
    return committed;
  }

  function load() {
    var rawPrimary = safeGetStorage(SAVE_KEY);
    var primary = parseCandidate(rawPrimary);
    if (primary && primary.data !== null) {
      return primary.data;
    }

    // Recover from staging buffer if main write was interrupted mid-flush
    var rawTmp = safeGetStorage(TMP_KEY);
    var tmp = parseCandidate(rawTmp);
    if (tmp && tmp.data !== null) {
      safeSetStorage(SAVE_KEY, rawTmp);
      safeRemoveStorage(TMP_KEY);
      return tmp.data;
    }

    // Quarantine corrupt payload for inspection without crashing startup
    if (rawPrimary) {
      safeSetStorage(BACKUP_KEY, rawPrimary);
      safeRemoveStorage(SAVE_KEY);
    }
    return null;
  }

  function clear() {
    safeRemoveStorage(SAVE_KEY);
    safeRemoveStorage(TMP_KEY);
    postToParent({
      type: 'PLAYGAMEFREE_SAVE_DATA',
      gameId: GAME_ID,
      slug: SLUG,
      save: null,
      state: null,
      cleared: true,
      timestamp: Date.now()
    });
  }

  function flushAutoSave() {
    if (typeof autoSaveGetter !== 'function') return;
    try {
      var snapshot = autoSaveGetter();
      if (snapshot) {
        save(snapshot);
      }
    } catch (_) {}
  }

  function registerAutoSave(getter) {
    autoSaveGetter = typeof getter === 'function' ? getter : null;
  }

  function loading(progress, stage) {
    var clamped = Math.max(0, Math.min(100, Math.round(Number(progress) || 0)));
    postToParent({
      type: 'GAME_LOADING',
      gameId: GAME_ID,
      slug: SLUG,
      schemaVersion: 2,
      progress: clamped,
      stage: stage || '',
      timestamp: Date.now()
    });
  }

  function ready() {
    if (readySent) return;
    readySent = true;
    postToParent({
      type: 'PGF_READY',
      gameId: GAME_ID,
      slug: SLUG,
      lang: currentLang,
      locale: currentLang,
      schemaVersion: 2
    });
    postToParent({
      type: 'GAME_READY',
      gameId: GAME_ID,
      slug: SLUG,
      lang: currentLang,
      schemaVersion: 2,
      timestamp: Date.now()
    });
  }

  function started(mode) {
    postToParent({
      type: 'GAME_STARTED',
      gameId: GAME_ID,
      slug: SLUG,
      mode: mode || 'play',
      lang: currentLang,
      timestamp: Date.now()
    });
  }

  function exit() {
    flushAutoSave();
    postToParent({
      type: 'PGF_EXIT',
      gameId: GAME_ID,
      slug: SLUG,
      lang: currentLang
    });
  }

  // Rewarded Ad Bridge (supports CrazyGames SDK, portal postMessage, or in-game simulator fallback)
  var ad = {
    requestRewarded: function (callbacks, simulatorTrigger) {
      var cb = callbacks || {};
      var finished = false;
      var finishSuccess = function () {
        if (finished) return;
        finished = true;
        if (typeof cb.adFinished === 'function') cb.adFinished();
      };
      var finishError = function (err) {
        if (finished) return;
        finished = true;
        if (typeof cb.adError === 'function') cb.adError(err);
      };

      postToParent({
        type: 'AD_REQUEST',
        gameId: GAME_ID,
        slug: SLUG,
        adType: 'rewarded'
      });

      try {
        if (win.CrazyGames && win.CrazyGames.SDK && win.CrazyGames.SDK.ad && typeof win.CrazyGames.SDK.ad.requestAd === 'function') {
          if (typeof cb.adStarted === 'function') cb.adStarted();
          win.CrazyGames.SDK.ad.requestAd('rewarded', {
            adStarted: cb.adStarted,
            adFinished: finishSuccess,
            adError: finishError
          });
          return;
        }
      } catch (_) {}

      if (typeof simulatorTrigger === 'function') {
        if (typeof cb.adStarted === 'function') cb.adStarted();
        simulatorTrigger(finishSuccess, finishError);
      } else {
        finishSuccess();
      }
    }
  };

  // Payments Bridge (posts purchase intent to portal & awaits checkout confirmation)
  var payments = {
    createSession: function (intent) {
      var sessionId = 'pgf_sess_' + Date.now() + '_' + Math.random().toString(36).slice(2, 8);
      var payload = {
        type: 'PURCHASE_REQUEST',
        gameId: GAME_ID,
        slug: SLUG,
        sessionId: sessionId,
        intent: intent
      };
      postToParent(payload);
      postToParent({
        type: 'PGF_PAYMENT_INTENT',
        gameId: GAME_ID,
        slug: SLUG,
        sessionId: sessionId,
        intent: intent
      });
      return Promise.resolve({
        sessionId: sessionId,
        status: 'pending',
        intent: intent
      });
    }
  };

  // Portal & storage event listeners
  win.addEventListener('message', function (event) {
    var msg = event && event.data;
    if (!msg || typeof msg !== 'object') return;

    if (msg.type === 'PGF_LOCALE' || msg.type === 'PLAYGAMEFREE_SET_LANGUAGE' || msg.type === 'SET_LANGUAGE') {
      var incomingLang = msg.lang || msg.locale || msg.language || (msg.payload && (msg.payload.lang || msg.payload.language));
      if (incomingLang) {
        setLang(incomingLang, msg.type === 'PGF_LOCALE');
      }
    } else if (
      msg.type === 'PGF_SYNC' ||
      msg.type === 'PGF_LOAD_STATE' ||
      msg.type === 'PLAYGAMEFREE_LOAD_DATA' ||
      msg.type === 'PLAYGAMEFREE_LOAD_SAVE'
    ) {
      var incomingPayload =
        msg.envelope !== undefined
          ? msg.envelope
          : msg.payload !== undefined
          ? msg.payload
          : msg.state !== undefined
          ? msg.state
          : msg.save;
      var unwrapped = validateEnvelope(incomingPayload) || incomingPayload;
      if (unwrapped && typeof unwrapped === 'object') {
        var existing = load();
        var merged = existing && typeof existing === 'object' ? Object.assign({}, existing, unwrapped) : unwrapped;
        if (existing && typeof existing === 'object') {
          if (existing.skills && unwrapped.skills && typeof unwrapped.skills === 'object') {
            merged.skills = Object.assign({}, existing.skills, unwrapped.skills);
          }
          if (existing.bag && unwrapped.bag && typeof unwrapped.bag === 'object') {
            merged.bag = Object.assign({}, existing.bag, unwrapped.bag);
          }
          if (existing.inventory && unwrapped.inventory && typeof unwrapped.inventory === 'object') {
            merged.inventory = Object.assign({}, existing.inventory, unwrapped.inventory);
            if (existing.inventory.ShinobiBagInventory && unwrapped.inventory.ShinobiBagInventory) {
              merged.inventory.ShinobiBagInventory = Object.assign(
                {},
                existing.inventory.ShinobiBagInventory,
                unwrapped.inventory.ShinobiBagInventory
              );
            }
          }
          if (existing.statistics && unwrapped.statistics && typeof unwrapped.statistics === 'object') {
            merged.statistics = Object.assign({}, existing.statistics, unwrapped.statistics);
          }
          if (existing.settings && unwrapped.settings && typeof unwrapped.settings === 'object') {
            merged.settings = Object.assign({}, existing.settings, unwrapped.settings);
          }
          if (existing.cameraSettings && unwrapped.cameraSettings && typeof unwrapped.cameraSettings === 'object') {
            merged.cameraSettings = Object.assign({}, existing.cameraSettings, unwrapped.cameraSettings);
          }
        }
        save(merged, { silentPortal: true });
        for (var i = 0; i < syncListeners.length; i++) {
          try {
            syncListeners[i](unwrapped);
          } catch (_) {}
        }
      }
    } else if (msg.type === 'PLAYGAMEFREE_AD_REWARD') {
      for (var a = 0; a < adRewardListeners.length; a++) {
        try {
          adRewardListeners[a](msg);
        } catch (_) {}
      }
    } else if (msg.type === 'PLAYGAMEFREE_PURCHASE_COMPLETE') {
      for (var p = 0; p < purchaseListeners.length; p++) {
        try {
          purchaseListeners[p](msg);
        } catch (_) {}
      }
    }
  });

  win.addEventListener('storage', function (e) {
    if (e && (e.key === LOCALE_STORAGE_KEY || e.key === PGF_LOCALE_STORAGE_KEY) && e.newValue) {
      setLang(e.newValue, true);
    }
  });

  doc.addEventListener('visibilitychange', function () {
    if (doc.visibilityState === 'hidden') {
      flushAutoSave();
    }
  });
  win.addEventListener('pagehide', flushAutoSave);
  win.addEventListener('beforeunload', flushAutoSave);

  if (doc.readyState === 'loading') {
    doc.addEventListener('DOMContentLoaded', applyDomTranslations);
  } else {
    applyDomTranslations();
  }

  var api = {
    slug: SLUG,
    gameId: GAME_ID,
    saveKey: SAVE_KEY,
    storageKey: SAVE_KEY,
    schemaVersion: 2,
    get lang() {
      return currentLang;
    },
    getLocale: function () {
      return currentLang;
    },
    setLang: setLang,
    setLocale: function (lang) {
      return setLang(lang);
    },
    onLang: function (cb) {
      if (typeof cb === 'function') langListeners.push(cb);
      return function () {
        langListeners = langListeners.filter(function (fn) { return fn !== cb; });
      };
    },
    onLocaleChange: function (cb) {
      return api.onLang(cb);
    },
    onSync: function (cb) {
      if (typeof cb === 'function') syncListeners.push(cb);
      return function () {
        syncListeners = syncListeners.filter(function (fn) { return fn !== cb; });
      };
    },
    onRemoteSync: function (cb) {
      return api.onSync(cb);
    },
    onAdReward: function (cb) {
      if (typeof cb === 'function') adRewardListeners.push(cb);
      return function () {
        adRewardListeners = adRewardListeners.filter(function (fn) { return fn !== cb; });
      };
    },
    onPurchaseComplete: function (cb) {
      if (typeof cb === 'function') purchaseListeners.push(cb);
      return function () {
        purchaseListeners = purchaseListeners.filter(function (fn) { return fn !== cb; });
      };
    },
    tr: tr,
    t: tr,
    addDict: addDict,
    save: save,
    load: load,
    clear: clear,
    registerAutoSave: registerAutoSave,
    flush: flushAutoSave,
    loading: loading,
    ready: ready,
    started: started,
    exit: exit,
    exitToPortal: exit,
    ad: ad,
    payments: payments
  };

  win.PGF = api;
})(window, document);
