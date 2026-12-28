// v4 备份兼容层。页面负责确认、提交待判定卡片和保存，合并规则不操作界面或存储。
'use strict';
window.VocabBackup = { create({state, flow, WORD_TO_ENTRY, DICT_CANONICAL, getTodayStr,
  ensureDailyBucket, pendingReview, scheduled, applyReviewResult, readSchedules}) {
  function canonicalWord(value) {
    if (typeof value !== 'string') return null;
    return WORD_TO_ENTRY.has(value) ? value : DICT_CANONICAL.get(value.toLowerCase());
  }

  // Each batch is a small snapshot. Ignore malformed groups without losing
  // the dictionary progress in the rest of an otherwise readable backup.
  function readBackupGroup(group, kind, staleReviews, target = state) {
    if (!group || !Array.isArray(group.words) || !group.words.length || group.words.length > (kind === 'review' ? WORD_TO_ENTRY.size : 10)) return null;
    if (kind === 'review' && group.date !== getTodayStr()) return null;
    if (kind === 'learn' && ![1, 2].includes(group.stage)) return null;
    const words = new Set(group.words);
    if (words.size !== group.words.length || group.words.some(w => !WORD_TO_ENTRY.has(w))) return null;
    const result = { words: group.words.slice(), round: Number.isInteger(group.round) && group.round > 0 ? group.round : 1 };
    const lists = kind === 'learn' ? ['passedStage1', 'passedStage2'] : ['passed'];
    for (const key of ['queue', 'retryQueue', ...lists]) {
      const values = group[key];
      if (!Array.isArray(values) || values.length > words.size || values.some(w => !words.has(w))) return null;
      result[key] = [...new Set(values)];
    }
    for (const key of ['firstHard', 'firstFuzzy']) {
      result[key] = {};
      for (const w of words) if (group[key] && group[key][w]) result[key][w] = 1;
    }
    if (kind === 'review') {
      result.date = group.date;
      for (const key of ['queue', 'retryQueue']) {
        result[key] = result[key].filter(w => pendingReview(result, w, result.date, target) && !staleReviews.has(w));
      }
    }
    if (kind === 'learn') result.stage = group.stage;
    if (kind === 'star') result.nextWord = canonicalWord(group.nextWord) || '';
    if (kind === 'learn' || kind === 'speed') result.group = 'all';
    return result.queue.length || result.retryQueue.length ? result : null;
  }

  function mergeBackupGroup(current, incoming, kind) {
    const restored = readBackupGroup(incoming, kind);
    if (!restored || !current) return restored || current;
    // Opening a deck creates a group before the first answer. It has no
    // progress to protect and must not block an actual saved checkpoint.
    const untouched = current.round === 1 && current.stage !== 2 &&
      current.words?.length === current.queue?.length &&
      !current.retryQueue?.length && !current.passed?.length &&
      !current.passedStage1?.length && !current.passedStage2?.length &&
      !Object.keys(current.firstHard || {}).length && !Object.keys(current.firstFuzzy || {}).length;
    return untouched ? restored : current;
  }

  function newerReview(local, incoming) {
    if (!local) return true;
    const previous = local.lastReview || '';
    const next = incoming.lastReview || '';
    if (previous !== next) return next > previous;
    // With legacy backups, an equal date alone cannot prove a newer answer.
    return Number(incoming.changedAt || 0) > Number(local.changedAt || 0);
  }

  function mergedSchedule(previous, incoming) {
    const merged = {...previous, ...incoming};
    // Ordinary v52 schedules omit the legacy exemption. A dated, active
    // schedule supersedes it, but a partial legacy patch does not.
    if (incoming.lastReview && incoming.nextReview && !incoming.mastered &&
        (incoming.mastered === false || incoming.interval > 0) &&
        !Object.hasOwn(incoming, 'markedFamiliar')) delete merged.markedFamiliar;
    return merged;
  }

  function validateSchedules(records) {
    const checked = readSchedules(records, true);
    for (const [key, incoming] of Object.entries(checked)) {
      const word = canonicalWord(key);
      if (!word) continue;
      const merged = mergedSchedule(state.srs[word], incoming);
      if (scheduled(merged) && (!merged.nextReview ||
          (merged.lastReview && merged.nextReview <= merged.lastReview))) {
        throw Error('「' + word + '」缺少有效的下次复习日期');
      }
    }
    return checked;
  }

  function importReviewQueue(obj, stale, target = state, mode = APP_MODE) {
    const today = getTodayStr();
    let incoming = readBackupGroup(obj.reviewBatch, 'review', stale, target);
    if (incoming && obj.mode && obj.mode !== mode) {
      // Only retries need the old queue. Untouched due words should use
      // the destination mode's ordinary question types and pacing.
      const retry = [...new Set([...incoming.queue, ...incoming.retryQueue])]
        .filter(w => incoming.firstHard[w] || incoming.firstFuzzy[w]);
      incoming = retry.length ? {...incoming, words:retry.slice(), queue:retry,
        retryQueue:[], passed:[]} : null;
    }
    const current = target.reviewBatch?.date === today ? target.reviewBatch : null;
    const batch = current || incoming || {
      date:today, words:[], queue:[], retryQueue:[], passed:[],
      round:1, firstHard:{}, firstFuzzy:{}
    };
    const pending = new Set([...batch.queue, ...batch.retryQueue]);
    function addRetry(word, grade) {
      if (!batch.words.includes(word)) batch.words.push(word);
      if (!pending.has(word)) {
        batch.queue.push(word);
        pending.add(word);
      }
      if (grade === 'hard') batch.firstHard[word] = 1;
      else batch.firstFuzzy[word] = 1;
    }
    if (incoming && current) {
      for (const word of [...incoming.queue, ...incoming.retryQueue]) {
        if (incoming.firstHard[word]) addRetry(word, 'hard');
        else if (incoming.firstFuzzy[word]) addRetry(word, 'fuzzy');
      }
    }
    if (mode === 'speed' && obj.mode === 'learn') {
      for (const [word, turns] of Object.entries(obj.study45?.review?.paths || {})) {
        const record = target.srs[word];
        if (stale.has(word) || !WORD_TO_ENTRY.has(word) || !scheduled(record) ||
            !record.nextReview || record.nextReview > today) continue;
        const grade = VocabStudy45.pendingGrade(word, turns);
        if (!grade || batch.firstHard[word] || batch.firstFuzzy[word]) continue;
        // Record the initial difficulty once. A clean retry must not extend
        // the interval as if the learner knew it on the first attempt.
        applyReviewResult(word, grade, {}, target);
        addRetry(word, grade);
      }
    }
    target.reviewBatch = pending.size ? batch : null;
  }

  function copyReviewQueue(source, destination) {
    importReviewQueue({mode:APP_MODE, reviewBatch:source.reviewBatch, study45:source.study45},
      new Set(), destination, destination.mode);
  }

  function mergeWords(target, source, excluded) {
    let added = 0;
    for (const [key, yes] of Object.entries(source || {})) {
      const word = canonicalWord(key);
      if (!yes || !word || target[word] || excluded?.has(word)) continue;
      target[word] = 1;
      added++;
    }
    return added;
  }

  function mergeSchedules(records) {
    const updated = new Set(), stale = new Set();
    for (const [key, record] of Object.entries(records || {})) {
      const word = canonicalWord(key);
      if (!word) continue;
      const previous = state.srs[word];
      if (newerReview(previous, record)) {
        state.srs[word] = mergedSchedule(previous, record);
        updated.add(word);
      } else if (previous.lastReview !== record.lastReview ||
                 previous.changedAt !== record.changedAt || previous.nextReview !== record.nextReview) {
        stale.add(word);
      }
    }
    // A newer schedule supersedes only that word, not unrelated retries.
    const group = state.reviewBatch;
    if (group && updated.size) {
      for (const key of ['words','queue','retryQueue','passed']) {
        group[key] = (group[key] || []).filter(word => !updated.has(word));
      }
      for (const word of updated) {
        delete group.firstHard?.[word];
        delete group.firstFuzzy?.[word];
      }
      if (!group.queue.length && !group.retryQueue.length) state.reviewBatch = null;
    }
    return {updated, stale};
  }

  function mergeDaily(obj) {
    for (const [day, yes] of Object.entries(obj.checkins || {})) {
      if (!yes || !/^\d{4}-\d{2}-\d{2}$/.test(day)) continue;
      const date = new Date(day + 'T00:00:00Z');
      if (Number.isFinite(date.getTime()) && date.toISOString().slice(0,10) === day) state.checkins[day] = 1;
    }
    const target = Number(obj.dailyTarget);
    if (obj.dailyTarget != null && target >= 0 && target <= 200 && target % 10 === 0) {
      state.dailyTarget = target;
    }
    const daily = obj.dailyLearned;
    if (daily?.date !== getTodayStr()) return;
    const bucket = ensureDailyBucket();
    mergeWords(bucket.words, daily.words);
    if (Number.isSafeInteger(daily.extra) && daily.extra > 0) {
      bucket.extra = Math.max(bucket.extra || 0, daily.extra);
    }
  }

  function merge(obj) {
    const {updated, stale} = mergeSchedules(obj.srs);
    // Do not resurrect an old pass over a more recent forgotten answer.
    const excluded = new Set(stale);
    const exported = typeof obj.exportedAt === 'string' ? Date.parse(obj.exportedAt) : NaN;
    if (Number.isFinite(exported)) {
      for (const key of Object.keys(obj.known || {})) {
        const word = canonicalWord(key);
        if (word && !updated.has(word) && state.srs[word]?.changedAt > exported) excluded.add(word);
      }
    }
    const addedKnown = mergeWords(state.known, obj.known, excluded);
    const addedStar = mergeWords(state.star, obj.star);
    if (Array.isArray(obj.starOrder)) {
      const order = obj.starOrder.map(canonicalWord).filter(word => word && state.star[word]);
      state.starOrder = [...new Set([...order, ...state.starOrder])];
    }
    for (const [key, value] of Object.entries(obj.cursors || {})) {
      const word = canonicalWord(value);
      if (word && key !== '__proto__') state.cursors[key] = word;
    }
    state.group = 'all';
    mergeDaily(obj);
    const sameBook = obj.book === CURRENT_BOOK_KEY;
    const sameMode = sameBook && obj.mode === APP_MODE;
    if (sameBook) importReviewQueue(obj, stale);
    if (sameMode) {
      const group = APP_MODE === 'learn' ? 'learnBatch' : 'speedBatch';
      state[group] = mergeBackupGroup(state[group], obj[group], APP_MODE);
      state.starBatch = mergeBackupGroup(state.starBatch, obj.starBatch, 'star');
    }
    flow?.merge(sameMode ? obj.study45 : null, stale, updated);
    return {addedKnown, addedStar};
  }

  return {canonicalWord, validateSchedules, merge, copyReviewQueue};
} };
