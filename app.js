VocabProgress.start([STORE_KEY, STAR_SHARED_KEY], function init(store, modeBoot, starBoot) {
  const HOME_THEME_KEY = 'cet4_home_theme';
  const CHECKIN_SHARED_KEY = 'cet4_shared_checkins';
  const ALL_STORE_KEYS = [
    'cet4_recite_v1', 'cet4_phrases_v1',
    'cet4_recite_v2_learn', 'cet4_recite_v2_speed',
    'cet4_phrases_v2_learn', 'cet4_phrases_v2_speed',
    'cet6_recite_v1', 'cet6_phrases_v1',
    'cet6_recite_v2_learn', 'cet6_recite_v2_speed',
    'cet6_phrases_v2_learn', 'cet6_phrases_v2_speed',
    'kaoyan_recite_v1',
    'kaoyan_recite_v2_learn', 'kaoyan_recite_v2_speed'
  ];
  const MODE_LABEL = APP_MODE === 'learn' ? '学习模式' : '速刷模式';
  const OTHER_MODE_KEY = BOOK_STORE_BASE + '_' + (APP_MODE === 'learn' ? 'speed' : 'learn');
  const STAR_CURSOR_KEY = 'full:global:star';

  // Date helpers using local device clock
  function getTodayStr() {
    const d = new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return y + '-' + m + '-' + day;
  }
  function addDaysStr(dateStr, days) {
    const parts = String(dateStr || getTodayStr()).split('-').map(Number);
    const dt = new Date(parts[0], (parts[1] || 1) - 1, parts[2] || 1);
    dt.setDate(dt.getDate() + days);
    const y = dt.getFullYear();
    const m = String(dt.getMonth() + 1).padStart(2, '0');
    const day = String(dt.getDate()).padStart(2, '0');
    return y + '-' + m + '-' + day;
  }
  function diffDaysStr(a, b) {
    const pa = String(a).split('-').map(Number);
    const pb = String(b).split('-').map(Number);
    const da = new Date(pa[0], pa[1] - 1, pa[2]);
    const db = new Date(pb[0], pb[1] - 1, pb[2]);
    return Math.round((db - da) / 86400000);
  }
  function formatCoverDate() {
    const d = new Date();
    const days = ['Sun.', 'Mon.', 'Tue.', 'Wed.', 'Thu.', 'Fri.', 'Sat.'];
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const dd = String(d.getDate()).padStart(2, '0');
    return mm + '/' + dd + ' ' + days[d.getDay()];
  }
  let currentCoverTheme = null;
  function pickNextCoverTheme() {
    currentCoverTheme = window.VocabUI?.pickCover?.(getTodayStr()) ||
      { bg: './bg/bg-01.jpg', label: '富士山 · 樱花' };
    return currentCoverTheme;
  }
  function markCoverLeaveTime() {
    window.VocabUI?.leaveCover?.();
  }
  function applyCoverThemeToDom() {
    if (typeof renderCover === 'function' && currentScreen === 'cover') {
      renderCover();
    } else {
      const coverEl = document.getElementById('coverView');
      if (coverEl) {
        const tod = getTimeOfDayTheme();
        const lbl = document.getElementById('coverPeriodLabel');
        if (lbl) lbl.textContent = tod.label;
        if (window.VocabUI) VocabUI.wallpaper(tod.bg);
        else coverEl.style.backgroundImage = "url('" + tod.bg + "')";
      }
    }
  }
  function getTimeOfDayTheme() {
    return currentCoverTheme || pickNextCoverTheme();
  }
  let coverWasHidden = false;
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') {
      coverWasHidden = true;
      markCoverLeaveTime();
      if (typeof persistPendingShadowOnHide === 'function') persistPendingShadowOnHide();
    } else if (document.visibilityState === 'visible' && coverWasHidden) {
      coverWasHidden = false;
      const prevBg = currentCoverTheme ? currentCoverTheme.bg : '';
      const next = pickNextCoverTheme();
      if (next.bg !== prevBg) applyCoverThemeToDom();
    }
  });
  window.addEventListener('pagehide', () => {
    if (typeof flushPendingDetailDecision === 'function') flushPendingDetailDecision(true);
    if (!coverWasHidden && document.visibilityState !== 'hidden') {
      markCoverLeaveTime();
    }
  });
  window.addEventListener('pageshow', (e) => {
    if (e && e.persisted) {
      const prevBg = currentCoverTheme ? currentCoverTheme.bg : '';
      const next = pickNextCoverTheme();
      if (next.bg !== prevBg) applyCoverThemeToDom();
    }
  });

  // A cached page and its script can briefly come from different releases.
  function readSchedules(raw, strict = false) {
    if (window.VocabStudy45?.reviewRecords) {
      const records = window.VocabStudy45.reviewRecords(raw, strict);
      // Repair a legacy gap only when the original date and interval are
      // available. Imported records must pass strict validation instead.
      if (!strict) for (const record of Object.values(records)) {
        if (scheduled(record) && !record.nextReview && record.lastReview && record.interval > 0) {
          record.nextReview = addDaysStr(record.lastReview, record.interval);
        }
      }
      return records;
    }
    if (strict) throw Error('请先刷新页面以完成更新');
    return raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
  }

  const {local: readJsonStorage, revision: revisionOf, putLocal} = VocabProgress;
  const saved = modeBoot.value || readJsonStorage(LEGACY_KEY) || {};
  const preferencesKey = STORE_KEY + '_preferences';
  const preferences = readJsonStorage(preferencesKey) || {};
  function savePreferences() {
    const raw = JSON.stringify({autoSpeak:state.autoSpeak, alwaysShow:state.alwaysShow});
    if (!putLocal(preferencesKey, raw)) persist();
  }

  function loadSharedCheckins(seedObj) {
    const merged = {};
    const mergeFrom = (obj) => {
      if (!obj || typeof obj !== 'object') return;
      for (const d of Object.keys(obj)) {
        if (obj[d]) merged[d] = 1;
      }
    };
    mergeFrom(seedObj);
    try {
      for (const ck of [CHECKIN_SHARED_KEY, 'cet6_shared_checkins', 'cet_shared_checkins']) {
        const rawShared = localStorage.getItem(ck);
        if (rawShared) mergeFrom(JSON.parse(rawShared));
      }
    } catch {}
    try {
      for (const key of ALL_STORE_KEYS) {
        const raw = localStorage.getItem(key);
        if (!raw) continue;
        const obj = JSON.parse(raw);
        if (obj && obj.checkins) mergeFrom(obj.checkins);
      }
    } catch {}
    return merged;
  }

  function syncSharedCheckins(checkinsObj) {
    const merged = loadSharedCheckins(checkinsObj);
    state.checkins = merged;
    // All books already read this shared record. Rewriting each book here
    // would bypass revision checks and could roll back another open page.
    putLocal(CHECKIN_SHARED_KEY, JSON.stringify(merged));
  }

  function loadSharedStarBook(currentSaved) {
    const shared = starBoot.value;
    if (shared && shared.star && typeof shared.star === 'object') {
      const star = {};
      for (const w of Object.keys(shared.star)) {
        if (shared.star[w]) star[w] = 1;
      }
      const starOrder = Array.isArray(shared.starOrder)
        ? shared.starOrder.filter(w => star[w])
        : [];
      const cursor = (typeof shared.cursor === 'string' && star[shared.cursor])
        ? shared.cursor
        : '';
      const batch = (shared.batch && typeof shared.batch === 'object')
        ? JSON.parse(JSON.stringify(shared.batch))
        : null;
      return { star, starOrder, cursor, batch, migrated: false };
    }

    // One-time upgrade migration: merge BOTH learn & speed star books of THIS book
    const otherSaved = readJsonStorage(OTHER_MODE_KEY) || {};
    const mergedStar = {};
    const addStarMap = (obj) => {
      if (!obj || typeof obj !== 'object') return;
      for (const w of Object.keys(obj)) {
        if (obj[w]) mergedStar[w] = 1;
      }
    };
    addStarMap(currentSaved && currentSaved.star);
    addStarMap(otherSaved && otherSaved.star);

    const seen = new Set();
    const mergedOrder = [];
    const pushOrderList = (arr) => {
      if (!Array.isArray(arr)) return;
      for (const w of arr) {
        if (mergedStar[w] && !seen.has(w)) {
          seen.add(w);
          mergedOrder.push(w);
        }
      }
    };
    const pushOrderMap = (obj) => {
      if (!obj || typeof obj !== 'object') return;
      for (const w of Object.keys(obj)) {
        if (mergedStar[w] && !seen.has(w)) {
          seen.add(w);
          mergedOrder.push(w);
        }
      }
    };
    pushOrderList(currentSaved && currentSaved.starOrder);
    pushOrderMap(currentSaved && currentSaved.star);
    pushOrderList(otherSaved && otherSaved.starOrder);
    pushOrderMap(otherSaved && otherSaved.star);

    const curCursor = currentSaved && currentSaved.cursors && currentSaved.cursors[STAR_CURSOR_KEY];
    const otherCursor = otherSaved && otherSaved.cursors && otherSaved.cursors[STAR_CURSOR_KEY];
    let mergedCursor = '';
    if (curCursor && mergedStar[curCursor]) mergedCursor = curCursor;
    else if (otherCursor && mergedStar[otherCursor]) mergedCursor = otherCursor;

    return { star: mergedStar, starOrder: mergedOrder, cursor: mergedCursor, batch: null, migrated: true };
  }

  let localInitTs = saved._ts || 0;
  let localStarInitTs = starBoot.value?.updatedAt || 0;
  let lastPersistTs = Math.max(localInitTs, localStarInitTs);
  function nextPersistTs() {
    lastPersistTs = Math.max(Date.now(), lastPersistTs + 1);
    return lastPersistTs;
  }

  const storageIssues = new Map();
  function reportStorageIssue(key, backedUp) {
    const previous = storageIssues.get(key);
    storageIssues.set(key, backedUp);
    if (previous === backedUp || [...storageIssues].some(([k, ok]) => k !== key && ok === backedUp)) return;
    if (backedUp) {
      showToast('本地存储受限，已使用备用存储。建议在设置中导出完整进度。');
    } else {
      alert('浏览器无法保存最新进度。请先不要刷新或关闭页面，立即在设置中导出完整进度。');
    }
  }
  function writeProgress(key, raw) {
    return store.write(key, raw, ({primary, saved, conflict}) => {
      if (conflict) {
        if (key === STORE_KEY) syncModeProgress(conflict);
        else applySharedStars(conflict);
        showToast('已保留其他页面的新进度，请核对本次操作');
      } else if (primary) storageIssues.delete(key);
      else reportStorageIssue(key, saved);
    });
  }

  function saveSharedStarBook(starObj, starOrderArr, starCursorWord, starBatchObj, opts) {
    const isBootInit = !!(opts && opts.isBootInit);
    const cleanStar = {};
    if (starObj && typeof starObj === 'object') {
      for (const w of Object.keys(starObj)) {
        if (starObj[w]) cleanStar[w] = 1;
      }
    }
    const cleanOrder = Array.isArray(starOrderArr)
      ? starOrderArr.filter(w => cleanStar[w])
      : [];
    const cleanCursor = (typeof starCursorWord === 'string' && cleanStar[starCursorWord])
      ? starCursorWord
      : '';
    const cleanBatch = (starBatchObj && typeof starBatchObj === 'object') ? starBatchObj : null;
    const record = {_v:1, star:cleanStar, starOrder:cleanOrder, cursor:cleanCursor, batch:cleanBatch};
    const content = JSON.stringify(record);
    if (content === lastStarContent && !storageIssues.has(STAR_SHARED_KEY)) return;
    const updatedAt = isBootInit ? localStarInitTs : nextPersistTs();
    const raw = JSON.stringify({...record, updatedAt});
    if (isBootInit) putLocal(STAR_SHARED_KEY, raw);
    else writeProgress(STAR_SHARED_KEY, raw);
    localStarInitTs = updatedAt;
    lastStarContent = content;
  }

  function reloadSharedStarFromStorage(shared = readJsonStorage(STAR_SHARED_KEY)) {
    if (!shared || !shared.star || typeof shared.star !== 'object') return false;
    if ((shared.updatedAt || 0) < localStarInitTs) return false;
    if (shared.updatedAt > localStarInitTs) store.observe(STAR_SHARED_KEY, shared);
    localStarInitTs = shared.updatedAt || 0;
    lastPersistTs = Math.max(lastPersistTs, localStarInitTs);
    const nextStar = {};
    for (const w of Object.keys(shared.star)) {
      if (shared.star[w]) nextStar[w] = 1;
    }
    const nextOrder = Array.isArray(shared.starOrder)
      ? shared.starOrder.filter(w => nextStar[w])
      : [];
    const nextCursor = (typeof shared.cursor === 'string' && nextStar[shared.cursor])
      ? shared.cursor
      : '';
    lastStarContent = JSON.stringify({_v:1, star:nextStar, starOrder:nextOrder, cursor:nextCursor, batch:shared.batch || null});
    state.star = nextStar;
    state.starOrder = nextOrder;
    state.starBatch = (shared.batch && typeof shared.batch === 'object')
      ? JSON.parse(JSON.stringify(shared.batch))
      : null;
    if (nextCursor) state.cursors[STAR_CURSOR_KEY] = nextCursor;
    else delete state.cursors[STAR_CURSOR_KEY];
    return true;
  }

  let lastStarContent = '';
  const sharedStarInit = loadSharedStarBook(saved);
  const initCursors = (saved.cursors && typeof saved.cursors === 'object') ? Object.assign({}, saved.cursors) : {};
  if (sharedStarInit.cursor) initCursors[STAR_CURSOR_KEY] = sharedStarInit.cursor;
  else delete initCursors[STAR_CURSOR_KEY];

  const state = {
    study45: APP_MODE === 'learn' ? saved.study45 || null : null,
    ds: 'full',
    view: saved.view || 'card',
    group: 'all',
    filter: saved.filter || 'todo',
    dailyTarget: (function() {
      try {
        const raw = localStorage.getItem(PLAN_TARGET_KEY);
        if (raw !== null) {
          const n = parseInt(raw, 10);
          if (n === 0 || (n >= 10 && n <= 200 && n % 10 === 0)) return n;
        }
      } catch {}
      const sn = parseInt(saved.dailyTarget, 10);
      return (sn >= 10 && sn <= 200 && sn % 10 === 0) ? sn : 0;
    })(),
    dailyLearned: (saved.dailyLearned && typeof saved.dailyLearned === 'object' && saved.dailyLearned.date === getTodayStr())
      ? {
          date: saved.dailyLearned.date,
          words: (saved.dailyLearned.words && typeof saved.dailyLearned.words === 'object') ? Object.assign({}, saved.dailyLearned.words) : {},
          extra: parseInt(saved.dailyLearned.extra, 10) || 0
        }
      : { date: getTodayStr(), words: {}, extra: 0 },
    idx: 0,
    phase: saved.alwaysShow ? 'detail' : 'recall', // 'recall' | 'detail'
    detailIntent: saved.alwaysShow ? 'peek' : null, // 'easy' | 'fuzzy' | 'hard' | 'peek' | 's2_yes' | 's2_no' | null
    listMasked: true,
    theme: (function() {
      try {
        const home = localStorage.getItem(HOME_THEME_KEY);
        if (home === 'dark' || home === 'light') return home;
      } catch {}
      return saved.theme || 'light';
    })(),
    autoSpeak: !!(preferences.autoSpeak ?? saved.autoSpeak ?? saved.detailAutoSpeak ?? true),
    alwaysShow: !!(preferences.alwaysShow ?? saved.alwaysShow),
    fastNext: false,
    shuffle: false,
    accent: '2',
    known: (saved.known && typeof saved.known === 'object') ? Object.assign({}, saved.known) : {},
    star: sharedStarInit.star,
    starOrder: sharedStarInit.starOrder,
    cursors: initCursors,
    srs: readSchedules(saved.srs),
    checkins: loadSharedCheckins(saved.checkins),
    learnBatch: (saved.learnBatch && typeof saved.learnBatch === 'object') ? JSON.parse(JSON.stringify(saved.learnBatch)) : null,
    speedBatch: (saved.speedBatch && typeof saved.speedBatch === 'object') ? JSON.parse(JSON.stringify(saved.speedBatch)) : null,
    reviewBatch: (saved.reviewBatch && typeof saved.reviewBatch === 'object') ? JSON.parse(JSON.stringify(saved.reviewBatch)) : null,
    starBatch: sharedStarInit.batch
  };

  const writerId = Date.now().toString(36) + '-' + Math.random().toString(36).slice(2);
  let writeNumber = 0;
  let modeRevision = revisionOf(readJsonStorage(STORE_KEY));
  let activeRevision = revisionOf(modeBoot.value);
  let receivingProgress = false;

  function clearCardHistory() {
    flow?.reset();
    historyStack = [];
    learnHistoryStack = [];
    singleBatchHistoryStack = [];
    reviewHistoryStack = [];
    pendingSnapshot = null;
    pendingShadowPersisted = false;
    reviewSessionFailed = {};
    reviewSessionFuzzy = {};
    speedSessionFailed = {};
    speedSessionFuzzy = {};
  }

  function sameStudyProgress(incoming) {
    // A same-mode tab publishes a new revision even for a star or check-in.
    // Normalize schedule field order before comparing a restored copy.
    const same = (a,b) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);
    return same(state.known, incoming.known) &&
      same(readSchedules(state.srs), readSchedules(incoming.srs)) &&
      ['learnBatch','speedBatch','reviewBatch','study45','dailyLearned'].every(
        key => same(state[key], incoming[key]));
  }

  function syncModeProgress(remote) {
    const local = readJsonStorage(STORE_KEY);
    const latest = remote || local;
    if (receivingProgress || (!remote && revisionOf(local) === modeRevision)) return;
    if (revisionOf(latest) === activeRevision) {
      modeRevision = revisionOf(local);
      return;
    }
    receivingProgress = true;
    try {
      const incoming = latest || {};
      modeRevision = revisionOf(local);
      activeRevision = revisionOf(latest);
      store.observe(STORE_KEY, latest);
      localInitTs = incoming._ts || 0;
      lastPersistTs = Math.max(lastPersistTs, localInitTs);
      if (hasPendingDetailDecision() && sameStudyProgress(incoming)) {
        state.checkins = loadSharedCheckins(incoming.checkins);
        // The shared star record is delivered independently. Let its handler
        // reconcile the active batch before resetting any card state.
        return;
      }
      clearCardHistory();
      state.known = incoming.known || {};
      state.srs = readSchedules(incoming.srs);
      state.cursors = incoming.cursors || {};
      state.learnBatch = incoming.learnBatch || null;
      state.study45 = incoming.study45 || null;
      state.speedBatch = incoming.speedBatch || null;
      state.reviewBatch = incoming.reviewBatch || null;
      state.dailyLearned = incoming.dailyLearned || null;
      ensureDailyBucket();
      state.checkins = loadSharedCheckins(incoming.checkins);
      reloadSharedStarFromStorage();
      rebuildDeck(true);
      ensureActiveMicroBatch();
      render();
      if (bookModalEl.classList.contains('open')) renderBookModal();
      if (modal.classList.contains('open')) renderSettingsStats();
      if (searchState.currentEntry) updateSearchDetailStatusUI();
    } finally {
      receivingProgress = false;
    }
  }

  let previewingBackup = false;
  function persist(opts) {
    if (previewingBackup) return;
    const isBootInit = !!(opts && opts.isBootInit);
    if (receivingProgress) return;
    if (!isBootInit && revisionOf(readJsonStorage(STORE_KEY)) !== modeRevision) {
      // Defer rebuilding until the current card handler has finished.
      queueMicrotask(() => {
        syncModeProgress();
        showToast('其他页面已更新进度，已同步，请确认本次操作');
      });
      return;
    }

    try {
      const ts = isBootInit ? localInitTs : nextPersistTs();
      const raw = JSON.stringify({
        _revision: writerId + '-' + (++writeNumber),
        _v: 3,
        _ts: ts,
        mode: APP_MODE,
        ds: 'full',
        view: state.view,
        group: state.group,
        filter: state.filter,
        theme: state.theme,
        autoSpeak: state.autoSpeak,
        detailAutoSpeak: state.autoSpeak,
        alwaysShow: state.alwaysShow,
        fastNext: state.fastNext,
        shuffle: state.shuffle,
        accent: '2',
        known: state.known,
        star: state.star,
        starOrder: state.starOrder,
        cursors: state.cursors,
        srs: state.srs,
        checkins: state.checkins,
        study45: APP_MODE === 'learn' ? state.study45 : undefined,
        learnBatch: state.learnBatch,
        speedBatch: state.speedBatch,
        reviewBatch: state.reviewBatch,
        dailyTarget: state.dailyTarget,
        dailyLearned: state.dailyLearned
      });
      const local = isBootInit ? putLocal(STORE_KEY, raw) : writeProgress(STORE_KEY, raw);
      activeRevision = writerId + '-' + writeNumber;
      if (local) {
        modeRevision = activeRevision;
        if (isBootInit) store.observe(STORE_KEY, {_revision:activeRevision, _ts:ts});
      }
      localInitTs = ts;
      saveSharedStarBook(state.star, state.starOrder, state.cursors[STAR_CURSOR_KEY] || '', state.starBatch, opts);
      putLocal(PLAN_TARGET_KEY, String(state.dailyTarget || 0));
      return true;
    } catch (error) {
      console.warn('保存学习进度失败', error);
      reportStorageIssue(STORE_KEY, false);
      return false;
    }
  }

  // Legacy migration only runs after both durable reads. Never replace a
  // recovered fallback-only record with a fresh, empty initialization.
  if (!modeBoot.value) persist({isBootInit:true});
  else if (sharedStarInit.migrated) saveSharedStarBook(state.star, state.starOrder,
    state.cursors[STAR_CURSOR_KEY], state.starBatch, {isBootInit:true});

  async function receiveFallback(key) {
    if (key !== STORE_KEY && key !== STAR_SHARED_KEY) return;
    const raw = await store.read(key);
    if (!raw) return;
    let data;
    try { data = JSON.parse(raw); } catch { return; }
    const local = readJsonStorage(key);
    if (VocabProgress.stamp(local) >= VocabProgress.stamp(data)) return;
    if (key === STORE_KEY && data._ts > localInitTs) {
      putLocal(key, raw);
      syncModeProgress(data);
    } else if (key === STAR_SHARED_KEY && data.updatedAt > localStarInitTs) {
      putLocal(key, raw);
      applySharedStars(data);
    }
  }
  if (store.channel) store.channel.onmessage = event => receiveFallback(event.data);

  try {
    if (Object.keys(state.checkins).length > 0) {
      localStorage.setItem(CHECKIN_SHARED_KEY, JSON.stringify(state.checkins));
    }
  } catch {}

  // Build fast lookup maps for DATA.full
  
  const kyBook = typeof KY !== 'undefined';
  const mainClip = new Map();
  if (kyBook) DICT.forEach(([word],i)=>mainClip.set(word,i+'-0'));
  else if (typeof US_IDS!=='undefined') DICT.forEach(([word],i)=>mainClip.set(word,US_IDS[i]));
  const freqRank = (id,rank) => kyBook ? KY[id].rank : rank;
  const WORD_TO_ENTRY = new Map();
  DATA.full.forEach((item, i) => {
    const w = DICT[item[0]][0];
    WORD_TO_ENTRY.set(w, { item, rank: i + 1 });
  });

  // Navigation screen & session state
  let currentScreen = 'cover'; // 'cover' | 'study'
  let sessionMode = 'learn';   // 'learn' | 'review'
  let reviewQueue = [];        // array of word strings due for review today
  let reviewSessionFailed = {};
  let reviewSessionFuzzy = {};
  let speedSessionFailed = {};
  let speedSessionFuzzy = {};
  let learnHistoryStack = [];
  let singleBatchHistoryStack = [];
  let reviewHistoryStack = [];
  const flow = APP_MODE === 'learn' ? window.VocabStudy45.connect({
    state, DICT, EXP, WORD_TO_ENTRY, UNIT, IS_PHRASE, getTodayStr, addDaysStr,
    persist, getTodayLearnedCount, getTodayGoalTotal, recordLearnedToday, ensureDailyBucket,
    getDueReviewWords, getNextUpcomingReviewInfo, getBaseSlice, isTodayGoalReached,
    isReviewActive, isLearnTwoStageActive, render, rebuildDeck, showCover, enterStudy,
    updateDetailStarUI, renderExpansions, formatMeaningHtml, highlightTargetInSentence,
    speakWord, warmWords, showToast, esc, stopAudio
  }) : null;

  function isLearnTwoStageActive() {
    return currentScreen === 'study' && sessionMode === 'learn' && APP_MODE === 'learn' && state.view === 'card' && state.filter === 'todo';
  }
  function isSpeedBatchActive() {
    return currentScreen === 'study' && sessionMode === 'learn' && APP_MODE === 'speed' && state.view === 'card' && state.filter === 'todo';
  }
  function isStarBatchActive() {
    return currentScreen === 'study' && sessionMode === 'learn' && state.view === 'card' && state.filter === 'star';
  }
  function isSingleStageBatchActive() {
    return isSpeedBatchActive() || isStarBatchActive();
  }
  function isReviewActive() {
    return currentScreen === 'study' && sessionMode === 'review' && state.view === 'card';
  }

  // ==================== DYNAMIC SRS ENGINE ====================
  function scheduled(record) {
    return record && !record.mastered && !record.markedFamiliar;
  }

  function getDueReviewWords() {
    const today = getTodayStr();
    const list = [];
    for (const w of Object.keys(state.srs)) {
      const r = state.srs[w];
      if (!scheduled(r)) continue;
      if (!WORD_TO_ENTRY.has(w)) continue;
      if (r.nextReview && r.nextReview <= today) {
        list.push({ w, nextReview: r.nextReview, lapses: r.lapses || 0, interval: r.interval || 1 });
      }
    }
    list.sort((a, b) => {
      if (a.nextReview !== b.nextReview) return a.nextReview < b.nextReview ? -1 : 1;
      if (b.lapses !== a.lapses) return b.lapses - a.lapses;
      return a.interval - b.interval;
    });
    return list.map(x => x.w);
  }

  function pendingReview(batch, word, today, target = state) {
    const record = target.srs[word];
    return WORD_TO_ENTRY.has(word) && scheduled(record) &&
      ((record.nextReview && record.nextReview <= today) ||
       (record.lastReview === today && (batch.firstHard?.[word] || batch.firstFuzzy?.[word])));
  }

  function getTotalDueReviewCount() {
    const today = getTodayStr();
    const set = new Set(getDueReviewWords());
    const b = state.reviewBatch;
    if (b && b.date === today) {
      for (const w of (b.queue || [])) {
        if (pendingReview(b, w, today)) set.add(w);
      }
      for (const w of (b.retryQueue || [])) {
        if (pendingReview(b, w, today)) set.add(w);
      }
    }
    return set.size;
  }

  function ensureReviewBatch() {
    const today = getTodayStr();
    const b = state.reviewBatch;
    if (b && b.date === today && Array.isArray(b.words) && b.words.length > 0) {
      b.words = b.words.filter(w => WORD_TO_ENTRY.has(w));
      b.queue = (b.queue || []).filter(w => pendingReview(b, w, today));
      b.retryQueue = (b.retryQueue || []).filter(w => pendingReview(b, w, today));
      b.passed = (b.passed || []).filter(w => WORD_TO_ENTRY.has(w));
      if (!b.firstHard || typeof b.firstHard !== 'object') b.firstHard = {};
      if (!b.firstFuzzy || typeof b.firstFuzzy !== 'object') b.firstFuzzy = {};
      if (b.queue.length > 0) return b;
      if (b.retryQueue.length > 0) {
        b.round = (b.round || 1) + 1;
        b.queue = b.retryQueue.slice();
        b.retryQueue = [];
        persist();
        return b;
      }
    }

    if (flow) { state.reviewBatch = null; return null; }
    const dueWords = getDueReviewWords();
    if (dueWords.length === 0) {
      state.reviewBatch = null;
      persist();
      return null;
    }

    const batchWords = dueWords.slice(0, 10);
    state.reviewBatch = {
      date: today,
      words: batchWords,
      round: 1,
      queue: batchWords.slice(),
      retryQueue: [],
      passed: [],
      firstHard: {},
      firstFuzzy: {}
    };
    persist();
    return state.reviewBatch;
  }

  function getNextUpcomingReviewInfo() {
    const today = getTodayStr();
    let earliest = null;
    let countOnEarliest = 0;
    for (const w of Object.keys(state.srs)) {
      const r = state.srs[w];
      if (!scheduled(r) || !r.nextReview || !WORD_TO_ENTRY.has(w)) continue;
      if (r.nextReview > today) {
        if (!earliest || r.nextReview < earliest) {
          earliest = r.nextReview;
          countOnEarliest = 1;
        } else if (r.nextReview === earliest) {
          countOnEarliest++;
        }
      }
    }
    if (!earliest) return null;
    const days = diffDaysStr(today, earliest);
    return { date: earliest, days, count: countOnEarliest };
  }

  function keepRetrySchedule(word, outcome) {
    const previous = state.srs[word];
    if (!previous) {
      scheduleInitialSrs(word, outcome);
      return;
    }
    // An earlier mistake already changed ease/lapses. Only renew the date
    // when the group spans midnight.
    const today = getTodayStr();
    if (previous.lastReview !== today) {
      Object.assign(previous, {
        lastReview: today, nextReview: addDaysStr(today, 1),
        interval: 1, reps: 0, mastered: false,
        changedAt: Math.max(Date.now(), (Number(previous.changedAt) || 0) + 1)
      });
    }
  }

  function scheduleInitialSrs(word, outcome) {
    // outcome: 'hard' (direct tomorrow review) | 'fuzzy' (tomorrow review) | 'easy' (clean pass -> 3 days)
    const today = getTodayStr();
    const tomorrow = addDaysStr(today, 1);
    const old = state.srs[word] || { interval: 1, ease: 2.2, reps: 0, lapses: 0 };

    if (outcome === 'hard') {
      state.srs[word] = {
        interval: 1,
        ease: Math.max(1.3, Number(((old.ease || 2.2) - 0.2).toFixed(2))),
        reps: 0,
        lapses: (old.lapses || 0) + 1,
        lastReview: today, changedAt: Math.max(Date.now(), (Number(old.changedAt) || 0) + 1),
        nextReview: tomorrow,
        mastered: false
      };
    } else if (outcome === 'fuzzy') {
      state.srs[word] = {
        interval: 1,
        ease: Math.max(1.3, Number(((old.ease || 2.2) - 0.1).toFixed(2))),
        reps: 0,
        lapses: old.lapses || 0,
        lastReview: today, changedAt: Math.max(Date.now(), (Number(old.changedAt) || 0) + 1),
        nextReview: tomorrow,
        mastered: false
      };
    } else {
      // Extra practice on a known word should never restart its formal schedule.
    if (outcome === 'easy' && state.filter !== 'todo' && state.srs[word] &&
        (old.mastered || old.markedFamiliar || old.nextReview)) return;
    // Clean easy pass on new word: if already scheduled for tomorrow due to earlier mistake today, keep tomorrow!
      if (old.lastReview === today && old.nextReview === tomorrow && old.reps === 0) {
        return;
      }
      state.srs[word] = {
        interval: 3,
        ease: Math.min(2.8, Number((old.ease || 2.2).toFixed(2))),
        reps: 1,
        lapses: old.lapses || 0,
        lastReview: today, changedAt: Math.max(Date.now(), (Number(old.changedAt) || 0) + 1),
        nextReview: addDaysStr(today, 3),
        mastered: false
      };
    }
  }

  function applyReviewResult(word, choice, sessionFlags, target = state) {
    // choice: 'easy' | 'fuzzy' | 'hard'
    const today = getTodayStr();
    const tomorrow = addDaysStr(today, 1);
    const old = target.srs[word] || { interval: 1, ease: 2.2, reps: 0, lapses: 0 };
    const hadFailed = sessionFlags ? !!sessionFlags.failed : !!reviewSessionFailed[word];
    const hadFuzzy = sessionFlags ? !!sessionFlags.fuzzy : !!reviewSessionFuzzy[word];

    if (choice === 'hard') {
      if (target === state) reviewSessionFailed[word] = true;
      target.srs[word] = {
        interval: 1,
        ease: Math.max(1.3, Number(((old.ease || 2.2) - 0.25).toFixed(2))),
        reps: 0,
        lapses: (old.lapses || 0) + 1,
        lastReview: today, changedAt: Math.max(Date.now(), (Number(old.changedAt) || 0) + 1),
        nextReview: tomorrow,
        mastered: false
      };
      return { requeueToday: true, msg: '已记为忘记：本组末尾将再次巩固，明天再次复习' };
    }

    if (choice === 'fuzzy') {
      if (target === state) reviewSessionFuzzy[word] = true;
      const newInterval = Math.max(1, Math.min(2, Math.round((old.interval || 1) * 0.5)));
      target.srs[word] = {
        interval: newInterval,
        ease: Math.max(1.3, Number(((old.ease || 2.2) - 0.15).toFixed(2))),
        reps: Math.max(0, (old.reps || 0) - 1),
        lapses: old.lapses || 0,
        lastReview: today, changedAt: Math.max(Date.now(), (Number(old.changedAt) || 0) + 1),
        nextReview: addDaysStr(today, newInterval),
        mastered: false
      };
      return { requeueToday: true, msg: '有点模糊：本组末尾将再次确认，' + (newInterval === 1 ? '明天' : newInterval + '天后') + '再复习' };
    }

    // choice === 'easy'
    if (hadFailed) {
      // Failed earlier in today's review session -> passes today, locked to tomorrow!
      target.srs[word] = Object.assign({}, old, {
        interval: 1,
        reps: 0,
        lastReview: today, changedAt: Math.max(Date.now(), (Number(old.changedAt) || 0) + 1),
        nextReview: tomorrow,
        mastered: false
      });
      return { requeueToday: false, msg: '今日已巩固，明天将继续复习' };
    }
    if (hadFuzzy) {
      const iv = Math.max(1, Math.min(2, old.interval || 1));
      target.srs[word] = Object.assign({}, old, {
        interval: iv,
        lastReview: today, changedAt: Math.max(Date.now(), (Number(old.changedAt) || 0) + 1),
        nextReview: addDaysStr(today, iv),
        mastered: false
      });
      return { requeueToday: false, msg: '今日已巩固，' + (iv === 1 ? '明天' : iv + '天后') + '再复习' };
    }

    // Clean first-try easy in review -> dynamically stretch interval!
    const nextReps = (old.reps || 0) + 1;
    let nextInterval;
    if (nextReps === 1) {
      nextInterval = Math.max(2, Math.round((old.interval || 1) * 1.8));
    } else if (nextReps === 2) {
      nextInterval = Math.max(4, Math.round((old.interval || 2) * 2));
    } else {
      nextInterval = Math.max((old.interval || 4) + 2, Math.round((old.interval || 4) * (old.ease || 2.2)));
    }
    const nextEase = Math.min(2.8, Number(((old.ease || 2.2) + 0.1).toFixed(2)));
    const isMastered = nextInterval >= 60 && nextReps >= 5;
    target.srs[word] = {
      interval: nextInterval,
      ease: nextEase,
      reps: nextReps,
      lapses: old.lapses || 0,
      lastReview: today, changedAt: Math.max(Date.now(), (Number(old.changedAt) || 0) + 1),
      nextReview: addDaysStr(today, nextInterval),
      mastered: isMastered
    };
    return {
      requeueToday: false,
      msg: isMastered ? '🎉 已牢固掌握，毕业移出高频复习' : ('下次复习：' + nextInterval + ' 天后')
    };
  }

  function formatSrsBadge(word) {
    const r = state.srs[word];
    if (!r) return '';
    if (r.markedFamiliar) return '<span class="srs-meta-pill">熟词</span>';
    if (r.mastered) return '<span class="srs-meta-pill">已牢固掌握</span>';
    const today = getTodayStr();
    if (!r.nextReview) return '';
    const diff = diffDaysStr(today, r.nextReview);
    if (diff <= 0) return '<span class="srs-meta-pill">今日待复习</span>';
    if (diff === 1) return '<span class="srs-meta-pill">明天复习</span>';
    return '<span class="srs-meta-pill">' + diff + '天后复习</span>';
  }

  // ==================== DAILY PLAN TRACKING ENGINE ====================
  const PLAN_TARGET_OPTIONS = Array.from({ length: 20 }, (_, i) => (i + 1) * 10); // 10..200

  function ensureDailyBucket() {
    const today = getTodayStr();
    if (!state.dailyLearned || state.dailyLearned.date !== today) {
      state.dailyLearned = { date: today, words: {}, extra: 0 };
    }
    if (!state.dailyLearned.words || typeof state.dailyLearned.words !== 'object') {
      state.dailyLearned.words = {};
    }
    return state.dailyLearned;
  }

  function getTodayLearnedCount() {
    const bucket = ensureDailyBucket();
    let cnt = 0;
    for (const w of Object.keys(bucket.words)) {
      if (bucket.words[w] && state.known[w]) cnt++;
    }
    return cnt;
  }

  function getTodayGoalTotal() {
    if (!state.dailyTarget || state.dailyTarget <= 0) return 0;
    const bucket = ensureDailyBucket();
    return state.dailyTarget + (bucket.extra || 0);
  }

  function isTodayGoalReached() {
    const goal = getTodayGoalTotal();
    return goal > 0 && getTodayLearnedCount() >= goal;
  }

  function recordLearnedToday(word) {
    if (!word) return;
    const bucket = ensureDailyBucket();
    bucket.words[word] = 1;
  }

  function formatEstimatedFinishDate(dailyCount, remainCount) {
    if (remainCount <= 0) return '已全部学完 🎉';
    const perDay = Math.max(10, parseInt(dailyCount, 10) || 10);
    // Today can still contribute the unused part of this daily quota.
    const limit = perDay === state.dailyTarget ? getTodayGoalTotal() : perDay;
    const todaySlots = Math.max(0, limit - getTodayLearnedCount());
    const daysNeeded = Math.ceil(Math.max(0, remainCount - todaySlots) / perDay);
    const dt = new Date();
    dt.setDate(dt.getDate() + daysNeeded);
    return dt.getFullYear() + '年' + (dt.getMonth() + 1) + '月' + dt.getDate() + '日预计学完';
  }

  // ==================== LEARN 2-STAGE MICRO-GROUP ENGINE (10 words/batch) ====================
  // A saved partial set is keyed by word. A new frequency ranking applies to the next set.
  function partialExamSet(b) {
    if (!kyBook || b.group!==state.group || !Array.isArray(b.words) || !b.words.length || b.words.length>10) return false;
    const words=new Set(b.words);
    if (words.size!==b.words.length || !b.words.every(w=>WORD_TO_ENTRY.has(w))) return false;
    const lists=[b.queue,b.retryQueue,b.passed,b.passedStage1,b.passedStage2].filter(x=>x!=null);
    if (!lists.every(a=>Array.isArray(a) && a.length<=words.size && a.every(w=>words.has(w)))) return false;
    const pending=[...(b.queue||[]),...(b.retryQueue||[])];
    return new Set(pending).size===pending.length && pending.some(w=>!state.known[w]) &&
      (b.round>1 || b.stage===2 || lists.slice(1).some(a=>a.length) || b.words.some(w=>state.known[w]));
  }

  function isSequentialTopFrontier(words, todoWords, mustBeAllTodo) {
    if (!Array.isArray(words) || words.length === 0 || words.length > 10) return false;
    const topFrontier = new Set(todoWords.slice(0, 30));
    const todoSet = new Set(todoWords);
    let prevRank = 0;
    let hasUnlearned = false;
    for (const w of words) {
      const entry = WORD_TO_ENTRY.get(w);
      const rank = entry ? entry.rank : 0;
      if (!rank || rank <= prevRank) return false;
      prevRank = rank;
      const isTodo = todoSet.has(w);
      if (mustBeAllTodo && !isTodo) return false;
      if (isTodo) {
        hasUnlearned = true;
        if (!topFrontier.has(w)) return false;
      }
    }
    return hasUnlearned;
  }

  // A change of book position invalidates a queue, never a recorded review.
  function ensureLearnBatch() {
    if (flow && !state.learnBatch) return null;
    const oldGroup = state.learnBatch;
    if (flow && oldGroup.stage===1 && oldGroup.round===1 && oldGroup.words?.length &&
        oldGroup.words.length===oldGroup.queue?.length && oldGroup.words.every((w,i)=>oldGroup.queue[i]===w) &&
        !oldGroup.retryQueue?.length && !oldGroup.passedStage1?.length && !oldGroup.passedStage2?.length &&
        !Object.keys(oldGroup.firstHard||{}).length && !Object.keys(oldGroup.firstFuzzy||{}).length) {
      state.learnBatch = null; return null;
    }
    if (isTodayGoalReached()) {
      state.learnBatch = null;
      return null;
    }
    const slice = getBaseSlice();
    const todoWords = [];
    for (const e of slice) {
      const w = DICT[e.item[0]][0];
      if (!state.known[w]) todoWords.push(w);
    }

    // Validate existing saved batch: must be strictly ordered by frequency rank and within the current top-10 unlearned frontier
    const b = state.learnBatch;
    if (b && Array.isArray(b.words) && b.words.length > 0) {
      const validSet = new Set(todoWords);
      const remainingWords = b.words.filter(w => validSet.has(w));
      if (partialExamSet(b) || isSequentialTopFrontier(remainingWords, todoWords, true)) {
        b.words = remainingWords;
        b.queue = (b.queue || []).filter(w => validSet.has(w));
        b.retryQueue = (b.retryQueue || []).filter(w => validSet.has(w));
        b.passedStage1 = (b.passedStage1 || []).filter(w => validSet.has(w));
        b.passedStage2 = (b.passedStage2 || []).filter(w => validSet.has(w));
        if (b.queue.length > 0) return b;
        // Try advancing internally if queue was emptied by external edit
        if (b.stage === 1) {
          if (b.retryQueue.length > 0) {
            b.queue = b.retryQueue.slice();
            b.retryQueue = [];
            b.round = (b.round || 1) + 1;
            persist();
            return b;
          }
          if (b.passedStage1.length > 0) {
            b.stage = 2;
            b.queue = b.passedStage1.slice();
            b.passedStage1 = [];
            persist();
            return b;
          }
        } else if (b.stage === 2 && b.retryQueue.length > 0) {
          b.stage = 1;
          b.round = 1;
          b.queue = b.retryQueue.slice();
          b.retryQueue = [];
          persist();
          return b;
        }
      }
    }

    if (todoWords.length === 0) {
      state.learnBatch = null;
      persist();
      return null;
    }

    const goal = getTodayGoalTotal();
    const remToday = goal > 0 ? Math.max(1, goal - getTodayLearnedCount()) : 10;
    const batchSize = Math.min(10, remToday);
    if (flow) { state.learnBatch = null; persist(); return null; }
    const batchWords = todoWords.slice(0, batchSize);
    state.learnBatch = {
      group: state.group,
      words: batchWords,
      stage: 1,
      round: 1,
      queue: batchWords.slice(),
      retryQueue: [],
      passedStage1: [],
      passedStage2: [],
      firstHard: {},
      firstFuzzy: {}
    };
    persist();
    return state.learnBatch;
  }

  // ==================== SINGLE-STAGE 10-WORD MICRO-GROUP ENGINE (Speed + Star Book) ====================
  function ensureSpeedBatch() {
    if (isTodayGoalReached()) {
      state.speedBatch = null;
      return null;
    }
    const slice = getBaseSlice();
    const todoWords = [];
    for (const e of slice) {
      const w = DICT[e.item[0]][0];
      if (!state.known[w]) todoWords.push(w);
    }
    const todoSet = new Set(todoWords);

    const b = state.speedBatch;
    if (b && Array.isArray(b.words) && b.words.length > 0) {
      const cleanedWords = b.words.filter(w => WORD_TO_ENTRY.has(w));
      if (partialExamSet(b) || isSequentialTopFrontier(cleanedWords, todoWords, false)) {
        b.words = cleanedWords;
        b.queue = (b.queue || []).filter(w => todoSet.has(w));
        b.retryQueue = (b.retryQueue || []).filter(w => todoSet.has(w));
        const passedSet = new Set((b.passed || []).filter(w => WORD_TO_ENTRY.has(w)));
        for (const w of b.words) {
          if (!todoSet.has(w)) passedSet.add(w);
        }
        b.passed = b.words.filter(w => passedSet.has(w));
        if (b.queue.length > 0) return b;
        if (b.retryQueue.length > 0) {
          b.round = (b.round || 1) + 1;
          b.queue = b.retryQueue.slice();
          b.retryQueue = [];
          persist();
          return b;
        }
      }
    }

    if (todoWords.length === 0) {
      state.speedBatch = null;
      persist();
      return null;
    }

    const goal = getTodayGoalTotal();
    const remToday = goal > 0 ? Math.max(1, goal - getTodayLearnedCount()) : 10;
    const batchSize = Math.min(10, remToday);
    const batchWords = todoWords.slice(0, batchSize);
    state.speedBatch = {
      group: state.group,
      words: batchWords,
      round: 1,
      queue: batchWords.slice(),
      retryQueue: [],
      passed: [],
      firstHard: {},
      firstFuzzy: {}
    };
    persist();
    return state.speedBatch;
  }

  function ensureStarBatch(forceStartWord) {
    if (activeDeck.length === 0) {
      state.starBatch = null;
      persist();
      return null;
    }
    const starSet = new Set(activeDeck.map(e => DICT[e.item[0]][0]));

    if (!forceStartWord) {
      const b = state.starBatch;
      if (b && Array.isArray(b.words) && b.words.length > 0) {
        b.words = b.words.filter(w => starSet.has(w));
        b.queue = (b.queue || []).filter(w => starSet.has(w));
        b.retryQueue = (b.retryQueue || []).filter(w => starSet.has(w));
        b.passed = (b.passed || []).filter(w => starSet.has(w));
        for (const flags of [b.firstHard,b.firstFuzzy]) {
          for (const word of Object.keys(flags || {})) if (!starSet.has(word)) delete flags[word];
        }
        if (b.words.length > 0) {
          if (b.queue.length > 0) return b;
          if (b.retryQueue.length > 0) {
            b.round = (b.round || 1) + 1;
            b.queue = b.retryQueue.slice();
            b.retryQueue = [];
            persist();
            return b;
          }
        }
      }
    }

    const startWord = forceStartWord || state.cursors[STAR_CURSOR_KEY] || '';
    let startIdx = startWord ? activeDeck.findIndex(e => DICT[e.item[0]][0] === startWord) : 0;
    if (startIdx < 0) startIdx = 0;
    const endIdx = Math.min(startIdx + 10, activeDeck.length);
    const batchWords = activeDeck.slice(startIdx, endIdx).map(e => DICT[e.item[0]][0]);
    const nextWord = endIdx < activeDeck.length ? DICT[activeDeck[endIdx].item[0]][0] : '';
    state.starBatch = {
      words: batchWords,
      round: 1,
      queue: batchWords.slice(),
      retryQueue: [],
      passed: [],
      firstHard: {},
      firstFuzzy: {},
      nextWord
    };
    state.cursors[STAR_CURSOR_KEY] = batchWords[0];
    persist();
    return state.starBatch;
  }

  function ensureActiveMicroBatch() {
    if (isLearnTwoStageActive()) ensureLearnBatch();
    else if (isSpeedBatchActive()) ensureSpeedBatch();
    else if (isStarBatchActive()) ensureStarBatch();
  }

  function getCurrentCardEntry() {
    if (flow?.active()) return flow.entry();
    if (isReviewActive()) {
      const b = state.reviewBatch;
      const w = (b && b.queue && b.queue.length > 0) ? b.queue[0] : null;
      return w ? (WORD_TO_ENTRY.get(w) || null) : null;
    }
    if (sessionMode === 'learn' && state.filter === 'todo' && isTodayGoalReached()) {
      return null;
    }
    if (isLearnTwoStageActive()) {
      const b = state.learnBatch;
      const w = (b && b.queue && b.queue.length > 0) ? b.queue[0] : null;
      return w ? (WORD_TO_ENTRY.get(w) || null) : null;
    }
    if (isSpeedBatchActive()) {
      const b = state.speedBatch;
      const w = (b && b.queue && b.queue.length > 0) ? b.queue[0] : null;
      return w ? (WORD_TO_ENTRY.get(w) || null) : null;
    }
    if (isStarBatchActive()) {
      const b = state.starBatch;
      const w = (b && b.queue && b.queue.length > 0) ? b.queue[0] : null;
      return w ? (WORD_TO_ENTRY.get(w) || null) : null;
    }
    return activeDeck[state.idx] || null;
  }

  // ==================== COVER HUB LOGIC ====================
  function calcCheckinStreak() {
    const today = getTodayStr();
    let streak = 0;
    let cursor = state.checkins[today] ? today : addDaysStr(today, -1);
    while (state.checkins[cursor]) {
      streak++;
      cursor = addDaysStr(cursor, -1);
      if (streak > 3650) break;
    }
    return streak;
  }

  function renderCover() {
    const tod = getTimeOfDayTheme();
    const coverEl = document.getElementById('coverView');
    document.getElementById('coverPeriodLabel').textContent = tod.label;
    if (window.VocabUI) VocabUI.wallpaper(tod.bg);
    else coverEl.style.backgroundImage = "url('" + tod.bg + "')";

    const dotEl = document.getElementById('coverModeDot');
    dotEl.classList.toggle('speed', APP_MODE === 'speed');
    document.getElementById('coverModeLabel').textContent = MODE_LABEL;

    const today = getTodayStr();
    state.checkins = loadSharedCheckins(state.checkins);
    const checked = !!state.checkins[today];
    const checkinBtn = document.getElementById('checkinCardBtn');
    checkinBtn.classList.remove('vanishing');
    checkinBtn.classList.toggle('checked', checked);
    checkinBtn.disabled = checked;
    document.getElementById('checkinDate').textContent = formatCoverDate();

    // Counts
    const total = DATA.full.length;
    let knownCnt = 0;
    for (const [wid] of DATA.full) {
      const w = DICT[wid][0];
      if (state.known[w]) knownCnt++;
    }
    const remainLearn = Math.max(0, total - knownCnt);
    const dueCnt = getTotalDueReviewCount();
    if (state.autoSpeak && mainClip.size && currentScreen === 'cover') {
      const batch = APP_MODE === 'learn' ? state.learnBatch : state.speedBatch;
      const learn = state.study45?.learn;
      const queue = batch?.queue || learn?.q?.[0];
      if (!batch && Array.isArray(learn?.q)) {
        warmWords(learn.q.slice(1,4).map(row => row?.[0]));
      }
      if (Array.isArray(queue)) warmWords(queue.slice(0, 3));
      if (!queue?.length) {
        const first = [];
        for (const [id] of DATA.full) {
          const w = DICT[id][0];
          if (!state.known[w]) first.push(w);
          if (first.length === 3) break;
        }
        warmWords(first);
      }
      if (dueCnt) {
        const saved = state.study45?.review?.queue;
        warmWords(saved?.length && Array.isArray(saved) ? saved.slice(0,2).map(c=>c?.word) : getDueReviewWords().slice(0,2));
      }
    }

    const todayGoal = getTodayGoalTotal();
    const todayDone = getTodayLearnedCount();
    const todayLeft = todayGoal > 0 ? Math.max(0, Math.min(remainLearn, todayGoal - todayDone)) : remainLearn;

    document.getElementById('coverLearnNum').textContent = todayGoal > 0 ? todayLeft : remainLearn;
    document.getElementById('coverReviewNum').textContent = dueCnt;
    window.VocabUI?.summary?.({
      total, knownCnt, todayDone,
      todayGoal, todayLeft, dueCnt, unit:UNIT
    });
  }

  function showCover() {
    lookup.dismiss();
    flow?.reset();
    flow?.hide();
    if (typeof flushPendingDetailDecision === 'function') flushPendingDetailDecision(true);
    currentScreen = 'cover';
    stopAudio();
    document.getElementById('studyApp').style.display = 'none';
    document.getElementById('coverView').classList.remove('hidden');
    renderCover();
  }

  function enterStudy(mode, opts) {
    flow?.reset();
    opts = opts || {};
    currentScreen = 'study';
    sessionMode = mode; // 'learn' | 'review'
    document.getElementById('coverView').classList.add('hidden');
    document.getElementById('studyApp').style.display = 'flex';

    const topBadge = document.getElementById('topModeBadge');
    topBadge.textContent = mode === 'review' ? '复习' : (APP_MODE === 'learn' ? '学习' : '速刷');
    topBadge.classList.toggle('speed', mode !== 'review' && APP_MODE === 'speed');
    topBadge.classList.toggle('review', mode === 'review');

    if (mode === 'review') {
      state.view = 'card';
      reviewSessionFailed = {};
      reviewSessionFuzzy = {};
      reviewHistoryStack = [];
      ensureReviewBatch();
      resetCardPhase();
      buildGroupSelect();
      rebuildDeck(false);
      render();
      speakCurrentCardIfAuto(false);
    } else {
      listRenderLimit = 300;
      if (opts.view) state.view = opts.view;
      if (opts.filter) state.filter = opts.filter;
      learnHistoryStack = [];
      singleBatchHistoryStack = [];
      historyStack = [];
      buildGroupSelect();
      rebuildDeck(false);
      ensureActiveMicroBatch();
      resetCardPhase();
      render();
      if (state.view === 'card') speakCurrentCardIfAuto(false);
    }
  }

  function syncStarOrder() {
    const seen = new Set();
    const cleaned = [];
    if (Array.isArray(state.starOrder)) {
      for (const w of state.starOrder) {
        if (state.star[w] && !seen.has(w)) {
          seen.add(w);
          cleaned.push(w);
        }
      }
    }
    for (const [wid] of DATA.full) {
      const w = DICT[wid][0];
      if (state.star[w] && !seen.has(w)) {
        seen.add(w);
        cleaned.push(w);
      }
    }
    for (const w of Object.keys(state.star)) {
      if (state.star[w] && !seen.has(w)) {
        seen.add(w);
        cleaned.push(w);
      }
    }
    state.starOrder = cleaned;
  }

  function addToStarOrder(word) {
    if (!word) return;
    syncStarOrder();
    if (!state.starOrder.includes(word)) state.starOrder.push(word);
  }

  function removeFromStarOrder(word) {
    if (!Array.isArray(state.starOrder)) return;
    const idx = state.starOrder.indexOf(word);
    if (idx >= 0) state.starOrder.splice(idx, 1);
  }

  function applyVisibleStarOrder(orderedVisibleWords) {
    syncStarOrder();
    const visibleSet = new Set(orderedVisibleWords);
    let vi = 0;
    state.starOrder = state.starOrder.map(w => visibleSet.has(w) ? orderedVisibleWords[vi++] : w);
    while (vi < orderedVisibleWords.length) state.starOrder.push(orderedVisibleWords[vi++]);
    starOrderDirty = true;
    state.starBatch = null;
    persist();
  }

  function applyTheme() {
    try {
      const home = localStorage.getItem(HOME_THEME_KEY);
      if (home === 'dark' || home === 'light') state.theme = home;
    } catch {}
    document.documentElement.setAttribute('data-theme', window.VocabUI?.mode(state.theme) || state.theme);
  }

  function buildGroupSelect() {
    state.group = 'all';
  }

  function findNextIncompleteLevel(curGroupIndex) {
    const raw = DATA[state.ds];
    const numGroups = Math.ceil(raw.length / 50);
    const hasTodo = (g) => {
      const s = g * 50;
      const e = Math.min(s + 50, raw.length);
      for (let i = s; i < e; i++) {
        if (!state.known[DICT[raw[i][0]][0]]) return true;
      }
      return false;
    };
    for (let g = curGroupIndex + 1; g < numGroups; g++) {
      if (hasTodo(g)) return g;
    }
    for (let g = 0; g < curGroupIndex; g++) {
      if (hasTodo(g)) return g;
    }
    return -1;
  }

  let activeDeck = [];
  let pendingSnapshot = null;
  let starredManuallyOnCard = false;
  let historyStack = [];
  let baseRangeStats = { total: 0, known: 0 };
  let totalStarInDs = 0;
  let totalKnownInDs = 0;
  let batchMode = false;
  let starOrderDirty = false;
  let selectedStars = new Set();
  let listRenderLimit = 300;
  let toastTimer = null;
  const DICT_CANONICAL = new Map(DICT.map(d => [d[0].toLowerCase(), d[0]]));
  if (kyBook) {
    for (const w of ['may','march']) DICT_CANONICAL.set(w,w);
    KY.forEach((meta,id) => {
      for (const alias of meta.alt || []) {
        const key = alias.toLowerCase();
        if (!DICT_CANONICAL.has(key)) DICT_CANONICAL.set(key, DICT[id][0]);
      }
    });
  }
  const maxHeadLength = Array.from(DICT_CANONICAL.keys()).reduce(
    (n, term) => Math.max(n, term.split(' ').length), 1);

  function textHead(line) {
    const clean = line.normalize('NFC').replace(/\s+/g, ' ');
    const exact = backup.canonicalWord(clean);
    if (exact || IS_PHRASE) return exact;
    // A line may include a gloss. Prefer "per cent" to the shorter "per".
    const parts = clean.split(' ', maxHeadLength);
    while (parts.length) {
      const word = backup.canonicalWord(parts.join(' '));
      if (word) return word;
      parts.pop();
    }
    return null;
  }

  function showToast(msg, undoFn) {
    const el = document.getElementById('toast');
    if (toastTimer) clearTimeout(toastTimer);
    el.innerHTML = '';
    const span = document.createElement('span');
    span.textContent = msg;
    el.appendChild(span);
    if (typeof undoFn === 'function') {
      const btn = document.createElement('button');
      btn.className = 'toast-undo';
      btn.textContent = '撤销';
      btn.addEventListener('click', () => {
        el.classList.remove('show');
        if (toastTimer) clearTimeout(toastTimer);
        undoFn();
      });
      el.appendChild(btn);
    }
    el.classList.add('show');
    toastTimer = setTimeout(() => el.classList.remove('show'), typeof undoFn === 'function' ? 5500 : 3600);
  }

  function getBaseSlice() {
    return DATA[state.ds].map((x, i) => ({ item: x, rank: i + 1 }));
  }

  function isGlobalFilter() {
    return state.filter === 'star' || state.filter === 'known';
  }

  function getCursorKey() {
    return state.ds + ':' + (isGlobalFilter() ? 'global' : state.group) + ':' + state.filter;
  }

  function resetCardPhase() {
    pendingSnapshot = null;
    starredManuallyOnCard = false;
    // Never spoil Stage 2 (Chinese -> English) or Review with alwaysShow
    if (state.alwaysShow && !isLearnTwoStageActive() && !isReviewActive()) {
      state.phase = 'detail';
      state.detailIntent = 'peek';
    } else {
      state.phase = 'recall';
      state.detailIntent = null;
    }
  }

  function rebuildDeck(preserveCurrentWord) {
    const curWord = preserveCurrentWord && activeDeck[state.idx]
      ? DICT[activeDeck[state.idx].item[0]][0]
      : state.cursors[getCursorKey()];

    let totalStar = 0, totalKnown = 0;
    for (const [wid] of DATA[state.ds]) {
      const w = DICT[wid][0];
      if (state.star[w]) totalStar++;
      if (state.known[w]) totalKnown++;
    }
    totalStarInDs = totalStar;
    totalKnownInDs = totalKnown;
    let filtered;
    if (isGlobalFilter()) {
      baseRangeStats = { total: DATA[state.ds].length, known: totalKnown };
      filtered = DATA[state.ds]
        .map((x, i) => ({ item: x, rank: i + 1 }))
        .filter(entry => {
          const w = DICT[entry.item[0]][0];
          return state.filter === 'star' ? !!state.star[w] : !!state.known[w];
        });
      if (state.filter === 'star') {
        syncStarOrder();
        const orderMap = new Map(state.starOrder.map((w, i) => [w, i]));
        filtered.sort((a, b) => {
          const wa = DICT[a.item[0]][0];
          const wb = DICT[b.item[0]][0];
          const ia = orderMap.has(wa) ? orderMap.get(wa) : 999999;
          const ib = orderMap.has(wb) ? orderMap.get(wb) : 999999;
          return ia - ib;
        });
      }
    } else {
      const slice = getBaseSlice();
      let knownInSlice = 0;
      for (const entry of slice) {
        const w = DICT[entry.item[0]][0];
        if (state.known[w]) knownInSlice++;
      }
      baseRangeStats = { total: slice.length, known: knownInSlice };

      filtered = slice.filter(entry => {
        const w = DICT[entry.item[0]][0];
        if (state.filter === 'todo') return !state.known[w];
        return true;
      });
    }

    activeDeck = filtered;

    if (batchMode) {
      const visibleWords = new Set(activeDeck.map(e => DICT[e.item[0]][0]));
      for (const w of [...selectedStars]) {
        if (!visibleWords.has(w)) selectedStars.delete(w);
      }
      if (state.filter !== 'star' || state.view !== 'list') {
        batchMode = false;
        selectedStars.clear();
      }
    }

    if (curWord) {
      const found = activeDeck.findIndex(e => DICT[e.item[0]][0] === curWord);
      state.idx = found >= 0 ? found : 0;
    } else {
      state.idx = 0;
    }
    resetCardPhase();
  }

  function esc(s) {
    return String(s).replace(/[&<>"]/g, c => ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;' }[c]));
  }

  function formatMeaningHtml(meaning) {
    const parts = meaning.split('；').map(s => s.trim()).filter(Boolean);
    return parts.map(p => {
      const m = p.match(/^([a-zA-Z&/.]+)\s+(.+)$/);
      if (m) {
        return '<div class="meaning-item"><span class="pos-chip">' + esc(m[1]) + '</span>' + esc(m[2]) + '</div>';
      }
      return '<div class="meaning-item">' + esc(p) + '</div>';
    }).join('');
  }

  // Highlight spelling differences in confusable words for quick visual contrast
  function highlightConfusable(baseWord, otherWord) {
    if (IS_PHRASE || baseWord.includes(' ') || otherWord.includes(' ')) {
      return esc(otherWord);
    }
    const a = baseWord.toLowerCase();
    const b = otherWord.toLowerCase();
    let pre = 0;
    while (pre < a.length && pre < b.length && a[pre] === b[pre]) pre++;
    let suf = 0;
    while (suf < (a.length - pre) && suf < (b.length - pre) && a[a.length - 1 - suf] === b[b.length - 1 - suf]) suf++;
    const midEnd = otherWord.length - suf;
    if (pre === 0 && suf === 0) return esc(otherWord);
    const p1 = esc(otherWord.slice(0, pre));
    const p2 = esc(otherWord.slice(pre, midEnd));
    const p3 = esc(otherWord.slice(midEnd));
    return p1 + (p2 ? '<span class="diff-ch">' + p2 + '</span>' : '') + p3;
  }


  const IRREG_FORMS = {
    be:['be','am','is','are','was','were','been','being'],
    have:['have','has','had','having'],
    do:['do','does','did','done','doing'],
    make:['make','makes','made','making'],
    take:['take','takes','took','taken','taking'],
    give:['give','gives','gave','given','giving'],
    get:['get','gets','got','gotten','getting'],
    go:['go','goes','went','gone','going'],
    come:['come','comes','came','coming'],
    keep:['keep','keeps','kept','keeping'],
    lead:['lead','leads','led','leading'],
    pay:['pay','pays','paid','paying'],
    put:['put','puts','putting'],
    set:['set','sets','setting'],
    find:['find','finds','found','finding'],
    bring:['bring','brings','brought','bringing'],
    hold:['hold','holds','held','holding'],
    know:['know','knows','knew','known','knowing'],
    run:['run','runs','ran','running'],
    see:['see','sees','saw','seen','seeing'],
    stand:['stand','stands','stood','standing'],
    break:['break','breaks','broke','broken','breaking'],
    catch:['catch','catches','caught','catching'],
    draw:['draw','draws','drew','drawn','drawing'],
    fall:['fall','falls','fell','fallen','falling'],
    feel:['feel','feels','felt','feeling'],
    grow:['grow','grows','grew','grown','growing'],
    leave:['leave','leaves','left','leaving'],
    lose:['lose','loses','lost','losing'],
    meet:['meet','meets','met','meeting'],
    rise:['rise','rises','rose','risen','rising'],
    say:['say','says','said','saying'],
    send:['send','sends','sent','sending'],
    show:['show','shows','showed','shown','showing'],
    speak:['speak','speaks','spoke','spoken','speaking'],
    spend:['spend','spends','spent','spending'],
    stick:['stick','sticks','stuck','sticking'],
    tell:['tell','tells','told','telling'],
    think:['think','thinks','thought','thinking'],
    understand:['understand','understands','understood','understanding'],
    win:['win','wins','won','winning'],
    write:['write','writes','wrote','written','writing'],
    begin:['begin','begins','began','begun','beginning'],
    build:['build','builds','built','building'],
    buy:['buy','buys','bought','buying'],
    choose:['choose','chooses','chose','chosen','choosing'],
    cut:['cut','cuts','cutting'],
    deal:['deal','deals','dealt','dealing'],
    drive:['drive','drives','drove','driven','driving'],
    eat:['eat','eats','ate','eaten','eating'],
    hear:['hear','hears','heard','hearing'],
    let:['let','lets','letting'],
    lie:['lie','lies','lay','lain','lying'],
    lay:['lay','lays','laid','laying'],
    mean:['mean','means','meant','meaning'],
    seek:['seek','seeks','sought','seeking'],
    sell:['sell','sells','sold','selling'],
    sit:['sit','sits','sat','sitting'],
    sleep:['sleep','sleeps','slept','sleeping'],
    spread:['spread','spreads','spreading'],
    strike:['strike','strikes','struck','striking'],
    teach:['teach','teaches','taught','teaching'],
    throw:['throw','throws','threw','thrown','throwing'],
    wear:['wear','wears','wore','worn','wearing'],
    become:['become','becomes','became','becoming'],
    bear:['bear','bears','bore','born','borne','bearing'],
    fight:['fight','fights','fought','fighting'],
    freshman:['freshman','freshmen'],
    wake:['wake','wakes','woke','woken','waking'],
    shed:['shed','sheds','shedding'],
    withdraw:['withdraw','withdraws','withdrew','withdrawn','withdrawing'],
    overcome:['overcome','overcomes','overcame','overcoming'],
    undergo:['undergo','undergoes','underwent','undergone','undergoing'],
    undertake:['undertake','undertakes','undertook','undertaken','undertaking']
  };

  function escReStr(s) {
    return String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }

  function buildWordFormRegexPart(w) {
    const low = w.toLowerCase();
    if (IRREG_FORMS[low]) return '(?:' + IRREG_FORMS[low].map(escReStr).join('|') + ')';
    const forms = [low];
    if (/^[a-z]{3,}$/.test(low)) {
      forms.push(low + 's', low + 'es', low + 'ed', low + 'ing');
      if (low.endsWith('e')) forms.push(low + 'd', low.slice(0, -1) + 'ing');
      if (low.endsWith('y') && !/[aeiou]y$/.test(low)) forms.push(low.slice(0, -1) + 'ies', low.slice(0, -1) + 'ied');
      if (/[aeiou][bdfglmnprt]$/.test(low)) {
        const l = low[low.length - 1];
        forms.push(low + l + 'ed', low + l + 'ing');
      }
      if (low.endsWith('ize')) {
        const uk = low.slice(0, -3) + 'ise';
        forms.push(uk, uk + 's', uk + 'd', uk.slice(0, -1) + 'ing');
      }
      if (low.endsWith('or') && low.length >= 5) {
        const uk = low.slice(0, -2) + 'our';
        forms.push(uk, uk + 's');
      }
    } else if (low.includes('-')) {
      forms.push(low.replace(/-/g, ' '), low.replace(/-/g, ''));
    }
    forms.sort((a, b) => b.length - a.length);
    return '(?:' + [...new Set(forms)].map(escReStr).join('|') + ')';
  }

  function buildTargetMatchRegex(target) {
    const t = String(target || '').trim();
    if (!t) return null;
    if (!t.includes(' ')) {
      return new RegExp('\\b' + buildWordFormRegexPart(t) + '\\b', 'gi');
    }
    const tokens = t.toLowerCase().split(/[\s-]+/);
    const parts = tokens.map((tok, i) => {
      if (tok === 'be') return '(?:be|am|is|are|was|were|been|being)';
      if (tok === "one's" || tok === 'ones') return "(?:my|your|his|her|its|our|their|one's|[a-z]+'s)";
      if (tok === 'oneself') return '(?:myself|yourself|himself|herself|itself|ourselves|themselves|oneself)';
      if (/^(sb\.?|sth\.?|someone|something)$/.test(tok)) return '[a-z]+(?:\\s+[a-z]+){0,3}';
      if (i === 0 && IRREG_FORMS[tok]) return '(?:' + IRREG_FORMS[tok].map(escReStr).join('|') + ')';
      if (/^[a-z]{3,}$/.test(tok) && !/^(the|and|for|with|from|into|onto|over|under|about|after|than|that|this|out|off|all|not|but|too|own|one|two)$/.test(tok)) {
        return buildWordFormRegexPart(tok);
      }
      return escReStr(tok);
    });
    return new RegExp('\\b' + parts.join('[\\s-]+') + '\\b', 'gi');
  }

  function highlightTargetInSentence(sentence, target) {
    const raw = String(sentence || '');
    const re = buildTargetMatchRegex(target);
    if (!re) return esc(raw);
    let out = '';
    let last = 0;
    let m;
    let matched = false;
    while ((m = re.exec(raw)) !== null) {
      matched = true;
      out += esc(raw.slice(last, m.index)) + '<mark class="ex-hl">' + esc(m[0]) + '</mark>';
      last = m.index + m[0].length;
      if (m[0].length === 0) break;
    }
    if (matched) return out + esc(raw.slice(last));
    // Flexible fallback for split phrases like "take ... into consideration"
    if (target.includes(' ')) {
      const toks = target.toLowerCase().split(/\s+/).filter(Boolean);
      if (toks.length >= 2) {
        const flexRe = new RegExp('\\b' + buildWordFormRegexPart(toks[0]) + '(?:\\s+\\S+){0,4}\\s+' + toks.slice(1).map(tk => tk.length >= 3 ? buildWordFormRegexPart(tk) : escReStr(tk)).join('[\\s-]+') + '\\b', 'gi');
        last = 0; out = '';
        while ((m = flexRe.exec(raw)) !== null) {
          matched = true;
          out += esc(raw.slice(last, m.index)) + '<mark class="ex-hl">' + esc(m[0]) + '</mark>';
          last = m.index + m[0].length;
          if (m[0].length === 0) break;
        }
        if (matched) return out + esc(raw.slice(last));
      }
    }
    return esc(raw);
  }

  function blankTargetInSentence(sentence, target) {
    const raw = String(sentence || '');
    const re = buildTargetMatchRegex(target);
    if (!re) return '';
    let out = '';
    let last = 0;
    let m;
    let matched = false;
    while ((m = re.exec(raw)) !== null) {
      matched = true;
      out += esc(raw.slice(last, m.index)) + '<span class="spell-cloze-blank">______</span>';
      last = m.index + m[0].length;
      if (m[0].length === 0) break;
    }
    if (matched) return out + esc(raw.slice(last));
    return '';
  }

  function paperLabel(j) {
    return (2010 + Math.floor(j/2)) + ' 英' + (j%2 ? '二' : '一');
  }

  function examPanel(info) {
    const p = info.papers, seen = p.filter(Boolean).length;
    const recent = p.slice(-10).reduce((a,b)=>a+b,0);
    const level = !info.page ? '原书保留' : info.page<=191 ? '必考词' : info.page<=406 ? '基础词' : '超纲词';
    const years = Array.from({length:17},(_,i)=>p[2*i]+p[2*i+1]);
    const peak = Math.max(1,...years);
    const bars = years.map((n,i)=>'<i title="'+(2010+i)+' 年 · '+n+' 次" style="height:'+Math.max(3,Math.round(34*n/peak))+'px;opacity:'+(n ? i>11 ? '1' : '.52' : '.14')+'"></i>').join('');
    return '<details class="ky-source ky-trend"><summary><span class="ky-line"><b>'+
      (info.page?'红宝书 · ':'')+level+'</b><span>近五年 '+recent+' 次</span></span>'+
      '<span class="ky-bars" aria-hidden="true">'+bars+'</span><span class="ky-line"><span>2010–2026 · 命中 '+seen+'/34 套</span><span class="ky-toggle">逐年考频</span></span></summary>'+
      '<div class="ky-breakdown">'+years.map((n,i)=>'<div><span>'+(2010+i)+'</span><b>'+n+'</b></div>').join('')+'</div>'+
      (seen ? '<p>命中词形　'+info.forms.map(([w,n])=>esc(w)+' × '+n).join('、')+'</p>' : '<p>这 34 套未命中。仍可按下方例句学习。</p>')+
      (info.page?'<p>红宝书 · '+level+'　印刷页 '+info.page+(info.variantPage?'，异拼见超纲词第 '+info.variantPage+' 页':'')+'</p>':'')+
      '<p>英一、英二合计，统计正文、题干、选项和写作题目。合并常见屈折变化和异拼，排除答案与解析。近五年指 2022–2026 年。扫描识别、同形词可能有误差。</p></details>';
  }

  function examExamples(rows,word) {
    let html='';
    for (const exam of [true,false]) {
      const group=rows.filter(r=>!!r[2]===exam);
      if(!group.length) continue;
      html+='<div class="exp-section"><div class="exp-title"><span class="exp-title-left"><span class="exp-dot"></span>'+
        (exam ? '真题原句' : '双语用法')+'</span><span class="exp-count">点击听读</span></div><div class="ex-list">';
      for(const [en,cn,flag,j,topic,form,pair] of group) {
        html+='<div class="ex-item" data-speak="'+esc(en)+'">'+
          (exam?'<div class="ky-line ky-origin"><b>'+paperLabel(j)+' · '+esc(topic)+'</b>'+(form.toLowerCase()!==word.toLowerCase()?'<span>'+esc(form)+'</span>':'')+'</div>':'')+
          '<div class="ex-en" lang="en">'+highlightTargetInSentence(en,form||word)+'<span class="ex-speak-ic">'+(window.VocabUI?.speaker||'')+'</span></div>'+
          (cn?'<div class="ex-cn">'+esc(cn)+'</div>':'')+
          (pair?'<div class="ky-pair">高频片段　<b lang="en">'+esc(pair[0])+'</b> · '+pair[1]+' 套</div>':'')+'</div>';
      }
      html+='</div></div>';
    }
    return html;
  }


  function renderExpansions(wid, word, targetMount) {
    const mount = targetMount || document.getElementById('expansionMount');
    const exp = EXP[wid] || {};
    let html = '';


    if (kyBook) {
      const info=KY[wid];
      html+=examPanel(info);
      if(info.alt)html+='<div class="ky-note">其他写法　'+esc(info.alt.join(' / '))+'</div>';
      if(info.note)html+='<div class="ky-note"><b>一词多义</b>　'+esc(info.note)+'</div>';
    }
    const readings=kyBook ? KY[wid].us : typeof US_PAIRS!=='undefined' && US_PAIRS[wid];
    if (readings) {
      const voiceId=mainClip.get(word).split('-')[0];
      if(readings)html+='<div class="ky-us"><div class="exp-title">美式发音 · 点击听单词</div>'+
        readings.map(([label,ipa,ctx],k)=>'<button type="button" class="ky-read" data-clip="'+voiceId+'-'+k+'" data-speak="'+esc(word)+'"><span>'+esc(label)+'　/'+esc(ipa)+'/<small lang="en">'+esc(ctx)+'</small></span>'+(window.VocabUI?.speaker||'朗读')+'</button>').join('')+'</div>';
    }
    // 0. 高频真题例句（按考频排序，最多 3 句，位于固定搭配上方）
    if(kyBook) html+=examExamples(exp.e,word);
    else if (exp.e && exp.e.length) {
      const exList = exp.e.slice(0, 3);
      const hasExam = exList.some(x => x[2] === 1);
      html += '<div class="exp-section">' +
        '<div class="exp-title"><span class="exp-title-left"><span class="exp-dot"></span>' + (hasExam ? '真题与高频例句' : '高频例句') + '</span><span class="exp-count">' + exList.length + ' 句 · 点击发音</span></div>' +
        '<div class="ex-list">' +
        exList.map(([en, cn, isExam]) =>
          '<div class="ex-item" data-speak="' + esc(en) + '">' +
            '<div class="ex-en">' + (isExam ? '<span class="exam-badge">真题</span>' : '') + highlightTargetInSentence(en, word) + '<span class="ex-speak-ic">' + (window.VocabUI?.speaker || '') + '</span></div>' +
            '<div class="ex-cn">' + esc(cn) + '</div>' +
          '</div>'
        ).join('') +
        '</div></div>';
    }

        // 1. 固定搭配 / 关联搭配
    if (exp.p && exp.p.length) {
      const title = IS_PHRASE ? '固定搭配 · 同核词组' : '固定搭配';
      html += '<div class="exp-section">' +
        '<div class="exp-title"><span class="exp-title-left"><span class="exp-dot"></span>' + title + '</span><span class="exp-count">' + exp.p.length + '</span></div>' +
        '<div class="exp-list">' +
        exp.p.map(([en, cn]) =>
          '<div class="exp-row-col">' +
            '<span class="exp-en" data-speak="' + esc(en) + '">' + esc(en) + '</span>' +
            '<span class="exp-cn">' + esc(cn) + '</span>' +
          '</div>'
        ).join('') +
        '</div></div>';
    }

    // 2. 派生词 (单词版 · 展示全部)
    if (exp.d && exp.d.length) {
      html += '<div class="exp-section">' +
        '<div class="exp-title"><span class="exp-title-left"><span class="exp-dot blue"></span>派生词<span class="exp-headword" data-speak="' + esc(word) + '">' + esc(word) + '</span></span><span class="exp-count">共 ' + exp.d.length + ' 词</span></div>' +
        '<div class="exp-list">' +
        exp.d.map(([pos, en, cn]) =>
          '<div class="exp-row-col">' +
            '<div class="exp-deriv-head">' +
              (pos ? '<span class="exp-pos">' + esc(pos) + '</span>' : '') +
              '<span class="exp-en" data-speak="' + esc(en) + '">' + esc(en) + '</span>' +
            '</div>' +
            '<span class="exp-cn">' + esc(cn) + '</span>' +
          '</div>'
        ).join('') +
        '</div></div>';
    }

    // 3. 近义词辨析
    if (exp.s && (exp.s.n || (exp.s.g && exp.s.g.length) || (exp.s.w && exp.s.w.length))) {
      let body = '';
      if (exp.s.n) {
        body += '<div class="syno-note">' + esc(exp.s.n) + '</div>';
      }
      if (exp.s.w && exp.s.w.length) {
        body += '<div class="chip-grid" style="margin-bottom:' + (exp.s.g && exp.s.g.length ? '10px' : '0') + '">' +
          exp.s.w.map(([w, cn]) =>
            '<span class="word-chip" data-speak="' + esc(w) + '">' +
              '<span class="wc-en">' + esc(w) + '</span>' +
              (cn ? '<span class="wc-cn">' + esc(cn) + '</span>' : '') +
            '</span>'
          ).join('') +
          '</div>';
      }
      if (exp.s.g && exp.s.g.length) {
        body += exp.s.g.map(([pos, cn, list]) =>
          '<div class="syno-sense">' +
            '<div class="syno-sense-head">' + (pos ? '<span class="exp-pos">' + esc(pos) + '</span>' : '') + esc(cn) + '</div>' +
            '<div class="chip-grid">' +
              list.map(([w, wcn]) =>
                '<span class="word-chip" data-speak="' + esc(w) + '">' +
                  '<span class="wc-en">' + esc(w) + '</span>' +
                  (wcn ? '<span class="wc-cn">' + esc(wcn) + '</span>' : '') +
                '</span>'
              ).join('') +
            '</div>' +
          '</div>'
        ).join('');
      }
      html += '<div class="exp-section">' +
        '<div class="exp-title"><span class="exp-title-left"><span class="exp-dot slate"></span>' + (IS_PHRASE ? '近义词组辨析' : '近义词辨析') + '<span class="exp-headword" data-speak="' + esc(word) + '">' + esc(word) + '</span></span></div>' +
        body + '</div>';
    }

    // 4. 形近词对比
    if (exp.c && exp.c.length) {
      html += '<div class="exp-section">' +
        '<div class="exp-title"><span class="exp-title-left"><span class="exp-dot amber"></span>' + (IS_PHRASE ? '形近易混词组对比' : '形近词对比') + '<span class="exp-headword" data-speak="' + esc(word) + '">' + esc(word) + '</span></span><span class="exp-count">' + exp.c.length + '</span></div>' +
        '<div class="conf-list">' +
        exp.c.map(([cw, cn]) =>
          '<div class="conf-item" data-speak="' + esc(cw) + '">' +
            '<span class="conf-word">' + highlightConfusable(word, cw) + '</span>' +
            '<span class="conf-cn">' + esc(cn || '') + '</span>' +
          '</div>'
        ).join('') +
        '</div></div>';
    }

    mount.innerHTML = html;
    mount.querySelectorAll('[data-speak]').forEach(el => {
      window.VocabUI?.keyboardButton(el);
      el.addEventListener('click', (e) => {
        e.stopPropagation();
        speakWord(el.getAttribute('data-speak'), { control: el, clip:el.dataset.clip });
      });
    });
  }

  // Dictionary clips are bound to headwords. Sentences and phrases use online US speech.
  let currentAudio = null;
  let pendingInitialSpeak = null;
  let initialUnlockBound = false;
  let slowAudioTimer = null;
  const warmClips = new Map();

  function stopAudio() {
    clearTimeout(slowAudioTimer);
    pendingInitialSpeak = null;
    const old = currentAudio;
    currentAudio = null;
    try { old?.pause(); } catch {}
    try { window.speechSynthesis?.cancel(); } catch {}
  }

  function clipSource(id) {
    const embedded = typeof US_AUDIO !== 'undefined' && US_AUDIO[id];
    return embedded ? 'data:audio/mpeg;base64,' + embedded : 'us56/' + id[0] + '/' + id + '.mp3';
  }

  // Mobile browsers may ignore audio.preload. Fetch the next few small clips
  // while the current question is visible, keeping play() inside the next tap.
  function warmWords(words) {
    if (!mainClip.size || !state.autoSpeak) return;
    for (const word of words) {
      const id = mainClip.get(word);
      if (!id || warmClips.has(id) || (typeof US_AUDIO !== 'undefined' && US_AUDIO[id])) continue;
      const src = clipSource(id);
      const slot = {};
      warmClips.set(id,slot);
      if (warmClips.size > 10) warmClips.delete(warmClips.keys().next().value);
      const forget = () => { if (warmClips.get(id) === slot) warmClips.delete(id); };
      const prepare = url => {
        if (warmClips.get(id) !== slot) return;
        try {
          slot.url = url;
          const a = slot.audio = new Audio(url);
          a.preload = 'auto';
          a.onerror = forget;
        } catch { forget(); }
      };
      if (location.protocol === 'file:') prepare(src);
      else fetch(src).then(response => {
        if (!response.ok) throw Error('No clip');
        return response.blob();
      }).then(blob => {
        if (warmClips.get(id) !== slot) return;
        const reader = new FileReader();
        reader.onload = () => prepare(reader.result);
        reader.onerror = forget;
        reader.readAsDataURL(blob);
      }).catch(forget);
    }
  }

  function scheduleInitialSpeakUnlock(word) {
    pendingInitialSpeak = word;
    if (initialUnlockBound) return;
    initialUnlockBound = true;
    const onFirstGesture = () => {
      initialUnlockBound = false;
      const targetWord = pendingInitialSpeak;
      if (!targetWord || !state.autoSpeak || state.view !== 'card') {
        pendingInitialSpeak = null;
        return;
      }
      // Defer briefly so if this gesture itself triggers speakWord (e.g. clicking 认识/🔊), we don't double-play
      setTimeout(() => {
        if (pendingInitialSpeak === targetWord && state.autoSpeak && state.view === 'card') {
          pendingInitialSpeak = null;
          speakWord(targetWord);
        }
      }, 40);
    };
    window.addEventListener('pointerdown', onFirstGesture, { once: true, capture: true, passive: true });
    window.addEventListener('keydown', onFirstGesture, { once: true, capture: true });
  }

  function speakWord(word, opts) {
    if (!word) return;
    const isAutoInit = !!(opts && opts.isAutoInit);
    stopAudio();
    const useSpeechFallback = preferredVoice => {
      if(!window.speechSynthesis){showToast('美音暂不可用，请检查网络');return;}
      if ('speechSynthesis' in window) {
        try {
          window.speechSynthesis.cancel();
          const u = new SpeechSynthesisUtterance(word);
          u.lang = 'en-US';
          const voices = window.speechSynthesis.getVoices ? window.speechSynthesis.getVoices() : [];
          const usVoice = preferredVoice || voices.find(v => /^en[-_]US$/i.test(v.lang));
          if(!usVoice){showToast('美音暂不可用，请联网或安装英语（美国）语音');return;}
          if (usVoice) u.voice = usVoice;
          u.rate = 0.94;
          window.VocabUI?.audio(u, opts?.control);
          window.speechSynthesis.speak(u);
        } catch { showToast("美音暂不可用，请检查系统语音"); }
      }
    };
    const clip=opts?.clip || mainClip.get(word);
    const source=clip ? clipSource(clip) :
      navigator.onLine ? 'https://dict.youdao.com/dictvoice?type=2&audio='+encodeURIComponent(word) : '';
    if (source) {
      try {
        const slot = warmClips.get(clip);
        const a = slot?.audio || new Audio(slot?.url || source);
        if (slot) slot.audio = null;
        currentAudio = a;
        let fellBack = false;
        a.onerror = () => {
          if (currentAudio === a && !fellBack) {
            fellBack = true;
            if (slot && warmClips.get(clip) === slot) warmClips.delete(clip);
            useSpeechFallback();
          }
        };
        window.VocabUI?.audio(a, opts?.control);
        if (opts?.automatic && !slot?.url && source.startsWith('us56/')) {
          const timer = slowAudioTimer = setTimeout(() => {
            if (currentAudio !== a || fellBack || a.currentTime > 0) return;
            const voice = window.speechSynthesis?.getVoices?.().find(v => v.localService && /^en[-_]US$/i.test(v.lang));
            if (!voice) return;
            fellBack = true;
            a.pause();
            useSpeechFallback(voice);
          }, 450);
          a.addEventListener('playing', () => clearTimeout(timer), {once:true});
        }
        const p = a.play();
        if (p && typeof p.catch === 'function') {
          p.catch((err) => {
            if (currentAudio !== a || fellBack) return;
            fellBack = true;
            if (isAutoInit && err && err.name === 'NotAllowedError') {
              // Browser blocked cold-start autoplay before first user gesture: unlock cleanly on first touch/key
              scheduleInitialSpeakUnlock(word);
              return;
            }
            useSpeechFallback();
          });
        }
        return;
      } catch {}
    }
    useSpeechFallback();
  }




  function speakCurrentCardIfAuto(isInitialEntry) {
    if (flow?.active()) return flow.play(false);
    if (!state.autoSpeak || currentScreen !== 'study' || state.view !== 'card') return;
    // Never auto-speak English during Stage 2 Chinese-only prompt!
    if (isLearnTwoStageActive() && state.learnBatch && state.learnBatch.stage === 2 && state.phase === 'recall') {
      return;
    }
    const entry = getCurrentCardEntry();
    if (!entry) return;
    const word = DICT[entry.item[0]][0];
    if (word) speakWord(word, { isAutoInit: !!isInitialEntry, automatic:true });
    const batch = isReviewActive() ? state.reviewBatch : isSpeedBatchActive() ? state.speedBatch :
      isStarBatchActive() ? state.starBatch : isLearnTwoStageActive() ? state.learnBatch : null;
    warmWords(batch?.queue?.slice(1,4) || activeDeck.slice(state.idx+1,state.idx+4).map(e=>DICT[e.item[0]][0]));
  }

  function renderStageBanner() {
    if (flow?.active()) return;
    const banner = document.getElementById('stageBanner');
    const pill = document.getElementById('stagePill');
    const desc = document.getElementById('stageDesc');
    const dotsEl = document.getElementById('microDots');

    if (isReviewActive()) {
      const b = state.reviewBatch;
      const remTotal = getTotalDueReviewCount();
      banner.classList.add('show');
      pill.className = 'stage-pill review';
      pill.textContent = (b && b.words && b.words.length > 0)
        ? ('动态复习 · 第' + (b.round || 1) + '轮')
        : '动态复习';
      desc.textContent = remTotal > 0
        ? ('今日待复习剩余 ' + remTotal + ' ' + UNIT)
        : '今日复习任务已全部完成';
      if (b && b.words && b.words.length > 0) {
        const curW = b.queue[0];
        const passedSet = new Set(b.passed || []);
        const retrySet = new Set(b.retryQueue || []);
        dotsEl.innerHTML = b.words.map(w => {
          let cls = 'micro-dot';
          if (passedSet.has(w)) cls += ' done';
          else if (w === curW) cls += ' cur';
          else if (retrySet.has(w)) cls += ' retry';
          return '<span class="' + cls + '"></span>';
        }).join('');
      } else {
        dotsEl.innerHTML = '';
      }
      return;
    }

    if (isLearnTwoStageActive() && state.learnBatch && state.learnBatch.words.length > 0) {
      const b = state.learnBatch;
      banner.classList.add('show');
      if (b.stage === 1) {
        pill.className = 'stage-pill';
        pill.textContent = '旧组 · 第一关';
      } else {
        pill.className = 'stage-pill stage2';
        pill.textContent = '旧组 · 中译英';
      }
      const goalNow = getTodayGoalTotal();
      desc.textContent = goalNow > 0
        ? ('今日已学 ' + getTodayLearnedCount() + ' / ' + goalNow + ' ' + UNIT)
        : ('总计已斩 ' + totalKnownInDs + ' / ' + DATA.full.length + ' ' + UNIT);
      const curW = b.queue[0];
      const s1Set = new Set(b.passedStage1);
      const s2Set = new Set(b.passedStage2);
      const retrySet = new Set(b.retryQueue);
      dotsEl.innerHTML = b.words.map(w => {
        let cls = 'micro-dot';
        if (s2Set.has(w)) cls += ' done';
        else if (w === curW) cls += ' cur';
        else if (retrySet.has(w)) cls += ' retry';
        else if (s1Set.has(w) || (b.stage === 2 && b.queue.includes(w))) cls += ' s1';
        return '<span class="' + cls + '"></span>';
      }).join('');
      return;
    }

    if (isSpeedBatchActive() && state.speedBatch && state.speedBatch.words.length > 0) {
      const b = state.speedBatch;
      banner.classList.add('show');
      pill.className = 'stage-pill';
      pill.textContent = '速刷 · 第' + (b.round || 1) + '轮';
      const goalNow = getTodayGoalTotal();
      desc.textContent = goalNow > 0
        ? ('今日已学 ' + getTodayLearnedCount() + ' / ' + goalNow + ' ' + UNIT)
        : ('总计已斩 ' + totalKnownInDs + ' / ' + DATA.full.length + ' ' + UNIT);
      const curW = b.queue[0];
      const passedSet = new Set(b.passed || []);
      const retrySet = new Set(b.retryQueue || []);
      dotsEl.innerHTML = b.words.map(w => {
        let cls = 'micro-dot';
        if (passedSet.has(w)) cls += ' done';
        else if (w === curW) cls += ' cur';
        else if (retrySet.has(w)) cls += ' retry';
        return '<span class="' + cls + '"></span>';
      }).join('');
      return;
    }

    if (isStarBatchActive() && state.starBatch && state.starBatch.words.length > 0) {
      const b = state.starBatch;
      banner.classList.add('show');
      pill.className = 'stage-pill';
      pill.textContent = '生词本 · 第' + (b.round || 1) + '轮';
      desc.textContent = '本组已过 ' + (b.passed ? b.passed.length : 0) + ' / ' + b.words.length + ' ' + UNIT + ' · 共 ' + activeDeck.length + ' ' + UNIT;
      const curW = b.queue[0];
      const passedSet = new Set(b.passed || []);
      const retrySet = new Set(b.retryQueue || []);
      dotsEl.innerHTML = b.words.map(w => {
        let cls = 'micro-dot';
        if (passedSet.has(w)) cls += ' done';
        else if (w === curW) cls += ' cur';
        else if (retrySet.has(w)) cls += ' retry';
        return '<span class="' + cls + '"></span>';
      }).join('');
      return;
    }

    banner.classList.remove('show');
  }

  function canStepPrev() {
    if (isReviewActive()) {
      return reviewHistoryStack.length > 0;
    }
    if (isLearnTwoStageActive()) {
      return learnHistoryStack.length > 0;
    }
    if (isSingleStageBatchActive()) {
      const expectKind = isStarBatchActive() ? 'star' : 'speed';
      return singleBatchHistoryStack.length > 0 &&
        singleBatchHistoryStack[singleBatchHistoryStack.length - 1].kind === expectKind;
    }
    return historyStack.length > 0 || state.idx > 0;
  }

  function renderControls() {
    const bar = document.getElementById('cardControls');
    const entry = getCurrentCardEntry();
    if (!entry) {
      const canUndo = isReviewActive()
        ? reviewHistoryStack.length > 0
        : (isLearnTwoStageActive()
            ? learnHistoryStack.length > 0
            : (isSingleStageBatchActive()
                ? (singleBatchHistoryStack.length > 0 && singleBatchHistoryStack[singleBatchHistoryStack.length - 1].kind === (isStarBatchActive() ? 'star' : 'speed'))
                : historyStack.length > 0));
      if (!canUndo) {
        bar.innerHTML = '';
        return;
      }
      bar.innerHTML = '<button class="act-btn btn-undo" id="prevBtn" title="撤销上一步" style="width:100%">↩ 撤销上一步</button>';
      document.getElementById('prevBtn').addEventListener('click', stepPrev);
      return;
    }

    const showPrevBtn = canStepPrev();

    // Stage 2 of Learn mode: ONLY Chinese shown -> √ and ×
    if (isLearnTwoStageActive() && state.learnBatch && state.learnBatch.stage === 2) {
      if (state.phase === 'recall') {
        bar.innerHTML =
          (showPrevBtn ? '<button class="act-btn btn-undo" id="prevBtn" title="撤销上一步">↩</button>' : '') +
          '<button class="act-btn btn-check-no" id="s2NoBtn" aria-label="不会，重学">重学</button>' +
          '<button class="act-btn btn-check-yes" id="s2YesBtn" aria-label="想起来了，核对答案">核对答案</button>';
        if (showPrevBtn) document.getElementById('prevBtn').addEventListener('click', stepPrev);
        document.getElementById('s2NoBtn').addEventListener('click', onStage2No);
        document.getElementById('s2YesBtn').addEventListener('click', onStage2Yes);
        return;
      }
      if (state.detailIntent === 's2_yes') {
        bar.innerHTML =
          '<button class="act-btn btn-undo" id="prevBtn" title="返回">↩</button>' +
          '<button class="act-btn btn-regret" id="regretBtn">记错了</button>' +
          '<button class="act-btn btn-next" id="nextBtn">确认过关 →</button>';
        document.getElementById('prevBtn').addEventListener('click', stepPrev);
        document.getElementById('regretBtn').addEventListener('click', onStage2Regret);
        document.getElementById('nextBtn').addEventListener('click', () => commitLearnStage2(true));
        return;
      }
      // s2_no (failed Stage 2 -> will return to Stage 1)
      bar.innerHTML =
        '<button class="act-btn btn-undo" id="prevBtn" title="返回">↩</button>' +
        '<button class="act-btn btn-next" id="nextBtn" style="background:var(--amber);box-shadow:none;">下一步（回到第一关） →</button>';
      document.getElementById('prevBtn').addEventListener('click', stepPrev);
      document.getElementById('nextBtn').addEventListener('click', () => commitLearnStage2(false));
      return;
    }

    // Recall phase (Stage 1 Learn / Review / Speed / Star / All): 不认识 / 模糊 / 认识
    if (state.phase === 'recall') {
      bar.innerHTML =
        (showPrevBtn ? '<button class="act-btn btn-undo" id="prevBtn" title="上一个/撤销">↩</button>' : '') +
        '<button class="act-btn btn-hard" id="hardBtn">不认识</button>' +
        '<button class="act-btn btn-fuzzy" id="fuzzyBtn">模糊</button>' +
        '<button class="act-btn btn-easy" id="easyBtn">认识</button>';
      if (showPrevBtn) document.getElementById('prevBtn').addEventListener('click', stepPrev);
      document.getElementById('hardBtn').addEventListener('click', onChooseHard);
      document.getElementById('fuzzyBtn').addEventListener('click', onChooseFuzzy);
      document.getElementById('easyBtn').addEventListener('click', onChooseEasy);
      return;
    }

    // Detail phase after choosing 认识
    if (state.detailIntent === 'easy') {
      bar.innerHTML =
        '<button class="act-btn btn-undo" id="prevBtn" title="撤销">↩</button>' +
        '<button class="act-btn btn-regret" id="regretBtn">记错了</button>' +
        '<button class="act-btn btn-next" id="nextBtn">下一个 →</button>';
      document.getElementById('prevBtn').addEventListener('click', stepPrev);
      document.getElementById('regretBtn').addEventListener('click', onRegretToHard);
      document.getElementById('nextBtn').addEventListener('click', () => commitCurrentDecision('easy'));
      return;
    }

    // Detail phase after choosing 模糊
    if (state.detailIntent === 'fuzzy') {
      bar.innerHTML =
        '<button class="act-btn btn-undo" id="prevBtn" title="撤销">↩</button>' +
        '<button class="act-btn btn-regret" id="regretBtn">记错了</button>' +
        '<button class="act-btn btn-next" id="nextBtn">下一个 →</button>';
      document.getElementById('prevBtn').addEventListener('click', stepPrev);
      document.getElementById('regretBtn').addEventListener('click', onRegretToHard);
      document.getElementById('nextBtn').addEventListener('click', () => commitCurrentDecision('fuzzy'));
      return;
    }

    // Detail phase after choosing 不认识
    if (state.detailIntent === 'hard') {
      bar.innerHTML =
        '<button class="act-btn btn-undo" id="prevBtn" title="撤销">↩</button>' +
        '<button class="act-btn btn-soft-green" id="flipEasyBtn">改判认识</button>' +
        '<button class="act-btn btn-next" id="nextBtn">下一个 →</button>';
      document.getElementById('prevBtn').addEventListener('click', stepPrev);
      document.getElementById('flipEasyBtn').addEventListener('click', onFlipHardToEasy);
      document.getElementById('nextBtn').addEventListener('click', () => commitCurrentDecision('hard'));
      return;
    }

    // Peeked directly (alwaysShow or Space) -> 不认识 / 模糊 / 认识
    bar.innerHTML =
      (showPrevBtn ? '<button class="act-btn btn-undo" id="prevBtn" title="上一个/撤销">↩</button>' : '') +
      '<button class="act-btn btn-hard" id="hardBtn">不认识</button>' +
      '<button class="act-btn btn-fuzzy" id="fuzzyBtn">模糊</button>' +
      '<button class="act-btn btn-easy" id="easyBtn">认识</button>';
    if (showPrevBtn) document.getElementById('prevBtn').addEventListener('click', stepPrev);
    document.getElementById('hardBtn').addEventListener('click', () => commitCurrentDecision('hard'));
    document.getElementById('fuzzyBtn').addEventListener('click', () => commitCurrentDecision('fuzzy'));
    document.getElementById('easyBtn').addEventListener('click', () => commitCurrentDecision('easy'));
  }

  function render() {
    if (currentScreen === 'cover') {
      renderCover();
      return;
    }

    const modeToggleBtn = document.getElementById('modeToggleBtn');
    modeToggleBtn.style.display = sessionMode === 'review' ? 'none' : 'inline-flex';
    modeToggleBtn.innerHTML = window.VocabUI?.listIcon(state.view === 'card') || (state.view === 'card' ? '📋' : '🃏');

    const titleSpan = document.getElementById('studyTitleSpan');
    const subSpan = document.getElementById('studySubSpan');
    const topBadge = document.getElementById('topModeBadge');
    if (topBadge) {
      topBadge.textContent = sessionMode === 'review' ? '复习' : (APP_MODE === 'learn' ? '学习' : '速刷');
      topBadge.classList.toggle('speed', sessionMode !== 'review' && APP_MODE === 'speed');
      topBadge.classList.toggle('review', sessionMode === 'review');
    }
    if (titleSpan) {
      if (sessionMode === 'review') {
        titleSpan.textContent = '今日复习';
        if (subSpan) subSpan.textContent = BOOK_TITLE;
      } else if (state.filter === 'star') {
        titleSpan.textContent = '生词本 (' + totalStarInDs + UNIT + ')';
        if (subSpan) subSpan.textContent = BOOK_TITLE;
      } else if (state.filter === 'all') {
        titleSpan.textContent = '全部词表 (' + DATA.full.length + UNIT + ')';
        if (subSpan) subSpan.textContent = BOOK_TITLE;
      } else {
        titleSpan.textContent = BOOK_TITLE;
        if (subSpan) subSpan.textContent = state.dailyTarget > 0 ? ('每日 ' + state.dailyTarget + ' ' + UNIT) : '自由学';
      }
    }

    if (sessionMode === 'review') {
      const srsTracked = Object.keys(state.srs).length;
      document.getElementById('groupSummary').textContent = '已纳入曲线 ' + srsTracked + ' ' + UNIT;
    } else if ((isLearnTwoStageActive() || isSpeedBatchActive()) && !isTodayGoalReached()) {
      document.getElementById('groupSummary').textContent = '';
    } else if (state.filter === 'todo' && getTodayGoalTotal() > 0) {
      const pct = baseRangeStats.total > 0 ? Math.round((baseRangeStats.known / baseRangeStats.total) * 100) : 0;
      document.getElementById('groupSummary').textContent = '总计已斩 ' + baseRangeStats.known + '/' + baseRangeStats.total + ' (' + pct + '%)';
    } else {
      const pct = baseRangeStats.total > 0 ? Math.round((baseRangeStats.known / baseRangeStats.total) * 100) : 0;
      document.getElementById('groupSummary').textContent = '总计已斩 ' + baseRangeStats.known + '/' + baseRangeStats.total + ' (' + pct + '%)';
    }

    const quickEditBtn = document.getElementById('quickEditStarBtn');
    quickEditBtn.style.display = (sessionMode !== 'review' && state.view === 'card' && state.filter === 'star' && totalStarInDs > 0) ? 'inline-block' : 'none';

    renderStageBanner();

    if (state.view === 'card') {
      document.getElementById('cardView').style.display = 'flex';
      document.getElementById('cardControls').style.display = 'flex';
      document.getElementById('listView').style.display = 'none';
      renderCard();
    } else {
      document.getElementById('cardView').style.display = 'none';
      document.getElementById('cardControls').style.display = 'none';
      document.getElementById('listView').style.display = 'flex';
      renderList();
    }
  }

  function renderCard() {
    lookup.dismiss();
    if (flow?.active()) return flow.draw();
    flow?.hide();
    const recallEl = document.getElementById('recallView');
    const detailEl = document.getElementById('detailView');
    const clearEl = document.getElementById('clearBox');
    const stageEl = document.getElementById('cardView');
    stageEl.scrollTop = 0;

    if (isReviewActive() && (!state.reviewBatch || !state.reviewBatch.queue || state.reviewBatch.queue.length === 0)) {
      ensureReviewBatch();
    } else if (isLearnTwoStageActive() && (!state.learnBatch || !state.learnBatch.queue || state.learnBatch.queue.length === 0)) {
      ensureLearnBatch();
    } else if (isSpeedBatchActive() && (!state.speedBatch || !state.speedBatch.queue || state.speedBatch.queue.length === 0)) {
      ensureSpeedBatch();
    } else if (isStarBatchActive() && (!state.starBatch || !state.starBatch.queue || state.starBatch.queue.length === 0)) {
      ensureStarBatch();
    }
    renderStageBanner();

    const reachedDailyGoal = (sessionMode === 'learn' && state.filter === 'todo' && isTodayGoalReached());
    const entry = reachedDailyGoal ? null : getCurrentCardEntry();
    if (!entry) {
      recallEl.style.display = 'none';
      detailEl.style.display = 'none';
      clearEl.style.display = 'flex';

      const goalNow = getTodayGoalTotal();
      document.getElementById('progressText').textContent = reachedDailyGoal
        ? ('今日已学 ' + getTodayLearnedCount() + ' / ' + goalNow + ' ' + UNIT)
        : ('0 / 0 ' + UNIT);
      document.getElementById('progressFill').style.width = '100%';

      const iconEl = document.getElementById('clearIcon');
      const titleEl = document.getElementById('clearTitle');
      const subEl = document.getElementById('clearSub');
      const ctaBtn = document.getElementById('clearCtaBtn');
      const backBtn = document.getElementById('clearBackBtn');
      ctaBtn.style.display = 'none';
      ctaBtn.onclick = null;
      if (backBtn) { backBtn.style.display = 'none'; backBtn.onclick = null; }

      if (isReviewActive()) {
        const up = getNextUpcomingReviewInfo();
        iconEl.textContent = '🎉';
        titleEl.textContent = '今天没有待复习的词了';
        if (up) {
          const dayTxt = up.days === 1 ? '明天' : (up.days + ' 天后 (' + up.date + ')');
          subEl.textContent = '下一次复习将在 ' + dayTxt + ' 触发（届时 ' + up.count + ' ' + UNIT + '到期）。';
        } else {
          subEl.textContent = '学新' + ITEM_NAME + '时选了「不认识 / 模糊」会直接安排明天复习，快去学新' + ITEM_NAME + '吧！';
        }
        ctaBtn.textContent = '去学习新' + ITEM_NAME + ' →';
        ctaBtn.style.display = 'inline-block';
        ctaBtn.onclick = () => enterStudy('learn', { view: 'card', filter: 'todo' });
      } else if (state.filter === 'star') {
        iconEl.textContent = '✨';
        titleEl.textContent = '生词本已清空';
        subEl.textContent = '点词义详情右上角的星标，即可将重点' + ITEM_NAME + '加入生词本。';
      } else if (state.filter === 'known') {
        iconEl.textContent = '🚀';
        titleEl.textContent = '还没有已斩' + ITEM_NAME;
        subEl.textContent = '切换到上方「待背」开始学习吧。';
      } else if (state.filter === 'todo') {
        if (reachedDailyGoal && activeDeck.length > 0) {
          iconEl.textContent = '🎉';
          titleEl.textContent = '今日新学计划已完成！';
          subEl.textContent = '今日已学满 ' + getTodayLearnedCount() + ' ' + UNIT + '（目标 ' + getTodayGoalTotal() + ' ' + UNIT + '），干得漂亮！';
          ctaBtn.textContent = '继续加学 10 ' + UNIT + ' →';
          ctaBtn.style.display = 'inline-block';
          ctaBtn.onclick = () => {
            const b = ensureDailyBucket();
            b.extra = (b.extra || 0) + 10;
            state.learnBatch = null;
            state.speedBatch = null;
            persist();
            rebuildDeck(false);
            ensureActiveMicroBatch();
            render();
            speakCurrentCardIfAuto(false);
          };
          if (backBtn) {
            backBtn.style.display = 'inline-block';
            backBtn.onclick = showCover;
          }
        } else {
          iconEl.textContent = '🏆';
          titleEl.textContent = '全本词书已学完！';
          subEl.textContent = '当前词库所有高频' + ITEM_NAME + '已全部过关，可返回首页去「Review 复习」或查看「生词本」。';
          ctaBtn.textContent = '返回首页';
          ctaBtn.style.display = 'inline-block';
          ctaBtn.onclick = showCover;
        }
      } else {
        iconEl.textContent = '📭';
        titleEl.textContent = '暂无匹配' + ITEM_NAME;
        subEl.textContent = '可切换上方范围或筛选分类。';
      }
      renderControls();
      return;
    }

    clearEl.style.display = 'none';
    const wid = entry.item[0];
    const [word, phone, meaning] = DICT[wid];
    const freq = entry.item[1];

    // Update progress text & bar
    if (isReviewActive() && state.reviewBatch) {
      const b = state.reviewBatch;
      const doneInBatch = b.passed ? b.passed.length : 0;
      const batchTotal = b.words.length;
      const remTotal = getTotalDueReviewCount();
      document.getElementById('progressText').textContent =
        '本组 ' + doneInBatch + ' / ' + batchTotal + ' ' + UNIT + ' · 今日剩余 ' + remTotal + ' ' + UNIT;
      const pct = batchTotal > 0 ? Math.min(100, ((doneInBatch + 0.15) / batchTotal) * 100) : 0;
      document.getElementById('progressFill').style.width = pct.toFixed(1) + '%';
    } else if (isReviewActive()) {
      document.getElementById('progressText').textContent = '待复习剩余 0 ' + UNIT;
      document.getElementById('progressFill').style.width = '100%';
    } else if (isLearnTwoStageActive() && state.learnBatch) {
      const b = state.learnBatch;
      const doneInBatch = b.passedStage2.length;
      const batchTotal = b.words.length;
      document.getElementById('progressText').textContent =
        '本组已过关 ' + doneInBatch + ' / ' + batchTotal + ' ' + UNIT;
      const pct = batchTotal > 0 ? Math.min(100, ((doneInBatch + (b.stage === 2 ? 0.5 : 0.15)) / batchTotal) * 100) : 0;
      document.getElementById('progressFill').style.width = pct.toFixed(1) + '%';
    } else if (isSpeedBatchActive() && state.speedBatch) {
      const b = state.speedBatch;
      const doneInBatch = b.passed ? b.passed.length : 0;
      const batchTotal = b.words.length;
      document.getElementById('progressText').textContent =
        '本组已过关 ' + doneInBatch + ' / ' + batchTotal + ' ' + UNIT;
      const pct = batchTotal > 0 ? Math.min(100, ((doneInBatch + 0.15) / batchTotal) * 100) : 0;
      document.getElementById('progressFill').style.width = pct.toFixed(1) + '%';
    } else if (isStarBatchActive() && state.starBatch) {
      state.cursors[STAR_CURSOR_KEY] = word;
      persist();
      const b = state.starBatch;
      const doneInBatch = b.passed ? b.passed.length : 0;
      const batchTotal = b.words.length;
      const deckPos = activeDeck.findIndex(e => DICT[e.item[0]][0] === word);
      const posStr = deckPos >= 0 ? ('第 ' + (deckPos + 1) + '/' + activeDeck.length + ' 位 · ') : '';
      document.getElementById('progressText').textContent =
        posStr + '本组 ' + doneInBatch + ' / ' + batchTotal + ' ' + UNIT;
      const pct = batchTotal > 0 ? Math.min(100, ((doneInBatch + 0.15) / batchTotal) * 100) : 0;
      document.getElementById('progressFill').style.width = pct.toFixed(1) + '%';
    } else if (state.filter === 'todo' && getTodayGoalTotal() > 0) {
      state.cursors[getCursorKey()] = word;
      persist();
      const tDone = getTodayLearnedCount();
      const tGoal = getTodayGoalTotal();
      document.getElementById('progressText').textContent = '今日进度 ' + tDone + ' / ' + tGoal + ' ' + UNIT;
      document.getElementById('progressFill').style.width = Math.min(100, (tDone / tGoal) * 100).toFixed(1) + '%';
    } else {
      state.cursors[getCursorKey()] = word;
      persist();
      document.getElementById('progressText').textContent = '第 ' + (state.idx + 1) + ' / ' + activeDeck.length + ' ' + UNIT;
      document.getElementById('progressFill').style.width = (((state.idx + 1) / activeDeck.length) * 100).toFixed(1) + '%';
    }

    const freqText = '真题考频 ' + freq + ' 次';
    const isStage2 = isLearnTwoStageActive() && state.learnBatch && state.learnBatch.stage === 2;

    if (state.phase === 'recall') {
      recallEl.style.display = 'flex';
      detailEl.style.display = 'none';

      document.getElementById('cardRank').textContent = '考频 #' + freqRank(entry.item?.[0] ?? entry.wid,entry.rank);
      let badgeHtml = '';
      if (state.known[word]) badgeHtml += '<span class="status-dot known">已斩</span>';
      if (state.star[word]) badgeHtml += '<span class="status-dot star">生词</span>';
      if (isReviewActive() && state.srs[word]) {
        const r = state.srs[word];
        badgeHtml += '<span class="srs-meta-pill">已复 ' + esc(String(r.reps || 0)) + ' 次</span>';
      }
      document.getElementById('cardStatusBadge').innerHTML = badgeHtml;
      document.getElementById('cardFreq').textContent = freqText;

      const enWrap = document.getElementById('recallEnglishWrap');
      const s2Wrap = document.getElementById('recallStage2Wrap');
      const hintEl = document.getElementById('recallHint');

      if (isStage2) {
        // Stage 2: ONLY Chinese meaning, NO English word, NO English example!
        enWrap.style.display = 'none';
        s2Wrap.style.display = 'block';
        document.getElementById('stage2Cat').textContent = IS_PHRASE ? (phone || '高频词组') : ('考频 #' + freqRank(entry.item?.[0] ?? entry.wid,entry.rank));
        document.getElementById('stage2Meaning').innerHTML = formatMeaningHtml(meaning);
        hintEl.textContent = '先回想英文，再选择重学或核对答案';
      } else {
        enWrap.style.display = 'flex';
        s2Wrap.style.display = 'none';
        document.getElementById('cardWord').textContent = word;
        document.getElementById('cardWord').classList.toggle('v-long', word.length > 11);
        document.getElementById('cardPhone').textContent = phone || (IS_PHRASE ? '美式朗读' : '/-/');
        const expObj = EXP[wid] || {};
        const exWrap = document.getElementById('recallExampleWrap');
        if (expObj.e && expObj.e.length) {
          const [exEn, , isExam] = expObj.e[0];
          document.getElementById('recallExampleTag').innerHTML = kyBook ? (isExam ? paperLabel(expObj.e[0][3])+' · '+expObj.e[0][4] : '用法例句') : isExam ? '<span class="exam-badge" style="margin-right:0">真题例句</span>' : '高频例句';
          document.getElementById('recallExampleText').innerHTML = highlightTargetInSentence(exEn, kyBook && expObj.e[0][5] || word);
          document.getElementById('recallExampleBtn').setAttribute('data-speak', exEn);
          exWrap.classList.add('show');
        } else {
          exWrap.classList.remove('show');
        }
        hintEl.textContent = '左滑不认识，右滑认识';
      }
    } else {
      recallEl.style.display = 'none';
      detailEl.style.display = 'flex';

      document.getElementById('detailWord').textContent = word;
      document.getElementById('detailPhone').textContent = phone || (IS_PHRASE ? '美式朗读' : '/-/');
      document.getElementById('detailMeta').innerHTML = esc('考频 #' + freqRank(entry.item?.[0] ?? entry.wid,entry.rank) + ' · ' + freqText) + formatSrsBadge(word);

      const chip = document.getElementById('decisionChip');
      if (state.detailIntent === 'easy') {
        chip.className = 'decision-chip easy';
        chip.textContent = '✓ 已选认识';
      } else if (state.detailIntent === 'fuzzy') {
        chip.className = 'decision-chip fuzzy';
        chip.textContent = '≈ 已选模糊';
      } else if (state.detailIntent === 'hard') {
        chip.className = 'decision-chip hard';
        chip.textContent = '✕ 不认识';
      } else if (state.detailIntent === 's2_yes') {
        chip.className = 'decision-chip easy';
        chip.textContent = '√ 请核对答案';
      } else if (state.detailIntent === 's2_no') {
        chip.className = 'decision-chip hard';
        chip.textContent = '× 将回到第一关';
      } else {
        chip.className = 'decision-chip peek';
        chip.textContent = state.known[word] ? '已斩' : (state.star[word] ? '生词本' : '详情');
      }
      updateDetailStarUI(word);

      document.getElementById('detailMeaning').innerHTML = formatMeaningHtml(meaning);
      renderExpansions(wid, word);
    }

    renderControls();
  }

  function updateDetailStarUI(word) {
    const btn = document.getElementById('detailStarBtn');
    const isStarred = !!(word && state.star[word]);
    btn.classList.toggle('active', isStarred);
    btn.setAttribute('aria-pressed', isStarred ? 'true' : 'false');
    btn.title = isStarred ? '已加入生词本（再次点击取消）' : '点击加入生词本';
  }

  // ==================== RECALL & DETAIL TRANSITIONS ====================
  function capturePending(word) {
    if (!pendingSnapshot || pendingSnapshot.word !== word) {
      pendingSnapshot = {
        word,
        prevKnown: !!state.known[word],
        prevSrs: state.srs[word] ? JSON.parse(JSON.stringify(state.srs[word])) : null
      };
    }
  }

  function onChooseEasy() {
    const entry = getCurrentCardEntry();
    if (!entry) return;
    const word = DICT[entry.item[0]][0];
    if (state.fastNext) {
      pendingSnapshot = null;
      commitCurrentDecision('easy');
      return;
    }
    capturePending(word);
    state.phase = 'detail';
    state.detailIntent = 'easy';
    renderCard();
    if (state.autoSpeak) speakWord(word);
  }

  function onChooseFuzzy() {
    const entry = getCurrentCardEntry();
    if (!entry) return;
    const word = DICT[entry.item[0]][0];
    capturePending(word);
    state.phase = 'detail';
    state.detailIntent = 'fuzzy';
    renderCard();
    if (state.autoSpeak) speakWord(word);
  }

  function onChooseHard() {
    const entry = getCurrentCardEntry();
    if (!entry) return;
    const word = DICT[entry.item[0]][0];
    capturePending(word);
    // Immediately record tomorrow review when choosing 不认识 on a new word so even if exiting early, tomorrow's review triggers!
    if (!isReviewActive()) {
      scheduleInitialSrs(word, 'hard');
      persist();
    }
    state.phase = 'detail';
    state.detailIntent = 'hard';
    renderCard();
    if (state.autoSpeak) speakWord(word);
  }

  function onRegretToHard() {
    const entry = getCurrentCardEntry();
    if (!entry) return;
    const word = DICT[entry.item[0]][0];
    capturePending(word);
    if (!isReviewActive()) {
      scheduleInitialSrs(word, 'hard');
      persist();
    }
    state.detailIntent = 'hard';
    renderCard();
    if (state.autoSpeak) speakWord(word);
    showToast('已改判为不认识（将安排明天复习）');
  }

  function onFlipHardToEasy() {
    const entry = getCurrentCardEntry();
    if (entry && pendingSnapshot) {
      const word = DICT[entry.item[0]][0];
      if (pendingSnapshot.word === word) {
        if (pendingSnapshot.prevSrs) state.srs[word] = JSON.parse(JSON.stringify(pendingSnapshot.prevSrs));
        else delete state.srs[word];
      }
    }
    commitCurrentDecision('easy');
  }

  function onStage2Yes() {
    const entry = getCurrentCardEntry();
    if (!entry) return;
    const word = DICT[entry.item[0]][0];
    capturePending(word);
    state.phase = 'detail';
    state.detailIntent = 's2_yes';
    renderCard();
    if (state.autoSpeak) speakWord(word);
  }

  function onStage2No() {
    const entry = getCurrentCardEntry();
    if (!entry) return;
    const word = DICT[entry.item[0]][0];
    capturePending(word);
    scheduleInitialSrs(word, 'hard');
    persist();
    state.phase = 'detail';
    state.detailIntent = 's2_no';
    renderCard();
    if (state.autoSpeak) speakWord(word);
  }

  function onStage2Regret() {
    const entry = getCurrentCardEntry();
    if (!entry) return;
    const word = DICT[entry.item[0]][0];
    capturePending(word);
    scheduleInitialSrs(word, 'hard');
    persist();
    state.detailIntent = 's2_no';
    renderCard();
    showToast('已改判记错了：该' + ITEM_NAME + '将回到第一关重学，并安排明天复习');
  }

  let pendingShadowPersisted = false;

  function hasPendingDetailDecision() {
    return currentScreen === 'study' && state.view === 'card' && state.phase === 'detail' &&
      (state.detailIntent === 'easy' || state.detailIntent === 'fuzzy' || state.detailIntent === 'hard' ||
       state.detailIntent === 's2_yes' || state.detailIntent === 's2_no') &&
      !!getCurrentCardEntry();
  }

  function flushPendingDetailDecision(silent) {
    if (!hasPendingDetailDecision()) return false;
    pendingShadowPersisted = false;
    const intent = state.detailIntent;
    if (intent === 's2_yes') commitLearnStage2(true, !!silent);
    else if (intent === 's2_no') commitLearnStage2(false, !!silent);
    else commitCurrentDecision(intent, !!silent);
    return true;
  }

  function persistPendingShadowOnHide(readPreview) {
    if (!hasPendingDetailDecision()) return;
    const snap = {
      known: JSON.parse(JSON.stringify(state.known)),
      srs: JSON.parse(JSON.stringify(state.srs)),
      dailyLearned: JSON.parse(JSON.stringify(state.dailyLearned)),
      learnBatch: state.learnBatch ? JSON.parse(JSON.stringify(state.learnBatch)) : null,
      speedBatch: state.speedBatch ? JSON.parse(JSON.stringify(state.speedBatch)) : null,
      reviewBatch: state.reviewBatch ? JSON.parse(JSON.stringify(state.reviewBatch)) : null,
      starBatch: state.starBatch ? JSON.parse(JSON.stringify(state.starBatch)) : null,
      cursors: JSON.parse(JSON.stringify(state.cursors)),
      idx: state.idx,
      phase: state.phase,
      detailIntent: state.detailIntent,
      pendingSnapshot: pendingSnapshot ? JSON.parse(JSON.stringify(pendingSnapshot)) : null,
      activeDeck: activeDeck.slice(),
      baseRangeStats: Object.assign({}, baseRangeStats),
      reviewSessionFailed: Object.assign({}, reviewSessionFailed),
      reviewSessionFuzzy: Object.assign({}, reviewSessionFuzzy),
      speedSessionFailed: Object.assign({}, speedSessionFailed),
      speedSessionFuzzy: Object.assign({}, speedSessionFuzzy),
      pendingShadowPersisted, starredManuallyOnCard,
      learnHistory: learnHistoryStack.slice(), singleHistory: singleBatchHistoryStack.slice(),
      reviewHistory: reviewHistoryStack.slice(), history: historyStack.slice()
    };
    try {
      previewingBackup = typeof readPreview === 'function';
      flushPendingDetailDecision(true);
      if (previewingBackup) return readPreview();
      pendingShadowPersisted = true;
    } finally {
      if (previewingBackup) pendingShadowPersisted = snap.pendingShadowPersisted;
      previewingBackup = false;
      starredManuallyOnCard = snap.starredManuallyOnCard;
      state.known = snap.known;
      state.srs = snap.srs;
      state.dailyLearned = snap.dailyLearned;
      state.learnBatch = snap.learnBatch;
      state.speedBatch = snap.speedBatch;
      state.reviewBatch = snap.reviewBatch;
      state.starBatch = snap.starBatch;
      state.cursors = snap.cursors;
      state.idx = snap.idx;
      state.phase = snap.phase;
      state.detailIntent = snap.detailIntent;
      pendingSnapshot = snap.pendingSnapshot;
      activeDeck = snap.activeDeck;
      baseRangeStats = snap.baseRangeStats;
      reviewSessionFailed = snap.reviewSessionFailed;
      reviewSessionFuzzy = snap.reviewSessionFuzzy;
      speedSessionFailed = snap.speedSessionFailed;
      speedSessionFuzzy = snap.speedSessionFuzzy;
      learnHistoryStack = snap.learnHistory;
      singleBatchHistoryStack = snap.singleHistory;
      reviewHistoryStack = snap.reviewHistory;
      historyStack = snap.history;
      updateCountsOnly();
    }
  }

  function commitCurrentDecision(choice, silent) {
    if (isReviewActive()) {
      commitReviewDecision(choice, silent);
      return;
    }
    // Peek/always-show buttons commit directly without onChooseHard.
    if (choice === 'hard' && state.detailIntent !== 'hard') {
      const entry = getCurrentCardEntry();
      if (!entry) return;
      const word = DICT[entry.item[0]][0];
      capturePending(word);
      scheduleInitialSrs(word, 'hard');
    }
    if (isLearnTwoStageActive()) {
      commitLearnStage1(choice, silent);
      return;
    }
    if (isSingleStageBatchActive()) {
      commitSingleStageBatch(choice, silent);
      return;
    }
    commitSpeedOrFilterDecision(choice, silent);
  }

  function commitSingleStageBatch(choice, silent) {
    const isStar = isStarBatchActive();
    const b = isStar ? state.starBatch : state.speedBatch;
    if (!b || !b.queue || b.queue.length === 0) return;
    const word = b.queue[0];
    const snap = (pendingSnapshot && pendingSnapshot.word === word)
      ? pendingSnapshot
      : {
          word,
          prevKnown: !!state.known[word],
          prevSrs: state.srs[word] ? JSON.parse(JSON.stringify(state.srs[word])) : null
        };
    pendingSnapshot = null;

    singleBatchHistoryStack.push({
      kind: isStar ? 'star' : 'speed',
      word,
      prevBatch: JSON.parse(JSON.stringify(b)),
      prevKnown: Object.assign({}, state.known),
      prevSrsWord: snap.prevSrs,
      prevDailyLearned: JSON.parse(JSON.stringify(state.dailyLearned)),
      prevStarCursor: state.cursors[STAR_CURSOR_KEY] || ''
    });
    if (singleBatchHistoryStack.length > 80) singleBatchHistoryStack.shift();

    b.queue.shift();
    if (!Array.isArray(b.passed)) b.passed = [];
    if (!Array.isArray(b.retryQueue)) b.retryQueue = [];
    if (!b.firstHard || typeof b.firstHard !== 'object') b.firstHard = {};
    if (!b.firstFuzzy || typeof b.firstFuzzy !== 'object') b.firstFuzzy = {};

    let toastMsg = '';
    const stillStarred = !isStar || !!state.star[word];

    if (choice === 'easy') {
      const wasKnownNow = !!state.known[word];
      state.known[word] = 1;
      if (!isStar && !wasKnownNow) recordLearnedToday(word);
      if (b.firstHard[word]) {
        keepRetrySchedule(word, 'hard');
      } else if (b.firstFuzzy[word]) {
        keepRetrySchedule(word, 'fuzzy');
      } else {
        scheduleInitialSrs(word, 'easy');
      }
      if (stillStarred) {
        if (!b.passed.includes(word)) b.passed.push(word);
      } else {
        b.words = b.words.filter(w => w !== word);
        b.passed = b.passed.filter(w => w !== word);
      }
    } else if (choice === 'fuzzy') {
      b.firstFuzzy[word] = 1;
      scheduleInitialSrs(word, 'fuzzy');
      if (stillStarred) {
        b.retryQueue.push(word);
        toastMsg = '已记为模糊：本组末尾将再次巩固，明天安排复习';
      } else {
        b.words = b.words.filter(w => w !== word);
        b.passed = b.passed.filter(w => w !== word);
      }
    } else {
      b.firstHard[word] = 1;
      delete state.known[word];
      if (stillStarred) {
        b.retryQueue.push(word);
        toastMsg = '已记为不认识：本组末尾将再次出现，明天安排复习';
      } else {
        b.words = b.words.filter(w => w !== word);
        b.passed = b.passed.filter(w => w !== word);
      }
    }

    if (b.queue.length === 0) {
      if (b.retryQueue.length > 0) {
        b.round = (b.round || 1) + 1;
        b.queue = b.retryQueue.slice();
        b.retryQueue = [];
        toastMsg = '🔄 第 ' + b.round + ' 轮巩固：本组还有 ' + b.queue.length + ' ' + UNIT + '未过关' + ITEM_NAME;
      } else {
        const finishedCount = b.words.length;
        if (!isStar) {
          state.speedBatch = null;
          persist();
          rebuildDeck(false);
          updateCountsOnly();
          if (isTodayGoalReached()) {
            toastMsg = '🎉 今日速刷计划已完成（' + getTodayLearnedCount() + '/' + getTodayGoalTotal() + ' ' + UNIT + '）！';
          } else if (activeDeck.length === 0) {
            toastMsg = '🏆 本组 ' + finishedCount + ' ' + UNIT + '过关，全词库已完成！';
          } else {
            ensureSpeedBatch();
            toastMsg = '本组 ' + finishedCount + ' ' + UNIT + '全部过关！开始下一组';
          }
          resetCardPhase();
          if (!silent) {
            render();
            if (toastMsg) showToast(toastMsg);
            speakCurrentCardIfAuto(false);
          }
          return;
        } else {
          const prevNextWord = b.nextWord || '';
          const prevLastWord = b.words.length > 0 ? b.words[b.words.length - 1] : '';
          state.starBatch = null;
          rebuildDeck(false);
          updateCountsOnly();
          if (activeDeck.length === 0) {
            delete state.cursors[STAR_CURSOR_KEY];
            persist();
          } else {
            let nextStartWord = '';
            let wrapped = false;
            if (prevNextWord && activeDeck.some(e => DICT[e.item[0]][0] === prevNextWord)) {
              nextStartWord = prevNextWord;
            } else if (prevLastWord) {
              const lastPos = activeDeck.findIndex(e => DICT[e.item[0]][0] === prevLastWord);
              if (lastPos >= 0 && lastPos + 1 < activeDeck.length) {
                nextStartWord = DICT[activeDeck[lastPos + 1].item[0]][0];
              }
            }
            if (!nextStartWord) {
              nextStartWord = DICT[activeDeck[0].item[0]][0];
              wrapped = true;
            }
            const nextB = ensureStarBatch(nextStartWord);
            const nextStartIdx = activeDeck.findIndex(e => DICT[e.item[0]][0] === nextStartWord);
            if (wrapped) {
              toastMsg = '🎉 整本生词本已刷完一轮！从第 1 位开始新一轮';
            } else {
              toastMsg = '本组 ' + finishedCount + ' ' + UNIT + '全部过关！开始下一组（第 ' + (nextStartIdx + 1) + '–' + (nextStartIdx + nextB.words.length) + ' 位）';
            }
          }
          resetCardPhase();
          if (!silent) {
            render();
            if (toastMsg) showToast(toastMsg);
            speakCurrentCardIfAuto(false);
          }
          return;
        }
      }
    }

    if (isStar && state.starBatch && state.starBatch.queue.length > 0) {
      state.cursors[STAR_CURSOR_KEY] = state.starBatch.queue[0];
    }
    persist();
    resetCardPhase();
    updateCountsOnly();
    if (!silent) {
      render();
      if (toastMsg) showToast(toastMsg);
      speakCurrentCardIfAuto(false);
    }
  }

  function commitReviewDecision(choice, silent) {
    const b = state.reviewBatch;
    if (!b || !b.queue || b.queue.length === 0) return;
    const word = b.queue[0];
    const snap = (pendingSnapshot && pendingSnapshot.word === word)
      ? pendingSnapshot
      : { word, prevSrs: state.srs[word] ? JSON.parse(JSON.stringify(state.srs[word])) : null };
    pendingSnapshot = null;

    reviewHistoryStack.push({
      word,
      prevBatch: JSON.parse(JSON.stringify(b)),
      prevSrs: snap.prevSrs
    });
    if (reviewHistoryStack.length > 80) reviewHistoryStack.shift();

    if (!Array.isArray(b.passed)) b.passed = [];
    if (!Array.isArray(b.retryQueue)) b.retryQueue = [];
    if (!b.firstHard || typeof b.firstHard !== 'object') b.firstHard = {};
    if (!b.firstFuzzy || typeof b.firstFuzzy !== 'object') b.firstFuzzy = {};

    const res = applyReviewResult(word, choice, {
      failed: !!b.firstHard[word],
      fuzzy: !!b.firstFuzzy[word]
    });
    b.queue.shift();

    if (choice === 'hard') {
      b.firstHard[word] = 1;
      b.retryQueue.push(word);
    } else if (choice === 'fuzzy') {
      b.firstFuzzy[word] = 1;
      b.retryQueue.push(word);
    } else {
      if (!b.passed.includes(word)) b.passed.push(word);
    }

    let toastMsg = res.msg || '';
    if (b.queue.length === 0) {
      if (b.retryQueue.length > 0) {
        b.round = (b.round || 1) + 1;
        b.queue = b.retryQueue.slice();
        b.retryQueue = [];
        toastMsg = '🔄 第 ' + b.round + ' 轮巩固：本组还有 ' + b.queue.length + ' ' + UNIT + '未过关' + ITEM_NAME;
      } else {
        const finishedCount = b.words.length;
        state.reviewBatch = null;
        persist();
        const nextB = ensureReviewBatch();
        if (nextB || (flow && getTotalDueReviewCount())) {
          const remTotal = getTotalDueReviewCount();
          toastMsg = '本组 ' + finishedCount + ' ' + UNIT + '复习过关！开始下一组（今日剩余 ' + remTotal + ' ' + UNIT + '）';
        } else {
          toastMsg = '🎉 今天没有待复习的词了';
        }
        resetCardPhase();
        if (!silent) {
          render();
          if (toastMsg) showToast(toastMsg);
          speakCurrentCardIfAuto(false);
        }
        return;
      }
    }

    persist();
    resetCardPhase();
    if (!silent) {
      render();
      if (toastMsg) showToast(toastMsg);
      speakCurrentCardIfAuto(false);
    }
  }

  function commitLearnStage1(choice, silent) {
    const b = state.learnBatch;
    if (!b || !b.queue || b.queue.length === 0) return;
    const word = b.queue[0];
    const snap = (pendingSnapshot && pendingSnapshot.word === word)
      ? pendingSnapshot
      : { word, prevSrs: state.srs[word] ? JSON.parse(JSON.stringify(state.srs[word])) : null };
    pendingSnapshot = null;

    learnHistoryStack.push({
      word,
      prevBatch: JSON.parse(JSON.stringify(b)),
      prevKnown: Object.assign({}, state.known),
      prevDailyLearned: JSON.parse(JSON.stringify(state.dailyLearned)),
      prevSrsWord: snap.prevSrs
    });
    if (learnHistoryStack.length > 80) learnHistoryStack.shift();

    b.queue.shift();
    if (b.round === 1) {
      if (choice === 'easy') {
        if (!b.passedStage1.includes(word)) b.passedStage1.push(word);
      } else if (choice === 'fuzzy') {
        b.firstFuzzy[word] = 1;
        b.retryQueue.push(word);
      } else {
        b.firstHard[word] = 1;
        b.retryQueue.push(word);
      }
    } else {
      // Round >= 2: 认识 or 模糊 passes Stage 1! Only 不认识 keeps looping!
      if (choice === 'easy' || choice === 'fuzzy') {
        if (choice === 'fuzzy') b.firstFuzzy[word] = 1;
        if (!b.passedStage1.includes(word)) b.passedStage1.push(word);
      } else {
        b.firstHard[word] = 1;
        b.retryQueue.push(word);
      }
    }

    let toastMsg = '';
    if (b.queue.length === 0) {
      if (b.retryQueue.length > 0) {
        b.round += 1;
        b.queue = b.retryQueue.slice();
        b.retryQueue = [];
        toastMsg = '🔄 第一关第 ' + b.round + ' 轮：巩固 ' + b.queue.length + ' ' + UNIT + '未过关' + ITEM_NAME;
      } else {
        b.stage = 2;
        b.queue = b.passedStage1.slice();
        b.passedStage1 = [];
        b.retryQueue = [];
        toastMsg = '🎯 第一关完成！进入第二关（看中文回想英文）';
      }
    }

    persist();
    resetCardPhase();
    if (!silent) {
      render();
      if (toastMsg) showToast(toastMsg);
      speakCurrentCardIfAuto(false);
    }
  }

  function commitLearnStage2(passed, silent) {
    const b = state.learnBatch;
    if (!b || !b.queue || b.queue.length === 0) return;
    const word = b.queue[0];
    const snap = (pendingSnapshot && pendingSnapshot.word === word)
      ? pendingSnapshot
      : { word, prevSrs: state.srs[word] ? JSON.parse(JSON.stringify(state.srs[word])) : null };
    pendingSnapshot = null;

    const prevSrsMap = {};
    for (const w of b.words) {
      if (w === word) {
        prevSrsMap[w] = snap.prevSrs;
      } else {
        prevSrsMap[w] = state.srs[w] ? JSON.parse(JSON.stringify(state.srs[w])) : null;
      }
    }
    learnHistoryStack.push({
      word,
      prevBatch: JSON.parse(JSON.stringify(b)),
      prevKnown: Object.assign({}, state.known),
      prevDailyLearned: JSON.parse(JSON.stringify(state.dailyLearned)),
      prevSrsMap
    });
    if (learnHistoryStack.length > 80) learnHistoryStack.shift();

    b.queue.shift();
    if (passed) {
      if (!b.passedStage2.includes(word)) b.passedStage2.push(word);
    } else {
      b.firstHard[word] = 1;
      b.retryQueue.push(word);
    }

    let toastMsg = '';
    if (b.queue.length === 0) {
      if (b.retryQueue.length > 0) {
        // Failed words in Stage 2 return to Stage 1 from scratch!
        b.stage = 1;
        b.round = 1;
        b.queue = b.retryQueue.slice();
        b.retryQueue = [];
        toastMsg = '' + b.queue.length + ' ' + UNIT + '未通过第二关，已回到第一关重新开始';
      } else {
        // Entire 10-word micro-group passed BOTH stages!
        let tomorrowCnt = 0;
        for (const w of b.words) {
          state.known[w] = 1;
          recordLearnedToday(w);
          if (b.firstHard[w]) {
            keepRetrySchedule(w, 'hard');
            tomorrowCnt++;
          } else if (b.firstFuzzy[w]) {
            scheduleInitialSrs(w, 'fuzzy');
            tomorrowCnt++;
          } else {
            scheduleInitialSrs(w, 'easy');
          }
        }
        const finishedCount = b.words.length;
        state.learnBatch = null;
        persist();
        rebuildDeck(false);
        updateCountsOnly();

        if (isTodayGoalReached()) {
          toastMsg = '🎉 今日新学计划已完成（' + getTodayLearnedCount() + '/' + getTodayGoalTotal() + ' ' + UNIT + '）！';
        } else if (activeDeck.length === 0) {
          toastMsg = '🏆 本组 ' + finishedCount + ' ' + UNIT + '通关，全词库已完成！';
        } else {
          ensureLearnBatch();
          toastMsg = '本组 ' + finishedCount + ' ' + UNIT + '两关全过！' + (tomorrowCnt > 0 ? ('其中 ' + tomorrowCnt + ' ' + UNIT + '已排入明天复习') : '开始下一小组');
        }

        resetCardPhase();
        if (!silent) {
          render();
          if (toastMsg) showToast(toastMsg);
          speakCurrentCardIfAuto(false);
        }
        return;
      }
    }

    persist();
    resetCardPhase();
    if (!silent) {
      render();
      if (toastMsg) showToast(toastMsg);
      speakCurrentCardIfAuto(false);
    }
  }

  function commitSpeedOrFilterDecision(markType, silent) {
    if (activeDeck.length === 0) return;
    const entry = activeDeck[state.idx];
    const word = DICT[entry.item[0]][0];
    const prevGroup = state.group;
    const snap = (pendingSnapshot && pendingSnapshot.word === word)
      ? pendingSnapshot
      : {
          word,
          prevKnown: !!state.known[word],
          prevSrs: state.srs[word] ? JSON.parse(JSON.stringify(state.srs[word])) : null
        };
    pendingSnapshot = null;

    historyStack.push({
      word,
      prevKnown: snap.prevKnown,
      prevSrs: snap.prevSrs,
      prevGroup
    });
    if (historyStack.length > 60) historyStack.shift();

    let autoAdvancedMsg = '';

    if (markType === 'easy') {
      const wasKnownNow = !!state.known[word];
      state.known[word] = 1;
      if (!wasKnownNow && state.filter === 'todo') recordLearnedToday(word);
      if (speedSessionFailed[word]) {
        keepRetrySchedule(word, 'hard');
      } else if (speedSessionFuzzy[word]) {
        keepRetrySchedule(word, 'fuzzy');
      } else {
        scheduleInitialSrs(word, 'easy');
      }
      if (!wasKnownNow) baseRangeStats.known++;
      if (state.filter === 'todo') {
        activeDeck.splice(state.idx, 1);
        if (state.idx >= activeDeck.length) state.idx = 0;
      } else if (state.filter === 'star') {
        if (!state.star[word]) {
          activeDeck.splice(state.idx, 1);
          if (state.idx >= activeDeck.length) state.idx = 0;
        } else {
          state.idx = (state.idx + 1) % activeDeck.length;
        }
      } else {
        state.idx = (state.idx + 1) % activeDeck.length;
      }
      persist();

      if (state.filter === 'todo' && isTodayGoalReached()) {
        autoAdvancedMsg = '🎉 今日新学计划已完成（' + getTodayLearnedCount() + '/' + getTodayGoalTotal() + ' ' + UNIT + '）！';
      }
    } else if (markType === 'fuzzy') {
      speedSessionFuzzy[word] = true;
      scheduleInitialSrs(word, 'fuzzy');
      persist();
      state.idx = (state.idx + 1) % activeDeck.length;
      autoAdvancedMsg = '已记为模糊：本轮继续巩固，明天安排复习';
    } else {
      // hard
      speedSessionFailed[word] = true;
      const wasKnownNow = !!state.known[word];
      delete state.known[word];
      persist();
      if (state.filter === 'known') {
        activeDeck.splice(state.idx, 1);
        if (wasKnownNow && baseRangeStats.known > 0) baseRangeStats.known--;
        if (state.idx >= activeDeck.length) state.idx = 0;
        autoAdvancedMsg = '已将「' + word + '」移出已斩，并安排明天复习';
      } else if (state.filter === 'star' && !state.star[word]) {
        activeDeck.splice(state.idx, 1);
        if (state.idx >= activeDeck.length) state.idx = 0;
      } else {
        if (wasKnownNow && baseRangeStats.known > 0) baseRangeStats.known--;
        state.idx = (state.idx + 1) % activeDeck.length;
        autoAdvancedMsg = '已触发明天复习，本轮末尾会再次出现';
      }
    }

    resetCardPhase();
    updateCountsOnly();
    if (!silent) {
      render();
      if (autoAdvancedMsg) showToast(autoAdvancedMsg);
      speakCurrentCardIfAuto(false);
    }
  }

  function stepPrev() {
    const entry = getCurrentCardEntry();
    // If currently in detail of an uncommitted card, revert pending change and return to recall view
    if (state.phase === 'detail' && state.detailIntent && state.detailIntent !== 'peek' && entry) {
      const curWord = DICT[entry.item[0]][0];
      if (pendingSnapshot && pendingSnapshot.word === curWord) {
        if (pendingSnapshot.prevSrs) state.srs[curWord] = pendingSnapshot.prevSrs;
        else delete state.srs[curWord];
        if (pendingSnapshot.prevKnown) state.known[curWord] = 1; else delete state.known[curWord];
        pendingSnapshot = null;
        persist();
        updateCountsOnly();
      }
      state.phase = 'recall';
      state.detailIntent = null;
      renderCard();
      return;
    }

    if (isReviewActive()) {
      if (reviewHistoryStack.length === 0) { showToast('没有可撤销的上一步'); return; }
      const last = reviewHistoryStack.pop();
      state.reviewBatch = last.prevBatch;
      if (last.prevSrs) state.srs[last.word] = last.prevSrs; else delete state.srs[last.word];
      persist();
      resetCardPhase();
      render();
      showToast('已撤销：' + last.word);
      speakCurrentCardIfAuto(false);
      return;
    }

    if (isLearnTwoStageActive()) {
      if (learnHistoryStack.length === 0) { showToast('没有可撤销的上一步'); return; }
      const last = learnHistoryStack.pop();
      state.learnBatch = last.prevBatch;
      state.known = last.prevKnown;
      if (last.prevDailyLearned) state.dailyLearned = last.prevDailyLearned;
      if (last.prevSrsMap) {
        for (const w of Object.keys(last.prevSrsMap)) {
          if (last.prevSrsMap[w]) state.srs[w] = last.prevSrsMap[w];
          else delete state.srs[w];
        }
      } else if (last.prevSrsWord) {
        state.srs[last.word] = last.prevSrsWord;
      } else {
        delete state.srs[last.word];
      }
      persist();
      rebuildDeck(false);
      updateCountsOnly();
      resetCardPhase();
      render();
      showToast('已撤销：' + last.word);
      speakCurrentCardIfAuto(false);
      return;
    }

    if (isSingleStageBatchActive()) {
      const expectKind = isStarBatchActive() ? 'star' : 'speed';
      if (singleBatchHistoryStack.length === 0 || singleBatchHistoryStack[singleBatchHistoryStack.length - 1].kind !== expectKind) {
        showToast('没有可撤销的上一步');
        return;
      }
      const last = singleBatchHistoryStack.pop();
      if (expectKind === 'star') {
        state.starBatch = last.prevBatch;
        if (last.prevStarCursor) state.cursors[STAR_CURSOR_KEY] = last.prevStarCursor;
        else delete state.cursors[STAR_CURSOR_KEY];
      } else {
        state.speedBatch = last.prevBatch;
      }
      state.known = last.prevKnown;
      if (last.prevDailyLearned) state.dailyLearned = last.prevDailyLearned;
      if (last.prevSrsWord) state.srs[last.word] = last.prevSrsWord; else delete state.srs[last.word];
      persist();
      rebuildDeck(false);
      updateCountsOnly();
      resetCardPhase();
      render();
      showToast('已撤销：' + last.word);
      speakCurrentCardIfAuto(false);
      return;
    }

    if (historyStack.length > 0) {
      const last = historyStack.pop();
      if (last.prevGroup && last.prevGroup !== state.group) {
        state.group = last.prevGroup;
        buildGroupSelect();
      }
      if (last.prevKnown) state.known[last.word] = 1; else delete state.known[last.word];
      if (last.prevSrs) state.srs[last.word] = last.prevSrs; else delete state.srs[last.word];
      persist();
      rebuildDeck(false);
      const foundIdx = activeDeck.findIndex(e => DICT[e.item[0]][0] === last.word);
      if (foundIdx >= 0) state.idx = foundIdx;
      render();
      showToast('已撤销：' + last.word);
      speakCurrentCardIfAuto(false);
    } else if (activeDeck.length > 0 && state.idx > 0) {
      state.idx = state.idx - 1;
      resetCardPhase();
      renderCard();
      speakCurrentCardIfAuto(false);
    }
  }

  function updateCountsOnly() {
    let totalStar = 0, totalKnown = 0;
    for (const [wid] of DATA[state.ds]) {
      const w = DICT[wid][0];
      if (state.star[w]) totalStar++;
      if (state.known[w]) totalKnown++;
    }
    totalStarInDs = totalStar;
    totalKnownInDs = totalKnown;
    buildGroupSelect();
  }

  // ==================== LIST VIEW (Preserved + Star Book Edit & Drag Reorder) ====================
  let starBottomReached = false;
  let starBottomTopEdge = -1;

  function computeStarBottomScreenTopEdge(container) {
    const cRect = container.getBoundingClientRect();
    const items = container.querySelectorAll('.list-item');
    for (let i = 0; i < items.length; i++) {
      const r = items[i].getBoundingClientRect();
      if (r.bottom > cRect.top + 2) {
        return (r.top - cRect.top) + container.scrollTop;
      }
    }
    return Math.max(0, container.scrollHeight - container.clientHeight);
  }

  function updateStarJumpBottomBtn(resetAnchor) {
    const btn = document.getElementById('starJumpBottomBtn');
    const container = document.getElementById('wordListContainer');
    if (!btn || !container) return;

    const isStarListVisible = state.view === 'list' && state.filter === 'star' && activeDeck.length > 0;
    if (!isStarListVisible) {
      starBottomReached = false;
      starBottomTopEdge = -1;
      btn.classList.remove('show');
      return;
    }

    btn.classList.toggle('above-batch', !!batchMode);

    const clientH = container.clientHeight;
    const scrollH = container.scrollHeight;
    const maxScroll = scrollH - clientH;
    if (clientH <= 0 || maxScroll <= 16) {
      starBottomReached = false;
      starBottomTopEdge = -1;
      btn.classList.remove('show');
      return;
    }

    if (resetAnchor) {
      starBottomReached = false;
      starBottomTopEdge = -1;
    }

    const scrollTop = container.scrollTop;
    const atBottom = scrollTop >= maxScroll - 8;

    if (atBottom) {
      starBottomReached = true;
      starBottomTopEdge = computeStarBottomScreenTopEdge(container);
      btn.classList.remove('show');
      return;
    }

    if (starBottomReached) {
      const viewportBottom = scrollTop + clientH;
      const anchorTop = starBottomTopEdge >= 0 ? starBottomTopEdge : maxScroll;
      // Only show again once ALL words that were visible on the bottom screen have scrolled out of view
      if (viewportBottom <= anchorTop + 2) {
        starBottomReached = false;
        starBottomTopEdge = -1;
        btn.classList.add('show');
      } else {
        btn.classList.remove('show');
      }
      return;
    }

    btn.classList.add('show');
  }

  (function bindStarJumpBottom() {
    const container = document.getElementById('wordListContainer');
    const btn = document.getElementById('starJumpBottomBtn');
    if (container) {
      container.addEventListener('scroll', () => updateStarJumpBottomBtn(false), { passive: true });
    }
    if (btn && container) {
      btn.addEventListener('click', () => {
        container.scrollTop = container.scrollHeight;
        updateStarJumpBottomBtn(false);
      });
    }
    window.addEventListener('resize', () => {
      if (state.view === 'list' && state.filter === 'star') updateStarJumpBottomBtn(false);
    });
  })();

  function updateBatchBarUI() {
    const cnt = selectedStars.size;
    const batchBar = document.getElementById('batchBar');
    const showBatch = batchMode && state.view === 'list' && state.filter === 'star';
    batchBar.classList.toggle('show', showBatch);
    const jumpBtn = document.getElementById('starJumpBottomBtn');
    if (jumpBtn) jumpBtn.classList.toggle('above-batch', showBatch);
    const allBtn = document.getElementById('batchSelectAllBtn');
    allBtn.textContent = (activeDeck.length > 0 && cnt === activeDeck.length) ? '取消全选' : '全选';
    const pinTopBtn = document.getElementById('batchPinTopBtn');
    pinTopBtn.textContent = '置顶 (' + cnt + ')';
    pinTopBtn.disabled = cnt === 0;
    const unstarBtn = document.getElementById('batchUnstarBtn');
    unstarBtn.textContent = '移出 (' + cnt + ')';
    unstarBtn.disabled = cnt === 0;
  }

  function pinStarWordToTop(word) {
    syncStarOrder();
    const prevOrder = state.starOrder.slice();
    const visibleWords = activeDeck.map(e => DICT[e.item[0]][0]);
    const visIdx = visibleWords.indexOf(word);
    if (visIdx <= 0) return;
    visibleWords.splice(visIdx, 1);
    visibleWords.unshift(word);
    applyVisibleStarOrder(visibleWords);
    const container = document.getElementById('wordListContainer');
    rebuildDeck(false);
    renderList();
    container.scrollTop = 0;
    showToast('已将「' + word + '」置顶', () => {
      state.starOrder = prevOrder;
      starOrderDirty = true;
      persist();
      rebuildDeck(false);
      renderList();
    });
  }

  function startStarDrag(e, dragItem) {
    if (e.button && e.button !== 0) return;
    const container = document.getElementById('wordListContainer');
    const items = [...container.querySelectorAll('.list-item[data-word]')];
    if (items.length <= 1) return;

    e.preventDefault();
    e.stopPropagation();

    const startOrder = items.map(el => el.dataset.word);
    const rect = dragItem.getBoundingClientRect();
    const offsetY = e.clientY - rect.top;
    let lastClientY = e.clientY;
    let rafId = null;

    const placeholder = document.createElement('div');
    placeholder.className = 'list-item drag-placeholder';
    placeholder.style.height = rect.height + 'px';
    container.insertBefore(placeholder, dragItem);

    dragItem.classList.add('drag-floating');
    dragItem.style.left = rect.left + 'px';
    dragItem.style.top = rect.top + 'px';
    dragItem.style.width = rect.width + 'px';
    container.classList.add('is-dragging');

    const updatePlaceholderPosition = () => {
      const siblings = [...container.querySelectorAll('.list-item[data-word]:not(.drag-floating)')];
      let inserted = false;
      for (const sib of siblings) {
        const sRect = sib.getBoundingClientRect();
        if (lastClientY < sRect.top + sRect.height / 2) {
          container.insertBefore(placeholder, sib);
          inserted = true;
          break;
        }
      }
      if (!inserted) container.appendChild(placeholder);
    };

    const autoScrollLoop = () => {
      const cRect = container.getBoundingClientRect();
      const edge = 56;
      let delta = 0;
      if (lastClientY < cRect.top + edge) {
        delta = -Math.max(4, Math.round((cRect.top + edge - lastClientY) / 4));
      } else if (lastClientY > cRect.bottom - edge) {
        delta = Math.max(4, Math.round((lastClientY - (cRect.bottom - edge)) / 4));
      }
      if (delta !== 0) {
        container.scrollTop += delta;
        updatePlaceholderPosition();
      }
      rafId = requestAnimationFrame(autoScrollLoop);
    };
    rafId = requestAnimationFrame(autoScrollLoop);

    const onMove = (ev) => {
      ev.preventDefault();
      lastClientY = ev.clientY;
      dragItem.style.top = (ev.clientY - offsetY) + 'px';
      updatePlaceholderPosition();
    };

    const finishDrag = () => {
      if (rafId) cancelAnimationFrame(rafId);
      window.removeEventListener('pointermove', onMove, { passive: false });
      window.removeEventListener('pointerup', finishDrag);
      window.removeEventListener('pointercancel', finishDrag);

      dragItem.classList.remove('drag-floating');
      dragItem.style.left = '';
      dragItem.style.top = '';
      dragItem.style.width = '';
      container.classList.remove('is-dragging');

      if (placeholder.parentNode === container) {
        container.insertBefore(dragItem, placeholder);
        placeholder.remove();
      }

      const newOrder = [...container.querySelectorAll('.list-item[data-word]')].map(el => el.dataset.word);
      const changed = newOrder.length === startOrder.length && newOrder.some((w, i) => w !== startOrder[i]);
      if (changed) {
        const savedScroll = container.scrollTop;
        applyVisibleStarOrder(newOrder);
        rebuildDeck(false);
        renderList();
        container.scrollTop = savedScroll;
        showToast('已更新生词顺序');
      }
    };

    try { e.currentTarget.setPointerCapture(e.pointerId); } catch {}
    window.addEventListener('pointermove', onMove, { passive: false });
    window.addEventListener('pointerup', finishDrag);
    window.addEventListener('pointercancel', finishDrag);
  }

  function startReciteFromStarWord(word, isResume) {
    if (!word || !state.star[word]) return;
    batchMode = false;
    selectedStars.clear();
    const keepUnfinishedBatch = !!(isResume && !starOrderDirty && state.starBatch && Array.isArray(state.starBatch.queue) && state.starBatch.queue[0] === word);
    starOrderDirty = false;
    state.filter = 'star';
    state.view = 'card';
    if (state.shuffle) state.shuffle = false;
    state.cursors[getCursorKey()] = word;
    if (!keepUnfinishedBatch) {
      state.starBatch = null;
    }
    singleBatchHistoryStack = [];
    rebuildDeck(false);
    const foundIdx = activeDeck.findIndex(e => DICT[e.item[0]][0] === word);
    if (foundIdx >= 0) state.idx = foundIdx;
    ensureStarBatch(keepUnfinishedBatch ? null : word);
    resetCardPhase();
    render();
    speakCurrentCardIfAuto(false);
    showToast(isResume
      ? ('已从上次背到的第 ' + (state.idx + 1) + ' / ' + activeDeck.length + ' 位继续背诵')
      : ('已定位至生词本第 ' + (state.idx + 1) + ' / ' + activeDeck.length + ' 位开始背诵'));
  }

  function getLastStarResumeTarget() {
    if (state.filter !== 'star' || activeDeck.length === 0) return null;
    const savedWord = state.cursors[getCursorKey()] || '';
    if (savedWord) {
      const idx = activeDeck.findIndex(e => DICT[e.item[0]][0] === savedWord);
      if (idx >= 0) return { word: savedWord, idx, hasHistory: true };
    }
    return { word: DICT[activeDeck[0].item[0]][0], idx: 0, hasHistory: false };
  }

  function resumeStarRecite() {
    const target = getLastStarResumeTarget();
    if (!target) return;
    startReciteFromStarWord(target.word, target.hasHistory);
  }

  function locateLastStarInList() {
    const target = getLastStarResumeTarget();
    if (!target) return;
    flashStarListItem(target.word);
  }

  function renderList() {
    const container = document.getElementById('wordListContainer');
    const isStarFilter = state.filter === 'star';
    const starBar = document.getElementById('starEditBar');
    starBar.classList.toggle('show', isStarFilter);

    if (isStarFilter) {
      const infoEl = document.getElementById('starEditInfo');
      infoEl.textContent = batchMode
        ? '点序号直达指定位 · 拖 ≡ 微调'
        : ('全部生词共 ' + activeDeck.length + ' ' + UNIT);
      document.getElementById('showAllStarsBtn').style.display = 'none';
      const toggleBtn = document.getElementById('toggleBatchBtn');
      toggleBtn.classList.toggle('active', batchMode);
      toggleBtn.textContent = batchMode ? '完成' : '编辑';
      toggleBtn.style.display = activeDeck.length > 0 ? 'inline-block' : 'none';
    } else {
      batchMode = false;
      selectedStars.clear();
    }
    updateBatchBarUI();

    const resumeBar = document.getElementById('starResumeBar');
    const lastTarget = (isStarFilter && !batchMode) ? getLastStarResumeTarget() : null;
    if (resumeBar) {
      resumeBar.classList.toggle('show', !!lastTarget);
      if (lastTarget) {
        resumeBar.classList.toggle('no-history', !lastTarget.hasHistory);
        const labelEl = document.getElementById('starResumeLabel');
        const wordEl = document.getElementById('starResumeWord');
        const ctaBtn = document.getElementById('starResumeBtn');
        if (lastTarget.hasHistory) {
          labelEl.textContent = '上次背到 · 第 ' + (lastTarget.idx + 1) + ' / ' + activeDeck.length + ' 位（点此定位）';
          wordEl.textContent = lastTarget.word;
          ctaBtn.textContent = '▶ 从上次继续';
        } else {
          labelEl.textContent = '生词本卡片背诵';
          wordEl.textContent = '暂无上次记录 · 从第 1 位开始';
          ctaBtn.textContent = '▶ 从头开始背';
        }
      }
    }

    document.getElementById('progressText').textContent = '共展示 ' + activeDeck.length + ' ' + UNIT;
    document.getElementById('progressFill').style.width = (baseRangeStats.total ? (baseRangeStats.known / baseRangeStats.total * 100) : 0) + '%';

    if (activeDeck.length === 0) {
      if (state.filter === 'star') {
        container.innerHTML = '<div class="empty-state">'+(window.VocabUI?.star || '')+'<strong>生词本还是空的</strong>点词义详情右上角的星标，就能收藏' + ITEM_NAME + '。<br><button class="clear-cta" type="button">搜索词书</button></div>';
        container.querySelector('button').onclick = openBookSearch;
      } else if (state.filter === 'known') {
        container.innerHTML = '<div class="empty-state">还没有已斩' + ITEM_NAME + ' ✨<br>去「待背」里开始斩词吧 🚀</div>';
      } else {
        container.innerHTML = '<div class="empty-state">当前列表暂无' + ITEM_NAME + ' ✨<br>可返回首页或使用顶部搜索查词</div>';
      }
      updateStarJumpBottomBtn(true);
      return;
    }

    const lastStarWord = (lastTarget && lastTarget.hasHistory) ? lastTarget.word : '';
    const renderLimit = (isStarFilter || state.filter === 'known') ? activeDeck.length : Math.min(activeDeck.length, listRenderLimit);
    const frag = document.createDocumentFragment();
    activeDeck.slice(0, renderLimit).forEach((entry, idx) => {
      const [word, phone, meaning] = DICT[entry.item[0]];
      const freq = entry.item[1];
      const div = document.createElement('div');
      const isSelected = batchMode && selectedStars.has(word);
      const isLastCursor = !batchMode && isStarFilter && lastStarWord && word === lastStarWord;
      div.className = 'list-item' + (isSelected ? ' selected' : '') + (isLastCursor ? ' is-last-cursor' : '');
      div.dataset.word = word;
      const isStar = !!state.star[word];
      const isKnown = !!state.known[word];

      let actionsHtml = '';
      if (!batchMode && !isStarFilter) {
        actionsHtml =
          '<div class="list-actions">' +
            '<button class="mini-tag' + (isStar ? ' active-star' : '') + '" data-act="star" aria-pressed="' + !!isStar + '">' + (window.VocabUI?.star || '') + '生词</button>' +
            '<button class="mini-tag' + (isKnown ? ' active-known' : '') + '" data-act="known" aria-pressed="' + !!isKnown + '">' + (window.VocabUI?.tick || '') + '已斩</button>' +
          '</div>';
      } else if (!batchMode && isStarFilter) {
        actionsHtml =
          '<div class="star-item-foot">' +
            '<div class="star-item-meta">' +
              '<span class="star-seq-txt">第 ' + (idx + 1) + ' 位</span>' +
              (isLastCursor ? '<span class="star-last-badge">上次背到</span>' : '') +
            '</div>' +
            '<button class="star-recite-btn" type="button" data-act="recite-here">▶ 从这背</button>' +
          '</div>';
      }

      const editToolsHtml = (batchMode && isStarFilter)
        ? '<div class="list-edit-tools">' +
            '<button class="pin-top-btn" type="button" title="置顶" aria-label="置顶"' + (idx === 0 ? ' disabled' : '') + '>' +
              '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 4h14"/><path d="M12 20V8"/><path d="M7 13l5-5 5 5"/></svg>' +
            '</button>' +
            '<button class="drag-handle" type="button" title="按住上下拖动排序" aria-label="拖动排序">' +
              '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M5 7h14"/><path d="M5 12h14"/><path d="M5 17h14"/></svg>' +
            '</button>' +
          '</div>'
        : '';

      div.innerHTML =
        '<div class="list-item-row">' +
          (batchMode ? '<input type="checkbox" class="batch-chk"' + (isSelected ? ' checked' : '') + '>' : '') +
          '<div class="list-item-body">' +
            '<div class="list-top">' +
              '<div class="word-tap" style="cursor:pointer">' +
                ((batchMode && isStarFilter)
                  ? '<button class="star-pos-btn" type="button" title="点击移动到指定位置">第' + (idx + 1) + '位 ↕</button>'
                  : '<span style="font-size:12px;color:var(--text-muted);margin-right:5px">#' + entry.rank + '</span>') +
                '<span class="list-w">' + esc(word) + '</span>' +
                '<span class="list-ph">' + esc(phone) + ' ' + (window.VocabUI?.speaker || '') + '</span>' +
              '</div>' +
              '<span class="list-freq">' + freq + '次</span>' +
            '</div>' +
            '<div class="list-cn' + (state.listMasked ? ' masked' : '') + '">' + esc(meaning) + '</div>' +
            actionsHtml +
          '</div>' +
          editToolsHtml +
        '</div>';

      if (batchMode) {
        const chk = div.querySelector('.batch-chk');
        const toggleSelect = () => {
          if (selectedStars.has(word)) selectedStars.delete(word);
          else selectedStars.add(word);
          const nowSel = selectedStars.has(word);
          chk.checked = nowSel;
          div.classList.toggle('selected', nowSel);
          updateBatchBarUI();
        };
        chk.addEventListener('click', (e) => { e.stopPropagation(); toggleSelect(); });
        const posBtn = div.querySelector('.star-pos-btn');
        if (posBtn) {
          posBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            openMovePosModal(word);
          });
        }
        const pinBtn = div.querySelector('.pin-top-btn');
        if (pinBtn) {
          pinBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            pinStarWordToTop(word);
          });
        }
        const dragHandle = div.querySelector('.drag-handle');
        if (dragHandle) {
          dragHandle.addEventListener('click', (e) => e.stopPropagation());
          dragHandle.addEventListener('pointerdown', (e) => startStarDrag(e, div));
        }
        div.addEventListener('click', (e) => {
          if (e.target.closest('.drag-handle, .pin-top-btn, .batch-chk, .star-pos-btn')) return;
          if (e.target.closest('.list-cn')) {
            e.target.closest('.list-cn').classList.toggle('masked');
            return;
          }
          toggleSelect();
        });
      } else {
        window.VocabUI?.keyboardButton(div.querySelector('.word-tap'));
        window.VocabUI?.keyboardButton(div.querySelector('.list-cn'));
        div.querySelector('.word-tap').addEventListener('click', () => speakWord(word));
        const cnEl = div.querySelector('.list-cn');
        cnEl.addEventListener('click', () => cnEl.classList.toggle('masked'));

        const reciteHereBtn = div.querySelector('[data-act="recite-here"]');
        if (reciteHereBtn) {
          reciteHereBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            startReciteFromStarWord(word);
          });
        }

        const starBtn = div.querySelector('[data-act="star"]');
        if (starBtn) {
          starBtn.addEventListener('click', (e) => {
            if (state.star[word]) {
              delete state.star[word];
              removeFromStarOrder(word);
            } else {
              state.star[word] = 1;
              addToStarOrder(word);
            }
            persist();
            e.currentTarget.classList.toggle('active-star', !!state.star[word]);
            e.currentTarget.setAttribute('aria-pressed', !!state.star[word]);
            updateCountsOnly();
          });
        }
        const knownBtn = div.querySelector('[data-act="known"]');
        if (knownBtn) {
          knownBtn.addEventListener('click', (e) => {
            clearCardHistory();
            if (state.known[word]) {
              delete state.known[word];
            } else {
              state.known[word] = 1;
            }
            persist();
            e.currentTarget.classList.toggle('active-known', !!state.known[word]);
            e.currentTarget.setAttribute('aria-pressed', !!state.known[word]);
            updateCountsOnly();
            baseRangeStats.known = totalKnownInDs;
            const pctNow = baseRangeStats.total > 0 ? Math.round((totalKnownInDs / baseRangeStats.total) * 100) : 0;
            document.getElementById('groupSummary').textContent = '总计已斩 ' + totalKnownInDs + '/' + baseRangeStats.total + ' (' + pctNow + '%)';
            document.getElementById('progressFill').style.width = (baseRangeStats.total ? (totalKnownInDs / baseRangeStats.total * 100) : 0) + '%';
          });
        }
      }
      frag.appendChild(div);
    });
    if (renderLimit < activeDeck.length) {
      const remainMore = activeDeck.length - renderLimit;
      const moreBtn = document.createElement('button');
      moreBtn.type = 'button';
      moreBtn.className = 'list-load-more';
      moreBtn.textContent = '加载更多（还剩 ' + remainMore + ' ' + UNIT + '）';
      moreBtn.addEventListener('click', () => {
        const prevScroll = container.scrollTop;
        listRenderLimit += 300;
        renderList();
        container.scrollTop = prevScroll;
      });
      frag.appendChild(moreBtn);
    }
    container.innerHTML = '';
    container.appendChild(frag);
    requestAnimationFrame(() => updateStarJumpBottomBtn(true));
  }



  // ==================== WHOLE-BOOK SEARCH OVERLAY ====================
  const SEARCH_HIST_KEY = STORE_KEY + '_search_hist';
  const searchState = {
    open: false,
    mode: 'list', // 'list' | 'detail'
    query: '',
    currentEntry: null, // { wid, rank, freq, level }
    modified: false
  };

  function loadSearchHistory() {
    try {
      const arr = JSON.parse(localStorage.getItem(SEARCH_HIST_KEY) || '[]');
      return Array.isArray(arr) ? arr.filter(x => typeof x === 'string' && x.trim()).slice(0, 8) : [];
    } catch { return []; }
  }

  function pushSearchHistory(term) {
    const clean = String(term || '').trim();
    if (!clean) return;
    const hist = loadSearchHistory().filter(x => kyBook ? x !== clean : x.toLowerCase() !== clean.toLowerCase());
    hist.unshift(clean);
    try { localStorage.setItem(SEARCH_HIST_KEY, JSON.stringify(hist.slice(0, 8))); } catch {}
  }

  function clearSearchHistory() {
    try { localStorage.removeItem(SEARCH_HIST_KEY); } catch {}
    renderBookSearchResults();
  }

  function highlightSearchMatch(text, q) {
    const raw = String(text || '');
    if (!q) return esc(raw);
    const lower = raw.toLowerCase();
    const ql = q.toLowerCase();
    let out = '';
    let idx = 0;
    let pos;
    while ((pos = lower.indexOf(ql, idx)) !== -1) {
      out += esc(raw.slice(idx, pos)) + '<mark class="search-hl">' + esc(raw.slice(pos, pos + ql.length)) + '</mark>';
      idx = pos + ql.length;
    }
    return out + esc(raw.slice(idx));
  }

  function openBookSearch() {
    if (lookup.blocked()) return;
    searchState.open = true;
    searchState.mode = 'list';
    searchState.currentEntry = null;
    searchState.modified = false;
    const overlay = document.getElementById('searchModal');
    document.getElementById('searchListPane').style.display = 'flex';
    document.getElementById('searchDetailPane').style.display = 'none';
    overlay.classList.add('open');
    overlay.setAttribute('aria-hidden', 'false');
    const inp = document.getElementById('bookSearchInput');
    inp.value = searchState.query;
    document.getElementById('bookSearchClearBtn').style.display = searchState.query ? 'inline-flex' : 'none';
    renderBookSearchResults();
    inp.focus({preventScroll:true});
    inp.select();
  }

  function closeBookSearch() {
    if (!searchState.open) return;
    searchState.open = false;
    searchState.mode = 'list';
    searchState.currentEntry = null;
    const overlay = document.getElementById('searchModal');
    overlay.classList.remove('open');
    overlay.setAttribute('aria-hidden', 'true');
    const inp = document.getElementById('bookSearchInput');
    if (inp) inp.blur();

    if (searchState.modified) {
      searchState.modified = false;
      buildGroupSelect();
      if (bookModalEl.classList.contains('open')) renderBookModal();
      if (currentScreen === 'cover') {
        renderCover();
      } else if (state.view === 'list') {
        rebuildDeck(true);
        render();
      } else {
        const prevPhase = state.phase;
        const prevIntent = state.detailIntent;
        const prevPending = pendingSnapshot;
        const curE = getCurrentCardEntry();
        const curWord = curE ? DICT[curE.item[0]][0] : null;
        rebuildDeck(true);
        ensureActiveMicroBatch();
        const afterE = getCurrentCardEntry();
        const stillSame = curWord && afterE && DICT[afterE.item[0]][0] === curWord;
        if (stillSame) {
          state.phase = prevPhase;
          state.detailIntent = prevIntent;
          if (prevPending?.word === curWord) pendingSnapshot = prevPending;
        }
        render();
      }
    }
  }

  function backToSearchList() {
    searchState.mode = 'list';
    searchState.currentEntry = null;
    document.getElementById('searchDetailPane').style.display = 'none';
    document.getElementById('searchListPane').style.display = 'flex';
    renderBookSearchResults();
  }

  function renderBookSearchResults() {
    const raw = DATA[state.ds];
    const total = raw.length;
    const q = searchState.query.trim();
    const ql = q.toLowerCase();
    const metaBar = document.getElementById('searchMetaBar');
    const listEl = document.getElementById('searchResults');

    if (!ql) {
      metaBar.textContent = '搜索范围：整本词书全部 ' + total + ' ' + UNIT;
      const hist = loadSearchHistory();
      let html =
        '<div class="search-empty-guide">' +
          '<strong>全书极速查词</strong>' +
          '输入英文' + ITEM_NAME + '或中文释义，将在整本词书全部 <b>' + total + ' ' + UNIT + '</b> 中即时搜索。点击结果可查看完整真题例句、发音、拼写与辨析对比。' +
        '</div>';
      if (hist.length > 0) {
        html +=
          '<div class="search-hist-box">' +
            '<div class="search-hist-head"><span>最近查看</span><button class="search-hist-clear" id="clearSearchHistBtn" type="button">清空</button></div>' +
            '<div class="search-hist-chips">' +
              hist.map(term => '<button class="search-hist-chip" type="button" data-hist="' + esc(term) + '">' + esc(term) + '</button>').join('') +
            '</div>' +
          '</div>';
      }
      listEl.innerHTML = html;
      const clearBtn = document.getElementById('clearSearchHistBtn');
      if (clearBtn) clearBtn.addEventListener('click', clearSearchHistory);
      listEl.querySelectorAll('.search-hist-chip').forEach(btn => {
        btn.addEventListener('click', () => {
          const term = btn.getAttribute('data-hist') || '';
          searchState.query = term;
          const inp = document.getElementById('bookSearchInput');
          inp.value = term;
          document.getElementById('bookSearchClearBtn').style.display = term ? 'inline-flex' : 'none';
          renderBookSearchResults();
        });
      });
      return;
    }

    const matches = [];
    for (let i = 0; i < total; i++) {
      const item = raw[i];
      const wid = item[0];
      const freq = item[1];
      const [word, phone, meaning] = DICT[wid];
      const wLower = word.toLowerCase();
      const mLower = meaning.toLowerCase();
      let tier = -1;
      if (wLower === ql || (kyBook && KY[wid].alt?.some(s => s.toLowerCase() === ql))) tier = 0;
      else if (wLower.startsWith(ql)) tier = 1;
      else if (wLower.includes(ql)) tier = 2;
      else if (mLower.includes(ql)) tier = 3;
      if (tier >= 0) {
        matches.push({ wid, rank: i + 1, freq, level: Math.floor(i / 50) + 1, word, phone, meaning, tier });
      }
    }
    matches.sort((a, b) => (a.tier - b.tier) ||
      (kyBook ? Number(b.word === q) - Number(a.word === q) : 0) ||
      (freqRank(a.wid, a.rank) - freqRank(b.wid, b.rank)));

    const limit = 150;
    if (matches.length === 0) {
      metaBar.textContent = '整本词书找到 0 个匹配结果';
      listEl.innerHTML = '<div class="empty-state">整本词书中没有找到与「' + esc(q) + '」匹配的' + ITEM_NAME + '<br>试试缩短关键词或切换英文/中文搜索</div>';
      return;
    }

    metaBar.textContent = matches.length > limit
      ? ('整本词书共匹配 ' + matches.length + ' ' + UNIT + '（展示前 ' + limit + ' 项）')
      : ('整本词书找到 ' + matches.length + ' ' + UNIT);

    syncStarOrder();
    const dsWordSetForStar = new Set(DATA[state.ds].map(([wid]) => DICT[wid][0]));
    const starPosMap = new Map();
    let starSeq = 0;
    for (const sw of state.starOrder) {
      if (state.star[sw] && dsWordSetForStar.has(sw)) starPosMap.set(sw, ++starSeq);
    }
    const frag = document.createDocumentFragment();
    for (const m of matches.slice(0, limit)) {
      const div = document.createElement('div');
      div.className = 'search-item';
      const isStar = !!state.star[m.word];
      const isKnown = !!state.known[m.word];
      let statusBadges = '<span class="search-lv-tag">考频 #' + freqRank(m.wid,m.rank) + '</span>';
      if (isKnown) statusBadges += '<span class="status-dot known" style="margin-left:0">已斩</span>';
      if (isStar) {
        const sp = starPosMap.get(m.word);
        statusBadges += '<span class="status-dot star" style="margin-left:0">生词' + (sp ? (' #' + sp) : '') + '</span>';
      }

      div.innerHTML =
        '<div class="search-item-main">' +
          '<div class="search-item-head">' +
            '<span class="search-item-word">' + highlightSearchMatch(m.word, q) + '</span>' +
            (m.phone ? '<span class="search-item-ph">' + esc(m.phone) + '</span>' : '') +
          '</div>' +
          '<div class="search-item-badges">' + statusBadges + '</div>' +
          '<div class="search-item-cn">' + highlightSearchMatch(m.meaning, q) + '</div>' +
        '</div>' +
        '<div class="search-item-side">' +
          '<span class="list-freq">' + m.freq + '次</span>' +
          '<button class="search-speak-btn" type="button" title="美式发音" aria-label="美式发音">' + (window.VocabUI?.speaker || '发音') + '</button>' +
        '</div>';

      window.VocabUI?.keyboardButton(div.querySelector('.search-item-main'));
      div.querySelector('.search-speak-btn').addEventListener('click', (e) => {
        e.stopPropagation();
        speakWord(m.word, {control:e.currentTarget});
      });
      div.addEventListener('click', () => {
        pushSearchHistory(m.word);
        openSearchDetail(m);
      });
      frag.appendChild(div);
    }
    listEl.innerHTML = '';
    listEl.appendChild(frag);
    listEl.scrollTop = 0;
  }

  function updateSearchDetailStatusUI() {
    const entry = searchState.currentEntry;
    if (!entry) return;
    const word = DICT[entry.wid][0];
    const isStar = !!state.star[word];
    const isKnown = !!state.known[word];

    const starBtn = document.getElementById('sdStarBtn');
    starBtn.classList.toggle('active', isStar);
    starBtn.setAttribute('aria-pressed', isStar ? 'true' : 'false');
    starBtn.title = isStar ? '已加入生词本（再次点击取消）' : '点击加入生词本';

    const chip = document.getElementById('sdStatusChip');
    if (isKnown) {
      chip.className = 'decision-chip easy';
      chip.textContent = '已斩';
    } else if (isStar) {
      chip.className = 'decision-chip hard';
      chip.textContent = '生词本';
    } else {
      chip.className = 'decision-chip peek';
      chip.textContent = '待背';
    }

    const knownBtn = document.getElementById('sdToggleKnownBtn');
    knownBtn.classList.toggle('known-active', isKnown);
    knownBtn.textContent = isKnown ? '已斩（点击撤销）' : '标记已斩';

    const starBar = document.getElementById('sdStarOrderBar');
    if (isStar) {
      const info = getStarPositionInfo(word);
      document.getElementById('sdStarPosTxt').textContent = '生词本第 ' + info.pos + ' / ' + info.total + ' 位';
      document.getElementById('sdMoveStarBtn').style.display = info.total > 1 ? 'inline-block' : 'none';
      starBar.style.display = 'flex';
    } else {
      starBar.style.display = 'none';
    }
  }

  function openSearchDetail(entry) {
    searchState.mode = 'detail';
    searchState.currentEntry = entry;
    const [word, phone, meaning] = DICT[entry.wid];
    const freqText = (SINGLE_DATASET ? '真题考频 ' : (state.ds === 'full' ? '总考频 ' : '非听力考频 ')) + entry.freq + ' 次';

    document.getElementById('searchListPane').style.display = 'none';
    document.getElementById('searchDetailPane').style.display = 'flex';
    document.getElementById('searchDetailTitle').textContent = '考频 #' + freqRank(entry.item?.[0] ?? entry.wid,entry.rank);
    document.getElementById('sdWord').textContent = word;
    document.getElementById('sdPhone').textContent = phone || (IS_PHRASE ? '美式朗读' : '/-/');
    document.getElementById('sdMeta').textContent = '考频 #' + freqRank(entry.item?.[0] ?? entry.wid,entry.rank) + ' · ' + freqText;
    document.getElementById('sdMeaning').innerHTML = formatMeaningHtml(meaning);
    document.getElementById('sdJumpLevelBtn').textContent = '定位到背诵卡片';
    updateSearchDetailStatusUI();
    renderExpansions(entry.wid, word, document.getElementById('sdExpansionMount'));
    document.getElementById('searchDetailScroll').scrollTop = 0;
    if (state.autoSpeak) speakWord(word);
  }


  // ==================== STAR BOOK LOCATE & MOVE-TO-POSITION ====================
  const movePosState = {
    open: false,
    word: '',
    total: 0
  };

  function getStarPositionInfo(word) {
    syncStarOrder();
    const dsSet = new Set(DATA[state.ds].map(([wid]) => DICT[wid][0]));
    const visible = state.starOrder.filter(w => state.star[w] && dsSet.has(w));
    const idx = visible.indexOf(word);
    return { pos: idx >= 0 ? idx + 1 : 0, total: visible.length, visible };
  }

  function flashStarListItem(word) {
    requestAnimationFrame(() => {
      const container = document.getElementById('wordListContainer');
      if (!container) return;
      const items = container.querySelectorAll('.list-item[data-word]');
      let targetEl = null;
      for (const el of items) {
        if (el.dataset.word === word) { targetEl = el; break; }
      }
      if (!targetEl) return;
      targetEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
      targetEl.classList.remove('locate-flash');
      void targetEl.offsetWidth;
      targetEl.classList.add('locate-flash');
      setTimeout(() => targetEl.classList.remove('locate-flash'), 2400);
    });
  }

  function locateWordInStarBook(word) {
    if (!word || !state.star[word]) return;
    flushPendingDetailDecision(true);
    clearCardHistory();
    // Close search overlay cleanly without losing edit target
    searchState.modified = false;
    searchState.open = false;
    searchState.mode = 'list';
    searchState.currentEntry = null;
    const overlay = document.getElementById('searchModal');
    overlay.classList.remove('open');
    overlay.setAttribute('aria-hidden', 'true');

    currentScreen = 'study';
    sessionMode = 'learn';
    document.getElementById('coverView').classList.add('hidden');
    document.getElementById('studyApp').style.display = 'flex';
    const topBadge = document.getElementById('topModeBadge');
    if (topBadge) {
      topBadge.textContent = APP_MODE === 'learn' ? '学习' : '速刷';
      topBadge.classList.toggle('speed', APP_MODE === 'speed');
    }
    state.view = 'list';
    state.filter = 'star';
    batchMode = true;
    selectedStars.clear();
    persist();
    buildGroupSelect();
    rebuildDeck(false);
    render();
    flashStarListItem(word);
    const info = getStarPositionInfo(word);
    showToast('已定位「' + word + '」（第 ' + info.pos + ' / ' + info.total + ' 位），可拖动 ≡ 或点序号调序');
  }

  function moveStarWordToPosition(word, targetPos1Based) {
    const info = getStarPositionInfo(word);
    if (info.pos <= 0 || info.total <= 1) return;
    const clamped = Math.max(1, Math.min(info.total, Math.round(targetPos1Based)));
    if (clamped === info.pos) {
      showToast('「' + word + '」已在第 ' + clamped + ' 位');
      return;
    }
    const prevOrder = state.starOrder.slice();
    const visible = info.visible.slice();
    const curIdx = visible.indexOf(word);
    visible.splice(curIdx, 1);
    visible.splice(clamped - 1, 0, word);
    applyVisibleStarOrder(visible);

    if (searchState.open) {
      searchState.modified = true;
      updateSearchDetailStatusUI();
    } else {
      rebuildDeck(false);
      renderList();
      flashStarListItem(word);
    }

    showToast('已将「' + word + '」移至生词本第 ' + clamped + ' 位', () => {
      state.starOrder = prevOrder;
      starOrderDirty = true;
      persist();
      if (searchState.open) {
        searchState.modified = true;
        updateSearchDetailStatusUI();
      } else {
        rebuildDeck(false);
        renderList();
        flashStarListItem(word);
      }
    });
  }

  function openMovePosModal(word) {
    const info = getStarPositionInfo(word);
    if (info.pos <= 0) return;
    movePosState.open = true;
    movePosState.word = word;
    movePosState.total = info.total;
    document.getElementById('movePosTitle').textContent = '移动「' + word + '」的位置';
    document.getElementById('movePosSub').textContent = '当前位于生词本第 ' + info.pos + ' / ' + info.total + ' 位（可输入 1–' + info.total + '）';
    const inp = document.getElementById('movePosInput');
    inp.max = String(info.total);
    inp.value = String(info.pos);
    document.getElementById('movePosBottomBtn').textContent = '移到末尾（第 ' + info.total + ' 位）';
    const modalEl = document.getElementById('movePosModal');
    modalEl.classList.add('open');
    modalEl.setAttribute('aria-hidden', 'false');
    inp.focus({preventScroll:true});
    inp.select();
  }

  function closeMovePosModal() {
    movePosState.open = false;
    movePosState.word = '';
    const modalEl = document.getElementById('movePosModal');
    modalEl.classList.remove('open');
    modalEl.setAttribute('aria-hidden', 'true');
  }

  // ==================== SPELLING PRACTICE (Option 2: Whole-Word Submit & Check) ====================
  const spellState = {
    open: false,
    word: '',
    phone: '',
    meaning: '',
    exampleEn: '',
    // Expected letter array (only [a-z] characters) and visual blueprint of target string
    letters: [],      // ['b','e','n','e','f','i','t']
    blueprint: [],    // [{type:'char', idx:0}, {type:'space'}, {type:'sep', ch:'-'}]
    typed: [],        // user's typed lowercase letters, length <= letters.length
    hintedIdx: new Set(),
    status: 'typing', // 'typing' | 'wrong' | 'correct'
    attempts: 0,
    peekTimer: null,
    peeking: false
  };

  function parseSpellBlueprint(target) {
    const letters = [];
    const blueprint = [];
    for (const ch of String(target || '').trim()) {
      if (/[a-zA-Z]/.test(ch)) {
        blueprint.push({ type: 'char', idx: letters.length });
        letters.push(ch.toLowerCase());
      } else if (ch === ' ') {
        blueprint.push({ type: 'space' });
      } else {
        blueprint.push({ type: 'sep', ch });
      }
    }
    return { letters, blueprint };
  }

  function openSpellMode(customWid) {
    let wid;
    if (typeof customWid === 'number') {
      wid = customWid;
    } else {
      const curE = getCurrentCardEntry();
      if (!curE) return;
      wid = curE.item[0];
    }
    const [word, phone, meaning] = DICT[wid];
    const exp = EXP[wid] || {};
    const firstEx = (exp.e && exp.e.length) ? exp.e[0][0] : '';

    const parsed = parseSpellBlueprint(word);
    spellState.open = true;
    spellState.word = word;
    spellState.phone = phone || (IS_PHRASE ? '美式朗读' : '/-/');
    spellState.meaning = meaning;
    spellState.exampleEn = firstEx;
    spellState.letters = parsed.letters;
    spellState.blueprint = parsed.blueprint;
    spellState.typed = [];
    spellState.hintedIdx = new Set();
    spellState.status = 'typing';
    spellState.attempts = 0;
    spellState.peeking = false;
    if (spellState.peekTimer) { clearTimeout(spellState.peekTimer); spellState.peekTimer = null; }

    document.getElementById('spellPhone').textContent = IS_PHRASE ? '美式朗读' : (phone || '/-/');
    const wordPartsCount = word.trim().split(/\s+/).length;
    document.getElementById('spellLenHint').textContent =
      (wordPartsCount > 1 ? (wordPartsCount + ' 词 · ') : '') + spellState.letters.length + ' 个字母';
    document.getElementById('spellMeaning').innerHTML = formatMeaningHtml(meaning);

    const clozeEl = document.getElementById('spellCloze');
    const clozeHtml = firstEx ? blankTargetInSentence(firstEx, word) : '';
    if (clozeHtml) {
      clozeEl.innerHTML = clozeHtml;
      clozeEl.style.display = 'block';
    } else {
      clozeEl.style.display = 'none';
    }

    const modalEl = document.getElementById('spellModal');
    modalEl.classList.add('open');
    modalEl.setAttribute('aria-hidden', 'false');
    renderSpellUI();
    speakWord(word);
  }

  function closeSpellMode() {
    spellState.open = false;
    if (spellState.peekTimer) { clearTimeout(spellState.peekTimer); spellState.peekTimer = null; }
    const modalEl = document.getElementById('spellModal');
    modalEl.classList.remove('open');
    modalEl.setAttribute('aria-hidden', 'true');
  }

  function resetSpellAttempt() {
    spellState.typed = [];
    spellState.hintedIdx = new Set();
    spellState.status = 'typing';
    spellState.peeking = false;
    if (spellState.peekTimer) { clearTimeout(spellState.peekTimer); spellState.peekTimer = null; }
    renderSpellUI();
  }

  function renderSpellUI(triggerShake) {
    const badge = document.getElementById('spellAttemptBadge');
    if (spellState.status === 'correct') {
      badge.textContent = '✓ 拼写通过';
    } else if (spellState.attempts > 0) {
      badge.textContent = '第 ' + (spellState.attempts + (spellState.status === 'typing' ? 1 : 0)) + ' 次默写';
    } else {
      badge.textContent = '整词默写';
    }

    const slotsEl = document.getElementById('spellSlots');
    const isLong = spellState.letters.length >= 12;
    const groups = [[]];
    for (const node of spellState.blueprint) {
      if (node.type === 'space') groups.push([]);
      else groups[groups.length - 1].push(node);
    }

    const cursorPos = spellState.typed.length;
    slotsEl.innerHTML = groups.map(grp => {
      const inner = grp.map(node => {
        if (node.type === 'sep') {
          return '<span class="spell-slot-sep">' + esc(node.ch) + '</span>';
        }
        const i = node.idx;
        let ch = '';
        let cls = 'spell-slot' + (isLong ? ' compact' : '');
        if (spellState.peeking) {
          ch = spellState.letters[i];
          cls += ' hinted';
        } else if (spellState.status === 'correct') {
          ch = spellState.letters[i];
          cls += ' correct';
        } else if (spellState.status === 'wrong') {
          ch = spellState.typed[i] || '';
          const ok = ch && ch === spellState.letters[i];
          cls += ok ? ' correct' : ' wrong';
        } else {
          ch = spellState.typed[i] || '';
          if (ch) cls += spellState.hintedIdx.has(i) ? ' hinted' : ' filled';
          else if (i === cursorPos) cls += ' active';
        }
        return '<span class="' + cls + '">' + esc(ch) + '</span>';
      }).join('');
      return '<span class="spell-word-group">' + inner + '</span>';
    }).join('');

    if (triggerShake) {
      slotsEl.classList.remove('shake');
      void slotsEl.offsetWidth;
      slotsEl.classList.add('shake');
    }

    const fbEl = document.getElementById('spellFeedback');
    const submitBtn = document.getElementById('spellSubmitKey');

    if (spellState.status === 'correct') {
      submitBtn.textContent = '返回详情 ↵';
      fbEl.innerHTML =
        '<div class="spell-fb-pill ok">✓ 拼写完全正确！</div>' +
        '<div class="spell-done-actions">' +
          '<button class="act-btn btn-soft-green" id="spellAgainBtn" type="button">再拼一次</button>' +
          '<button class="act-btn btn-next" id="spellBackDoneBtn" type="button">返回详情</button>' +
        '</div>';
      document.getElementById('spellAgainBtn').addEventListener('click', () => {
        resetSpellAttempt();
        speakWord(spellState.word);
      });
      document.getElementById('spellBackDoneBtn').addEventListener('click', closeSpellMode);
    } else if (spellState.status === 'wrong') {
      submitBtn.textContent = '清空重拼 ↵';
      // Build visual diff of correct answer
      let ansHtml = '';
      for (const node of spellState.blueprint) {
        if (node.type === 'space') ansHtml += ' ';
        else if (node.type === 'sep') ansHtml += esc(node.ch);
        else {
          const expCh = spellState.letters[node.idx];
          const gotCh = spellState.typed[node.idx] || '';
          if (gotCh === expCh) ansHtml += esc(expCh);
          else ansHtml += '<span class="ans-miss">' + esc(expCh) + '</span>';
        }
      }
      fbEl.innerHTML =
        '<div class="spell-fb-pill err">✕ 拼写有误，直接按任意字母即可重拼</div>' +
        '<div class="spell-answer-reveal"><span>正确拼写</span><span class="spell-answer-word">' + ansHtml + '</span></div>';
    } else if (spellState.peeking) {
      submitBtn.textContent = '确认拼写 ↵';
      fbEl.innerHTML = '<div class="spell-fb-pill ok" style="background:var(--blue-soft);color:var(--blue)">👀 正在预览答案（马上自动隐藏）</div>';
    } else {
      submitBtn.textContent = '确认拼写 ↵';
      fbEl.innerHTML = '<div class="small-note">完整拼出后按「确认拼写」统一检查' + (spellState.word.includes(' ') ? '（词组空格自动跳过）' : '') + '</div>';
    }
  }

  function spellTypeChar(ch) {
    if (!spellState.open) return;
    if (spellState.peeking) {
      if (spellState.peekTimer) { clearTimeout(spellState.peekTimer); spellState.peekTimer = null; }
      spellState.peeking = false;
    }
    if (spellState.status === 'wrong' || spellState.status === 'correct') {
      spellState.typed = [];
      spellState.hintedIdx = new Set();
      spellState.status = 'typing';
    }
    if (spellState.typed.length >= spellState.letters.length) return;
    spellState.typed.push(ch.toLowerCase());
    renderSpellUI();
  }

  function spellBackspace() {
    if (!spellState.open) return;
    if (spellState.status === 'wrong') {
      spellState.status = 'typing';
    } else if (spellState.status === 'correct') {
      resetSpellAttempt();
      return;
    }
    if (spellState.typed.length > 0) {
      const rmIdx = spellState.typed.length - 1;
      spellState.typed.pop();
      spellState.hintedIdx.delete(rmIdx);
      renderSpellUI();
    }
  }

  function spellHintNext() {
    if (!spellState.open) return;
    if (spellState.status === 'correct') return;
    if (spellState.status === 'wrong') {
      spellState.typed = [];
      spellState.hintedIdx = new Set();
      spellState.status = 'typing';
    }
    const idx = spellState.typed.length;
    if (idx >= spellState.letters.length) return;
    spellState.typed.push(spellState.letters[idx]);
    spellState.hintedIdx.add(idx);
    renderSpellUI();
  }

  function spellPeekAnswer() {
    if (!spellState.open || spellState.status === 'correct') return;
    if (spellState.peekTimer) clearTimeout(spellState.peekTimer);
    spellState.peeking = true;
    renderSpellUI();
    spellState.peekTimer = setTimeout(() => {
      spellState.peeking = false;
      spellState.peekTimer = null;
      renderSpellUI();
    }, 1400);
  }

  function spellSubmit() {
    if (!spellState.open) return;
    if (spellState.status === 'correct') {
      closeSpellMode();
      return;
    }
    if (spellState.status === 'wrong') {
      resetSpellAttempt();
      return;
    }
    if (spellState.typed.length === 0) {
      showToast('请先输入字母再确认');
      return;
    }
    spellState.attempts++;
    const exactMatch =
      spellState.typed.length === spellState.letters.length &&
      spellState.typed.every((c, i) => c === spellState.letters[i]);

    if (exactMatch) {
      spellState.status = 'correct';
      renderSpellUI(false);
      speakWord(spellState.word);
    } else {
      spellState.status = 'wrong';
      renderSpellUI(true);
      speakWord(spellState.word);
    }
  }




  // ==================== EVENT LISTENERS ====================
  // Cover Hub interactions
  document.getElementById('checkinCardBtn').addEventListener('click', () => {
    const checkinBtn = document.getElementById('checkinCardBtn');
    if (checkinBtn.classList.contains('vanishing')) return;
    const today = getTodayStr();
    state.checkins = loadSharedCheckins(state.checkins);
    if (!state.checkins[today]) {
      state.checkins[today] = 1;
      syncSharedCheckins(state.checkins);
      persist();
      showToast('签到成功');
      checkinBtn.disabled = true;
      checkinBtn.classList.add('vanishing');
      setTimeout(() => {
        renderCover();
      }, 370);
    } else {
      renderCover();
    }
  });
  document.getElementById('coverLearnBtn').addEventListener('click', () => {
    enterStudy('learn', { view: 'card', filter: 'todo' });
  });
  document.getElementById('coverReviewBtn').addEventListener('click', () => {
    enterStudy('review');
  });

  // ==================== ACTIVE BOOK, AVATAR & BOOK PICKER ====================
  const ACTIVE_BOOK_KEY = 'cet4_active_book';
  const AVATAR_KEY = 'cet4_user_avatar';
  try { localStorage.setItem(ACTIVE_BOOK_KEY, CURRENT_BOOK_KEY); } catch {}

  const AVATAR_PRESETS = {
    ox: { src: './avatar-ox.jpg', label: '卡通小牛' },
    elephant: { src: './avatar-elephant.jpg', label: '卡通小象' },
    bird: { src: './avatar-bird.jpg', label: '卡通小鸟' },
    dog: { src: './avatar-dog.jpg', label: '卡通小狗' }
  };

  function getSavedAvatar() {
    try {
      const raw = localStorage.getItem(AVATAR_KEY);
      if (raw) {
        const obj = JSON.parse(raw);
        if (obj && obj.type === 'custom' && typeof obj.dataUrl === 'string' && obj.dataUrl.startsWith('data:image/')) {
          return obj;
        }
        if (obj && obj.type === 'preset' && AVATAR_PRESETS[obj.id]) {
          return obj;
        }
      }
    } catch {}
    return { type: 'preset', id: 'ox' };
  }

  function renderAvatarUI() {
    const av = getSavedAvatar();
    const src = av.type === 'custom' ? av.dataUrl : (AVATAR_PRESETS[av.id] ? AVATAR_PRESETS[av.id].src : AVATAR_PRESETS.ox.src);
    const label = av.type === 'custom' ? '自定义头像' : (AVATAR_PRESETS[av.id] ? AVATAR_PRESETS[av.id].label : AVATAR_PRESETS.ox.label);
    const coverImg = document.getElementById('coverAvatarImg');
    if (coverImg) coverImg.src = src;
    const prevImg = document.getElementById('avatarPreviewImg');
    if (prevImg) prevImg.src = src;
    const prevName = document.getElementById('avatarPreviewName');
    if (prevName) prevName.textContent = label;
    document.querySelectorAll('#avatarGrid .avatar-opt').forEach(btn => {
      btn.classList.toggle('active', av.type === 'preset' && btn.dataset.avatar === av.id);
    });
  }

  const avatarModalEl = document.getElementById('avatarModal');
  function openAvatarModal() {
    renderAvatarUI();
    avatarModalEl.classList.add('open');
    avatarModalEl.setAttribute('aria-hidden', 'false');
  }
  function closeAvatarModal() {
    avatarModalEl.classList.remove('open');
    avatarModalEl.setAttribute('aria-hidden', 'true');
  }

  document.getElementById('coverAvatarBtn').addEventListener('click', openAvatarModal);
  document.getElementById('closeAvatarBtn').addEventListener('click', closeAvatarModal);
  avatarModalEl.addEventListener('click', (e) => { if (e.target === avatarModalEl) closeAvatarModal(); });

  document.getElementById('avatarGrid').addEventListener('click', (e) => {
    const btn = e.target.closest('.avatar-opt');
    if (!btn) return;
    const id = btn.dataset.avatar;
    if (!AVATAR_PRESETS[id]) return;
    try {
      localStorage.setItem(AVATAR_KEY, JSON.stringify({ type: 'preset', id }));
    } catch {}
    renderAvatarUI();
    showToast('已切换为「' + AVATAR_PRESETS[id].label + '」头像');
  });

  document.getElementById('avatarUploadBtn').addEventListener('click', () => {
    document.getElementById('avatarFileInput').click();
  });

  document.getElementById('avatarFileInput').addEventListener('change', (e) => {
    const file = e.target.files && e.target.files[0];
    e.target.value = '';
    if (!file) return;
    if (!file.type || !file.type.startsWith('image/')) {
      showToast('请选择图片文件（JPG / PNG / WebP）');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        try {
          const size = 256;
          const canvas = document.createElement('canvas');
          canvas.width = size;
          canvas.height = size;
          const ctx = canvas.getContext('2d');
          const minSide = Math.min(img.naturalWidth || img.width, img.naturalHeight || img.height);
          const sx = ((img.naturalWidth || img.width) - minSide) / 2;
          const sy = ((img.naturalHeight || img.height) - minSide) / 2;
          ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, size, size);
          const dataUrl = canvas.toDataURL('image/jpeg', 0.88);
          localStorage.setItem(AVATAR_KEY, JSON.stringify({ type: 'custom', dataUrl }));
          renderAvatarUI();
          showToast('✨ 自定义头像已保存');
        } catch (err) {
          showToast('保存头像失败，请尝试更换较小的图片');
        }
      };
      img.onerror = () => showToast('图片读取失败，请重试');
      img.src = String(reader.result || '');
    };
    reader.onerror = () => showToast('文件读取失败，请重试');
    reader.readAsDataURL(file);
  });

  // Plan Page & Swipeable Book Carousel (2 full covers visible + '+' always at far right)
  const bookModalEl = document.getElementById('bookModal');
  const PLAN_BOOKS = [
    {
      id: 'words',
      title: '四级高频单词',
      cover: './cover-words.jpg',
      total: 2491,
      totalLabel: '总词数 ',
      modePrefix: 'cet4_recite_v2_',
      legacyKey: 'cet4_recite_v1'
    },
    {
      id: 'phrases',
      title: '四级高频词组',
      cover: './cover-phrases.jpg',
      total: 625,
      totalLabel: '总词组 ',
      modePrefix: 'cet4_phrases_v2_',
      legacyKey: 'cet4_phrases_v1'
    },
    {
      id: 'cet6-words',
      title: '六级高频单词',
      cover: './cover-cet6-words.jpg',
      total: 2600,
      totalLabel: '总词数 ',
      modePrefix: 'cet6_recite_v2_',
      legacyKey: 'cet6_recite_v1'
    },
    {
      id: 'cet6-phrases',
      title: '六级高频词组',
      cover: './cover-cet6-phrases.jpg',
      total: 689,
      totalLabel: '总词组 ',
      modePrefix: 'cet6_phrases_v2_',
      legacyKey: 'cet6_phrases_v1'
    },
    {
      id: 'kaoyan-words',
      title: '考研大纲单词',
      cover: './cover-kaoyan-words.jpg',
      total: 6543,
      totalLabel: '总词数 ',
      modePrefix: 'kaoyan_recite_v2_',
      legacyKey: 'kaoyan_recite_v1'
    }
  ];

  function renderPlanBooksTrack() {
    const track = document.getElementById('planBookTrack');
    if (!track) return;
    track.innerHTML = '';
    for (const book of PLAN_BOOKS) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'plan-book-item' + (book.id === CURRENT_BOOK_KEY ? ' active' : '');
      btn.dataset.book = book.id;
      btn.title = book.title;
      btn.setAttribute('aria-pressed', book.id === CURRENT_BOOK_KEY);
      btn.setAttribute('aria-label', book.title + (book.id === CURRENT_BOOK_KEY ? '（当前在背）' : ''));
      btn.innerHTML =
        '<img src="' + book.cover + '" alt="' + book.title + '">' +
        (book.id === CURRENT_BOOK_KEY ? '<span class="plan-book-active-pill">在背</span>' : '');
      window.VocabUI?.bookCover(btn,book);
      btn.addEventListener('click', () => selectBookAndMode(book.id, APP_MODE));
      track.appendChild(btn);
    }
  }

  function renderBookModal() {
    renderPlanBooksTrack();
    document.querySelectorAll('#bookModeSwitch .book-mode-btn').forEach(b => {
      b.classList.toggle('active', b.dataset.mode === APP_MODE);
      b.setAttribute('aria-pressed', b.dataset.mode === APP_MODE);
    });
    document.getElementById('bookModeHintText').textContent = APP_MODE === 'learn'
      ? '看词选义、例句回忆、听音选义、独立回忆。每学完 10 ' + UNIT + '查看小结。'
      : '每组 10 个，组末再练错词';
    document.getElementById('planModeFooterLabel').textContent =
      state.dailyTarget > 0 ? ('每日新学' + state.dailyTarget + UNIT) : '自由学习';

    const today = getTodayStr();
    const curBook = PLAN_BOOKS.find(b => b.id === CURRENT_BOOK_KEY) || PLAN_BOOKS[0];
    const knownCnt = getTotalLearnedCount();
    const dueCnt = getTotalDueReviewCount();
    const pct = curBook.total > 0 ? Math.min(100, (knownCnt / curBook.total) * 100) : 0;

    document.getElementById('planDueBadge').textContent = '待复习 ' + dueCnt;
    document.getElementById('planLearnedCnt').textContent = '已学习 ' + knownCnt;
    document.getElementById('planTotalCnt').textContent = curBook.totalLabel + curBook.total;
    document.getElementById('planProgressFill').style.width = pct.toFixed(1) + '%';
  }

  function openBookModal() {
    renderBookModal();
    bookModalEl.classList.add('open');
    bookModalEl.setAttribute('aria-hidden', 'false');
    const track = document.getElementById('planBookTrack');
    if (track) {
      const activeCard = track.querySelector('.plan-book-item.active');
      if (activeCard && typeof activeCard.scrollIntoView === 'function') {
        activeCard.scrollIntoView({ inline: 'center', block: 'nearest' });
      } else {
        track.scrollLeft = 0;
      }
    }
  }
  function closeBookModal() {
    bookModalEl.classList.remove('open');
    bookModalEl.setAttribute('aria-hidden', 'true');
  }

  document.getElementById('coverBookBtn').addEventListener('click', openBookModal);
  document.getElementById('closeBookModalBtn').addEventListener('click', closeBookModal);

  // Daily Target Wheel Picker Modal (制定学习计划 / 调整学习计划)
  const planTargetModalEl = document.getElementById('planTargetModal');
  const planWheelListEl = document.getElementById('planWheelList');
  const planWheelCardEl = document.getElementById('planWheelCard');
  const planFreeToggleBtn = document.getElementById('planFreeToggleBtn');
  const planFinishDateEl = document.getElementById('planFinishDate');
  const WHEEL_ITEM_H = 44;
  let wheelSelectedVal = 20;
  let wheelFreeChosen = false;
  let wheelScrollTimer = null;

  function buildPlanWheelItems() {
    planWheelListEl.innerHTML = '';
    for (const n of PLAN_TARGET_OPTIONS) {
      const div = document.createElement('div');
      div.className = 'plan-wheel-item';
      div.dataset.val = String(n);
      div.setAttribute('role', 'option');
      div.id = 'dailyGoal' + n;
      div.innerHTML = '<span class="pw-num">' + n + '</span><span class="pw-unit">' + UNIT + '</span>';
      div.addEventListener('click', () => {
        wheelFreeChosen = false;
        syncPlanFreeToggleUI();
        const idx = PLAN_TARGET_OPTIONS.indexOf(n);
        if (idx >= 0) {
          // A confirmation on the next tap must read the selected row, even during scrolling.
          clearTimeout(wheelScrollTimer);
          planWheelListEl.scrollTo({ top: idx * WHEEL_ITEM_H, behavior: 'instant' });
          wheelSelectedVal = n;
          updatePlanWheelVisuals();
        }
      });
      planWheelListEl.appendChild(div);
    }
  }
  buildPlanWheelItems();

  function updatePlanWheelVisuals() {
    const idx = Math.max(0, Math.min(PLAN_TARGET_OPTIONS.length - 1, Math.round(planWheelListEl.scrollTop / WHEEL_ITEM_H)));
    wheelSelectedVal = PLAN_TARGET_OPTIONS[idx];
    planWheelListEl.setAttribute('aria-activedescendant','dailyGoal'+wheelSelectedVal);
    const items = planWheelListEl.children;
    for (let i = 0; i < items.length; i++) {
      const d = Math.abs(i - idx);
      items[i].className = 'plan-wheel-item ' + (d === 0 ? 'dist-0' : d === 1 ? 'dist-1' : d === 2 ? 'dist-2' : 'dist-far');
      items[i].setAttribute('aria-selected', d === 0 ? 'true' : 'false');
    }
    const curBook = PLAN_BOOKS.find(b => b.id === CURRENT_BOOK_KEY) || PLAN_BOOKS[0];
    const remain = Math.max(0, curBook.total - getTotalLearnedCount());
    planFinishDateEl.textContent = formatEstimatedFinishDate(wheelSelectedVal, remain);
  }

  function syncPlanFreeToggleUI() {
    planFreeToggleBtn.classList.toggle('selected', wheelFreeChosen);
    planFreeToggleBtn.setAttribute('aria-pressed', wheelFreeChosen ? 'true' : 'false');
    planWheelCardEl.classList.toggle('dimmed', wheelFreeChosen);
  }

  planWheelListEl.tabIndex = 0;
  planWheelListEl.addEventListener('keydown', e => {
    if (!['ArrowUp','ArrowDown','Home','End'].includes(e.key)) return;
    e.preventDefault();
    const idx = PLAN_TARGET_OPTIONS.indexOf(wheelSelectedVal);
    const to = e.key === 'Home' ? 0 : e.key === 'End' ? PLAN_TARGET_OPTIONS.length - 1
      : Math.max(0, Math.min(PLAN_TARGET_OPTIONS.length - 1, idx + (e.key === 'ArrowDown' ? 1 : -1)));
    planWheelListEl.children[to].click();
  });
  planWheelListEl.addEventListener('scroll', () => {
    if (!planTargetModalEl.classList.contains('open')) return;
    if (wheelFreeChosen && Math.round(planWheelListEl.scrollTop / WHEEL_ITEM_H) !== PLAN_TARGET_OPTIONS.indexOf(wheelSelectedVal)) {
      wheelFreeChosen = false;
      syncPlanFreeToggleUI();
    }
    updatePlanWheelVisuals();
    if (wheelScrollTimer) clearTimeout(wheelScrollTimer);
    wheelScrollTimer = setTimeout(() => {
      const idx = Math.max(0, Math.min(PLAN_TARGET_OPTIONS.length - 1, Math.round(planWheelListEl.scrollTop / WHEEL_ITEM_H)));
      planWheelListEl.scrollTo({ top: idx * WHEEL_ITEM_H, behavior: 'smooth' });
      updatePlanWheelVisuals();
    }, 90);
  }, { passive: true });

  function openPlanTargetModal() {
    const hasFinitePlan = state.dailyTarget > 0;
    document.getElementById('planTargetTitle').textContent = hasFinitePlan ? '调整学习计划' : '制定学习计划';
    // Only show "不设计划，我要自由学" when a finite daily target is currently active (Image 4)
    planFreeToggleBtn.classList.toggle('show', hasFinitePlan);
    wheelFreeChosen = false;
    syncPlanFreeToggleUI();

    const initVal = hasFinitePlan ? state.dailyTarget : 10;
    const initIdx = Math.max(0, PLAN_TARGET_OPTIONS.indexOf(initVal));
    wheelSelectedVal = PLAN_TARGET_OPTIONS[initIdx];

    planTargetModalEl.classList.add('open');
    planTargetModalEl.setAttribute('aria-hidden', 'false');
    planWheelListEl.scrollTop = initIdx * WHEEL_ITEM_H;
    updatePlanWheelVisuals();
  }

  function closePlanTargetModal() {
    clearTimeout(wheelScrollTimer);
    planTargetModalEl.classList.remove('open');
    planTargetModalEl.setAttribute('aria-hidden', 'true');
  }

  document.getElementById('openPlanTargetBtn').addEventListener('click', openPlanTargetModal);
  document.getElementById('closePlanTargetBtn').addEventListener('click', closePlanTargetModal);
  planTargetModalEl.addEventListener('click', (e) => { if (e.target === planTargetModalEl) closePlanTargetModal(); });
  planFreeToggleBtn.addEventListener('click', () => {
    wheelFreeChosen = !wheelFreeChosen;
    syncPlanFreeToggleUI();
  });

  document.getElementById('confirmPlanTargetBtn').addEventListener('click', () => {
    updatePlanWheelVisuals();
    const nextTarget = wheelFreeChosen ? 0 : wheelSelectedVal;
    if (state.dailyTarget !== nextTarget) {
      state.dailyTarget = nextTarget;
      ensureDailyBucket().extra = 0;
    }
    persist();
    closePlanTargetModal();
    renderBookModal();
    renderCover();
    showToast(nextTarget > 0 ? ('已设定计划：每日新学' + nextTarget + UNIT) : '已切换为「自由学习」');
  });

  document.getElementById('bookModeSwitch').addEventListener('click', (e) => {
    const btn = e.target.closest('.book-mode-btn');
    if (!btn || btn.dataset.mode === APP_MODE) return;
    const nextMode = btn.dataset.mode;
    try { localStorage.setItem(APP_MODE_KEY, nextMode); } catch {}
    location.replace('./' + CURRENT_BOOK_KEY + '.html?mode=' + nextMode + '&plan=1');
  });

  function selectBookAndMode(targetBook, targetMode) {
    try {
      localStorage.setItem(ACTIVE_BOOK_KEY, targetBook);
      localStorage.setItem(APP_MODE_KEY, targetMode);
    } catch {}
    if (targetBook === CURRENT_BOOK_KEY && targetMode === APP_MODE) {
      closeBookModal();
      return;
    }
    location.replace('./' + targetBook + '.html?mode=' + targetMode);
  }

  document.getElementById('bookBrowseListBtn').addEventListener('click', () => {
    closeBookModal();
    enterStudy('learn', { view: 'list', filter: 'all' });
  });

  // Sync light/dark theme toggle in Settings modal across all books & modes
  function setGlobalTheme(nextTheme) {
    state.theme = nextTheme;
    try {
      localStorage.setItem(HOME_THEME_KEY, nextTheme);
      const keys = ALL_STORE_KEYS;
      for (const key of keys) {
        const raw = localStorage.getItem(key);
        if (!raw) continue;
        const obj = JSON.parse(raw);
        obj.theme = nextTheme;
        localStorage.setItem(key, JSON.stringify(obj));
      }
    } catch {}
    persist();
    applyTheme();
  }

  function syncThemePillUI() {
    document.querySelectorAll('#themePillSwitch .theme-pill-half').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.themeOpt === document.documentElement.dataset.theme);
    });
  }

  // PWA install button inside Settings modal
  let deferredInstallPrompt = null;
  const settingsInstallBtn = document.getElementById('settingsInstallBtn');
  function isStandaloneApp() {
    try {
      return window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;
    } catch { return false; }
  }
  function updateInstallBtnUI() {
    if (!settingsInstallBtn) return;
    if (isStandaloneApp()) {
      settingsInstallBtn.textContent = '✓ 已安装';
      settingsInstallBtn.classList.add('installed');
    } else {
      settingsInstallBtn.textContent = '安装应用';
      settingsInstallBtn.classList.remove('installed');
    }
  }
  updateInstallBtnUI();
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferredInstallPrompt = e;
    updateInstallBtnUI();
  });
  if (settingsInstallBtn) {
    settingsInstallBtn.addEventListener('click', async () => {
      if (isStandaloneApp()) {
        showToast('当前已安装为桌面独立应用 ✓');
        return;
      }
      if (deferredInstallPrompt) {
        deferredInstallPrompt.prompt();
        try { await deferredInstallPrompt.userChoice; } catch {}
        deferredInstallPrompt = null;
        updateInstallBtnUI();
        return;
      }
      showToast('请点浏览器菜单 →「添加到主屏幕 / 安装应用」');
    });
  }
  window.addEventListener('appinstalled', () => {
    deferredInstallPrompt = null;
    if (settingsInstallBtn) {
      settingsInstallBtn.textContent = '✓ 已安装';
      settingsInstallBtn.classList.add('installed');
    }
    showToast('✨ 已安装到手机桌面');
  });

  document.getElementById('coverStarBtn').addEventListener('click', () => {
    enterStudy('learn', { view: 'list', filter: 'star' });
  });
  document.getElementById('coverSearchBtn').addEventListener('click', openBookSearch);
  document.getElementById('coverSettingsBtn').addEventListener('click', () => {
    openSettingsModal();
  });
  document.getElementById('backCoverBtn').addEventListener('click', showCover);


  document.getElementById('modeToggleBtn').addEventListener('click', () => {
    flow?.reset();
    if (state.view === 'card') flushPendingDetailDecision(true);
    state.view = state.view === 'card' ? 'list' : 'card';
    if (state.view === 'card' && state.filter === 'star' && starOrderDirty) {
      starOrderDirty = false;
      state.idx = 0;
      state.starBatch = null;
      delete state.cursors[getCursorKey()];
      rebuildDeck(false);
    } else {
      rebuildDeck(true);
    }
    ensureActiveMicroBatch();
    render();
    if (state.view === 'card') speakCurrentCardIfAuto(false);
  });

  // Whole-book search controls
  document.getElementById('searchBtn').addEventListener('click', openBookSearch);
  document.getElementById('searchCloseBtn').addEventListener('click', closeBookSearch);
  document.getElementById('searchDetailCloseBtn').addEventListener('click', closeBookSearch);
  document.getElementById('searchDetailBackBtn').addEventListener('click', backToSearchList);

  const bookSearchInput = document.getElementById('bookSearchInput');
  const bookSearchClearBtn = document.getElementById('bookSearchClearBtn');
  bookSearchInput.addEventListener('input', (e) => {
    searchState.query = e.target.value;
    bookSearchClearBtn.style.display = searchState.query ? 'inline-flex' : 'none';
    renderBookSearchResults();
  });
  bookSearchClearBtn.addEventListener('click', () => {
    searchState.query = '';
    bookSearchInput.value = '';
    bookSearchClearBtn.style.display = 'none';
    renderBookSearchResults();
    bookSearchInput.focus();
  });

  document.getElementById('sdPhoneBtn').addEventListener('click', (e) => {
    e.stopPropagation();
    if (searchState.currentEntry) speakWord(DICT[searchState.currentEntry.wid][0]);
  });
  document.getElementById('sdSpellBtn').addEventListener('click', (e) => {
    e.stopPropagation();
    if (searchState.currentEntry) openSpellMode(searchState.currentEntry.wid);
  });
  document.getElementById('sdStarBtn').addEventListener('click', (e) => {
    e.stopPropagation();
    if (!searchState.currentEntry) return;
    const word = DICT[searchState.currentEntry.wid][0];
    if (state.star[word]) {
      delete state.star[word];
      removeFromStarOrder(word);
      showToast('已取消加入生词本');
    } else {
      state.star[word] = 1;
      addToStarOrder(word);
      showToast('已加入「生词本」');
    }
    searchState.modified = true;
    persist();
    updateCountsOnly();
    updateSearchDetailStatusUI();
  });
  document.getElementById('sdMoveStarBtn').addEventListener('click', (e) => {
    e.stopPropagation();
    if (!searchState.currentEntry) return;
    const word = DICT[searchState.currentEntry.wid][0];
    if (!state.star[word]) return;
    openMovePosModal(word);
  });
  document.getElementById('sdLocateStarBtn').addEventListener('click', (e) => {
    e.stopPropagation();
    if (!searchState.currentEntry) return;
    const word = DICT[searchState.currentEntry.wid][0];
    if (!state.star[word]) return;
    locateWordInStarBook(word);
  });
  document.getElementById('sdToggleKnownBtn').addEventListener('click', () => {
    if (!searchState.currentEntry) return;
    const word = DICT[searchState.currentEntry.wid][0];
    // An edit to a different word must not discard the current provisional grade.
    const keep = hasPendingDetailDecision() && pendingSnapshot?.word !== word ? pendingSnapshot : null;
    clearCardHistory();
    if (keep) pendingSnapshot = keep;
    else if (currentScreen === 'study') resetCardPhase();
    if (state.known[word]) {
      delete state.known[word];
      showToast('已移出「已斩」');
    } else {
      state.known[word] = 1;
      showToast('已标记「' + word + '」为已斩');
    }
    searchState.modified = true;
    persist();
    updateCountsOnly();
    updateSearchDetailStatusUI();
  });
  document.getElementById('sdJumpLevelBtn').addEventListener('click', () => {
    if (!searchState.currentEntry) return;
    const entry = searchState.currentEntry;
    const word = DICT[entry.wid][0];
    flushPendingDetailDecision(true);
    clearCardHistory();
    searchState.modified = false;
    searchState.open = false;
    searchState.mode = 'list';
    searchState.currentEntry = null;
    const overlay = document.getElementById('searchModal');
    overlay.classList.remove('open');
    overlay.setAttribute('aria-hidden', 'true');

    currentScreen = 'study';
    sessionMode = 'learn';
    document.getElementById('coverView').classList.add('hidden');
    document.getElementById('studyApp').style.display = 'flex';
    state.view = 'card';
    state.group = 'all';
    state.filter = 'all';
    state.cursors[getCursorKey()] = word;
    persist();
    rebuildDeck(false);
    const foundIdx = activeDeck.findIndex(e => DICT[e.item[0]][0] === word);
    if (foundIdx >= 0) state.idx = foundIdx;
    render();
    speakCurrentCardIfAuto(false);
    showToast('已定位到 ' + word);
  });

  // Detail page top-right star toggle
  document.getElementById('detailStarBtn').addEventListener('click', (e) => {
    e.stopPropagation();
    const entry = getCurrentCardEntry();
    if (!entry) return;
    const word = DICT[entry.item[0]][0];
    if (state.star[word]) {
      delete state.star[word];
      removeFromStarOrder(word);
      starredManuallyOnCard = false;
      persist();
      updateCountsOnly();
      updateDetailStarUI(word);
      showToast('已取消加入生词本');
    } else {
      state.star[word] = 1;
      addToStarOrder(word);
      starredManuallyOnCard = true;
      persist();
      updateCountsOnly();
      updateDetailStarUI(word);
      showToast('已加入「生词本」');
    }
  });

  document.getElementById('phoneticBtn').addEventListener('click', e => {
    e.stopPropagation();
    const entry = getCurrentCardEntry();
    if (entry) speakWord(DICT[entry.item[0]][0]);
  });

  document.getElementById('detailPhoneBtn').addEventListener('click', e => {
    e.stopPropagation();
    const entry = getCurrentCardEntry();
    if (entry) speakWord(DICT[entry.item[0]][0]);
  });

  document.getElementById('recallExampleBtn').addEventListener('click', (e) => {
    e.stopPropagation();
    const en = e.currentTarget.getAttribute('data-speak');
    if (en) speakWord(en, { control: e.currentTarget });
  });

  document.getElementById('detailSpellBtn').addEventListener('click', (e) => {
    e.stopPropagation();
    openSpellMode();
  });

  // Spelling overlay controls & built-in keyboard
  document.getElementById('spellCloseBtn').addEventListener('click', closeSpellMode);
  document.getElementById('spellSpeakTopBtn').addEventListener('click', () => speakWord(spellState.word));
  document.getElementById('spellPhoneBtn').addEventListener('click', () => speakWord(spellState.word));
  document.getElementById('spellCloze').addEventListener('click', () => speakWord(spellState.word));
  document.getElementById('spellHintKey').addEventListener('click', spellHintNext);
  document.getElementById('spellBackKey').addEventListener('click', spellBackspace);
  document.getElementById('spellClearKey').addEventListener('click', resetSpellAttempt);
  document.getElementById('spellPeekKey').addEventListener('click', spellPeekAnswer);
  document.getElementById('spellSubmitKey').addEventListener('click', spellSubmit);
  document.querySelectorAll('#spellKb .kb-key[data-k]').forEach(btn => {
    btn.addEventListener('click', () => spellTypeChar(btn.getAttribute('data-k')));
  });

  // Swipe gestures on study stage
  let swipe = null;
  const lookup = window.bindPullSearch({
    open: openBookSearch,
    cancelHorizontal: () => { swipe = null; },
    page() {
      if (currentScreen === 'cover') return {kind:'home'};
      if (currentScreen !== 'study' || state.view !== 'card') return null;
      const entry = getCurrentCardEntry();
      if (!entry) return null; // No question on summaries or empty decks.
      const answered = state.phase === 'detail' && state.detailIntent && state.detailIntent !== 'peek';
      return {kind:answered ? 'detail' : 'pending', entry};
    }
  });
  const stageEl = document.getElementById('cardView');
  stageEl.addEventListener('touchstart', e => {
    const t = e.touches[0];
    swipe = e.touches.length === 1 && t.clientX > 18 && t.clientX < innerWidth - 18
      ? {id:t.identifier, x:t.clientX, y:t.clientY, phase:state.phase, entry:getCurrentCardEntry()} : null;
  }, {passive:true});
  stageEl.addEventListener('touchcancel', () => { swipe = null; }, {passive:true});
  stageEl.addEventListener('touchmove', e => {
    if (swipe && (e.touches.length !== 1 || Math.abs(e.touches[0].clientY - swipe.y) > 45)) swipe = null;
  }, {passive:true});
  stageEl.addEventListener('touchend', e => {
    const start = swipe, t = e.changedTouches[0];
    swipe = null;
    if (!start || e.touches.length || !t || start.id !== t.identifier || !start.entry ||
        currentScreen !== 'study' || state.phase !== start.phase || getCurrentCardEntry() !== start.entry ||
        spellState.open || searchState.open || stageEl.closest('[inert]')) return;
    const dx = t.clientX - start.x;
    const dy = t.clientY - start.y;
    if (Math.abs(dx) > 65 && Math.abs(dx) > Math.abs(dy) * 1.5) {
      if (flow?.active()) return flow.swipe(dx);
      const isStage2 = isLearnTwoStageActive() && state.learnBatch && state.learnBatch.stage === 2;
      if (isStage2) {
        if (state.phase === 'recall') {
          if (dx > 0) onStage2Yes();
          else onStage2No();
        } else if (state.detailIntent === 's2_yes') {
          if (dx > 0) commitLearnStage2(true);
          else onStage2Regret();
        } else {
          if (dx > 0) commitLearnStage2(false);
        }
        return;
      }
      if (state.phase === 'recall') {
        if (dx > 0) onChooseEasy();
        else onChooseHard();
      } else {
        if (dx > 0) {
          if (state.detailIntent === 'hard') commitCurrentDecision('hard');
          else if (state.detailIntent === 'fuzzy') commitCurrentDecision('fuzzy');
          else commitCurrentDecision('easy');
        } else {
          if (state.detailIntent === 'easy' || state.detailIntent === 'fuzzy') onRegretToHard();
          else commitCurrentDecision('hard');
        }
      }
    }
  }, { passive: true });

  // List mask toggle
  document.getElementById('listMaskBtn').addEventListener('click', e => {
    state.listMasked = !state.listMasked;
    e.currentTarget.classList.toggle('active', state.listMasked);
    e.currentTarget.setAttribute('aria-pressed', state.listMasked);
    e.currentTarget.textContent = state.listMasked ? '遮挡释义' : '显示释义';
    renderList();
  });

  // Settings modal & Statistics Dashboard
  const modal = document.getElementById('settingsModal');
  let statsCalYear = new Date().getFullYear();
  let statsCalMonth = new Date().getMonth(); // 0-11

  function getTodayStudyAndReviewCount() {
    const today = getTodayStr();
    const seen = new Set();
    const bucket = ensureDailyBucket();
    if (bucket && bucket.words) {
      for (const w of Object.keys(bucket.words)) {
        if (bucket.words[w] && WORD_TO_ENTRY.has(w)) seen.add(w);
      }
    }
    if (state.srs && typeof state.srs === 'object') {
      for (const w of Object.keys(state.srs)) {
        const r = state.srs[w];
        if (r && r.lastReview === today && WORD_TO_ENTRY.has(w)) seen.add(w);
      }
    }
    return seen.size;
  }

  function getTotalLearnedCount() {
    let cnt = 0;
    for (const [wid] of DATA.full) {
      if (state.known[DICT[wid][0]]) cnt++;
    }
    return cnt;
  }

  function renderStatsMonthCalendar() {
    const labelEl = document.getElementById('statsCalMonthLabel');
    const gridEl = document.getElementById('statsCalMonthGrid');
    if (!labelEl || !gridEl) return;
    labelEl.textContent = statsCalYear + '年' + (statsCalMonth + 1) + '月';
    const todayStr = getTodayStr();
    const firstDay = new Date(statsCalYear, statsCalMonth, 1);
    const startOffset = (firstDay.getDay() + 6) % 7; // Mon=0..Sun=6
    const daysInMonth = new Date(statsCalYear, statsCalMonth + 1, 0).getDate();
    let html = '';
    for (let i = 0; i < startOffset; i++) {
      html += '<div class="stats-cal-day is-empty"></div>';
    }
    const mm = String(statsCalMonth + 1).padStart(2, '0');
    for (let d = 1; d <= daysInMonth; d++) {
      const dd = String(d).padStart(2, '0');
      const dateStr = statsCalYear + '-' + mm + '-' + dd;
      const isToday = dateStr === todayStr;
      const isChecked = !!state.checkins[dateStr];
      const cls = 'stats-cal-day' + (isChecked ? ' is-checked' : '') + (isToday ? ' is-today-ring' : '');
      html += '<div class="' + cls + '">' + (isToday ? '今' : d) + '</div>';
    }
    gridEl.innerHTML = html;
  }

  function renderSettingsStats() {
    state.checkins = loadSharedCheckins(state.checkins);
    const todayCntEl = document.getElementById('statsTodayCount');
    const totalCntEl = document.getElementById('statsTotalCount');
    const streakEl = document.getElementById('statsStreakNum');
    const weekEl = document.getElementById('statsCalWeek');
    if (todayCntEl) todayCntEl.textContent = String(getTodayStudyAndReviewCount());
    if (totalCntEl) totalCntEl.textContent = String(getTotalLearnedCount());
    if (streakEl) streakEl.textContent = String(calcCheckinStreak());

    if (weekEl) {
      const dows = ['周一', '周二', '周三', '周四', '周五', '周六', '周日'];
      const now = new Date();
      const offsetToMon = (now.getDay() + 6) % 7;
      const todayStr = getTodayStr();
      const mondayStr = addDaysStr(todayStr, -offsetToMon);
      let headHtml = '';
      let daysHtml = '';
      for (let i = 0; i < 7; i++) {
        const dateStr = addDaysStr(mondayStr, i);
        const isToday = dateStr === todayStr;
        const isChecked = !!state.checkins[dateStr];
        const dayNum = parseInt(dateStr.split('-')[2], 10);
        headHtml += '<div class="stats-cal-dow' + (isToday ? ' is-today' : '') + '">' + dows[i] + '</div>';
        daysHtml += '<div class="stats-cal-day' + (isChecked ? ' is-checked' : '') + '">' + (isToday ? '今' : dayNum) + '</div>';
      }
      weekEl.innerHTML = headHtml + daysHtml;
    }

    const monthWrap = document.getElementById('statsCalMonthWrap');
    if (monthWrap && monthWrap.classList.contains('open')) {
      renderStatsMonthCalendar();
    }
  }

  document.getElementById('statsStreakToggleBtn').addEventListener('click', () => {
    const btn = document.getElementById('statsStreakToggleBtn');
    const wrap = document.getElementById('statsCalMonthWrap');
    const willOpen = !wrap.classList.contains('open');
    wrap.classList.toggle('open', willOpen);
    btn.classList.toggle('expanded', willOpen);
    btn.setAttribute('aria-expanded', willOpen ? 'true' : 'false');
    if (willOpen) {
      const now = new Date();
      statsCalYear = now.getFullYear();
      statsCalMonth = now.getMonth();
      renderStatsMonthCalendar();
    }
  });
  document.getElementById('statsCalPrevBtn').addEventListener('click', () => {
    statsCalMonth--;
    if (statsCalMonth < 0) { statsCalMonth = 11; statsCalYear--; }
    renderStatsMonthCalendar();
  });
  document.getElementById('statsCalNextBtn').addEventListener('click', () => {
    statsCalMonth++;
    if (statsCalMonth > 11) { statsCalMonth = 0; statsCalYear++; }
    renderStatsMonthCalendar();
  });

  function openSettingsModal() {
    document.getElementById('settingsScopeTag').textContent = MODE_LABEL;
    const copyModeBtn = document.getElementById('copyToOtherModeBtn');
    if (copyModeBtn) {
      copyModeBtn.textContent = '将当前进度复制到' + (APP_MODE === 'learn' ? '速刷模式' : '学习模式');
    }
    const wrap = document.getElementById('statsCalMonthWrap');
    const toggleBtn = document.getElementById('statsStreakToggleBtn');
    if (wrap) wrap.classList.remove('open');
    if (toggleBtn) {
      toggleBtn.classList.remove('expanded');
      toggleBtn.setAttribute('aria-expanded', 'false');
    }
    renderSettingsStats();
    syncThemePillUI();
    updateInstallBtnUI();
    document.getElementById('autoSpeakChk').checked = state.autoSpeak;
    document.getElementById('alwaysShowChk').checked = state.alwaysShow;
    modal.classList.add('open');
  }
  document.getElementById('settingsBtn').addEventListener('click', openSettingsModal);
  document.getElementById('closeSettingsBtn').addEventListener('click', () => modal.classList.remove('open'));
  modal.addEventListener('click', e => { if (e.target === modal) modal.classList.remove('open'); });

  document.getElementById('themePillSwitch').addEventListener('click', (e) => {
    const btn = e.target.closest('.theme-pill-half');
    if (!btn) return;
    const nextTheme = btn.dataset.themeOpt === 'dark' ? 'dark' : 'light';
    if (nextTheme === document.documentElement.dataset.theme) return;
    setGlobalTheme(nextTheme);
    syncThemePillUI();
  });
  document.getElementById('autoSpeakChk').addEventListener('change', e => {
    const checked = e.target.checked;
    syncModeProgress();
    e.target.checked = checked;
    state.autoSpeak = e.target.checked;
    if (!state.autoSpeak) stopAudio();
    savePreferences();
  });
  document.getElementById('alwaysShowChk').addEventListener('change', e => {
    const checked = e.target.checked;
    syncModeProgress();
    e.target.checked = checked;
    state.alwaysShow = e.target.checked;
    // Never discard a pending answer when changing how the next card opens.
    const pending = hasPendingDetailDecision();
    if (!pending) resetCardPhase();
    savePreferences();
    if (!pending && currentScreen === 'study' && state.view === 'card') renderCard();
  });

  document.getElementById('exportBtn').addEventListener('click', () => {
    syncStarOrder();
    const starWords = state.starOrder.slice();
    if (starWords.length === 0) {
      alert('当前生词本为空，点词义详情右上角的星标 即可加入生词本！');
      return;
    }
    const blob = new Blob([starWords.join('\n')], { type: 'text/plain;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = '我的' + EXAM_NAME + (IS_PHRASE ? '词组' : '') + '生词本_' + MODE_LABEL + '_' + starWords.length + UNIT + '.txt';
    a.click();
  });

  // Star book quick-edit & batch controls
  document.getElementById('quickEditStarBtn').addEventListener('click', () => {
    state.view = 'list';
    state.filter = 'star';
    batchMode = true;
    selectedStars.clear();
    rebuildDeck(false);
    render();
  });
  document.getElementById('showAllStarsBtn').addEventListener('click', () => {
    state.group = 'all';
    rebuildDeck(false);
    render();
  });
  document.getElementById('starResumeBtn').addEventListener('click', resumeStarRecite);
  document.getElementById('starResumeLocateBtn').addEventListener('click', locateLastStarInList);
  document.getElementById('toggleBatchBtn').addEventListener('click', () => {
    batchMode = !batchMode;
    selectedStars.clear();
    renderList();
  });
  document.getElementById('batchDoneBtn').addEventListener('click', () => {
    batchMode = false;
    selectedStars.clear();
    renderList();
  });
  document.getElementById('batchSelectAllBtn').addEventListener('click', () => {
    if (selectedStars.size === activeDeck.length && activeDeck.length > 0) {
      selectedStars.clear();
    } else {
      activeDeck.forEach(e => selectedStars.add(DICT[e.item[0]][0]));
    }
    renderList();
  });
  document.getElementById('batchUnstarBtn').addEventListener('click', () => {
    const words = [...selectedStars];
    if (words.length === 0) return;
    syncStarOrder();
    const prevOrder = state.starOrder.slice();
    const cursorKey = getCursorKey();
    const prevCursor = state.cursors[cursorKey];
    const snapshot = words.map(w => ({ w, prevStar: !!state.star[w] }));
    const removedSet = new Set(words);
    if (prevCursor && removedSet.has(prevCursor)) {
      const oldList = activeDeck.map(e => DICT[e.item[0]][0]);
      const oldIdx = oldList.indexOf(prevCursor);
      const remaining = oldList.filter(w => !removedSet.has(w));
      if (remaining.length > 0 && oldIdx >= 0) {
        state.cursors[cursorKey] = remaining[Math.min(oldIdx, remaining.length - 1)];
      } else {
        delete state.cursors[cursorKey];
      }
    }
    for (const w of words) {
      delete state.star[w];
      removeFromStarOrder(w);
    }
    selectedStars.clear();
    persist();
    buildGroupSelect();
    rebuildDeck(false);
    if (activeDeck.length === 0) batchMode = false;
    render();
    showToast('已将 ' + words.length + ' ' + UNIT + '移出生词本', () => {
      for (const item of snapshot) {
        if (item.prevStar) state.star[item.w] = 1;
      }
      state.starOrder = prevOrder;
      if (prevCursor) state.cursors[cursorKey] = prevCursor;
      else delete state.cursors[cursorKey];
      persist();
      buildGroupSelect();
      rebuildDeck(false);
      render();
    });
  });

  // Move-to-position modal controls
  const movePosModalEl = document.getElementById('movePosModal');
  document.getElementById('movePosCancelBtn').addEventListener('click', closeMovePosModal);
  movePosModalEl.addEventListener('click', (e) => { if (e.target === movePosModalEl) closeMovePosModal(); });
  document.getElementById('movePosConfirmBtn').addEventListener('click', () => {
    const val = parseInt(document.getElementById('movePosInput').value, 10);
    if (!val || val < 1) return;
    const w = movePosState.word;
    closeMovePosModal();
    moveStarWordToPosition(w, val);
  });
  document.getElementById('movePosInput').addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      document.getElementById('movePosConfirmBtn').click();
    }
  });
  document.getElementById('movePosTopBtn').addEventListener('click', () => {
    const w = movePosState.word;
    closeMovePosModal();
    moveStarWordToPosition(w, 1);
  });
  document.getElementById('movePosBottomBtn').addEventListener('click', () => {
    const w = movePosState.word;
    syncStarOrder();
    const n = state.starOrder.length;
    closeMovePosModal();
    moveStarWordToPosition(w, n);
  });

  document.getElementById('batchPinTopBtn').addEventListener('click', () => {
    const chosen = [...selectedStars];
    if (chosen.length === 0) return;
    syncStarOrder();
    const chosenSet = new Set(chosen);
    const prevOrder = state.starOrder.slice();
    const orderedChosen = state.starOrder.filter(w => chosenSet.has(w));
    const rest = state.starOrder.filter(w => !chosenSet.has(w));
    state.starOrder = [...orderedChosen, ...rest];
    selectedStars.clear();
    starOrderDirty = true;
    persist();
    rebuildDeck(false);
    renderList();
    showToast('已将 ' + orderedChosen.length + ' ' + UNIT + '生词置顶', () => {
      state.starOrder = prevOrder;
      starOrderDirty = true;
      persist();
      rebuildDeck(false);
      renderList();
    });
  });

  // v4 adds book identity and resumable groups. Legacy progress remains importable.
  function buildBackupPayload() {
    if (hasPendingDetailDecision()) return persistPendingShadowOnHide(serializeBackup);
    return serializeBackup();
  }

  function serializeBackup() {
    syncStarOrder();
    return JSON.stringify({
      version: 4,
      book: CURRENT_BOOK_KEY,
      study45: APP_MODE === 'learn' ? state.study45 : undefined,
      learnBatch: state.learnBatch,
      speedBatch: state.speedBatch,
      reviewBatch: state.reviewBatch,
      starBatch: state.starBatch,
      mode: APP_MODE,
      exportedAt: new Date().toISOString(),
      ds: 'full',
      view: state.view,
      group: state.group,
      filter: state.filter,
      theme: state.theme,
      autoSpeak: state.autoSpeak,
      detailAutoSpeak: state.autoSpeak,
      alwaysShow: state.alwaysShow,
      fastNext: state.fastNext,
      shuffle: state.shuffle,
      accent: '2',
      known: state.known,
      star: state.star,
      starOrder: state.starOrder,
      cursors: state.cursors,
      srs: state.srs,
      checkins: state.checkins,
      dailyTarget: state.dailyTarget,
      dailyLearned: state.dailyLearned
    });
  }

  const backup = VocabBackup.create({
    state, flow, WORD_TO_ENTRY, DICT_CANONICAL, getTodayStr, ensureDailyBucket,
    pendingReview, scheduled, applyReviewResult, readSchedules
  });

  function applyImportedText(rawText) {
    const text = (rawText || '').trim();
    if (!text) {
      alert('请先粘贴进度迁移码或选择备份文件！');
      return;
    }
    if (text.startsWith('{')) {
      try {
        const obj = JSON.parse(text);
        if (!obj || typeof obj !== 'object') throw new Error('格式无效');
        if (obj.book && obj.book !== CURRENT_BOOK_KEY) {
          const source = PLAN_BOOKS.find(b => b.id === obj.book);
          alert('备份与当前词书不匹配，请切换到' + (source ? '「' + source.title + '」' : '原词书') + '再导入。');
          return;
        }
        const fields = ['known','star','srs','checkins','cursors','dailyLearned'];
        const maps = fields.filter(key => Object.hasOwn(obj, key) && obj[key] != null);
        if (!maps.length || maps.some(key => typeof obj[key] !== 'object' || Array.isArray(obj[key]))) {
          alert('没有识别到有效的进度记录，请选择导出的 JSON 备份。');
          return;
        }
        const keys = [obj.known, obj.star, obj.srs].flatMap(map => Object.keys(map || {}));
        if (keys.length && !keys.some(backup.canonicalWord)) {
          alert('备份中没有当前词书的词，请检查选择的词书。');
          return;
        }
        // Validate the full schedule before touching live progress or undo history.
        try {
          if (obj.srs) obj.srs = backup.validateSchedules(obj.srs);
        } catch (error) {
          alert('无法导入备份：' + error.message + '。原有进度已保留。');
          return;
        }
        const otherMode = obj.mode && obj.mode !== APP_MODE;
        if (otherMode) {
          const source = obj.mode === 'speed' ? '速刷模式' : '学习模式';
          if (!confirm('这份备份来自' + source + '，当前为' + MODE_LABEL +
              '。要合并到当前模式吗？\n已斩、生词、复习计划和待重练词将合并。未完成的新学轮次与原题型无法跨模式续接。\n如需原样续学，请取消并切回' + source + '导入。')) return;
        }
        flushPendingDetailDecision(true);
        clearCardHistory();
        const {addedKnown, addedStar} = backup.merge(obj);
        syncStarOrder();
        if (obj.checkins) syncSharedCheckins(state.checkins);
        persist();
        buildGroupSelect();
        rebuildDeck(false);
        ensureActiveMicroBatch();
        render();
        document.getElementById('importCodeInput').value = '';
        modal.classList.remove('open');
        showToast('已恢复进度：新增已斩 ' + addedKnown + ' ' + UNIT + '，生词 ' + addedStar + ' ' + UNIT);
        return;
      } catch (err) {
        alert('JSON 进度格式解析失败，请确认粘贴完整：\n' + err.message);
        return;
      }
    }

    const lines = text.split(/[\r\n,;]+/).map(s => s.trim()).filter(Boolean);
    const seen = new Set();
    let imported = 0, unrecognized = 0;
    for (const line of lines) {
      const word = textHead(line);
      if (word) seen.add(word);
      else unrecognized++;
    }
    if (!seen.size) {
      alert('未识别到有效的词库' + ITEM_NAME + '，请检查粘贴内容是否为 JSON 迁移码或每行一个英文' + ITEM_NAME + '。');
      return;
    }
    flushPendingDetailDecision(true);
    clearCardHistory();
    for (const word of seen) {
      if (state.star[word]) continue;
      state.star[word] = 1;
      state.starOrder.push(word);
      imported++;
    }
    syncStarOrder();
    persist();
    buildGroupSelect();
    rebuildDeck(false);
    render();
    document.getElementById('importCodeInput').value = '';
    modal.classList.remove('open');
    showToast('已导入 ' + imported + ' ' + UNIT + '到「生词本」' +
      (lines.length - unrecognized > imported ? '（已去重，仅计新增）' : '') +
      (unrecognized ? '，未识别 ' + unrecognized + ' 项' : ''));
  }

  document.getElementById('exportFullBtn').addEventListener('click', () => {
    const payload = buildBackupPayload();
    const kCnt = Object.keys(JSON.parse(payload).known).length;
    const sCnt = Object.keys(state.star).length;
    const blob = new Blob([payload], { type: 'application/json;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = BOOK_TITLE + '进度备份_' + MODE_LABEL + '_已斩' + kCnt + '_生词' + sCnt + '.json';
    a.click();
    showToast('已导出完整进度备份 (.json)');
  });
  document.getElementById('copyCodeBtn').addEventListener('click', async () => {
    const payload = buildBackupPayload();
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(payload);
        showToast('已复制进度迁移码');
        return;
      }
    } catch {}
    const ta = document.getElementById('importCodeInput');
    ta.value = payload;
    ta.focus();
    ta.select();
    try { if (!document.execCommand('copy')) throw Error(); showToast('已复制进度迁移码'); }
    catch { alert('已将迁移码填入下方输入框，请手动全选复制！'); }
  });
  document.getElementById('importCodeBtn').addEventListener('click', () => {
    applyImportedText(document.getElementById('importCodeInput').value);
  });
  document.getElementById('importFileBtn').addEventListener('click', () => {
    document.getElementById('importFileInput').click();
  });
  document.getElementById('importFileInput').addEventListener('change', (e) => {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => applyImportedText(String(reader.result || ''));
    reader.readAsText(file, 'utf-8');
    e.target.value = '';
  });

  document.getElementById('applyBulkKnownBtn').addEventListener('click', () => {
    const n = parseInt(document.getElementById('bulkKnownCount').value, 10);
    const list = DATA[state.ds];
    if (!n || n < 1) {
      alert('请输入要补录的数量（例如 100 表示前 100 ' + UNIT + '）');
      return;
    }
    const count = Math.min(n, list.length);
    const skipStar = document.getElementById('bulkSkipStarChk').checked;
    if (!confirm('确定将「' + MODE_LABEL + ' · ' + BOOK_TITLE + '」' + '考频前 ' + count + ' ' + UNIT + '批量设为「已斩」吗？' + (skipStar ? '\n（已在生词本里的会自动跳过）' : ''))) {
      return;
    }
    // Only the bulk additions belong to its undo snapshot.
    const committed = flushPendingDetailDecision(true);
    let marked = 0, skipped = 0;
    const snapshot = [];
    for (let i = 0; i < count; i++) {
      const w = DICT[list[i][0]][0];
      if (skipStar && state.star[w]) { skipped++; continue; }
      if (!state.known[w]) {
        snapshot.push({ w, prevKnown: !!state.known[w] });
        state.known[w] = 1;
        marked++;
      }
    }
    if (marked === 0) {
      if (committed) render();
      modal.classList.remove('open');
      showToast('没有需要补录的' + ITEM_NAME + '，已保留当前进度');
      return;
    }
    clearCardHistory();
    const before = JSON.parse(JSON.stringify({
      learnBatch:state.learnBatch, speedBatch:state.speedBatch, study45:state.study45
    }));
    // Existing group validation skips newly known items without losing other answers.
    persist();
    buildGroupSelect();
    rebuildDeck(false);
    ensureActiveMicroBatch();
    render();
    modal.classList.remove('open');
    const bulkRevision = activeRevision;
    showToast('已补录 ' + marked + ' ' + UNIT + '为已斩' + (skipped ? '（跳过生词 ' + skipped + ' ' + UNIT + '）' : ''), () => {
      if (activeRevision !== bulkRevision) {
        showToast('进度已更新，已取消撤销');
        return;
      }
      clearCardHistory();
      for (const item of snapshot) {
        if (item.prevKnown) state.known[item.w] = 1; else delete state.known[item.w];
      }
      state.learnBatch = before.learnBatch;
      state.speedBatch = before.speedBatch;
      state.study45 = before.study45;
      persist();
      buildGroupSelect();
      rebuildDeck(false);
      ensureActiveMicroBatch();
      render();
    });
  });

  // Copy current mode progress (known + SRS + today's learned bucket) to the other mode with confirmation & undo
  const copyModeButton = document.getElementById('copyToOtherModeBtn');
  copyModeButton.addEventListener('click', async () => {
    if (copyModeButton.disabled) return;
    copyModeButton.disabled = true;
    try { await copyToOtherMode(); }
    catch (err) { alert('未能复制进度，原进度已保留。请先导出备份。'); }
    finally { copyModeButton.disabled = false; }
  });

  async function copyToOtherMode() {
    const otherMode = APP_MODE === 'learn' ? 'speed' : 'learn';
    const otherLabel = otherMode === 'learn' ? '学习模式' : '速刷模式';
    // A quota failure can leave a newer, complete record only in IndexedDB.
    // Choose that same record for the confirmation counts and the undo snapshot.
    const mirrorRaw = await store.read(OTHER_MODE_KEY);
    if (store.unavailable.has(OTHER_MODE_KEY)) throw Error('无法读取目标模式备份');
    const localRaw = localStorage.getItem(OTHER_MODE_KEY);
    const local = localRaw === null ? null : JSON.parse(localRaw);
    const mirror = mirrorRaw === null ? null : JSON.parse(mirrorRaw);
    const useMirror = !!mirror && (!local || (mirror._ts || 0) > (local._ts || 0));
    const existingOtherObj = (useMirror ? mirror : local) || readJsonStorage(LEGACY_KEY) || {};
    if (Number.isSafeInteger(existingOtherObj._ts)) lastPersistTs = Math.max(lastPersistTs, existingOtherObj._ts);
    const source = hasPendingDetailDecision() ? JSON.parse(buildBackupPayload()) : state;

    let srcKnownCnt = 0;
    let dstKnownCnt = 0;
    for (const [wid] of DATA.full) {
      const w = DICT[wid][0];
      if (source.known[w]) srcKnownCnt++;
      if (existingOtherObj.known && existingOtherObj.known[w]) dstKnownCnt++;
    }
    const srcSrsCnt = Object.keys(source.srs || {}).filter(w => WORD_TO_ENTRY.has(w) && source.srs[w]).length;
    const dstSrsCnt = Object.keys((existingOtherObj && existingOtherObj.srs) || {}).filter(w => WORD_TO_ENTRY.has(w) && existingOtherObj.srs[w]).length;

    const msg =
      '确定将「' + BOOK_TITLE + ' · ' + MODE_LABEL + '」的进度完整覆盖到「' + otherLabel + '」吗？\n\n' +
      '• 当前（' + MODE_LABEL + '）：已斩 ' + srcKnownCnt + ' ' + UNIT + '，复习曲线 ' + srcSrsCnt + ' ' + UNIT + '\n' +
      '• 目标（' + otherLabel + '原有）：已斩 ' + dstKnownCnt + ' ' + UNIT + '，复习曲线 ' + dstSrsCnt + ' ' + UNIT + '\n\n' +
      '将覆盖已斩、复习计划和今日已学，保留来源中的待重练复习词。目标原有小组会重置，新学轮次不跨模式续接。生词本和签到仍共用。覆盖后可在底部撤销。';
    if (!confirm(msg)) return;
    if (localStorage.getItem(OTHER_MODE_KEY) !== localRaw || revisionOf(readJsonStorage(STORE_KEY)) !== modeRevision) {
      showToast('进度已变化，请核对后重新复制');
      return;
    }

    syncStarOrder();
    const nextCursors = {};
    if (state.cursors && state.cursors[STAR_CURSOR_KEY]) {
      nextCursors[STAR_CURSOR_KEY] = state.cursors[STAR_CURSOR_KEY];
    }
    const nextOtherObj = Object.assign({}, existingOtherObj, {
      _v: 3,
      _ts: nextPersistTs(),
      _revision: writerId + '-' + (++writeNumber),
      mode: otherMode,
      ds: 'full',
      view: existingOtherObj.view || 'card',
      group: 'all',
      filter: existingOtherObj.filter === 'star' ? 'star' : 'todo',
      theme: state.theme,
      autoSpeak: existingOtherObj.autoSpeak !== undefined ? !!existingOtherObj.autoSpeak : state.autoSpeak,
      detailAutoSpeak: existingOtherObj.detailAutoSpeak !== undefined ? !!existingOtherObj.detailAutoSpeak : state.autoSpeak,
      alwaysShow: existingOtherObj.alwaysShow !== undefined ? !!existingOtherObj.alwaysShow : state.alwaysShow,
      fastNext: false,
      shuffle: false,
      accent: '2',
      known: Object.assign({}, source.known),
      star: Object.assign({}, state.star),
      starOrder: (state.starOrder || []).slice(),
      cursors: nextCursors,
      srs: JSON.parse(JSON.stringify(source.srs || {})),
      checkins: Object.assign({}, state.checkins || {}),
      study45: null,
      learnBatch: null,
      speedBatch: null,
      reviewBatch: null,
      dailyTarget: state.dailyTarget,
      dailyLearned: JSON.parse(JSON.stringify(source === state ? ensureDailyBucket() : source.dailyLearned))
    });

    // Translate retries into the detached destination, leaving the source intact.
    backup.copyReviewQueue(source, nextOtherObj);
    try {
      const nextOtherRaw = JSON.stringify(nextOtherObj);
      await store.replace(OTHER_MODE_KEY, nextOtherRaw, useMirror ? mirror : local);
    } catch (err) {
      alert('复制进度失败：' + (err && err.message ? err.message : err));
      return;
    }

    modal.classList.remove('open');
    showToast('已将进度复制到「' + otherLabel + '」（已斩 ' + srcKnownCnt + ' ' + UNIT + '）', async () => {
      try {
        const latestMirror = JSON.parse((await store.read(OTHER_MODE_KEY)) || 'null');
        if (revisionOf(readJsonStorage(OTHER_MODE_KEY)) !== nextOtherObj._revision ||
            (latestMirror && latestMirror._ts > nextOtherObj._ts)) {
          showToast('目标模式已有新进度，已取消撤销');
          return;
        }
        // Undo is a new revision so an older mirror cannot resurrect the copy.
        const restored = {...existingOtherObj, _ts:nextPersistTs(), _revision:writerId + '-' + (++writeNumber)};
        const raw = JSON.stringify(restored);
        try {
          await store.replace(OTHER_MODE_KEY, raw, nextOtherObj);
        } catch (error) {
          if (revisionOf(readJsonStorage(OTHER_MODE_KEY)) !== nextOtherObj._revision) throw error;
          const result = await store.compareAndWrite(OTHER_MODE_KEY, raw, nextOtherObj, true);
          if (!result.saved) throw error;
          store.channel?.postMessage(OTHER_MODE_KEY);
          showToast('已撤销，原有进度已恢复至备用存储，请导出备份');
          return;
        }
        showToast('已撤销：已恢复「' + otherLabel + '」原有进度');
      } catch { alert('撤销未完成，请保留当前页面并检查存储空间。'); }
    });
  }

  // Reset ONLY affects current mode & current book!
  document.getElementById('resetBtn').addEventListener('click', () => {
    if (confirm('确定要清空「' + MODE_LABEL + ' · ' + BOOK_TITLE + '」的已斩与复习计划，以及本词书共用的生词本记录吗？\n（生词本在学习/速刷模式间共用，会同步清空；不影响另一模式的已斩/复习、其他词书及全局签到记录）')) {
      state.known = {};
      state.star = {};
      flow?.reset();
      state.study45 = null;
      state.starOrder = [];
      state.cursors = {};
      state.srs = {};
      state.dailyLearned = { date: getTodayStr(), words: {}, extra: 0 };
      state.learnBatch = null;
      state.speedBatch = null;
      state.reviewBatch = null;
      state.starBatch = null;
      historyStack = [];
      learnHistoryStack = [];
      singleBatchHistoryStack = [];
      reviewHistoryStack = [];
      reviewQueue = [];
      reviewSessionFailed = {};
      reviewSessionFuzzy = {};
      speedSessionFailed = {};
      speedSessionFuzzy = {};
      batchMode = false;
      starOrderDirty = false;
      selectedStars.clear();
      persist();
      buildGroupSelect();
      rebuildDeck(false);
      ensureActiveMicroBatch();
      render();
      modal.classList.remove('open');
      showToast('已清空「' + MODE_LABEL + ' · ' + BOOK_TITLE + '」记录');
    }
  });

  // Keyboard shortcuts
  window.addEventListener('keydown', e => {
    if (e.defaultPrevented || e.isComposing || e.metaKey || e.ctrlKey || e.altKey) return;
    if (planTargetModalEl.classList.contains('open')) {
      if (e.key === 'Escape') { e.preventDefault(); closePlanTargetModal(); }
      return;
    }
    if (avatarModalEl.classList.contains('open')) {
      if (e.key === 'Escape') { e.preventDefault(); closeAvatarModal(); }
      return;
    }
    if (modal.classList.contains('open')) {
      if (e.key === 'Escape') { e.preventDefault(); modal.classList.remove('open'); }
      return;
    }
    if (bookModalEl.classList.contains('open')) {
      if (e.key === 'Escape') { e.preventDefault(); closeBookModal(); }
      return;
    }
    if (movePosState.open) {
      if (e.key === 'Escape') { e.preventDefault(); closeMovePosModal(); }
      return;
    }
    if (spellState.open) {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === 'Escape') { e.preventDefault(); closeSpellMode(); return; }
      if (e.key === 'Enter' && !e.target.closest('button')) { e.preventDefault(); if (!e.repeat) spellSubmit(); return; }
      if (e.key === 'Backspace') { e.preventDefault(); spellBackspace(); return; }
      if (e.key === 'Tab') return;
      if (e.target.closest('button') && (e.key === ' ' || e.key === 'Enter')) return;
      if (e.key === ' ') { e.preventDefault(); return; }
      if (/^[a-zA-Z]$/.test(e.key)) { e.preventDefault(); spellTypeChar(e.key); return; }
      return;
    }
    if (searchState.open) {
      if (e.key === 'Escape') {
        e.preventDefault();
        if (searchState.mode === 'detail') backToSearchList();
        else closeBookSearch();
      }
      return;
    }
    if (e.key === '/' && !e.metaKey && !e.ctrlKey && !e.altKey && e.target.tagName !== 'INPUT' && e.target.tagName !== 'TEXTAREA') {
      e.preventDefault();
      openBookSearch();
      return;
    }
    if (currentScreen !== 'study' || state.view !== 'card' || e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;
    const entry = getCurrentCardEntry();
    if (e.code === 'Space' && e.target.closest('button:focus-visible,[role=button]:focus-visible')) return;
    if (['ArrowLeft','ArrowRight','ArrowDown','Space'].includes(e.code)) e.preventDefault();
    if (e.repeat) return;
    if ((e.key === 'f' || e.key === 'F') && state.phase === 'detail' && entry) {
      e.preventDefault();
      openSpellMode();
      return;
    }
    if (flow?.active()) return flow.key(e);
    if (!entry) return;
    const isStage2 = isLearnTwoStageActive() && state.learnBatch && state.learnBatch.stage === 2;
    if (isStage2) {
      if (e.code === 'ArrowRight') {
        if (state.phase === 'recall') onStage2Yes();
        else if (state.detailIntent === 's2_yes') commitLearnStage2(true);
        else commitLearnStage2(false);
      } else if (e.code === 'ArrowLeft') {
        if (state.phase === 'recall') onStage2No();
        else if (state.detailIntent === 's2_yes') onStage2Regret();
      } else if (e.code === 'Space' && state.phase === 'detail') {
        e.preventDefault();
        commitLearnStage2(state.detailIntent === 's2_yes');
      }
      return;
    }
    if (e.code === 'Space') {
      e.preventDefault();
      if (state.phase === 'recall') {
        state.phase = 'detail';
        state.detailIntent = 'peek';
        renderCard();
        speakCurrentCardIfAuto(false);
      } else if (state.detailIntent === 'easy') {
        commitCurrentDecision('easy');
      } else if (state.detailIntent === 'fuzzy') {
        commitCurrentDecision('fuzzy');
      } else if (state.detailIntent === 'hard') {
        commitCurrentDecision('hard');
      } else {
        state.phase = 'recall';
        state.detailIntent = null;
        renderCard();
      }
    } else if (e.code === 'ArrowRight' || e.key === '3') {
      if (state.phase === 'recall') onChooseEasy();
      else if (state.detailIntent === 'hard') commitCurrentDecision('hard');
      else if (state.detailIntent === 'fuzzy') commitCurrentDecision('fuzzy');
      else commitCurrentDecision('easy');
    } else if (e.code === 'ArrowDown' || e.key === '2') {
      if (state.phase === 'recall') onChooseFuzzy();
      else if (state.detailIntent === 'fuzzy' || state.detailIntent === 'peek') commitCurrentDecision('fuzzy');
    } else if (e.code === 'ArrowLeft' || e.key === '1') {
      if (state.phase === 'recall') onChooseHard();
      else if (state.detailIntent === 'easy' || state.detailIntent === 'fuzzy') onRegretToHard();
      else commitCurrentDecision('hard');
    } else if (e.key === 'r' || e.key === 'R') {
      speakWord(DICT[entry.item[0]][0]);
    }
  });

  let dateTimer;
  let displayedDay = getTodayStr();
  function watchDate() {
    clearTimeout(dateTimer);
    if (document.hidden) return;
    const day = getTodayStr();
    if (day !== displayedDay) {
      displayedDay = day;
      // The new day has its own review batch, goal and undo history.
      // Keep unfinished new words. A pending speed card must stay on its
      // original word, never apply yesterday's grade to today's queue head.
      const pending = hasPendingDetailDecision();
      const pendingWord = pending ? DICT[getCurrentCardEntry().item[0]][0] : null;
      const intent = state.detailIntent;
      const snapshot = pendingSnapshot;
      clearCardHistory();
      ensureDailyBucket();
      state.reviewBatch = null;
      if (currentScreen === 'study') {
        rebuildDeck(true);
        if (isReviewActive()) ensureReviewBatch();
        else ensureActiveMicroBatch();
        const entry = getCurrentCardEntry();
        if (pending && entry && DICT[entry.item[0]][0] === pendingWord) {
          state.phase = 'detail';
          state.detailIntent = intent;
          pendingSnapshot = snapshot;
        }
        render();
      }
      pickNextCoverTheme();
      applyCoverThemeToDom();
      if (bookModalEl.classList.contains('open')) renderBookModal();
      if (modal.classList.contains('open')) renderSettingsStats();
    }
    const midnight = new Date();
    midnight.setHours(24, 0, 0, 0);
    dateTimer = setTimeout(watchDate, Math.max(100, midnight.getTime() - Date.now() + 50));
  }
  function applySharedStars(shared) {
    if (!shared?.star || (shared.updatedAt || 0) < localStarInitTs) return;
    const practising = isStarBatchActive();
    const pending = practising && hasPendingDetailDecision();
    const oldHead = pending ? state.starBatch?.queue?.[0] : null;
    // Settle against the original queue before replacing it. During the merge
    // do not publish the old set of stars back to the other page.
    if (pending) {
      previewingBackup = true;
      try { flushPendingDetailDecision(true); }
      finally { previewingBackup = false; }
    }
    const advanced = state.starBatch;
    if (!reloadSharedStarFromStorage(shared)) return;
    updateCountsOnly();
    if (currentScreen === 'cover') renderCover();
    else if (currentScreen === 'study' && state.filter === 'star') {
      if (pending && oldHead && state.starBatch?.queue?.[0] === oldHead) {
        state.starBatch = advanced;
      }
      singleBatchHistoryStack = [];
      rebuildDeck(true);
      if (practising) {
        const batch = ensureStarBatch();
        if (batch?.queue?.length) state.cursors[STAR_CURSOR_KEY] = batch.queue[0];
        if (pending) persist();
      }
      render();
    }
    if (searchState.currentEntry) updateSearchDetailStatusUI();
    if (currentScreen === 'study' && state.phase === 'detail') {
      const entry = getCurrentCardEntry();
      if (entry) updateDetailStarUI(DICT[entry.item[0]][0]);
    }
  }
  function refreshOnForeground() {
    syncModeProgress();
    watchDate();
    receiveFallback(STORE_KEY);
    receiveFallback(STAR_SHARED_KEY);
    const shared = readJsonStorage(STAR_SHARED_KEY);
    if (shared?.updatedAt > localStarInitTs) applySharedStars(shared);
    if (pendingShadowPersisted) {
      pendingShadowPersisted = false;
      persist();
    }
    applyTheme();
    renderAvatarUI();
    ensureDailyBucket();
    state.checkins = loadSharedCheckins(state.checkins);
    if (bookModalEl.classList.contains('open')) renderBookModal();
    if (currentScreen === 'cover') renderCover();
    if (typeof checkSwUpdate === 'function') checkSwUpdate(true);
  }
  window.addEventListener('pageshow', (e) => {
    refreshOnForeground();
    if (currentScreen !== 'cover' && e.persisted) speakCurrentCardIfAuto(true);
  });
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') refreshOnForeground();
  });
  window.addEventListener('storage', (e) => {
    if (e.key === STORE_KEY) syncModeProgress();
    if (e.key === HOME_THEME_KEY || e.key === STORE_KEY) { applyTheme(); syncThemePillUI(); }
    if (e.key === AVATAR_KEY) renderAvatarUI();
    if (e.key === STAR_SHARED_KEY) applySharedStars(readJsonStorage(STAR_SHARED_KEY));
    if (e.key === preferencesKey) {
      const prefs = readJsonStorage(preferencesKey);
      if (prefs) {
        state.autoSpeak = !!prefs.autoSpeak;
        if (!state.autoSpeak) stopAudio();
        state.alwaysShow = !!prefs.alwaysShow;
        document.getElementById('autoSpeakChk').checked = state.autoSpeak;
        document.getElementById('alwaysShowChk').checked = state.alwaysShow;
      }
    }
    if (e.key === CHECKIN_SHARED_KEY) {
      state.checkins = loadSharedCheckins(state.checkins);
      if (modal.classList.contains('open')) renderSettingsStats();
      if (currentScreen === 'cover') renderCover();
    }
    if (e.key === PLAN_TARGET_KEY) {
      const n = parseInt(e.newValue, 10);
      if (n === 0 || (n >= 10 && n <= 200 && n % 10 === 0)) {
        state.dailyTarget = n;
        if (bookModalEl.classList.contains('open')) renderBookModal();
        if (currentScreen === 'cover') renderCover();
      }
    }
  });

  // Init: start on Cover Hub!
  window.VocabUI?.bind(() => { applyTheme(); syncThemePillUI(); }, {
    listen: (word, control) => speakWord(word, { control }),
    shuffle: () => {
      currentCoverTheme = VocabUI.pickCover(getTodayStr(), true);
      renderCover();
    }
  });
  applyTheme();
  renderAvatarUI();
  buildGroupSelect();
  rebuildDeck(false);
  showCover();
  watchDate();
  if (modeBoot.mirroredOnly) reportStorageIssue(STORE_KEY, true);
  if (starBoot.mirroredOnly) reportStorageIssue(STAR_SHARED_KEY, true);
  if (store.unavailable.size) showToast('备用存储暂时无法读取，请保留本机记录并导出备份');
  else if (modeBoot.restored || starBoot.restored) showToast('已恢复上次保存的进度');
  try {
    const sp = new URLSearchParams(location.search);
    if (sp.get('plan') === '1') {
      openBookModal();
      sp.delete('plan');
      const qs = sp.toString();
      history.replaceState(null, '', location.pathname + (qs ? '?' + qs : ''));
    }
  } catch {}
  syncThemePillUI();

  // Service Worker registration + safe one-tap update banner
  const settingsSwEl = document.getElementById('settingsSwStatus');
  const swUpdateBannerEl = document.getElementById('swUpdateBanner');
  const swUpdateApplyBtn = document.getElementById('swUpdateApplyBtn');
  const swUpdateCloseBtn = document.getElementById('swUpdateCloseBtn');
  const checkUpdateBtn = document.getElementById('checkUpdateBtn');
  let swRegRef = null;
  let swUpdateReady = false;
  let swBannerDismissed = false;
  let lastSwCheckAt = 0;

  function showSwUpdateBanner(force) {
    swUpdateReady = true;
    if (swBannerDismissed && !force) return;
    if (swUpdateBannerEl) swUpdateBannerEl.classList.add('show');
    if (checkUpdateBtn) {
      checkUpdateBtn.textContent = '立即更新';
      checkUpdateBtn.classList.add('active');
    }
    if (settingsSwEl) settingsSwEl.textContent = '✨ 新版本已就绪，点击「立即更新」安全刷新';
  }

  let applyingUpdate = false;
  async function applySafeSwReload() {
    if (applyingUpdate) return;
    applyingUpdate = true;
    if (swUpdateApplyBtn) {
      swUpdateApplyBtn.disabled = true;
      swUpdateApplyBtn.textContent = '保存中…';
    }
    try {
      // Keep the rendered card and its handlers in sync even if the write fails.
      if (flushPendingDetailDecision(true)) render();
      if (persist() && await store.flush()) {
        location.reload();
        return;
      }
    } catch (error) { console.warn('进度保存未确认', error); }
    applyingUpdate = false;
    if (swUpdateApplyBtn) {
      swUpdateApplyBtn.disabled = false;
      swUpdateApplyBtn.textContent = '重试更新';
    }
    showToast('尚未确认进度已保存，已暂停更新。请先导出进度再重试。');
  }

  if (swUpdateApplyBtn) swUpdateApplyBtn.addEventListener('click', applySafeSwReload);
  if (swUpdateCloseBtn) {
    swUpdateCloseBtn.addEventListener('click', () => {
      swBannerDismissed = true;
      if (swUpdateBannerEl) swUpdateBannerEl.classList.remove('show');
    });
  }

  function checkSwUpdate(silent) {
    if (!swRegRef) {
      if (!silent) showToast('当前环境不支持离线更新检测');
      return;
    }
    if (swUpdateReady) {
      if (!silent) applySafeSwReload();
      else showSwUpdateBanner(false);
      return;
    }
    const now = Date.now();
    if (silent && now - lastSwCheckAt < 60000) return;
    lastSwCheckAt = now;
    if (!silent && checkUpdateBtn) checkUpdateBtn.textContent = '检查中…';
    swRegRef.update().then(() => {
      if (!silent) {
        setTimeout(() => {
          if (checkUpdateBtn && !swUpdateReady) checkUpdateBtn.textContent = '检查更新';
          if (swUpdateReady) {
            showSwUpdateBanner(true);
          } else if (swRegRef.installing || swRegRef.waiting) {
            showToast('正在下载新版本，稍后自动提示更新…');
          } else {
            showToast('当前已是最新版本 ✓');
          }
        }, 700);
      }
    }).catch(() => {
      if (!silent) {
        if (checkUpdateBtn) checkUpdateBtn.textContent = '检查更新';
        showToast('检查更新失败，请确认网络畅通');
      }
    });
  }

  if (checkUpdateBtn) {
    checkUpdateBtn.addEventListener('click', () => checkSwUpdate(false));
  }

  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1')) {
    const hadSwController = !!navigator.serviceWorker.controller;
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (hadSwController) showSwUpdateBanner(false);
    });
    navigator.serviceWorker.register('./sw.js', { updateViaCache: 'none' }).then((reg) => {
      swRegRef = reg;
      if (reg.waiting && hadSwController) showSwUpdateBanner(false);
      reg.addEventListener('updatefound', () => {
        const nw = reg.installing;
        if (!nw) return;
        nw.addEventListener('statechange', () => {
          if (nw.state === 'activated') {
            if (hadSwController) {
              showSwUpdateBanner(false);
            } else if (settingsSwEl) {
              settingsSwEl.textContent = '已缓存的词书可离线使用';
            }
          }
        });
      });
      if (settingsSwEl && hadSwController && !swUpdateReady) {
        settingsSwEl.textContent = '已缓存的词书可离线使用';
      }
      // Check for newer version shortly after open
      setTimeout(() => checkSwUpdate(true), 2500);
    }).catch(() => {
      if (settingsSwEl) settingsSwEl.textContent = '全屏秒开，支持添加到手机桌面';
    });
  } else if (settingsSwEl) {
    settingsSwEl.textContent = '本地预览，安装功能需使用 HTTPS 或本机服务';
    if (location.protocol === 'file:') settingsSwEl.closest('.setting-row').hidden = true;
  }
});
