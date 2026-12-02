/* play.js — answers that matter inside the page (Dec 2026).
 *
 * Opt-in: render_lesson.py links it only when a lesson uses `shape:` or a
 * play key (name/echo/worked/model/seed). Loads after guide.js, before
 * student.js. It never creates, removes or renames an answer box, so
 * student.js's save fingerprint is untouched. The one place it writes a
 * box's value (seed) it dispatches a bubbling `input` event, so the
 * normal save path runs.
 *
 *   echo    .echo-card[data-echo=name] shows the live text of [data-name=name]
 *   wrong   select[data-right] + .worked[data-for]: each wrong pick opens ITS feedback + hint
 *   model   .model: unlocks once the box above has a real attempt in it
 *   seed    textarea[data-seed="a|b"]: a button drops those answers in to start
 *   sound   tiny synthesized cues (no files, no network); mute toggle, remembered
 *   shape   SHAPE = case | heist | trial | workshop: named, numbered stages; finished ones stamped
 */
(function () {
  'use strict';
  var SHAPE_NOW = (typeof SHAPE === 'string') ? SHAPE : '';
  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ------------------------------------------------------------ styles */
  var css = [
    '.echo{display:grid;gap:.5rem;margin:.6rem 0 .9rem}',
    '.echo-card{border:2px dashed var(--warn-line,#6b5124);background:var(--warn-soft,#38290f);border-radius:10px;padding:.55rem .85rem}',
    '.echo-card .lab{color:var(--warn,#e8a94e);font-size:.78rem;letter-spacing:.06em;text-transform:uppercase;margin:0 0 .2rem;font-weight:700}',
    '.echo-card .echo-text{margin:0;font-style:italic}',
    '.echo-card .echo-text.empty{color:var(--soft,#c5cdd8);font-style:normal}',
    '.echo-card.pulse{animation:plPulse .9s ease-out}',
    '@keyframes plPulse{0%{box-shadow:0 0 0 0 var(--warn,#e8a94e)}100%{box-shadow:0 0 0 10px transparent}}',
    '.worked{border-left:5px solid var(--accent,#6fbde3);background:var(--accent-soft,#16303d);border-radius:0 10px 10px 0;padding:.7rem 1rem;margin:.6rem 0 1rem}',
    '.worked .lab{color:var(--accent,#6fbde3);font-weight:700;margin:0 0 .35rem}',
    '.worked p{margin:.35rem 0}',
    '.worked .worked-try{font-weight:700;color:var(--accent,#6fbde3)}',
    '.worked .worked-hint{margin-top:.5rem}',
    '.model{margin:.5rem 0 1rem}',
    '.model-btn{font:inherit;cursor:pointer}',
    '.model-btn[disabled]{opacity:.55;cursor:not-allowed}',
    '.model-body{margin-top:.6rem;border:2px solid var(--calm-line,#2a5c44);background:var(--calm-soft,#123123);border-radius:10px;padding:.7rem 1rem}',
    '.model-body .lab{color:var(--calm,#5ecb92);font-weight:700;margin:0 0 .3rem}',
    '.model-body p{margin:.3rem 0}',
    '.pl-seed{font:inherit;font-size:.92rem;cursor:pointer;margin:0 0 .5rem;padding:.4rem .8rem;border-radius:8px;border:1px solid var(--accent-line,#2b5a72);background:var(--accent-soft,#16303d);color:var(--ink,#f3f5f8)}',
    '.pl-seed[disabled]{opacity:.55;cursor:default}',
    '.pl-sound{font:inherit;font-size:.85rem;cursor:pointer;margin:.4rem 0 0;padding:.25rem .7rem;border-radius:999px;border:1px solid var(--line,#2e343d);background:var(--card,#1d2128);color:var(--soft,#c5cdd8)}',
    /* --- shape: case --- */
    '.shape-case .stage-body h2 .pl-file{display:inline-block;font-family:var(--font-mono,monospace);font-size:.72rem;letter-spacing:.12em;padding:.15rem .55rem;margin-right:.6rem;border-radius:6px 6px 0 0;background:var(--warn-soft,#38290f);border:1px solid var(--warn-line,#6b5124);color:var(--warn,#e8a94e);vertical-align:middle}',
    '.shape-case .stage.active .stage-body{border-top:3px solid var(--warn-line,#6b5124);padding-top:.4rem}',
    '.shape-case .donebar{position:relative}',
    '.pl-stamp{display:inline-block;margin-left:.7rem;font-family:var(--font-mono,monospace);font-weight:700;font-size:.78rem;letter-spacing:.2em;color:var(--alert,#ff6b6b);border:2px solid var(--alert,#ff6b6b);border-radius:4px;padding:.05rem .45rem;transform:rotate(-6deg)}',
    '.pl-stamp.slam{animation:plSlam .45s cubic-bezier(.2,1.6,.4,1)}',
    '@keyframes plSlam{0%{transform:rotate(-6deg) scale(2.4);opacity:0}100%{transform:rotate(-6deg) scale(1);opacity:1}}',
    '.pl-s-heist .stage-body h2 .pl-file{background:var(--accent-soft,#16303d);border-color:var(--accent-line,#2b5a72);color:var(--accent,#6fbde3)}',
    '.pl-s-heist .stage.active .stage-body{border-top-color:var(--accent-line,#2b5a72)}',
    '.pl-s-heist .pl-stamp{color:var(--accent,#6fbde3);border-color:var(--accent,#6fbde3)}',
    '.pl-s-trial .stage-body h2 .pl-file{background:var(--card,#1d2128);border-color:var(--alert,#ff6b6b);color:var(--alert,#ff6b6b)}',
    '.pl-s-trial .stage.active .stage-body{border-top-color:var(--alert,#ff6b6b)}',
    '.pl-s-workshop .stage-body h2 .pl-file{background:var(--calm-soft,#123123);border-color:var(--calm-line,#2a5c44);color:var(--calm,#5ecb92)}',
    '.pl-s-workshop .stage.active .stage-body{border-top-color:var(--calm-line,#2a5c44)}',
    '.pl-s-workshop .pl-stamp{color:var(--calm,#5ecb92);border-color:var(--calm,#5ecb92)}',
    '@media (prefers-reduced-motion: reduce){.echo-card.pulse,.pl-stamp.slam{animation:none}}'
  ].join('\n');
  var st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);

  /* ------------------------------------------------------------- sound */
  var KEY = 'll-sound', ctx = null, on = true;
  try { on = localStorage.getItem(KEY) !== 'off'; } catch (e) {}
  var lastGesture = 0;
  ['pointerdown', 'keydown'].forEach(function (t) {
    document.addEventListener(t, function () { lastGesture = Date.now(); }, true);
  });
  function audio() {
    if (!on) return null;
    try {
      if (!ctx) { var A = window.AudioContext || window.webkitAudioContext; if (!A) return null; ctx = new A(); }
      if (ctx.state === 'suspended') ctx.resume();
    } catch (e) { return null; }
    return ctx;
  }
  function tone(freq, start, dur, vol, type) {
    var c = audio(); if (!c) return;
    var t0 = c.currentTime + start, o = c.createOscillator(), g = c.createGain();
    o.type = type || 'sine'; o.frequency.value = freq;
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(vol, t0 + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g); g.connect(c.destination); o.start(t0); o.stop(t0 + dur + 0.05);
  }
  /* quiet on purpose: cues, not fanfare */
  var CUE = {
    tick:   function () { tone(880, 0, .09, .05, 'triangle'); },
    yes:    function () { tone(659, 0, .14, .06); tone(988, .08, .2, .06); },
    hmm:    function () { tone(330, 0, .22, .05, 'triangle'); tone(294, .12, .25, .04, 'triangle'); },
    unlock: function () { [523, 659, 784, 1047].forEach(function (f, i) { tone(f, i * .06, .3, .04); }); },
    seed:   function () { [392, 523, 659].forEach(function (f, i) { tone(f, i * .05, .18, .045, 'triangle'); }); },
    stamp:  function () { tone(110, 0, .18, .09, 'square'); tone(220, .02, .12, .04, 'triangle');
                          [523, 659, 784].forEach(function (f) { tone(f, .2, .6, .035); }); }
  };
  function cue(name) { if (on && Date.now() - lastGesture < 2500 && CUE[name]) CUE[name](); }

  function soundButton() {
    var h = document.getElementById('pagetitle'); if (!h) return;
    var b = document.createElement('button');
    b.type = 'button'; b.className = 'pl-sound';
    function label() { b.textContent = on ? '🔈 Sounds on' : '🔇 Sounds off'; b.setAttribute('aria-pressed', on ? 'true' : 'false'); }
    label();
    b.addEventListener('click', function () {
      on = !on; try { localStorage.setItem(KEY, on ? 'on' : 'off'); } catch (e) {}
      label(); if (on) { lastGesture = Date.now(); CUE.tick(); }
    });
    h.parentNode.insertBefore(b, h.nextSibling);
  }

  /* ------------------------------------------------- reading answers */
  /* A named answer may live in another part: in Canvas every part is its own
     ?part= iframe, so Exhibit A (intro) is not on the guided page's screen.
     student.js saves each part under 'll:<path>:<part>' as {f:{stage:[[q,value]]}}.
     READ-ONLY here: play.js never writes, clears or reshapes those saves. */
  function savedValue(qtext) {
    var best = '', bestT = -1;
    try {
      var S = window.localStorage, pre = 'll:' + location.pathname + ':';
      for (var i = 0; i < S.length; i++) {
        var k = S.key(i);
        if (!k || k.indexOf(pre) !== 0 || /:bak$/.test(k)) continue;
        var o = JSON.parse(S.getItem(k) || 'null'); if (!o || !o.f) continue;
        for (var st in o.f) {
          var rows = o.f[st] || [];
          for (var j = 0; j < rows.length; j++) {
            if (rows[j] && rows[j][0] === qtext && String(rows[j][1]).trim() && (o.t || 0) > bestT) {
              best = String(rows[j][1]); bestT = o.t || 0;
            }
          }
        }
      }
    } catch (e) {}
    return best;
  }
  function valueOf(nm) {
    var el = document.querySelector('[data-name="' + nm + '"]');
    if (!el) return '';
    var v = String(el.value).trim();
    if (v) return v;
    var stage = el.closest('section.stage');
    var showing = stage && !stage.hidden;
    return showing ? '' : savedValue(el.getAttribute('data-q') || '').trim();
  }

  /* -------------------------------------------------------------- echo */
  var lastEcho = {};
  function refreshEchoes(flash) {
    var cards = document.querySelectorAll('.echo-card[data-echo]');
    for (var i = 0; i < cards.length; i++) {
      var c = cards[i], nm = c.getAttribute('data-echo');
      var txt = valueOf(nm);
      var p = c.querySelector('.echo-text');
      var shown = txt || '(not written yet — it shows up here when you write it)';
      if (p.textContent !== shown) {
        p.textContent = shown;
        p.classList.toggle('empty', !txt);
        if (flash && txt && lastEcho[nm] !== undefined && lastEcho[nm] !== txt) {
          c.classList.remove('pulse'); void c.offsetWidth; c.classList.add('pulse');
        }
      }
      lastEcho[nm] = txt;
    }
  }

  /* ------------------------------------------------------------ worked */
  /* djb2 base 36, same as render_lesson.py tag_hash(): the right pick is
     recognised without the page spelling it out. */
  function tagHash(t) {
    t = String(t).trim(); var h = 5381;
    for (var i = 0; i < t.length; i++) h = (((h * 33) >>> 0) ^ t.charCodeAt(i)) >>> 0;
    return h.toString(36);
  }
  /* Each wrong option has its own feedback (why THAT pick misses + a hint);
     only the one for the pick made opens. Never reveals the answer. */
  function onSelect(sel) {
    var right = sel.getAttribute('data-right'); if (right === null) return;
    var box = sel.closest('.abox'), all = [], n = box && box.nextElementSibling;
    while (n && !n.matches('p.q')) { if (n.matches('.worked')) all.push(n); n = n.nextElementSibling; }
    all.forEach(function (w) { w.hidden = true; });
    var opt = sel.options[sel.selectedIndex];
    if (!sel.value || (opt && opt.hasAttribute('data-other'))) return;
    if (tagHash(sel.value) === right) { cue('yes'); return; }
    for (var i = 0; i < all.length; i++) if (all[i].getAttribute('data-for') === sel.value) { all[i].hidden = false; break; }
    cue('hmm');
  }

  /* ------------------------------------------------------------- model */
  var MIN = 25;
  function fieldAbove(el) {
    var n = el.previousElementSibling;
    while (n) {
      if (n.matches('.abox')) return n.querySelector('textarea[data-q], input[data-q]');
      if (n.matches('p.q')) return null;
      n = n.previousElementSibling;
    }
    return null;
  }
  function refreshModels() {
    var ms = document.querySelectorAll('.model[data-model]');
    for (var i = 0; i < ms.length; i++) {
      var m = ms[i], b = m.querySelector('.model-btn'), body = m.querySelector('.model-body');
      if (!body.hidden) continue;
      var f = fieldAbove(m), len = f ? String(f.value).trim().length : 0;
      var ready = len >= MIN;
      b.disabled = !ready;
      b.textContent = ready ? '🔓 Lock in my answer — show me a model' : 'Write yours first — then unlock a model';
    }
  }
  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('.model-btn'); if (!b || b.disabled) return;
    var body = b.parentNode.querySelector('.model-body');
    body.hidden = false; b.disabled = true; b.textContent = '✅ Locked in. Now compare, then revise below.';
    cue('unlock');
  });

  /* -------------------------------------------------------------- seed */
  function sentence(t) { t = t.trim(); if (!t) return ''; return /[.!?"”']$/.test(t) ? t : t + '.'; }
  function setupSeeds() {
    var ts = document.querySelectorAll('textarea[data-seed]');
    for (var i = 0; i < ts.length; i++) (function (ta) {
      var b = document.createElement('button');
      b.type = 'button'; b.className = 'pl-seed';
      ta.parentNode.insertBefore(b, ta);
      function names() { return ta.getAttribute('data-seed').split('|').map(function (s) { return s.trim(); }).filter(Boolean); }
      function parts() {
        return names().map(function (nm) {
          return sentence(valueOf(nm));
        }).filter(Boolean);
      }
      function refresh() {
        var has = parts().length;
        if (String(ta.value).trim()) { b.disabled = true; b.textContent = '✍️ Started — keep building'; }
        else if (!has) { b.disabled = true; b.textContent = '✨ Your earlier sentences will be ready to drop in here'; }
        else { b.disabled = false; b.textContent = '✨ Drop my sentences in to start (' + has + ' ready)'; }
      }
      b._refresh = refresh; refresh();
      b.addEventListener('click', function () {
        if (String(ta.value).trim()) return;
        ta.value = parts().join(' ');
        ta.dispatchEvent(new Event('input', { bubbles: true }));
        ta.focus(); cue('seed'); refresh();
      });
    })(ts[i]);
  }
  function refreshSeeds() {
    var bs = document.querySelectorAll('.pl-seed');
    for (var i = 0; i < bs.length; i++) if (bs[i]._refresh) bs[i]._refresh();
  }

  /* ------------------------------------------------------------- shape */
  /* Each shape is a frame, not new content: the author writes the thinking
     (a case reopened, rooms that need a key, two sides then a verdict, one
     draft improved stage by stage). The frame names the stages and stamps
     the finished ones, so the routine stays and the feel changes. */
  var SHAPES = {
    case:     { tab: function (n) { return 'CASE FILE ' + pad(n); }, stamp: 'FILED',     cls: 'pl-s-case' },
    heist:    { tab: function (n) { return 'ROOM ' + pad(n); },      stamp: '🔓 CRACKED', cls: 'pl-s-heist' },
    trial:    { tab: function (n) { return 'SESSION ' + pad(n); },   stamp: 'ON RECORD', cls: 'pl-s-trial' },
    workshop: { tab: function (n) { return 'DRAFT v' + n; },         stamp: 'SAVED ✓',   cls: 'pl-s-workshop' }
  };
  function pad(n) { return n < 10 ? '0' + n : String(n); }
  function setupShape() {
    var S = SHAPES[SHAPE_NOW]; if (!S) return;
    document.body.classList.add('shape-case', S.cls);   /* shape-case = the shared frame styles */
    var stages = document.querySelectorAll('section.stage'), n = 0;
    for (var i = 0; i < stages.length; i++) {
      /* number only this part's stages (Canvas shows one ?part= at a time); not the turn-in */
      if (stages[i].hidden || stages[i].id === 'turnin') continue;
      var h = stages[i].querySelector('.stage-body h2'); if (!h) continue;
      n += 1;
      var tab = document.createElement('span');
      tab.className = 'pl-file'; tab.textContent = S.tab(n);
      h.insertBefore(tab, h.firstChild);
    }
    function stamp(s, slam) {
      var bar = s.querySelector('.donebar'); if (!bar || bar.querySelector('.pl-stamp')) return;
      var k = document.createElement('span'); k.className = 'pl-stamp' + (slam && !reduce ? ' slam' : '');
      k.textContent = S.stamp; bar.appendChild(k);
      if (slam) cue(SHAPE_NOW === 'heist' ? 'unlock' : 'stamp');
    }
    for (var j = 0; j < stages.length; j++) if (stages[j].classList.contains('done')) stamp(stages[j], false);
    var mo = new MutationObserver(function (list) {
      list.forEach(function (m) {
        var s = m.target;
        if (s.classList && s.classList.contains('stage') && s.classList.contains('done')) stamp(s, true);
      });
    });
    for (var k2 = 0; k2 < stages.length; k2++) mo.observe(stages[k2], { attributes: true, attributeFilter: ['class'] });
  }

  /* -------------------------------------------------------------- wire */
  document.addEventListener('input', function () { refreshEchoes(false); refreshModels(); refreshSeeds(); });
  document.addEventListener('change', function (e) {
    var t = e.target;
    if (t && t.tagName === 'SELECT') onSelect(t);
    else if (t && t.matches && t.matches('textarea[data-q], input[data-q]') && String(t.value).trim()) cue('tick');
    refreshEchoes(true); refreshModels(); refreshSeeds();
  });

  function init() {
    soundButton(); setupShape(); setupSeeds();
    refreshEchoes(false); refreshModels();
    /* student.js restores values without firing events; catch up cheaply */
    setInterval(function () { refreshEchoes(false); refreshModels(); refreshSeeds(); }, 1200);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
