// 就背单词 v45 · 学习模式
(() => {
'use strict';
// 只负责本次学习的出题。跨天复习、词库顺序和界面由调用方维护。
// 三个保留量基于一组观察，不代表客户端公开参数。
const reserve = [0, 3, 4, 5];
const kind = ['choice', 'context', 'listen', 'recall'];
const actions = [
  ['correct', 'wrong', 'peek'],
  ['known', 'unknown', 'regret'],
  ['correct', 'wrong', 'peek'],
  ['known', 'unknown', 'regret']
];

function start(words, groupSize = 10) {
  if (!Array.isArray(words) || words.some(w => typeof w !== 'string' || !w.trim()) ||
      new Set(words).size !== words.length) throw Error('需要一份去重后的单词列表');
  if (!Number.isSafeInteger(groupSize) || groupSize < 1) throw Error('小结词数必须为正整数');
  return {q: [words.slice(), [], [], []], missed: [], done: [], count: 0, groupSize};
}

function current(state) {
  const q = state.q;
  // 先考达到阈值的高轮次。没有新词可补时依次清空余下的队列。
  let stage = [3, 2, 1, 0].find(k => q[k].length > reserve[k]);
  if (stage === undefined) stage = [1, 2, 3].find(k => q[k].length);
  if (stage === undefined) return null;
  return {word: q[stage][0], streak: stage, kind: kind[stage], number: state.count + 1};
}

// 看例句译文不提交答案。自评在核对后只提交一次，改判时传入 regret。
// 返回新状态，不改动旧状态，便于撤销、断点续学及避免重复记入今日进度。
function answer(state, question, action) {
  const expected = current(state);
  if (!expected || !question || ['word', 'number', 'streak', 'kind'].some(k => expected[k] !== question[k]))
    throw Error('题目已切换或已完成');
  const {word, streak} = expected;
  if (!actions[streak].includes(action)) throw Error('此操作不适用于当前题型');
  const ok = action === 'correct' || action === 'known';
  const q = state.q.map(row => row.slice());
  const missed = state.missed.slice();
  const done = state.done.slice();
  q[streak].shift();
  let completed = null;
  if (!ok) {
    if (!missed.includes(word)) missed.push(word);
    q[0].splice(2, 0, word);
  } else if (streak < 3) {
    q[streak + 1].push(word);
  } else {
    completed = {word, retryTomorrow: missed.includes(word)};
    done.push(completed);
  }
  const next = {...state, q, missed, done, count: expected.number};
  const group = completed && (done.length % state.groupSize === 0 || !current(next))
    ? done.slice(Math.floor((done.length - 1) / state.groupSize) * state.groupSize)
    : null;
  return {next, completed, group};
}

// 不背单词 5.11.14 单次实测的候选模型。只排本轮问题，不估算跨天间隔。
// check 看英文初评，retry 看英文重评，choice 英选中，recall 看中文想英文。
// 每项依次给出下一阶段和插队距离。done 表示本次练完，依然可能有下次复习。
const routes = {
  check:  { known: ['done'], fuzzy: ['choice','long'], forgot: ['retry','short'] },
  retry:  { known: ['choice','long'], fuzzy: ['choice','long'], forgot: ['retry','short'] },
  choice: { correct: ['recall','long'], wrong: ['choice','short'], peek: ['choice','short'] },
  recall: { known: ['done'], fuzzy: ['done'], forgot: ['recall','short'] }
};

function beginReview(words) {
  if (new Set(words).size !== words.length) throw Error('到期词重复');
  return {queue: words.map(word => ({word, stage:'check'})), seen: [], done: []};
}

// 给定队首题及操作，独立计算下题、题型、完成进度。改判从作答前快照重算。
function answerReview(state, answer, corrected = false, gaps = {short:10, long:15}) {
  if (!state.queue.length) throw Error('本次已经完成');
  const [card, ...queue] = state.queue;
  const {word, stage} = card;
  const choices = routes[stage];
  if (!choices || !Object.hasOwn(choices,answer)) throw Error('题型与回答不符');
  if (corrected && !['known','fuzzy'].includes(answer)) throw Error('该操作不支持改判');
  const [next, kind] = choices[corrected ? 'forgot' : answer];
  const seen = stage === 'check' ? [...state.seen, word] : state.seen;
  if (next === 'done') return {queue, seen, done: [...state.done, word]};
  const gap = gaps[kind];
  if (!Number.isInteger(gap) || gap < 0) throw Error('无效插入位置');
  queue.splice(Math.min(queue.length,gap), 0, {word,stage:next});
  return {queue, seen, done:state.done};
}

// 仅一次重启观察。所有词都做完首次自评，剩余词按首次出场的逆序出现。
// 用它来检验断点前后两段，不建议网站主动打乱已保存的队列。
function resumeObservedSession(state) {
  const unfinished = new Map(state.queue.map(card => [card.word, card]));
  const queue = [...state.seen].reverse().filter(w => unfinished.has(w)).map(w => unfinished.get(w));
  if (queue.length !== state.queue.length) throw Error('尚未初评完就重启的情形未验证');
  return {...state, queue};
}

// 「就背单词」候选排期 v1。一个词完成本轮后才结算，不触碰存储和网络。


const day = 86400000;
const clamp = (x, low, high) => Math.max(low, Math.min(high, x));
function count(n) {
  if (!Number.isSafeInteger(n) || n < 0) throw Error('计数必须是非负整数');
  return n;
}
// 输入设备本地学习日期。UTC 只用于日期之间的计算，避免夏令时造成误差。
function ordinal(date) {
  if (typeof date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(date)) throw Error('需要 YYYY-MM-DD');
  const t = Date.parse(date + 'T00:00:00Z');
  if (!Number.isFinite(t) || new Date(t).toISOString().slice(0,10) !== date) throw Error('日期无效');
  return t / day;
}
function dueDate(today, interval) {
  return new Date((ordinal(today) + interval) * day).toISOString().slice(0,10);
}

// 从当天同一单词的最终答题记录提取一次评分，复用当轮状态机验证每一步。
// 改判应标记在原题上。错误后再答对不会抹去第一次的表现。
function scoreReview(turns) {
  const word = turns?.[0]?.word;
  if (!Array.isArray(turns) || typeof word !== 'string' || !word.trim()) throw Error('缺少复习单词');
  let s = beginReview([word]), choiceMisses = 0, recallMisses = 0;
  for (const t of turns) {
    if (t.word !== word || !s.queue.length || t.stage !== s.queue[0].stage ||
        (t.corrected !== undefined && typeof t.corrected !== 'boolean')) throw Error('题序、改判或单词有误');
    s = answerReview(s, t.answer, t.corrected);
    if (t.stage === 'choice' && t.answer !== 'correct') choiceMisses++;
    if (t.stage === 'recall' && (t.corrected || t.answer === 'forgot')) recallMisses++;
  }
  if (!s.done.length) throw Error('本词还没有完成，不能结算');
  const grade = turns[0].corrected ? 'forgot' : turns[0].answer;
  const last = turns[turns.length-1];
  return {grade, choiceMisses, recallMisses, finalFuzzy:last.stage === 'recall' && last.answer === 'fuzzy'};
}

// 纯公式。interval 是上次排定的间隔，lateDays 是超过到期日的天数。
// knownStreak 只统计连续、跨日、第一下就认识的正式复习。
function estimate({interval, ease=2.2, knownStreak=0, lateDays=0},
                         {grade, choiceMisses=0, recallMisses=0, finalFuzzy=false}) {
  if (!count(interval) || !Number.isFinite(ease) || typeof finalFuzzy !== 'boolean') throw Error('间隔或评分无效');
  count(knownStreak); count(lateDays); count(choiceMisses); count(recallMisses);
  // 系数以百分之一为单位，保留 x.5 天的边界，最后只舍入一次。
  const e100 = clamp(Math.round(ease * 100), 130, 280);
  let raw, delta, streak = 0;
  if (grade === 'known') {
    if (choiceMisses || recallMisses || finalFuzzy) throw Error('初评认识时没有加练');
    raw = Math.round((100 + interval * e100 + 25 * Math.min(lateDays,interval)) / 100);
    delta = 10;
    streak = knownStreak + 1;
  } else if (grade === 'fuzzy') {
    // I × 3/4 × E/2.2，末题模糊再乘 2/3，每次误选或看答案再减半。
    const n = interval * e100 * (finalFuzzy ? 2 : 3);
    raw = clamp(Math.round(n / (880 * 2 ** choiceMisses)), Math.min(interval,2), interval);
    if (recallMisses) raw = Math.min(raw,2);
    delta = choiceMisses || recallMisses ? -25 : -15;
  } else if (grade === 'forgot') {
    raw = 1;
    delta = -25;
  } else throw Error('未知初评');
  const mastered = raw > 100 && streak >= 2;
  return {raw, interval:mastered ? raw : Math.min(raw,100), mastered,
          ease:clamp(e100 + delta,130,280) / 100, knownStreak:streak};
}

// 只在 learning-queue.mjs 返回 completed 后调用。速度数据可省略。
// relativeTimes 为首轮选义、末轮独立回忆用时各自除以本人同题型中位数。
// 两类各有至少 30 个有效样本才采用。失焦、暂停等场景直接省略。
function planFirst(completed, today, options={}) {
  const {word, retryTomorrow} = completed || {};
  if (typeof word !== 'string' || !word.trim() || typeof retryTomorrow !== 'boolean') throw Error('需要已完成的新词');
  const {allTomorrow=false, usedHint=false, relativeTimes, samples=0, now=Date.now()} = options;
  const valid = !usedHint && count(samples) >= 30 && Array.isArray(relativeTimes) &&
    relativeTimes.length === 2 && [...relativeTimes].every(r => Number.isFinite(r) && r > 0);
  const ratio = valid ? Math.round(Math.max(...relativeTimes) * 1000) : 900;
  const bonus = Math.round(25 * clamp(900 - ratio, 0, 300) / 300);
  const interval = retryTomorrow || allTomorrow ? 1 : 8 + bonus;
  return {interval, ease:retryTomorrow ? 2 : 2.2, reps:retryTomorrow ? 0 : 1, lapses:retryTomorrow ? 1 : 0,
          knownStreak:0, mastered:false, lastReview:today, nextReview:dueDate(today,interval), changedAt:count(now)};
}

// 传入答题前保存的旧记录和已完成的逐词路径。当天已结算、主动提前练习、
// 已完成复习或手动标熟的词不会被重复写入。撤销后从旧快照重新结算。
function planReview(old, turns, today, now=Date.now()) {
  const date = ordinal(today);
  if (!old || !old.interval) throw Error('需要上次的复习间隔');
  if (old.mastered || old.markedFamiliar) return old;
  const last = ordinal(old.lastReview);
  const due = old.nextReview ? ordinal(old.nextReview) : last + count(old.interval);
  if (date <= last || date < due) return old;
  const score = scoreReview(turns);
  const result = estimate({...old, lateDays:date - due}, score);
  const {interval, ease, mastered, knownStreak} = result;
  const reps = count(old.reps ?? 0);
  return {...old, interval, ease, mastered, knownStreak, lastReview:today,
          nextReview:mastered ? null : dueDate(today,interval),
          reps:score.grade === 'known' ? reps+1 : score.grade === 'forgot' ? 0 : Math.max(0,reps-1),
          lapses:count(old.lapses ?? 0) + Number(score.grade === 'forgot'),
          changedAt:Math.max(count(now), count(old.changedAt ?? 0)+1)};
}

// Validate the schedule before merging. Accept decimal strings for compatibility.
function reviewRecords(records, strict = false) {
  const result = {};
  const fieldName = {lastReview:'上次复习日期',nextReview:'下次复习日期',interval:'复习间隔',
    ease:'难度系数',reps:'复习次数',lapses:'遗忘次数',knownStreak:'连续认识次数',
    changedAt:'更新时间',mastered:'掌握标记',markedFamiliar:'熟词标记'};
  if (!records || typeof records !== 'object' || Array.isArray(records)) return result;
  for (const [word, source] of Object.entries(records)) {
    if (word === '__proto__') continue;
    const invalid = field => {
      if (strict) throw Error('复习记录「' + word.slice(0,60) + '」的' + (fieldName[field] || field) + '无效');
    };
    if (!source || typeof source !== 'object' || Array.isArray(source)) {
      invalid('格式');
      continue;
    }
    const record = {};
    for (const field of ['lastReview', 'nextReview']) {
      const value = source[field];
      if (value === undefined) continue;
      if (value === null && field === 'nextReview') { record[field] = null; continue; }
      try { ordinal(value); record[field] = value; } catch { invalid(field); }
    }
    for (const field of ['interval','ease','reps','lapses','knownStreak','changedAt']) {
      const input = source[field];
      if (input === undefined) continue;
      const value = typeof input === 'string' && /^\d+(?:\.\d+)?$/.test(input.trim()) ? Number(input) : input;
      const valid = field === 'ease' ? Number.isFinite(value) && value > 0 && value <= 10 :
        Number.isSafeInteger(value) && value >= 0 && (field !== 'interval' || value <= 365000);
      if (valid) record[field] = value;
      else invalid(field);
    }
    for (const field of ['mastered','markedFamiliar']) {
      const value = source[field];
      if (value === undefined) continue;
      if (typeof value === 'boolean' || value === 0 || value === 1) record[field] = !!value;
      else invalid(field);
    }
    if (Object.keys(record).length) result[word] = record;
    else invalid('内容');
  }
  return result;
}

// 词书页面提供 UI 与存储接口。这里的状态只写入该书的 learn 记录。
function connect({state, DICT, EXP, WORD_TO_ENTRY:book, UNIT, IS_PHRASE, getTodayStr:today, addDaysStr,
  persist, getTodayLearnedCount:learned, getTodayGoalTotal:goal, recordLearnedToday, ensureDailyBucket,
  getDueReviewWords:due, getNextUpcomingReviewInfo:upcoming, getBaseSlice, isTodayGoalReached:atGoal,
  isReviewActive:review, isLearnTwoStageActive:learn, render, rebuildDeck, showCover, enterStudy,
  updateDetailStarUI, renderExpansions, formatMeaningHtml, highlightTargetInSentence, speakWord, warmWords, showToast, esc, stopAudio}) {
  const $ = id => document.getElementById(id);
  const pane = document.createElement('section');
  pane.id = 'studyPrompt';
  pane.hidden = true;
  pane.setAttribute('aria-live','polite');
  $('cardView').prepend(pane);
  const controls = $('cardControls');
  const compare = document.createElement('div');
  compare.id='answerContrast';
  $('detailMeaning').after(compare);
  const clone = value => value == null ? value : JSON.parse(JSON.stringify(value));
  const isMap = v => v && typeof v === 'object' && !Array.isArray(v);
  const validDay = v => { try {ordinal(v); return true} catch {return false} };
  const active = () => (learn() && !state.learnBatch) || (review() && !state.reviewBatch);
  const mode = () => review() ? 'review' : 'learn';
  const paperLabel = j => (2010+Math.floor(j/2))+' 英'+(j%2?'二':'一');
  const lookup = w => book.get(w)?.item[0];
  const getWords = () => getBaseSlice().map(e => DICT[e.item[0]][0]);
  const validWord = w => typeof w==='string' && book.has(w);
  const own = (o,k) => Object.hasOwn(o,k);
  const title = {choice:'看词选义', context:'例句回忆', listen:'听音选义', recall:'独立回忆',check:'看词回忆',retry:'再次回忆'};
  let currentQ=null, feedback=null, undoStack=[], started=0, timerValid=false;
  function reset() {
    currentQ=null; feedback=null; undoStack=[]; timerValid=false;
  }
  function hide() {
    pane.hidden=true; compare.replaceChildren();
    controls.classList.remove('flow-controls');
    $('studyApp').classList.remove('is-flow');
  }
  const invalidateTime = () => {timerValid=false};
  window.addEventListener('blur',invalidateTime);
  document.addEventListener('visibilitychange',invalidateTime);
  document.addEventListener('click', e => {
    if (!pane.contains(e.target) && !controls.contains(e.target)) invalidateTime();
  },true);
  function storage() {
    if (!isMap(state.study45)) state.study45={};
    return state.study45;
  }
  function merge(incoming,stale,updated) {
    const data=storage();
    if (data.review?.paths) for(const w of updated) delete data.review.paths[w];
    if (!isMap(incoming)) return;
    const useCheckpoint = (key,label) => {
      const local=data[key], next=incoming[key];
      if (!isMap(next) || !Number.isSafeInteger(next.count) || next.count < 0) return false;
      const isLearn = key === 'learn';
      const queue = isLearn ? next.q : next.queue;
      if (!Array.isArray(queue) || (isLearn && (queue.length !== 4 || !queue.every(Array.isArray)))) return false;
      const words = isLearn ? queue.flat() : queue.map(card => card?.word);
      if (!words.every(validWord) || new Set(words).size !== words.length) return false;
      if (!local?.count) return true;
      if (!next.count) return false;
      // Equal totals do not imply identical answers. Compare the actual work,
      // ignoring transient UI flags and response time measurements.
      const checkpoint = s => JSON.stringify(isLearn
        ? [s.q,s.missed,s.hints,s.done]
        : [s.queue,s.paths,s.done]);
      if (checkpoint(local) === checkpoint(next)) return false;
      return confirm(label+'有两个不同的答题进度。使用备份中的进度吗？\n本机已答 '+local.count+' 题，备份'+(validDay(next.date)?'（'+next.date+'）':'')+'已答 '+next.count+' 题。\n确定使用备份，取消保留本机答题进度。已斩和生词仍会合并。');
    };
    if (useCheckpoint('learn','新学')) data.learn=clone(incoming.learn);
    if (useCheckpoint('review','复习')) {
      data.review=clone(incoming.review);
      if (data.review?.paths) for(const w of stale) delete data.review.paths[w];
    }
    if (!data.pace && isMap(incoming.pace)) data.pace=clone(incoming.pace);
  }
  function prepareLearn(data) {
    const s = isMap(data.learn) ? data.learn : start([]);
    const words = getWords().filter(w => !state.known[w]);
    const left = new Set(words);
    const q = [[],[],[],[]];
    for(let i=3;i>=0;i--) {
      if(Array.isArray(s.q?.[i])) for(const w of s.q[i]) if (left.delete(w)) q[i].push(w);
    }
    // 只缓存即将用到的前几个新词，后面随取随补。达到日目标仍保留半途词。
    for(const word of left) {
      if(q[0].length>=4) break;
      q[0].push(word);
    }
    const working=new Set(q.flat());
    const sameDay = s.date===today();
    s.date=today(); s.q=q; s.groupSize=10;
    s.done=sameDay && Array.isArray(s.done) ? s.done.filter(x=>validWord(x?.word) && state.known[x.word]) : [];
    s.count=Number.isSafeInteger(s.count) && s.count>=0 ? s.count : 0;
    s.missed=Array.isArray(s.missed)?s.missed.filter(w=>working.has(w)):[];
    s.hints=Array.isArray(s.hints)?s.hints.filter(w=>working.has(w)):[];
    s.firstTimes=Object.fromEntries(Object.entries(s.firstTimes||{}).filter(([w,t])=>sameDay && working.has(w) && Number.isFinite(t)));
    s.summary=!!s.done.length && (s.done.length>=s.groupSize || !words.length || atGoal());
    data.learn=s;
    if(s.summary || atGoal()) return null;
    return current(s);
  }

  function prepareReview(data) {
    const s = isMap(data.review) ? data.review : {};
    const dueSet = new Set(due());
    const queue=[], paths=Object.create(null);
    // 恢复每个词的题型，忽略备份内不合法的半途路径。未完成的词仍保留到期日。
    const add = word => {
      if(!dueSet.delete(word)) return;
      let step = beginReview([word]), path=[];
      if(Array.isArray(s.paths?.[word])) {
        try {
          for(const t of s.paths[word]) {
            if(t.word!==word || t.stage!==step.queue[0]?.stage || typeof (t.corrected??false)!=='boolean') throw Error();
            step=answerReview(step,t.answer,t.corrected);
            if(!step.queue.length) throw Error();
            path.push(t);
          }
        } catch {step=beginReview([word]); path=[]}
      }
      if(path.length) paths[word]=path;
      queue.push(step.queue[0]);
    };
    if(Array.isArray(s.queue)) for(const c of s.queue) add(c?.word);
    for(const w of dueSet) add(w);
    const done = s.date===today() && Array.isArray(s.done) ?
      [...new Set(s.done.filter(w=>validWord(w) && state.srs[w]?.lastReview===today()))] : [];
    const count=Number.isSafeInteger(s.count) ? s.count : 0;
    data.review={queue,paths,done,seen:[],count,date:today(),summary:!!done.length && !queue.length && !s.dismissed,
      dismissed:s.date===today() && !queue.length && !!s.dismissed};
    const first = queue[0];
    return first && {...first,number:count+1,kind:first.stage};
  }
  function entry() {
    const q=feedback?.q || currentQ;
    return q ? book.get(q.word)||null : null;
  }
  function play(force=true) {
    const q=feedback?.q||currentQ;
    if(!q || (!feedback && review() && q.kind==='recall')) return;
    if(force || state.autoSpeak || (!feedback && q.kind==='listen')) speakWord(q.word,{automatic:!force});
  }
  function normalize(old) {
    const when=validDay(old.nextReview)?old.nextReview:today();
    const iv=Number.isSafeInteger(old.interval) && old.interval>0 ? old.interval : 1;
    const base={...old,interval:iv,nextReview:when,
      lastReview:validDay(old.lastReview) && old.lastReview<when ? old.lastReview : addDaysStr(when,-iv),
      ease:Number.isFinite(old.ease)?old.ease:2.2};
    for(const k of ['reps','knownStreak','lapses','changedAt']) {
      if(!Number.isSafeInteger(base[k]) || base[k]<0) base[k]=0;
    }
    return base;
  }
  function recordPace(data,s,completed,elapsed) {
    const word=completed.word;
    if (!isMap(data.pace)) data.pace = {};
    const pace = data.pace;
    const times=[s.firstTimes[word],elapsed];
    const medians = [], counts=[];
    for(const [i,k] of ['choice','recall'].entries()) {
      const valid=Array.isArray(pace[k]) ? pace[k].filter(t=>Number.isFinite(t) && t>=300 && t<=30000).slice(-60) : [];
      const sorted=valid.slice().sort((a,b)=>a-b);
      counts.push(valid.length);
      const mid=sorted.length>>1;
      medians.push(sorted.length%2 ? sorted[mid] : (sorted[mid]+sorted[mid-1])/2);
      if(!completed.retryTomorrow && !s.hints.includes(word) && times[i]) valid.push(times[i]);
      pace[k]=valid.slice(-60);
    }
    return {samples:Math.min(...counts),relativeTimes:times.map((t,i)=>t/medians[i]),usedHint:s.hints.includes(word)};
  }
  function remember(q) {
    const d=storage(), w=q.word;
    undoStack.push({date:today(),mode:mode(),word:w, part:clone(d[mode()]),pace:clone(d.pace),
      old:clone(state.srs[w]),known:state.known[w],daily:ensureDailyBucket().words[w]});
    if (undoStack.length>16) undoStack.shift();
  }
  function undo(redraw=true) {
    const snap=undoStack.pop();
    if(!snap || snap.mode!==mode() || snap.date!==today()) {reset();render();return false}
    const d=storage(), w=snap.word;
    d[snap.mode]=snap.part; d.pace=snap.pace;
    for(const [obj,value] of [[state.known,snap.known],[state.srs,snap.old],[ensureDailyBucket().words,snap.daily]]) {
      if(value===undefined) delete obj[w]; else obj[w]=value;
    }
    feedback=null; currentQ=null; timerValid=false;
    if(redraw) {stopAudio(); persist();rebuildDeck(false);render();play(false)}
    return true;
  }
  function submit(action,selected=null,corrected=false) {
    if(!active() || !currentQ || feedback) return;
    const data=storage(), s=data[mode()], q=currentQ, w=q.word;
    if(s.date!==today()) {reset();render();return}
    remember(q);
    const ms=Math.round(performance.now()-started);
    const elapsed=timerValid && !document.hidden && ms>=300 && ms<=30000 ? ms : null;
    let finished=false;
    if(review()) {
      const result=answerReview(s,action,corrected);
      const turns=[...(s.paths[w]||[]),{word:w,stage:q.stage,answer:action,corrected}];
      finished=result.done.length>s.done.length;
      if(finished) {
        state.srs[w]=planReview(normalize(state.srs[w]),turns,today());
        delete s.paths[w];
      } else s.paths[w]=turns;
      data.review={...s,...result,seen:[],count:s.count+1,dismissed:false};
    } else {
      const a=corrected?'regret':action;
      const result=answer(s,q,a);
      if(q.streak===0) result.next.firstTimes[w]=elapsed;
      if(result.completed) {
        const options=recordPace(data,s,result.completed,elapsed);
        state.known[w]=1; recordLearnedToday(w);
        const prior=state.srs[w];
        // Relearning a manually unmarked word must not leave a past mastery flag
        // or a distant due date in force after a mistake. Keep an earlier due review.
        const needsRetry=result.completed.retryTomorrow &&
          (!prior?.nextReview || prior.nextReview>addDaysStr(today(),1));
        if(!prior || prior.mastered || prior.markedFamiliar || needsRetry) {
          const next=planFirst(result.completed,today(),options);
          next.lapses+=prior?.lapses || 0;
          next.changedAt=Math.max(next.changedAt,(prior?.changedAt || 0)+1);
          state.srs[w]=next;
        }
        finished=true;
      }
      data.learn=result.next;
    }
    feedback={q,action,selected,corrected,finished};
    currentQ=null; timerValid=false;
    persist();
    if(finished && !review()) rebuildDeck(false);
    render(); play(false);
  }
  function regret() {
    if(!feedback || feedback.corrected || !['known','fuzzy'].includes(feedback.action)) return;
    const prev=feedback;
    if (!undo(false)) return;
    currentQ=prev.q;
    submit(prev.action,null,true);
    showToast(review()?'已改为「忘记了」':'已改为「不认识」，稍后重新选义');
  }
  function advance() {
    if(!feedback) return;
    feedback=null; currentQ=null; stopAudio(); render(); play(false);
  }
  function dismiss(home) {
    const s=storage()[mode()];
    if(review()) s.dismissed=true;
    else s.done=[];
    s.summary=false;
    reset();persist();
    if(home) showCover();
    else {rebuildDeck(false);render();play(false)}
  }

  const shuffle = arr => {
    for(let n=arr.length-1;n>0;n--) {
      const i=Math.floor(Math.random()*(n+1));
      [arr[n],arr[i]]=[arr[i],arr[n]];
    }
    return arr;
  };
  function optionsFor(word) {
    const target=lookup(word);
    const meanings = id => DICT[id][2].replace(/[a-z.()（）\s]/gi,'').split(/[；，、,;/]/).filter(x=>x.length>=2);
    const meaningsUsed=new Set(meanings(target)), ids=[target];
    const type = id => IS_PHRASE ? DICT[id][1] : DICT[id][2].split('.')[0];
    const other=shuffle(DICT.map((_,id)=>id).filter(id=>id!==target));
    for(const similar of [true,false]) {
      for(const id of other) {
        if((type(id)===type(target))!==similar) continue;
        const terms=meanings(id);
        if(!terms.length || terms.some(x=>meaningsUsed.has(x))) continue;
        ids.push(id);
        terms.forEach(x=>meaningsUsed.add(x));
        if(ids.length===4) return shuffle(ids);
      }
    }
    return shuffle(ids);
  }
  const control=(id,kind,label,attr='')=>'<button type="button" class="act-btn btn-'+kind+'" id="'+id+'" '+attr+'>'+label+'</button>';
  const undoBtn=()=>control('flowPrev','undo','↶','aria-label="撤销上一题" '+(undoStack.length?'':'disabled'));
  const labelDays = r => r?.mastered ? '复习完成' : !r?.nextReview ? '已学' :
      r.nextReview===addDaysStr(today(),1) ? '明天复习' : r.interval+' 天后复习';
  function bar(q,s) {
    const isR=review(), done=isR?s.done.length:learned(), all=isR?done+s.queue.length:goal();
    const top = $('stageBanner');
    top.classList.add('show');
    $('stagePill').className='stage-pill'+(isR?' review':'');
    $('stagePill').textContent=q ? (q.textOnly?'看词选义':isR && q.kind==='recall'?'中译英':title[q.kind]) : (isR?'复习':'新学')+'小结';
    $('stageDesc').textContent=q ? (isR ? '今日复习' : '第 '+(q.streak+1)+' / 4 轮') : '今日进度';
    $('microDots').innerHTML=!isR && q ? [0,1,2,3].map(i=>'<span class="f-step '+(q.streak>=i?'on':'')+'"></span>').join('') : '';
    $('progressText').textContent=(isR?'已复习 ':'今日新学 ')+done+(all?' / '+all:'')+' '+UNIT;
    $('groupSummary').textContent=isR ? '剩余 '+s.queue.length+' '+UNIT : '本组完成 '+s.done.length+' / 10';
    $('progressFill').style.width=Math.min(100,100*(all ? done/all : s.done.length/10))+'%';
  }
  function prompt(q) {
    const id=lookup(q.word), [word,phone,cn]=DICT[id], ex=EXP[id]?.e?.[0];
    const reverse=review() && q.kind==='recall', listen=q.kind==='listen';
    const choice=listen || q.kind==='choice';
    const p=book.get(word);
    let header='<div class="recall-meta"><span class="meta-pill">考频 #'+(typeof KY==='undefined'?p.rank:KY[id].rank)+'</span><span class="meta-freq">真题考频 '+p.item[1]+' 次</span></div>';
    let body='',hint='';
    const speaker='<svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M11 4 5 9H2v6h3l6 5zM15 8q4 4 0 8M18 5q7 7 0 14"/></svg>';
    if(reverse) {
      body='<div class="f-reverse"><span>看中文，回想英文</span><div class="stage2-meaning">'+formatMeaningHtml(cn)+'</div></div>';
    } else {
      if(!listen || q.textOnly) body='<div id="flowWord" class="recall-word'+(word.length>11?' v-long':'')+'" lang="en">'+esc(word)+'</div>';
      body+='<button type="button" class="us-phone-btn" id="flowAudio" aria-label="播放发音">'+speaker+
        (listen ? '重新播放' : '<span class="us-badge">美</span>')+' '+esc(!IS_PHRASE && phone?phone:listen?'':'朗读')+'</button>';
      if(q.kind==='context' && ex) {
        const seen=storage().learn.hints.includes(word);
        body+='<button type="button" id="flowSentence" class="recall-example-btn"><span class="recall-example-head">'+
          (typeof KY!=='undefined' && ex[2] ? paperLabel(ex[3])+' · '+esc(ex[4]) : ex[2]?'真题例句':'例句')+speaker+'</span><span class="recall-example-text" lang="en">'+highlightTargetInSentence(ex[0],typeof KY!=='undefined' && ex[5] || word)+'</span></button>'+
          '<div id="flowTranslation" '+(seen?'':'hidden')+'>'+esc(ex[1]||'')+'</div>';
        if(!seen && ex[1]) hint='<button type="button" id="flowHint">提示一下</button>';
      }
    }
    if(choice) {
      q.options ||= optionsFor(word);
      body+='<div class="f-options">'+q.options.map((opt,n)=>'<button type="button" class="f-option" data-choice="'+n+'"><span>'+('ABCD'[n])+'</span><span>'+esc(DICT[opt][2])+'</span></button>').join('')+'</div>';
      controls.innerHTML=undoBtn()+control('flowPeek','regret',listen && !q.textOnly ? '听不到？看单词' : '看答案');
    } else {
      controls.innerHTML=undoBtn()+control('hardBtn','hard',q.kind==='check'?'忘记了':'不认识')+
        (review()?control('fuzzyBtn','fuzzy','模糊'):'')+control('easyBtn','easy','认识');
    }
    pane.innerHTML=header+'<div class="f-body'+(choice?' has-options':'')+'">'+body+hint+'</div>';
  }
  function detail(f) {
    const q=f.q, id=lookup(q.word), [word,phone,cn]=DICT[id];
    $('detailWord').textContent=word;
    $('detailPhone').textContent=phone || '美式朗读';
    const p=book.get(word);
    $('detailMeta').textContent='考频 #'+(typeof KY==='undefined'?p.rank:KY[id].rank)+' · 真题考频 '+p.item[1]+' 次'+
      (f.finished ? ' · '+labelDays(state.srs[word]) : ' · 稍后再练');
    const labels={correct:'选对了',known:'认识',fuzzy:'模糊',wrong:'选错了',peek:'已看答案',unknown:'不认识',forgot:'忘记了'};
    const chip=$('decisionChip');
    chip.className='decision-chip '+(f.corrected?'hard':f.action==='fuzzy'?'fuzzy':['correct','known'].includes(f.action)?'easy':'hard');
    chip.textContent=f.corrected ? (review()?'忘记了':'不认识') : labels[f.action];
    updateDetailStarUI(word);
    $('detailMeaning').innerHTML=formatMeaningHtml(cn);
    if(f.action==='wrong' && DICT[f.selected]) {
      const other=DICT[f.selected];
      compare.innerHTML='<div class="f-missed"><span>你选的是</span> <b lang="en">'+esc(other[0])+'</b><div>'+esc(other[2])+'</div></div>';
    }
    renderExpansions(id,word);
    const canCorrect=!f.corrected && ['known','fuzzy'].includes(f.action);
    controls.innerHTML=undoBtn()+(canCorrect?control('regretBtn','regret','记错了'):'')+
      control('nextBtn','next',storage()[mode()].summary?'查看小结':'下一词');
    $('detailView').scrollTop=0;
  }
  function summary(s) {
    const isR=review(), empty=!s.summary;
    const words=empty?[]:s.done.map(x=>isR?x:x.word);
    const cap=atGoal(), more=!isR && !!current(s);
    const heading=empty ? isR?'今天没有待复习的词了':more?'今日新学计划已完成':'全本词书已学完' :
       (isR?'已复习 ':'已新学 ')+words.length+' '+UNIT;
    const up=upcoming();
    const info=isR ? (up?'下次复习 · '+up.date+' · '+up.count+' '+UNIT:'暂无到期安排') :
      !more?'这本词书已全部学完':cap?'今天的计划已完成':goal()?'今天还剩 '+Math.max(0,goal()-learned())+' '+UNIT:'自由学习';
    pane.innerHTML='<div class="f-summary"><h2>'+esc(heading)+'</h2><p>'+esc(info)+'</p>'+
      words.map(w=>'<div class="f-row"><strong lang="en">'+esc(w)+'</strong><span>'+esc(labelDays(state.srs[w]))+'</span></div>').join('')+'</div>';
    const label=isR?'去学新词':more?(cap?'加学 10 '+UNIT:'继续学习'):'';
    controls.innerHTML=control('flowHome','regret','返回首页')+(label?control('flowMore','next',label):'');
  }
  function draw() {
    const data=storage(), proposed=review()?prepareReview(data):prepareLearn(data);
    const s=data[mode()];
    if(!feedback && (!currentQ || !proposed || proposed.word!==currentQ.word || proposed.kind!==currentQ.kind || proposed.number!==currentQ.number)) {
      currentQ=proposed; started=performance.now();timerValid=!!proposed;
    }
    const q=feedback?.q||currentQ;
    $('studyApp').classList.add('is-flow');
    $('cardView').scrollTop=0;
    $('recallView').style.display='none';
    $('clearBox').style.display='none';
    $('detailView').style.display=feedback?'flex':'none';
    pane.hidden=!!feedback;
    compare.replaceChildren();
    controls.classList.add('flow-controls');
    state.phase=feedback?'detail':'recall';
    state.detailIntent=feedback?'study45':null;
    bar(q,s);
    if(feedback) detail(feedback);
    else if(q) prompt(q);
    else summary(s);
    if (q && !s.summary && state.autoSpeak) {
      // The queue already reflects the answer while the detail view is open.
      const next = review() ? s.queue.slice(0,4).map(c=>c.word)
        : [proposed?.word, ...s.q[0].slice(0,4), ...s.q.slice(1).map(row=>row[0])];
      warmWords([...new Set(next)].filter(w=>w && w!==q.word).slice(0,3));
    }
  }

  function peek() {
    // Switching to text keeps the question and options without grading it.
    if (currentQ?.kind === 'listen' && !currentQ.textOnly && !feedback) {
      currentQ.textOnly = true;
      timerValid = false;
      stopAudio();
      draw();
      return;
    }
    submit('peek');
  }
  function choose(index) {
    const id=currentQ?.options?.[index];
    if(id!==undefined) submit(id===lookup(currentQ.word)?'correct':'wrong',id);
  }
  function self(mark) {
    if(!currentQ||currentQ.options||feedback) return;
    submit(mark==='forgot'&&!review()?'unknown':mark);
  }
  function action(e) {
    const btn=e.target.closest('button');
    if(!active() || !btn || btn.disabled || !e.currentTarget.contains(btn)) return;
    if(btn.hasAttribute('data-choice')) return choose(+btn.dataset.choice);
    switch(btn.id) {
      case 'flowAudio': play();break;
      case 'flowSentence': speakWord(EXP[lookup(currentQ.word)].e[0][0],{control:btn});break;
      case 'flowHint':
        storage().learn.hints.push(currentQ.word);persist();
        btn.hidden=true; $('flowTranslation').hidden=false;break;
      case 'flowPeek': peek();break;
      case 'hardBtn': self('forgot');break;
      case 'fuzzyBtn': self('fuzzy');break;
      case 'easyBtn': self('known');break;
      case 'flowPrev': undo();break;
      case 'regretBtn': regret();break;
      case 'nextBtn': advance();break;
      case 'flowHome': dismiss(true);break;
      case 'flowMore':
        if(review()) { storage().review.dismissed=true;persist();enterStudy('learn',{view:'card',filter:'todo'}); }
        else { if(atGoal()) ensureDailyBucket().extra+=10; dismiss(false); }
        break;
    }
  }
  function key(e) {
    if(e.repeat) return;
    if(e.key.toLowerCase()==='r') return play();
    if(feedback) {
      if(e.code==='Space' || e.code==='ArrowRight') advance();
      else if(e.code==='ArrowLeft') regret();
    } else if(currentQ?.options) {
      if(/^[1-4]$/.test(e.key)) choose(+e.key-1);
      else if(/^[abcd]$/i.test(e.key)) choose('abcd'.indexOf(e.key.toLowerCase()));
      else if(e.code==='Space') peek();
    } else if(currentQ) {
      if(e.code==='ArrowRight'||e.key==='3') self('known');
      else if(e.code==='ArrowLeft'||e.key==='1') self('forgot');
      else if(review()&&(e.code==='ArrowDown'||e.key==='2')) self('fuzzy');
      else if(e.code==='Space') $('flowHint')?.click();
    } else if(e.code==='Space') ($('flowMore') || $('flowHome'))?.click();
  }
  function swipe(x) {
    if(feedback) {if(x>0) advance();else regret()}
    else if(currentQ && !currentQ.options) self(x>0?'known':'forgot');
  }
  pane.addEventListener('click',action);
  controls.addEventListener('click',action);
  return {reset,hide,active,draw,entry,play,key,swipe,merge};
}

// Replay only valid unfinished paths before translating a review to speed mode.
function pendingGrade(word, turns) {
  if (!Array.isArray(turns) || !turns.length) return null;
  let s = beginReview([word]);
  try {
    for (const t of turns) {
      if (t.word !== word || t.stage !== s.queue[0]?.stage ||
          typeof (t.corrected ?? false) !== 'boolean') return null;
      s = answerReview(s, t.answer, t.corrected);
    }
  } catch { return null; }
  if (!s.queue.length) return null;
  return turns[0].corrected || turns[0].answer === 'forgot' ? 'hard' : 'fuzzy';
}
window.VocabStudy45 = {connect, reviewRecords, pendingGrade};
})();
