// Upward swipe at the end of scrollable content. Reaching the end by scrolling
// never opens search until a fresh gesture starts.
'use strict';
window.bindPullSearch = function ({page, open, cancelHorizontal}) {
  const home = document.getElementById('coverView');
  const study = document.getElementById('studyApp');
  const cards = document.getElementById('cardView');
  const detail = document.getElementById('detailView');
  const note = document.createElement('div');
  note.id = 'lookupNotice';
  note.setAttribute('role','status');
  note.setAttribute('aria-atomic','true');
  study.append(note);
  let timer, stroke, ignoreClick = false;
  function dismiss() {
    clearTimeout(timer);
    note.textContent = '';
  }
  function blocked() {
    dismiss();
    if (page()?.kind !== 'pending') return false;
    note.textContent = '答题后可上滑查词';
    timer = setTimeout(dismiss, 1600);
    return true;
  }
  function atEnd(host) {
    const bottom = el => !el.clientHeight || el.scrollHeight - el.clientHeight - el.scrollTop <= 2;
    return !host.inert && bottom(host) &&
      (host === home || (bottom(cards) && bottom(detail))) &&
      !(window.visualViewport?.scale > 1.01);
  }
  function cancel() { stroke = null; }
  function start(e, point, id) {
    cancel();
    const host = e.currentTarget;
    if (!point || e.defaultPrevented || !atEnd(host) ||
        point.clientX < 18 || point.clientX > innerWidth-18 ||
        e.target.closest('input,textarea,select,[contenteditable],a,[role=slider]')) return;
    const initial = page();
    if (!initial || (initial.kind === 'home') !== (host === home)) return;
    stroke = {host, initial, id, x:point.clientX, y:point.clientY, time:e.timeStamp, vertical:false};
  }
  function move(e, point) {
    if (!stroke) return;
    if (!point) return cancel();
    const dx = Math.abs(point.clientX-stroke.x), dy = stroke.y-point.clientY;
    if (!stroke.vertical) {
      if (Math.max(dx, Math.abs(dy)) < 7) return;
      if (dy < dx*1.35 || dy <= 0) return cancel();
      stroke.vertical = true;
      cancelHorizontal();
      if (stroke.id === 'mouse') {
        stroke.host.setPointerCapture(e.pointerId);
        ignoreClick = true;
      }
    }
    // Don't let a drag that began on an answer also click that answer.
    if (e.cancelable) e.preventDefault();
  }
  function finish(e, point) {
    const s = stroke;
    cancel();
    if (!s?.vertical || !point) return;
    if (e.cancelable) e.preventDefault();
    const dx = Math.abs(point.clientX-s.x), dy = s.y-point.clientY;
    const distance = Math.min(80,Math.max(58,innerHeight*.085));
    const flick = dy >= 48 && dy > .65*(e.timeStamp-s.time);
    if (dy < dx*1.5 || (dy < distance && !flick) || !atEnd(s.host)) return;
    const now = page();
    if (now?.kind !== s.initial.kind || now.entry !== s.initial.entry) return;
    // Keep the focus call inside the user gesture so the mobile keyboard can open.
    open();
  }
  for (const host of [home,study]) {
    host.addEventListener('touchstart', e => {
      start(e, e.touches.length === 1 && e.touches[0], e.touches[0]?.identifier);
    }, {passive:true,capture:true});
    host.addEventListener('touchmove', e => {
      const p = e.touches[0];
      move(e, e.touches.length === 1 && p.identifier === stroke?.id && p);
    }, {passive:false,capture:true});
    host.addEventListener('touchend', e => {
      const p = e.changedTouches[0];
      finish(e, !e.touches.length && p?.identifier === stroke?.id && p);
    }, {passive:false,capture:true});
    host.addEventListener('touchcancel', cancel, {passive:true,capture:true});

    // Mouse drags may also start over an option or the pronunciation button.
    host.addEventListener('pointerdown', e => {
      if (e.pointerType !== 'mouse' || e.button !== 0 || e.target.closest('img')) return;
      start(e,e,'mouse');
    });
  }
  // A mouse can still emit a click after pointerup. Never let that click
  // select an answer, dismiss the notice or trigger a control under the drag.
  window.addEventListener('pointerdown', () => { ignoreClick = false; }, true);
  window.addEventListener('click', e => {
    if (!ignoreClick || !e.detail) return;
    ignoreClick = false;
    e.preventDefault();
    e.stopImmediatePropagation();
  }, true);
  window.addEventListener('pointermove', e => {
    if (stroke?.id === 'mouse') move(e, e.buttons === 1 && e);
  });
  window.addEventListener('pointerup', e => {
    if (stroke?.id === 'mouse' && e.pointerType === 'mouse') finish(e,e);
  });
  window.addEventListener('pointercancel', e => {
    if (e.pointerType === 'mouse') cancel();
  });
  window.addEventListener('blur',cancel);
  document.addEventListener('visibilitychange',cancel);
  study.addEventListener('click',dismiss,true);
  return {blocked,dismiss};
};
