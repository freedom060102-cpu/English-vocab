// 双存储共用一套版本规则。localStorage 保留同步写入，便于页面退出时保存。
// IndexedDB 的读、比对、写必须在同一事务中完成，避免旧标签覆盖仅存于备用库的进度。
window.VocabProgress = (() => {
  'use strict';
  const table = 'kv';
  const stamp = data => data?._ts ?? data?.updatedAt ?? 0;
  const revision = data => data?._revision ?? stamp(data);
  const parse = raw => raw ? JSON.parse(raw) : null;
  function local(key) {
    try { return parse(localStorage.getItem(key)); } catch { return null; }
  }
  function putLocal(key, raw) {
    try {
      if (raw == null) localStorage.removeItem(key);
      else localStorage.setItem(key, raw);
      return true;
    } catch { return false; }
  }

  function connect() {
    return new Promise(resolve => {
      try {
        const req = indexedDB.open('vocab_durable_backup_v1', 1);
        req.onupgradeneeded = () => {
          if (!req.result.objectStoreNames.contains(table)) req.result.createObjectStore(table);
        };
        req.onsuccess = () => resolve(req.result);
        req.onerror = req.onblocked = () => resolve(null);
      } catch { resolve(null); }
    });
  }

  class Store {
    constructor(db) {
      this.db = db;
      this.pending = new Set();
      this.latest = new Map();
      this.confirmed = new Map();
      this.observed = new Map();
      this.unavailable = new Set();
      if (db) db.onversionchange = () => { db.close(); this.db = null; };
      try { this.channel = new BroadcastChannel('vocab-progress-v1'); } catch {}
    }

    async read(key) {
      if (!this.db) return null;
      try {
        return await new Promise((resolve, reject) => {
          const tx = this.db.transaction(table, 'readonly');
          const req = tx.objectStore(table).get(key);
          tx.oncomplete = () => resolve(req.result ?? null);
          tx.onabort = tx.onerror = reject;
        });
      } catch {
        // A failed read is not evidence that the backup is empty.
        this.unavailable.add(key);
        return null;
      }
    }

    async load(key) {
      const raw = await this.read(key);
      const primary = local(key);
      let backup;
      try { backup = parse(raw); } catch { this.unavailable.add(key); }
      const restored = !!backup && (!primary || stamp(backup) > stamp(primary));
      const value = restored ? backup : primary;
      this.confirmed.set(key, revision(backup));
      this.observe(key, value);
      const mirroredOnly = restored && !putLocal(key, raw);
      return {value, restored, mirroredOnly};
    }

    // Only advance the read baseline on an actual load or external sync.
    // A burst of optimistic local writes must never legitimize a stale tab.
    observe(key, data) {
      this.observed.set(key, {_revision:revision(data), _ts:stamp(data)});
    }

    // Each transaction sees either the revision the page loaded, a previous
    // successful write from this page, or an older copy of the base snapshot.
    compareAndWrite(key, raw, base, strict = false) {
      return new Promise(resolve => {
        if (!this.db || this.unavailable.has(key)) return resolve({saved:false});
        try {
          const tx = this.db.transaction(table, 'readwrite');
          const bucket = tx.objectStore(table);
          const req = bucket.get(key);
          let result = {saved:false};
          req.onsuccess = () => {
            try {
              const current = parse(req.result);
              const known = !strict && revision(current) === this.confirmed.get(key);
              if (current && !known && revision(current) !== revision(base) &&
                  stamp(current) >= stamp(base)) {
                result = {saved:false, conflict:current};
                return;
              }
              if (raw == null) bucket.delete(key);
              else bucket.put(raw, key);
              result = {saved:true};
            } catch { tx.abort(); }
          };
          tx.oncomplete = () => {
            if (result.saved) this.confirmed.set(key, revision(parse(raw)));
            resolve(result);
          };
          tx.onabort = tx.onerror = () => resolve({saved:false});
        } catch { resolve({saved:false}); }
      });
    }

    write(key, raw, onResult) {
      const base = this.observed.get(key);
      const primary = putLocal(key, raw);
      const task = this.compareAndWrite(key, raw, base).then(({saved, conflict}) => {
        if (this.latest.get(key) !== task) return false;
        if (conflict) {
          if (primary && revision(local(key)) === revision(parse(raw))) {
            putLocal(key, JSON.stringify(conflict));
          }
          this.confirmed.set(key, revision(conflict));
          onResult({conflict});
          return false;
        }
        if (!primary && saved) {
          try { this.channel?.postMessage(key); } catch {}
        }
        onResult({primary, saved});
        return primary || saved;
      });
      this.latest.set(key, task);
      this.pending.add(task);
      task.finally(() => this.pending.delete(task));
      return primary;
    }

    // Explicit copy and undo target a different mode. Compare the destination
    // again inside the transaction, including revisions only in the mirror.
    async replace(key, raw, expected) {
      if (this.unavailable.has(key)) throw Error('无法核对目标备份');
      const previous = local(key);
      if (previous && revision(previous) !== revision(expected) && stamp(previous) >= stamp(expected)) {
        throw Error('目标进度已变化');
      }
      if (!putLocal(key, raw)) throw Error('本机存储空间不足');
      const result = await this.compareAndWrite(key, raw, expected, true);
      if (result.conflict) {
        if (revision(local(key)) === revision(parse(raw))) putLocal(key, JSON.stringify(result.conflict));
        throw Error('目标已更新，请重新核对');
      }
    }

    async flush(timeout = 1800) {
      const batch = new Map(this.latest);
      let timer;
      try {
        const ok = await Promise.race([
          Promise.all(batch.values()).then(results => results.every(Boolean)),
          new Promise(resolve => { timer = setTimeout(() => resolve(false), timeout); })
        ]);
        return ok && !this.pending.size &&
          batch.size === this.latest.size && [...batch].every(([key,p]) => this.latest.get(key) === p);
      } finally { clearTimeout(timer); }
    }
  }

  async function start(keys, init) {
    // A fast tap on the cover is replayed once the authoritative data is known.
    let requested;
    const waitForData = event => {
      event.stopImmediatePropagation();
      event.preventDefault();
      requested = event.target.closest('button');
    };
    window.addEventListener('click', waitForData, true);
    const toast = document.getElementById('toast');
    const timer = setTimeout(() => {
      toast.textContent = '正在核对本机学习进度，请稍候…';
      toast.classList.add('show');
    }, 450);
    try {
      const store = new Store(await connect());
      const initial = await Promise.all(keys.map(key => store.load(key)));
      clearTimeout(timer);
      toast.classList.remove('show');
      init(store, ...initial);
      window.removeEventListener('click', waitForData, true);
      requested?.click();
    } catch (error) {
      clearTimeout(timer);
      toast.textContent = '读取进度失败。请保留网站数据，重新打开后再试。';
      toast.classList.add('show');
      throw error;
    }
  }

  function resolveMode(key) {
    const mode = new URLSearchParams(location.search).get('mode');
    if (mode === 'speed' || mode === 'learn') {
      putLocal(key, mode);
      return mode;
    }
    try { if (localStorage.getItem(key) === 'speed') return 'speed'; } catch {}
    return 'learn';
  }
  return {start, local, putLocal, revision, stamp, resolveMode};
})();
