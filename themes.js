// Shared across all five books. Appearance never writes to a study record.
window.VocabUI = (() => {
  'use strict';
  const root = document.documentElement;
  const byId = id => document.getElementById(id);
  const prefKey = 'vocab_appearance_v1';
  const designs = [
    ['voyage','山野手记',165,'#e0f1e9','#126652','M2 18 9 6l4 7 3-5 6 10H2ZM16 4h.01'],
    ['forest', '林间玻璃', 159, '#12473b', '#adf2cd', 'M12 2 5 12h4l-5 6h16l-5-6h4zM12 18v4'],
    ['journal','山樱手帖', 10, '#f6e3cd', '#a13929', 'M4 4h16v16H4zM7 7h10v8H7zM7 13l4-4 6 6'],
    ['sky','晴空蓝调', 222, '#deebff', '#2055df', 'M6 18a4 4 0 1 1 1-8 6 6 0 0 1 12 2 3 3 0 1 1 0 6Z'],
    ['night','暮色夜读', 258, '#2b2447', '#d6c7ff', 'M20 16A9 9 0 0 1 8 4a9 9 0 1 0 12 12Zm-3-13v6m-3-3h6'],
    ['sticker','奶油贴纸', 146, '#ffe47c', '#442d21', 'M12 2l3 6 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1z'],
    ['lake','山湖留白', 176, '#e0eae6', '#283939', 'M2 16l7-11 5 7 3-4 5 8zM5 20h14'],
    ['poster','日落画报', 17, '#ff6234', '#301b19', 'M3 15h18M5 15a7 7 0 0 1 14 0M5 18h14M8 21h8M12 2v2M3 5l2 2m16-2-2 2'],
    ['pixel','像素街机', 91, '#222d35', '#c2fa77', 'M2 6h2V4h6v2h4V4h6v2h2v7h-3v3h-3v3h-3v2h-2v-2H8v-3H5v-3H2z'],
    ['ink','青瓷山水', 182, '#d1e8e5', '#206b6c', 'M3 21C9 13 15 6 21 3m-2 1C9 4 5 8 6 17 17 18 20 11 19 4Z'],
    ['orbit','星轨光晕', 300, '#efdcfa', '#782c9c', 'M12 2q1 9 10 10-9 1-10 10-1-9-10-10 9-1 10-10ZM5 2v5M2.5 4.5h5']
  ];
  // File-indexed color grades work even with file:// canvas restrictions.
  // Stable order: the stored cover index and bg-NN.jpg both refer to this list.
  const wallpapers = [
    ['富士山 · 樱花', 344], // 01
    ['箱根 · 湖中鸟居', 207], // 02
    ['京都 · 山林鸟居', 117], // 03
    ['京都 · 秋叶古寺', 16], // 04
    ['河口湖 · 富士雪影', 221], // 05
    ['京都 · 枯山水', 88], // 06
    ['岚山 · 雨后竹林', 139], // 07
    ['熊野 · 杉林神社', 157], // 08
    ['白川乡 · 冬夜雪村', 217], // 09
    ['京都 · 雨夜二年坂', 28], // 10
    ['奈良 · 银杏小鹿', 34], // 11
    ['镰仓 · 湘南电车', 24], // 12
    ['旧金山 · 金门大桥', 211], // 13
    ['旧金山 · 叮当车', 29], // 14
    ['纽约 · 布鲁克林大桥', 215], // 15
    ['黄石 · 大棱镜温泉', 179], // 16
    ['亚利桑那 · 大峡谷', 16], // 17
    ['加州 · 优胜美地', 97], // 18
    ['犹他 · 纪念碑谷', 21], // 19
    ['加州 · 一号公路', 193], // 20
    ['缅因 · 海岬灯塔', 199], // 21
    ['蒙大拿 · 冰川公园', 188], // 22
    ['纽约 · 中央公园', 38], // 23
    ['纽约 · 帝国大厦', 208], // 24
    ['纽约 · 苏豪石板街', 22], // 25
    ['旧金山 · 阿拉莫广场', 336], // 26
    ['旧金山 · 双子峰夜景', 257], // 27
    ['冰岛 · 维克黑沙滩', 215], // 28
    ['挪威 · 盖朗厄尔峡湾', 201], // 29
    ['瑞士 · 劳特布龙嫩', 99], // 30
    ['班夫 · 梦莲湖', 192], // 31
    ['意大利 · 多洛米蒂', 37], // 32
    ['苏格兰 · 天空岛', 56], // 33
    ['俄勒冈 · 海蚀柱', 233], // 34
    ['温哥华岛 · 雨林', 145], // 35
    ['希腊 · 圣托里尼', 27], // 36
    ['意大利 · 阿马尔菲', 185], // 37
    ['冲绳 · 宫古岛', 182], // 38
    ['夏威夷 · 纳帕利', 76], // 39
    ['诺曼底 · 象鼻山', 218], // 40
    ['平潭 · 蓝调海湾', 214], // 41
    ['葡萄牙 · 阿尔加维', 31], // 42
    ['黄刀镇 · 冰湖极光', 148], // 43
    ['挪威 · 罗弗敦极光', 171], // 44
    ['犹他 · 银河拱门', 19], // 45
    ['川西 · 雪山银河', 211], // 46
    ['瑞士 · 马特洪峰', 224], // 47
    ['加拿大 · 气泡冰湖', 209], // 48
    ['东京 · 涩谷夜景', 25], // 49
    ['江南 · 古镇水巷', 197], // 50
    ['桂林 · 漓江晨雾', 177], // 51
    ['黄山 · 云中古寺', 30], // 52
    ['杭州 · 西湖晓桥', 351], // 53
    ['张家界 · 云雾峰林', 153], // 54
    ['云南 · 梅里金山', 32], // 55
    ['东京 · 东京塔暮色', 18], // 56
    ['北海道 · 美瑛青池', 189], // 57
    ['巴黎 · 铁塔晨雾', 23], // 58
    ['英国 · 复古书店', 26], // 59
    ['奥地利 · 哈尔施塔特', 194], // 60
    ['加拿大 · 尼亚加拉', 184], // 61
    ['东京 · 六本木', 217], // 62
    ['纽约 · 自由女神像', 34], // 63
    ['巴黎 · 晨光街角', 29], // 64
    ['伦敦 · 泰晤士河', 210], // 65
    ['东京 · 秋叶原', 205], // 66
    ['威尼斯 · 晨雾运河', 21], // 67
    ['魁北克 · 老城初雪', 218], // 68
    ['德国 · 海德堡', 24], // 69
    ['温哥华 · 暮雾海堤', 222], // 70
    ['婺源 · 梯田花海', 52], // 71
    ['新西兰 · 蒂卡波湖', 282], // 72
    ['土耳其 · 热气球', 18], // 73
    ['东京 · 新宿御苑', 103], // 74
    ['魁北克 · 枫林镜湖', 27], // 75
    ['佛蒙特 · 深秋溪林', 23], // 76
    ['北海道 · 雪原孤树', 229], // 77
    ['长野 · 上高地', 173], // 78
    ['东京 · 四谷阶梯', 12], // 79
    ['山形 · 银山温泉', 213], // 80
    ['青森 · 奥入濑溪', 93], // 81
    ['多摩 · 圣迹樱丘', 219], // 82
    ['日本 · 樱花街道', 356], // 83
    ['日本 · 春日公园', 349], // 84
    ['日本 · 河畔花火', 17], // 85
    ['东京 · 参宫桥', 9], // 86
    ['京都 · 古窗垂樱', 341], // 87
    ['冰岛 · 红顶教堂', 10], // 88
    ['晴空 · 迎风斜树', 79], // 89
    ['山梨 · 忠灵塔', 292], // 90
    ['日本 · 樱花石阶', 346], // 91
    ['河口湖 · 晴空富士', 202], // 92
  ].map(([label,hue],i) => ({label, hue, bg: './bg/bg-'+String(i+1).padStart(2,'0')+'.jpg'}));
  const svg = (d, n=21) => '<svg aria-hidden="true" width="'+n+'" height="'+n+
    '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="'+d+'"/></svg>';
  const read = () => {
    let value;
    try { value = JSON.parse(localStorage.getItem(prefKey)); } catch {}
    return {skin: designs.some(d => d[0] === value?.skin) ? value.skin : 'voyage', tint: value?.tint !== false};
  };
  let pref = read(), hue = null, requested = '', current = null;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const center = document.querySelector('.cover-center');
  const scene = document.createElement('div');
  scene.className = 'v-scene';
  scene.setAttribute('aria-hidden','true');
  center.prepend(scene);
  const sun = document.createElement('span');
  sun.className = 'v-sun';
  sun.setAttribute('aria-hidden','true');
  sun.innerHTML = '<svg viewBox="0 0 100 100" stroke="#302517" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round"><path d="'+
    Array.from({length:28},(_,i)=>{const r=i%2?36:48;return(i?'L':'M')+(50+r*Math.cos(i*Math.PI/14))+' '+(50+r*Math.sin(i*Math.PI/14))}).join('')+
    'Z" fill="#ffdf5b"/><path d="M41 42v6M59 42v6m-20 7q11 16 22 0" fill="none" stroke-width="3.3"/><path d="M30 52h4m32 0h4" stroke="#f6905b" stroke-width="5"/></svg>';
  center.append(sun);
  const card = byId('checkinCardBtn');
  const sign = document.createElement('span');
  sign.className = 'v-sign';
  sign.append(card.querySelector('.checkin-icon'),byId('checkinLabel'));
  card.prepend(sign);
  const date = byId('checkinDate');
  function formatDate() {
    const [day, dow] = date.textContent.split(' ');
    if (!dow || date.children.length) return;
    const suffix = document.createElement('small');
    suffix.textContent = dow;
    date.replaceChildren(day+' ', suffix);
  }
  new MutationObserver(formatDate).observe(date,{childList:true});
  document.querySelectorAll('.cover-action-card').forEach(el => {
    el.insertAdjacentHTML('beforeend','<span class="v-arrow">'+svg('M4 12h16m-7-7 7 7-7 7',19)+'</span>');
  });
  byId('backCoverBtn').innerHTML = svg('M20 12H4m7-7-7 7 7 7');
  const gear =
    svg('m9 4 1-2h4l1 2 2 1 2-.2 2.2 3.5-1.4 1.9v3.6l1.4 1.9-2.2 3.5-2-.2-2 1-1 2h-4l-1-2-2-1-2 .2-2.2-3.5 1.4-1.9v-3.6L2.8 8.3 5 4.8z M15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0');
  byId('settingsBtn').innerHTML = gear;
  byId('coverSettingsBtn').querySelector('svg').outerHTML = gear;
  byId('coverStarBtn').querySelector('svg').outerHTML = svg('M12 6q-5-3-10-1v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14',23);
  const speaker = svg('M3 9h4l5-5v16l-5-5H3zM16 8.5q3.5 3.5 0 7M19 5.5q6.5 6.5 0 13',19);
  byId('phoneticBtn').lastElementChild.innerHTML = speaker;
  document.querySelector('.recall-example-head').lastElementChild.innerHTML = speaker+'美音';

  const row = document.createElement('button');
  row.type = 'button';
  row.id = 'vOpen';
  row.className = 'setting-row';
  row.setAttribute('aria-haspopup','dialog');
  row.innerHTML = '<b>界面风格</b><span id="vChoice"></span>';
  byId('themePillSwitch').closest('.setting-row').before(row);
  const picker = document.createElement('dialog');
  picker.id = 'vPicker';
  picker.setAttribute('aria-labelledby','vTitle');
  picker.innerHTML = '<div class="v-panel"><header><h3 id="vTitle">界面风格</h3><button type="button" class="icon-btn" id="vDone" aria-label="关闭风格选择">✕</button></header>'+
    '<div class="v-grid">'+designs.map(([key,name,,base,color,path])=>
      '<button type="button" data-look="'+key+'" style="--tile:'+base+';--glyph:'+color+'"><span>'+svg(path,23)+'</span>'+name+'</button>').join('')+
    '</div><label class="v-switch"><span>动态配色<small>根据壁纸调整点缀色，保留当前风格</small></span><input type="checkbox" id="vTint"></label></div>';
  document.body.append(picker);
  const tint = byId('vTint');
  const buttons = [...picker.querySelectorAll('[data-look]')];
  // Bound the luminance of the accent used for text and white-label buttons.
  // Only evaluate on a design/photo change. No image processing on card flips.
  function applyAccent(base) {
    const accent = pref.tint && hue != null ? hue : base;
    root.style.setProperty('--h',accent);
    const rgb = h => [0,8,4].map(n => {
      const k = (n + h / 30) % 12;
      return .47 - .37 * Math.max(-1,Math.min(k-3,9-k,1));
    });
    const seed = rgb(base);
    const tone = rgb(accent).map((c,i) => .74*c + .26*seed[i]);
    const weights = {sky:.94, lake:.28, journal:.48, ink:.56};
    const shade = pref.skin==='journal' ? [.49,.19,.14] : [.06,.11,.13];
    const mix = weights[pref.skin] || .78;
    const channels = tone.map((v,i)=>mix*v+(1-mix)*shade[i]);
    const linear = c => c <= .04045 ? c/12.92 : ((c+.055)/1.055)**2.4;
    const luminance = ([r,g,b]) => .2126*linear(r)+.7152*linear(g)+.0722*linear(b);
    while (luminance(channels) > .132) channels.forEach((v,i)=>channels[i]=v*.96);
    root.style.setProperty('--key','rgb('+channels.map(c=>Math.round(255*c)).join(',')+')');
  }
  function render() {
    const [skin,name,base] = designs.find(d=>d[0]===pref.skin);
    root.dataset.skin = skin;
    layoutHome(skin);
    root.style.setProperty('--seed',base);
    applyAccent(base);
    byId('vChoice').innerHTML = name + svg('m9 5 7 7-7 7',17);
    tint.checked = pref.tint;
    buttons.forEach(btn=>btn.setAttribute('aria-pressed',btn.dataset.look===skin));
    // Night defaults to dark until a user explicitly chooses a light/dark preference.
    if (themeFn) themeFn();
  }
  function save() {
    try { localStorage.setItem(prefKey,JSON.stringify(pref)); } catch {}
    render();
  }
  let themeFn, actions;
  row.onclick = () => {
    picker.showModal();
    picker.querySelector('[aria-pressed=true]').focus({preventScroll:true});
  };
  picker.onclick = e => { if (e.target===picker) picker.close(); };
  byId('vDone').onclick = () => picker.close();
  picker.onkeydown = e => e.stopPropagation();
  buttons.forEach(b => b.onclick = () => { pref.skin = b.dataset.look; save(); picker.close(); });
  tint.onchange = () => { pref.tint=tint.checked; save(); };
  window.addEventListener('storage', e=>{
    if (e.key===prefKey || e.key===null) { pref=read(); render(); }
  });
  // New, ungraded same-origin images get a small, saturation-weighted hue sample.
  function sample(img) {
    try {
      const c=document.createElement('canvas'); c.width=c.height=24;
      const ctx=c.getContext('2d');
      ctx.drawImage(img,0,0,24,24);
      const pixels=ctx.getImageData(0,0,24,24).data;
      const weights=Array(24).fill(0);
      for(let i=0;i<pixels.length;i+=4) {
        const r=pixels[i],g=pixels[i+1],b=pixels[i+2],max=Math.max(r,g,b),d=max-Math.min(r,g,b);
        if(d<16 || max<42) continue;
        const v=max===r?(g-b)/d:max===g?2+(b-r)/d:4+(r-g)/d;
        weights[(24+Math.round(4*v))%24]+=d;
      }
      const best=Math.max(...weights);
      return best?weights.indexOf(best)*15:null;
    } catch { return null; }
  }
  // Share a single shuffle across books. Only time spent away counts.
  const coverKey = 'vocab_cover_bg_meta_v1';
  const lastKey = 'vocab_last_cover_bg_idx';
  const cooldown = 5 * 60 * 1000;
  let memoryCover;
  function readCover() {
    try {
      const saved = JSON.parse(localStorage.getItem(coverKey));
      if (saved && typeof saved === 'object' && !Array.isArray(saved)) return saved;
      return {idx: parseInt(localStorage.getItem(lastKey),10)};
    } catch { return memoryCover || {}; }
  }
  function saveCover(meta) {
    memoryCover=meta;
    try {
      localStorage.setItem(coverKey,JSON.stringify(meta));
      localStorage.setItem(lastKey,String(meta.idx));
    } catch {}
  }
  function leaveCover() {
    const meta=readCover();
    meta.lastLeaveAt=Date.now();
    saveCover(meta);
  }
  function shuffle(indices,previous) {
    for (let i=indices.length-1;i>0;i--) {
      const j=Math.floor(Math.random()*(i+1));
      [indices[i],indices[j]]=[indices[j],indices[i]];
    }
    if (indices.length>1 && indices[0]===previous) {
      const j=1+Math.floor(Math.random()*(indices.length-1));
      [indices[0],indices[j]]=[indices[j],indices[0]];
    }
    return indices;
  }
  function pickCover(day,force=false) {
    const meta=readCover(), now=Date.now(), total=wallpapers.length;
    const valid=i=>Number.isInteger(i) && i>=0 && i<total;
    const rotate=force || !valid(meta.idx) || meta.day!==day ||
      (meta.lastLeaveAt>0 && now-meta.lastLeaveAt>=cooldown);
    const queue=meta.remaining;
    if (meta.total!==total || !Array.isArray(queue) || !queue.every(valid) ||
        queue.includes(meta.idx) || new Set(queue).size!==queue.length) {
      // When upgrading, count the current wallpaper as the first of this round.
      meta.remaining=shuffle(wallpapers.map((_,i)=>i).filter(i=>i!==meta.idx));
      meta.total=total;
    }
    if (rotate) {
      // An uncached request that only showed a fallback still needs a turn.
      if (meta.offlineFor && wallpapers[meta.idx]?.bg===meta.offlineFor) {
        meta.remaining.push(meta.idx);
        delete meta.offlineFor;
      }
      if (!meta.remaining.length) meta.remaining=shuffle(wallpapers.map((_,i)=>i),meta.idx);
      meta.previous=meta.offlineBg || wallpapers[meta.idx]?.bg;
      delete meta.offlineBg;
      meta.idx=meta.remaining.shift();
      meta.pickedAt=now;
      meta.day=day;
    }
    meta.lastLeaveAt=0;
    saveCover(meta);
    return wallpapers[meta.idx];
  }
  // Choose an available photo before the worker substitutes a different image.
  // The caption and accent must both describe the photo that is actually shown.
  async function offlinePhoto(url) {
    try {
      const cache = await caches.open('cet4-bg-v1');
      const urls = new Set((await cache.keys()).map(req=>req.url.split('?')[0]));
      const available = wallpapers.filter(w=>urls.has(new URL(w.bg,document.baseURI).href));
      const exact=available.find(w=>w.bg===url);
      if (exact) return exact;
      if (!available.length) available.push(wallpapers[0]);
      // If disconnected, rotate through cached alternatives without fetching the library.
      const meta=readCover();
      if (meta.offlineFor===url && available.some(w=>w.bg===meta.offlineBg)) {
        return available.find(w=>w.bg===meta.offlineBg);
      }
      const remaining=meta.remaining || [];
      const next=remaining.find(i=>available.includes(wallpapers[i]));
      // Only repeat cached images once none of the remaining photos are available.
      const ids=available.map(w=>w.bg);
      let left=(meta.offlineLeft || []).filter(bg=>ids.includes(bg));
      if (!left.length || left[0]===meta.previous) left=shuffle(ids,meta.previous);
      const bg=next==null ? left.shift() : wallpapers[next].bg;
      if (wallpapers[meta.idx]?.bg===url) {
        meta.remaining=remaining.filter(i=>i!==next);
        saveCover({...meta,offlineFor:url,offlineBg:bg,offlineLeft:left});
      }
      return available.find(w=>w.bg===bg);
    } catch { return null; }
  }
  let fallback;
  async function wallpaper(url) {
    if(url===requested && !(fallback && navigator.onLine)) {
      if(fallback) byId('coverPeriodLabel').textContent=fallback.label;
      return;
    }
    requested=url;
    fallback=null;
    if(!navigator.onLine && navigator.serviceWorker?.controller) {
      const photo = await offlinePhoto(url);
      if(requested!==url) return;
      if(photo && photo.bg!==url) {
        fallback=photo;
        byId('coverPeriodLabel').textContent=photo.label;
      }
    }
    const source=fallback?.bg || url;
    const img=new Image();
    img.alt='';
    img.onload=()=>{
      if(requested!==url) return;
      if (source===url) {
        const meta=readCover();
        if (meta.offlineFor===url) {
          delete meta.offlineFor;
          delete meta.offlineBg;
          saveCover(meta);
        }
      }
      const old=current;
      current=img;
      const n=Number(source.match(/bg-(\d+)\.jpg/i)?.[1]);
      showScene(n-1);
      hue=wallpapers[n-1]?.hue ?? sample(img);
      applyAccent(Number(root.style.getPropertyValue('--seed')));
      scene.append(img);
      if(old && !reduce.matches && img.animate) {
        const fade=img.animate([{opacity:0},{opacity:1}],{duration:520,easing:'ease-out'});
        fade.onfinish=fade.oncancel=()=>old.remove();
      } else old?.remove();
    };
    img.onerror=()=>{ if(requested===url) requested=''; };
    img.src=source;
  }
  function pulse(el,frames,ms) {
    if(el?.animate && !reduce.matches) el.animate(frames,{duration:ms,easing:'ease-out'});
  }
  function voice(control) {
    const el = control || ['spellPhoneBtn','sdPhoneBtn','detailPhoneBtn','phoneticBtn'].map(byId).find(b=>b?.getClientRects().length);
    pulse(el,[{boxShadow:'0 0 0 0 var(--primary-soft)'},{boxShadow:'0 0 0 10px transparent'}],540);
  }
  function audio(player,el) {
    player.addEventListener(player.tagName==='AUDIO'?'playing':'start',()=>voice(el),{once:true});
  }
  function listIcon(isCard) {
    return svg(isCard?'M8 5h13M8 12h13M8 19h13M3 5h.5M3 12h.5M3 19h.5':'M3 5h18v14H3zM7 9h10M7 13h6');
  }
  // Mountain journal. A photo caption is a listening exercise, independent of the active book.
  const vocabulary = [
    'blossom n. 花朵', 'sanctuary n. 圣地，庇护所', 'gateway n. 入口', 'autumn n. 秋天',
    'reflection n. 倒影，反思', 'tranquil adj. 宁静的', 'bamboo n. 竹子', 'shelter n. 遮蔽处',
    'village n. 村庄', 'drizzle n. 毛毛雨', 'encounter n. 偶遇', 'coast n. 海岸',
    'suspension n. 悬挂，暂停', 'journey n. 旅程', 'span n. 跨度', 'spectrum n. 光谱',
    'canyon n. 峡谷', 'valley n. 山谷', 'monument n. 纪念碑', 'winding adj. 蜿蜒的',
    'beacon n. 灯塔', 'glacier n. 冰川', 'avenue n. 林荫道', 'skyline n. 城市天际线',
    'pavement n. 铺砌的路面', 'residence n. 住宅', 'glimmer n. 微光', 'shore n. 海滨',
    'steep adj. 陡峭的', 'meadow n. 草地', 'serenity n. 宁静，安详', 'summit n. 山顶',
    'island n. 岛屿', 'tide n. 潮汐', 'lush adj. 草木茂盛的', 'azure adj. 蔚蓝的',
    'cliff n. 悬崖', 'crystal n. 水晶', 'ridge n. 山脊', 'arch n. 拱门',
    'horizon n. 地平线', 'cove n. 小海湾', 'aurora n. 极光', 'radiance n. 光辉',
    'galaxy n. 星系', 'infinite adj. 无边无际的', 'peak n. 山峰', 'bubble n. 气泡',
    'intersection n. 十字路口', 'canal n. 运河', 'mist n. 薄雾', 'temple n. 寺庙',
    'dawn n. 黎明', 'magnificent adj. 壮丽的', 'glow n. 柔和的光', 'twilight n. 暮色',
    'pond n. 池塘', 'landmark n. 地标', 'literature n. 文学', 'idyllic adj. 田园诗般的',
    'waterfall n. 瀑布', 'metropolis n. 大都市', 'liberty n. 自由', 'corner n. 街角',
    'flow v. 流动', 'vibrant adj. 充满活力的', 'float v. 漂浮', 'snowfall n. 降雪',
    'heritage n. 遗产', 'dusk n. 黄昏', 'terrace n. 梯田', 'bloom v. 开花',
    'ascend v. 上升', 'garden n. 花园', 'mirror n. 镜子', 'stream n. 溪流',
    'solitude n. 独处', 'wilderness n. 荒野', 'stairway n. 楼梯', 'lantern n. 灯笼',
    'brook n. 小溪', 'slope n. 斜坡', 'petal n. 花瓣', 'spring n. 春天',
    'sparkle v. 闪耀', 'crossing n. 道口', 'frame n. 窗框，边框', 'chapel n. 小教堂',
    'breeze n. 微风', 'grace n. 优雅，风度', 'path n. 小径', 'majestic adj. 雄伟的'
  ];
  const q = sel => document.querySelector(sel);
  const logo = '<svg width="34" height="34" viewBox="0 0 36 36" fill="currentColor" aria-hidden="true"><path d="M2 10Q11 10 16.8 17V31Q10 25 2 25Z M34 10Q25 10 19.2 17V31Q26 25 34 25Z"/><circle cx="18" cy="8" r="5" fill="#ffca72"/></svg>';
  const pin = svg('M19.5 10c0 5.6-7.5 12-7.5 12S4.5 15.6 4.5 10a7.5 7.5 0 1 1 15 0Zm-5 0a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0Z',16);
  const flame = '<svg width="23" height="26" viewBox="0 0 24 28" fill="none" aria-hidden="true"><path fill="#e6743c" d="M10 1c1 6-7 9-7 16a9 9 0 0 0 18 0c0-4-2-7-4-8 0 2-1 4-2 4 2-4 0-10-5-12Z"/><path fill="#ffcf78" d="M12 14c0 3-4 4-4 8a4 4 0 0 0 8 0c0-3-1-5-4-8Z"/></svg>';
  const chevron = svg('m9 5 7 7-7 7',18);
  const tick = svg('m5 12 4 4L19 6',18);
  const cycle = svg('M20 5v5h-5M4 19v-5h5M4.5 9a8 8 0 0 1 14.9-1l.6 2m-16 4 .6 2a8 8 0 0 0 14.9-1',19);
  const page = q('.cover-inner'), bottom = q('.cover-bottom-area');
  const landscape = document.createElement('section');
  landscape.className = 'journey landscape';
  landscape.innerHTML = '<header class="journey-mast"><div>'+logo+'就背单词</div></header>'+
    '<div class="scene-caption" aria-live="polite"><div><span lang="en" id="landWord"></span>'+
    '<button id="landSpeak" type="button" aria-label="朗读风景词">'+speaker+'</button></div><div id="landMeaning"></div></div>'+
    '<div class="scene-footer"><span>'+pin+'</span><button type="button" id="landNext" aria-label="换张壁纸" title="换张壁纸">'+cycle+'</button></div>';
  page.prepend(landscape);
  const journal = document.createElement('section');
  journal.className = 'journey journal';
  journal.innerHTML = '<div class="week-head"><div>'+flame+'连续签到 <strong id="signedDays"></strong> 天</div>'+
    '<span id="signedToday">'+tick+'已签到</span></div><div id="weekDates" aria-label="本周签到"></div>'+
    '<div class="book-line"><button id="activeBook" type="button">'+chevron+'</button><button id="changeMode" type="button">'+
    svg('M4 8h16l-4-4M20 16H4l4 4',15)+'</button></div>'+
    '<div class="book-progress"><span id="learnedTotal"></span><span id="learnedToday"></span></div>'+
    '<div class="book-track"><div id="bookFill"></div></div>';
  bottom.prepend(journal);
  const slots = [
    [scene,landscape], [byId('coverSearchBtn'), q('.journey-mast')], [byId('coverAvatarBtn'),q('.journey-mast')],
    [byId('coverPeriodLabel'),q('.scene-footer span')], [card,q('.week-head')],
    [q('.cover-book-title'),byId('activeBook'),true], [byId('coverModeLabel'),byId('changeMode'),true]
  ].map(([el,to,first])=>{
    const anchor = document.createComment('slot');
    el.before(anchor);
    return {el,to,first,anchor};
  });
  let wideLayout;
  function layoutHome(skin) {
    const active = skin === 'voyage';
    if (active === wideLayout) return;
    wideLayout = active;
    for (const {el,to,first,anchor} of slots) {
      if (!active) anchor.after(el);
      else if (first) to.prepend(el);
      else to.append(el);
    }
  }
  byId('landNext').onclick = () => actions?.shuffle();
  byId('landSpeak').onclick = e => actions?.listen(byId('landWord').textContent,e.currentTarget);
  byId('activeBook').onclick = byId('changeMode').onclick = () => byId('coverBookBtn').click();
  function showScene(i) {
    const caption = vocabulary[i] || '';
    const split = caption.indexOf(' ');
    byId('landWord').textContent = caption.slice(0,split);
    byId('landMeaning').textContent = caption.slice(split+1);
    byId('landSpeak').setAttribute('aria-label','朗读 '+byId('landWord').textContent);
    byId('landSpeak').disabled = !caption;
    landscape.dataset.length = split > 9 ? 'long' : 'normal';
  }
  const learnText = q('#coverLearnBtn .cover-action-en span');
  const reviewText = q('#coverReviewBtn .cover-action-en span');
  const addLine = id => {
    const line = document.createElement('span');
    line.className = 'journey task-note';
    byId(id).append(line);
    return line;
  };
  const learnNote = addLine('coverLearnBtn'), reviewNote = addLine('coverReviewBtn');
  function summary({today,checked,streak,dates,total,knownCnt,todayDone,todayGoal,todayLeft,dueCnt,unit}) {
    byId('signedDays').textContent = streak;
    byId('signedToday').hidden = !checked;
    const d = new Date(today+'T12:00:00');
    d.setDate(d.getDate()-(d.getDay()+6)%7);
    const cells = [];
    for (const day of '一二三四五六日') {
      const key = [d.getFullYear(), String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');
      const cell = document.createElement('span');
      cell.className = (dates[key] ? 'signed ' : '')+(today===key ? 'today' : '');
      cell.setAttribute('aria-label',key+(today===key?' 今天':'')+(dates[key]?' 已签到':''));
      cell.innerHTML = '<small>周'+day+'</small><b>'+(dates[key] ? tick : d.getDate())+'</b>';
      cells.push(cell);
      d.setDate(d.getDate()+1);
    }
    byId('weekDates').replaceChildren(...cells);
    byId('learnedTotal').textContent = '已学 '+knownCnt+' / '+total+' '+unit;
    byId('learnedToday').textContent = '今日新学 '+todayDone+(todayGoal ? ' / '+todayGoal : '')+' '+unit;
    byId('bookFill').style.width = (knownCnt / total * 100)+'%';
    learnText.textContent = todayGoal ? '今日待学' : '全书待学';
    reviewText.textContent = '到期复习';
    learnNote.textContent = todayLeft ? (knownCnt || todayDone ? '继续学习' : '开始学习') : knownCnt===total ? '已学完' : '目标达成';
    reviewNote.textContent = dueCnt ? '开始复习' : '查看安排';
    for(const id of ['coverLearnBtn','coverReviewBtn']) byId(id).dataset.unit=unit;
  }

  // Keep dialog focus within the visible layer, including search → spelling and plan → target.
  const layers = ['settingsModal','avatarModal','bookModal','planTargetModal','searchModal','spellModal','movePosModal'].map(byId);
  const previousFocus = new Map();
  let top = null;
  function updateLayers() {
    const next = layers.filter(el=>el.classList.contains('open')).pop() || null;
    if (top === next) return;
    const restore = previousFocus.get(top);
    if (next && !previousFocus.has(next)) previousFocus.set(next,document.activeElement);
    for (const layer of layers) if (!layer.classList.contains('open')) previousFocus.delete(layer);
    top = next;
    for (const el of [byId('coverView'),byId('studyApp'),...layers]) el.inert = !!top && top !== el;
    if (restore?.isConnected && restore.getClientRects().length && (!top || top.contains(restore))) {
      restore.focus({preventScroll:true});
    } else if (top && !top.contains(document.activeElement)) {
      const target = top.querySelector('[role=dialog]') || top;
      target.tabIndex = -1;
      target.focus({preventScroll:true});
    }
  }
  const observer = new MutationObserver(updateLayers);
  layers.forEach(el=>observer.observe(el,{attributes:true,attributeFilter:['class']}));
  byId('bookSearchInput').setAttribute('aria-label','搜索整本词书');
  for(const [id,label] of [['spellModal','拼写练习'],['searchModal','查词']]){
    const el=byId(id);
    el.setAttribute('role','dialog'); el.setAttribute('aria-modal','true'); el.setAttribute('aria-label',label);
  }
  byId('closeBookModalBtn').innerHTML = byId('backCoverBtn').innerHTML;
  byId('spellSpeakTopBtn').innerHTML = speaker;
  byId('spellSpeakTopBtn').setAttribute('aria-label','重听发音');
  byId('closeSettingsBtn').innerHTML = byId('vDone').innerHTML = svg('M6 6l12 12M6 18 18 6',18);
  q('[data-theme-opt=light]').innerHTML = svg('M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M19 5l-1.5 1.5m-11 11L5 19',16)+'明';
  q('[data-theme-opt=dark]').innerHTML = svg(designs.find(d=>d[0]==='night')[5],16)+'暗';
  byId('coverBookBtn').querySelector('span').textContent = '学习计划';
  byId('coverSettingsBtn').querySelector('span').textContent = '设置';
  byId('closePlanTargetBtn').innerHTML = byId('vDone').innerHTML;
  byId('bookModeSwitch').querySelectorAll('button').forEach(b=>b.insertAdjacentHTML('afterbegin',
    b.dataset.mode==='speed' ? svg('M14 2 4 14h7l-1 8 10-12h-7Z',17) : svg('M12 6q-5-3-10-1v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14',17)));
  const quick = q('.plan-swipe-hint');
  quick.innerHTML = '<button type="button" aria-label="上一页词书">'+svg('m15 6-6 6 6 6',16)+'</button>左右滑动查看词书<button type="button" aria-label="下一页词书">'+chevron+'</button>';
  quick.querySelectorAll('button').forEach((el,i)=>el.onclick=()=>{
    const track = byId('planBookTrack');
    track.scrollBy({left:(i?1:-1)*track.clientWidth*.85,behavior:reduce.matches?'instant':'smooth'});
  });

  const star = svg('m12 3 2.75 5.7 6.3.9-4.55 4.47 1.07 6.35L12 17.45l-5.57 2.97 1.07-6.35L2.95 9.6l6.3-.9Z',17);
  for (const id of ['detailPhoneBtn','sdPhoneBtn','spellPhoneBtn']) byId(id).lastElementChild.innerHTML=speaker;
  function keyboardButton(el) {
    el.tabIndex=0;
    el.setAttribute('role','button');
    el.addEventListener('keydown',e=>{
      if (e.target!==el || !['Enter',' '].includes(e.key)) return;
      e.preventDefault();
      if(!e.repeat) el.click();
    });
  }
  keyboardButton(byId('spellCloze'));
  function bookCover(btn,book) {
    const alternate = document.createElement('span');
    alternate.className='edition';
    alternate.setAttribute('aria-hidden','true');
    const code = book.id==='kaoyan-words' ? '考研' : book.id.startsWith('cet6') ? 'CET 6' : 'CET 4';
    const kind = book.title.slice(2);
    alternate.innerHTML = '<span>'+code+'</span><strong>'+kind+'</strong><small>'+book.total+' '+(book.id.includes('phrases')?'条':'词')+'</small>';
    btn.append(alternate);
  }
  render();
  return {wallpapers,wallpaper,pickCover,leaveCover,audio,listIcon,summary,keyboardButton,bookCover,star,speaker,tick,bind(fn,handlers){themeFn=fn;actions=handlers;}, mode(fallback){
    try { if(pref.skin==='night' && !localStorage.getItem('cet4_home_theme')) return 'dark'; } catch {}
    return fallback;
  }};
})();
