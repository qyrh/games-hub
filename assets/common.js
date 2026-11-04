/* =====================================================================
   棋牌游戏中心 · 共享库
   DOM / 浮层 / 音效 / 存储 / 随机数 / 通用 Alpha-Beta 搜索引擎
   ===================================================================== */
(function () {
  'use strict';

  const C = {};

  /* ---------- 安全随机数（crypto 优先，xorshift 兜底） ---------- */
  const _randBuf = new Uint32Array(1);
  let _fbState = (Date.now() ^ 0x9e3779b9) >>> 0;
  C.rand = function () {
    if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
      crypto.getRandomValues(_randBuf);
      return _randBuf[0] / 4294967296;
    }
    _fbState ^= _fbState << 13; _fbState >>>= 0;
    _fbState ^= _fbState >> 17;
    _fbState ^= _fbState << 5; _fbState >>>= 0;
    return _fbState / 4294967296;
  };

  /* ---------- DOM ---------- */
  const $ = (sel, root) => (root || document).querySelector(sel);
  const $$ = (sel, root) => Array.from((root || document).querySelectorAll(sel));

  function h(tag, attrs) {
    const el = document.createElement(tag);
    if (attrs) {
      for (const k in attrs) {
        const v = attrs[k];
        if (v == null) continue;
        if (k === 'class') el.className = v;
        else if (k === 'text') el.textContent = v;
        else if (k === 'style' && typeof v === 'object') Object.assign(el.style, v);
        else if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2), v);
        else el.setAttribute(k, String(v));
      }
    }
    for (let i = 2; i < arguments.length; i++) {
      const c = arguments[i];
      if (c == null) continue;
      if (Array.isArray(c)) c.forEach(x => x != null && el.appendChild(typeof x === 'string' ? document.createTextNode(x) : x));
      else el.appendChild(typeof c === 'string' ? document.createTextNode(c) : c);
    }
    return el;
  }
  C.$ = $; C.$$ = $$; C.h = h;

  /* ---------- 存储 ---------- */
  C.store = {
    get(key, def) {
      try { const v = localStorage.getItem('qp_' + key); return v == null ? def : JSON.parse(v); }
      catch { return def; }
    },
    set(key, val) { try { localStorage.setItem('qp_' + key, JSON.stringify(val)); } catch {} }
  };

  /* ---------- 可复现随机数（谜题生成用，mulberry32） ---------- */
  C.rng = function (seed) {
    let a = (seed >>> 0) || 1;
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  };
  C.shuffle = function (arr, rnd) {
    rnd = rnd || C.rand;
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(rnd() * (i + 1));
      const t = arr[i]; arr[i] = arr[j]; arr[j] = t;
    }
    return arr;
  };
  C.clone = obj => (typeof structuredClone === 'function' ? structuredClone(obj) : JSON.parse(JSON.stringify(obj)));

  /* ---------- 时间 ---------- */
  C.sleep = ms => new Promise(r => setTimeout(r, ms));
  C.now = () => performance.now();

  /* ---------- Toast ---------- */
  let toastWrap = null;
  C.toast = function (msg, type, ms) {
    if (!toastWrap) { toastWrap = h('div', { class: 'toast-wrap' }); document.body.appendChild(toastWrap); }
    const t = h('div', { class: 'toast' + (type ? ' ' + type : ''), text: String(msg) });
    toastWrap.appendChild(t);
    setTimeout(() => { t.style.transition = 'opacity .25s'; t.style.opacity = '0'; setTimeout(() => t.remove(), 260); }, ms || 1600);
  };

  /* ---------- 浮层 ---------- */
  C.modal = function (opts) {
    const ov = h('div', { class: 'overlay' });
    const m = h('div', { class: 'modal' },
      opts.title ? h('h2', { text: opts.title }) : null,
      h('div', { class: 'mbody' })
    );
    m.querySelector('.mbody').append(...[].concat(opts.nodes || opts.html || '').flatMap(x =>
      typeof x === 'string' ? Array.from(document.createRange().createContextualFragment(x).childNodes) : [x]
    ));
    const btns = h('div', { class: 'mbtns' });
    (opts.actions && opts.actions.length ? opts.actions : [{ label: '知道了', primary: true }]).forEach(a => {
      btns.appendChild(h('button', {
        class: 'btn' + (a.primary ? ' primary' : '') + (a.danger ? ' danger' : '') + (a.ghost ? ' ghost' : ''),
        text: a.label,
        onclick: () => { if (!a.onClick || a.onClick(close) !== false) close(); }
      }));
    });
    m.appendChild(btns);
    ov.appendChild(m);
    ov.addEventListener('click', e => { if (e.target === ov) close(); });
    function close() { ov.remove(); if (opts.onClose) opts.onClose(); }
    document.body.appendChild(ov);
    return { close, el: m };
  };
  C.alert = (title, html) => new Promise(res => {
    C.modal({ title, html, actions: [{ label: '好的', primary: true, onClick: () => res(true) }], onClose: () => res(false) });
  });
  C.confirm = (title, html) => new Promise(res => {
    let done = false;
    const fin = v => { if (!done) { done = true; res(v); } };
    C.modal({
      title, html,
      actions: [
        { label: '取消', ghost: true, onClick: () => fin(false) },
        { label: '确定', primary: true, onClick: () => fin(true) }
      ],
      onClose: () => fin(false)
    });
  });

  /* ---------- 音效（WebAudio 合成，无外部资源） ---------- */
  let actx = null;
  let muted = C.store.get('mute', false);
  function ac() {
    if (!actx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      actx = new AC();
    }
    if (actx.state === 'suspended') actx.resume();
    return actx;
  }
  function tone(freq, dur, type, gain, when, slide) {
    if (muted) return;
    const a = ac(); if (!a) return;
    const t0 = a.currentTime + (when || 0);
    const o = a.createOscillator(), g = a.createGain();
    o.type = type || 'sine';
    o.frequency.setValueAtTime(freq, t0);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(40, slide), t0 + dur);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(gain || 0.1, t0 + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g); g.connect(a.destination);
    o.start(t0); o.stop(t0 + dur + 0.03);
  }
  function noise(dur, gain, when, hp) {
    if (muted) return;
    const a = ac(); if (!a) return;
    const t0 = a.currentTime + (when || 0);
    const n = Math.floor(a.sampleRate * dur);
    const buf = a.createBuffer(1, n, a.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = (C.rand() * 2 - 1) * (1 - i / n);
    const src = a.createBufferSource(); src.buffer = buf;
    const f = a.createBiquadFilter(); f.type = hp ? 'highpass' : 'lowpass'; f.frequency.value = hp || 900;
    const g = a.createGain(); g.gain.value = gain || 0.08;
    src.connect(f); f.connect(g); g.connect(a.destination);
    src.start(t0);
  }
  C.sfx = {
    get muted() { return muted; },
    toggle() { muted = !muted; C.store.set('mute', muted); return muted; },
    click() { tone(720, 0.05, 'triangle', 0.05); },
    place() { tone(300, 0.07, 'triangle', 0.14, 0, 180); },
    capture() { tone(240, 0.1, 'square', 0.07); tone(160, 0.14, 'sine', 0.12, 0.02); noise(0.1, 0.05, 0, 2000); },
    card() { noise(0.07, 0.09, 0, 2600); },
    dice() { for (let i = 0; i < 4; i++) noise(0.035, 0.06, i * 0.06, 1800); },
    bad() { tone(220, 0.18, 'sawtooth', 0.06, 0, 140); },
    good() { tone(523, 0.1, 'sine', 0.1); tone(659, 0.1, 'sine', 0.1, 0.09); tone(784, 0.16, 'sine', 0.11, 0.18); },
    win() { [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.16, 'triangle', 0.11, i * 0.11)); noise(0.3, 0.04, 0.44, 4000); },
    lose() { [392, 330, 262, 196].forEach((f, i) => tone(f, 0.18, 'sine', 0.1, i * 0.13)); }
  };

  /* ---------- 画布（高分屏适配） ---------- */
  C.hidpiCanvas = function (canvas, w, h) {
    const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    canvas.style.width = w + 'px';
    canvas.style.height = h + 'px';
    const ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return ctx;
  };
  C.fitSize = function (maxW, maxH, ratio) {  // ratio = w/h
    const w = Math.min(maxW, (maxH || maxW) * ratio);
    return { w: Math.floor(w), h: Math.floor(w / ratio) };
  };

  /* ---------- 触点坐标 ---------- */
  C.evPos = function (e, canvas) {
    const r = canvas.getBoundingClientRect();
    const t = e.touches ? (e.touches[0] || e.changedTouches[0]) : e;
    return { x: t.clientX - r.left, y: t.clientY - r.top };
  };

  /* ---------- 通用 Alpha-Beta 搜索（迭代加深 + 限时）
     约定：
       - 状态 s 必含 s.turn（当前行动方）
       - moves(s)        → 行动方合法着法数组
       - apply(s, m)     → 原地落子并切换 s.turn
       - undo(s, m)      → 撤销并恢复（可选；无则需提供 clone 且用克隆推进）
       - evaluate(s)     → 从 s.turn（行动方）视角的分数，越大越好，|v| < 100000
       - over(s)         → 终局判定：null/'W'(行动方胜)/'L'(行动方负)/'D'(和)
       - quiesce(s,a,b,p) → 可选：叶子静态搜索（吃子延伸），需自管 apply/undo 与限时抛 ABORT
       - noMoves         → 无着法时的结果：'L' 负 / 'D' 和 / 'eval'（默认按 evaluate）
       - hash(s)         → 可选：Zobrist 整数键（启用置换表）
       - moveKey(m)      → 可选：着法字符串键（启用杀手着法 + 历史启发）
     返回 { move, score, depth, nodes, ms, ttHits }，超时采用最后完整深度
  ---------- */
  C.search = function (o) {
    const MATE = 1000000;
    const start = C.now();
    const deadline = start + (o.timeMs || 600);
    const maxDepth = o.maxDepth || 8;
    const noiseAmt = o.noise || 0;
    const useUndo = typeof o.undo === 'function' && typeof o.apply === 'function';
    const clone = o.clone || C.clone;
    /* 置换表 / 杀手着法 / 历史启发（开源引擎标配：Stockfish、Eleeye 同源技术） */
    const useTT = typeof o.hash === 'function';
    const TT = o.tt || new Map();
    const TT_MAX = 160000;
    let ttHits = 0;
    const useK = typeof o.moveKey === 'function';
    const killers = o.killers || [];        // ply → [k1, k2]
    const hist = o.hist || new Map();       // moveKey → 剪枝权重
    let nodes = 0;

    const rootOver = o.over ? o.over(o.root) : null;
    if (rootOver) return { move: null, score: rootOver === 'W' ? MATE : rootOver === 'L' ? -MATE : 0, depth: 0, nodes: 0, ms: 0, over: rootOver };
    let rootMoves = o.moves(o.root);
    if (!rootMoves || rootMoves.length === 0) return { move: null, score: 0, depth: 0, nodes: 0, ms: 0, over: 'D' };
    if (rootMoves.length === 1 && o.fastRoot !== false) {
      return { move: rootMoves[0], score: 0, depth: 1, nodes: 1, ms: 0 };
    }

    let scored = rootMoves.map(m => ({ m, s: 0 }));
    let best = { move: scored[0].m, score: -Infinity, depth: 0 };
    const ABORT = { abort: true };

    function negamax(s, depth, alphaIn, beta, ply) {
      nodes++;
      const t = o.over ? o.over(s) : null;
      if (t === 'W') return MATE - ply;
      if (t === 'L') return -MATE + ply;
      if (t === 'D') return 0;
      let alpha = alphaIn;
      /* —— 置换表探测（杀棋分数不跨 ply 复用，防距离失真） —— */
      let h = 0, ttKey = null;
      if (useTT) {
        h = o.hash(s);
        const e = TT.get(h);
        if (e) {
          ttKey = e.mk;
          if (e.depth >= depth && Math.abs(e.score) < MATE - 2000) {
            ttHits++;
            if (e.flag === 0) return e.score;
            if (e.flag === 1 && e.score > alpha) alpha = e.score;
            if (e.flag === 2 && e.score < beta) beta = e.score;
            if (alpha >= beta) return e.score;
          }
        }
      }
      if (depth <= 0) {
        if (o.quiesce) return o.quiesce(s, alpha, beta, ply);
        let v = o.evaluate(s);
        if (noiseAmt) v += (C.rand() * 2 - 1) * noiseAmt;
        return v;
      }
      let ms = o.moves(s);
      if (!ms || ms.length === 0) {
        const nm = typeof o.noMoves === 'function' ? o.noMoves(s) : o.noMoves;
        if (nm === 'L') return -MATE + ply;
        if (nm === 'D') return 0;
        return o.evaluate(s);
      }
      if (o.order) ms = o.order(s, ms, ply);
      /* —— 置换表着法 / 杀手 / 历史提权 —— */
      if (useK || ttKey) {
        const ks = killers[ply];
        for (let i = 0; i < ms.length; i++) {
          const m = ms[i];
          const k = useK ? o.moveKey(m) : '';
          let bonus = 0;
          if (ttKey && k === ttKey) bonus = 1e6;
          else if (ks && (ks[0] === k || ks[1] === k)) bonus = 5e5;
          else if (useK) bonus = (hist.get(k) || 0) * 40;
          m._kb = bonus;
        }
        ms.sort((a, b) => (b._kb || 0) - (a._kb || 0) || (b.o || 0) - (a.o || 0));
      }
      const alphaOrig = alpha;
      let bestV = -Infinity, bestMk = null;
      for (let i = 0; i < ms.length; i++) {
        if ((nodes & 511) === 0 && C.now() > deadline) throw ABORT;
        const m = ms[i];
        let child, v;
        if (useUndo) {
          o.apply(s, m); child = s;
          try { v = -negamax(child, depth - 1, -beta, -alpha, ply + 1); }
          finally { o.undo(s, m); }
        } else {
          child = clone(s); o.apply(child, m);
          v = -negamax(child, depth - 1, -beta, -alpha, ply + 1);
        }
        if (v > bestV) { bestV = v; if (useK) bestMk = o.moveKey(m); }
        if (v > alpha) alpha = v;
        if (alpha >= beta) {
          /* 静着剪枝 → 记杀手 + 历史 */
          if (useK && !m.cap) {
            const k = o.moveKey(m);
            const ks2 = killers[ply] || (killers[ply] = [null, null]);
            if (ks2[0] !== k) { ks2[1] = ks2[0]; ks2[0] = k; }
            hist.set(k, (hist.get(k) || 0) + depth * depth);
          }
          break;
        }
      }
      const fin = bestV === -Infinity ? o.evaluate(s) : bestV;
      /* —— 置换表存储（杀棋范围不入表） —— */
      if (useTT && bestV !== -Infinity && Math.abs(fin) < MATE - 2000) {
        const flag = fin <= alphaOrig ? 2 : fin >= beta ? 1 : 0;
        if (TT.size > TT_MAX) TT.clear();
        TT.set(h, { depth, flag, score: fin, mk: bestMk });
      }
      return fin;
    }

    for (let d = 1; d <= maxDepth; d++) {
      let completed = true;
      let localBest = null;
      let alpha = -Infinity;
      try {
        for (const en of scored) {
          let child, v;
          if (useUndo) {
            o.apply(o.root, en.m); child = o.root;
            try { v = -negamax(child, d - 1, -Infinity, -alpha, 1); }
            finally { o.undo(o.root, en.m); }
          } else {
            child = clone(o.root); o.apply(child, en.m);
            v = -negamax(child, d - 1, -Infinity, -alpha, 1);
          }
          en.s = v;
          if (!localBest || v > localBest.s) localBest = { m: en.m, s: v };
          if (v > alpha) alpha = v;
          if (C.now() > deadline && d > 1) { completed = false; break; }
        }
      } catch (err) {
        if (err && err.abort) { completed = false; }
        else throw err;
      }
      if (localBest && (completed || d === 1)) best = { move: localBest.m, score: localBest.s, depth: d };
      if (!completed) break;
      scored.sort((a, b) => b.s - a.s);
      if (best.score >= MATE - 100 || best.score <= -MATE + 100) break;
    }
    if (best.depth === 0) best = { move: scored[0].m, score: 0, depth: 1 };
    return { move: best.move, score: best.score, depth: best.depth, nodes, ms: Math.round(C.now() - start), ttHits };
  };

  /* ---------- 页面壳 ---------- */
  C.shell = function (opts) {
    const app = h('div', { class: 'app' });
    const actionsEl = h('div', { class: 'abar-actions' });
    (opts.barActions || []).forEach(b => {
      actionsEl.appendChild(h('button', {
        class: 'iconbtn' + (b.on ? ' on' : ''),
        text: b.label, onclick: b.onClick
      }));
    });
    const back = opts.noBack ? null : h('button', { class: 'back', onclick: () => location.href = opts.backHref || 'index.html' }, '‹ 中心');
    const appbar = h('header', { class: 'appbar' },
      back,
      h('h1', { text: opts.title || '棋牌游戏中心' }),
      actionsEl
    );
    app.appendChild(appbar);
    const main = h('main', { class: 'main', id: 'main' });
    app.appendChild(main);
    const status = h('footer', { class: 'statusbar', id: 'status' });
    status.textContent = opts.status || '';
    app.appendChild(status);
    const acts = h('div', { class: 'actions', id: 'actions' });
    app.appendChild(acts);
    document.body.appendChild(app);
    return { app, appbar, main, status, actions: acts };
  };

  /* ---------- 结果浮层 ---------- */
  C.result = function (opts) {  // {win, title, detail, again:fn, againLabel}
    C.modal({
      title: opts.title || (opts.win ? '🎉 胜利' : '💀 惜败'),
      html: (opts.detail || '') + (opts.stats ? `<div style="margin-top:8px;font-size:12px;color:var(--ink-3)">${opts.stats}</div>` : ''),
      actions: [
        ...(opts.again ? [{ label: opts.againLabel || '再来一局', primary: true, onClick: () => { opts.again(); } }] : []),
        { label: '返回中心', ghost: true, onClick: () => { location.href = 'index.html'; } }
      ]
    });
    if (opts.win) C.sfx.win(); else C.sfx.lose();
  };

  window.C = C;
})();
