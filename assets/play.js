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
 *   shape   SHAPE = case | heist | trial | workshop | lab | boss | expedition: named, numbered stages; finished ones stamped
 *   cap     textarea[data-cap][data-capmax]: a word-budget bar under the box. Amber past the
 *           soft budget, red (and an over-stuffed chibi) at the hard limit. READ-ONLY: it
 *           never blocks typing or touches the value (Sean, 2 Dec 2026)
 */
(function () {
  'use strict';
  var SHAPE_NOW = (typeof SHAPE === 'string') ? SHAPE : '';
  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var ME = (document.currentScript && document.currentScript.src) || '';
  function asset(f) { try { return new URL('play/' + f, ME).href; } catch (e) { return '../../assets/play/' + f; } }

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
    '.pl-said{font:inherit;font-size:.95rem;cursor:pointer;margin:0 0 .5rem;padding:.45rem .9rem;border-radius:8px;border:2px solid var(--accent-line,#2b5a72);background:var(--accent-soft,#16303d);color:var(--ink,#f3f5f8)}',
    '.pl-said.on{border-color:var(--calm-line,#2a5c44);background:var(--calm-soft,#123123);color:var(--calm,#5ecb92);cursor:default}',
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
    '.pl-s-lab .stage-body h2 .pl-file{background:var(--accent-soft,#16303d);border-color:var(--calm-line,#2a5c44);color:var(--calm,#5ecb92)}',
    '.pl-s-lab .stage.active .stage-body{border-top-color:var(--calm-line,#2a5c44)}',
    '.pl-s-lab .pl-stamp{color:var(--calm,#5ecb92);border-color:var(--calm,#5ecb92)}',
    '.pl-s-boss .stage-body h2 .pl-file{background:var(--card,#1d2128);border-color:var(--gold,#f2c75c);color:var(--gold,#f2c75c)}',
    '.pl-s-boss .stage.active .stage-body{border-top-color:var(--gold,#f2c75c)}',
    '.pl-s-boss .pl-stamp{color:var(--gold,#f2c75c);border-color:var(--gold,#f2c75c)}',
    '.pl-s-expedition .stage-body h2 .pl-file{background:var(--warn-soft,#2e2412);border-color:var(--warn-line,#5c4520);color:var(--warn,#e8a94e)}',
    '.pl-s-expedition .stage.active .stage-body{border-top-color:var(--warn-line,#5c4520)}',
    '.pl-s-expedition .pl-stamp{color:var(--warn,#e8a94e);border-color:var(--warn,#e8a94e)}',
    /* --- cap: word budget --- */
    '.pl-cap{display:grid;grid-template-columns:1fr auto;align-items:center;gap:.35rem .8rem;margin:.35rem 0 1.6rem;font-size:.86rem}',
    '.pl-cap-row{display:flex;flex-wrap:wrap;gap:.2rem .7rem;align-items:baseline;color:var(--soft,#c5cdd8)}',
    '.pl-cap-count{font-family:var(--font-mono,monospace);font-weight:700}',
    '.pl-cap-msg{font-weight:700;flex-basis:100%}',
    '.pl-cap-msg:empty{display:none}',
    '.pl-cap-track{grid-column:1;grid-row:2;position:relative;height:10px;border-radius:999px;background:var(--field,#14171c);border:1px solid var(--line,#2e343d);overflow:visible}',
    '.pl-cap-fill{height:100%;width:0;border-radius:999px;background:var(--calm,#5ecb92);transition:width .25s ease,background .25s ease,box-shadow .25s ease}',
    '.pl-cap-soft{position:absolute;top:-4px;bottom:-4px;width:2px;background:var(--warn,#e8a94e);border-radius:2px}',
    '.pl-cap-soft::after{content:"aim";position:absolute;top:calc(100% + .1rem);left:50%;transform:translateX(-50%);font-size:.66rem;line-height:1;color:var(--warn,#e8a94e);letter-spacing:.06em}',
    '.pl-cap-kid{grid-column:2;grid-row:1 / span 2;width:0;height:64px;object-fit:contain;opacity:0;transition:opacity .3s ease,width .3s ease}',
    '.pl-cap[data-state=amber] .pl-cap-fill{background:var(--warn,#e8a94e)}',
    '.pl-cap[data-state=amber] .pl-cap-msg,.pl-cap[data-state=amber] .pl-cap-count{color:var(--warn,#e8a94e)}',
    '.pl-cap[data-state=red] .pl-cap-fill{background:var(--alert,#ff6b6b)}',
    '.pl-cap[data-state=red] .pl-cap-msg,.pl-cap[data-state=red] .pl-cap-count{color:var(--alert,#ff6b6b)}',
    '.pl-cap[data-state=amber] .pl-cap-kid,.pl-cap[data-state=red] .pl-cap-kid{width:64px;opacity:1}',
    '.pl-cap[data-state=red] .pl-cap-kid{width:84px;height:84px;animation:plFull 1.1s ease-in-out infinite}',
    '@keyframes plFull{0%,100%{transform:scale(1) rotate(0)}30%{transform:scale(1.06,.95) rotate(-3deg)}60%{transform:scale(.97,1.05) rotate(3deg)}}',
    'textarea.pl-capped-red{border-color:var(--alert,#ff6b6b)!important}',
    '@media (prefers-reduced-motion: reduce){.pl-cap[data-state=red] .pl-cap-kid{animation:none}.pl-cap-fill{transition:none}}',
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
    /* a box answered: a tiny two-note rise, the little sibling of the part-finished chime */
    tick:   function () { tone(784, 0, .12, .035, 'sine'); tone(1175, .06, .18, .035, 'sine'); },
    yes:    function () { tone(659, 0, .14, .06); tone(988, .08, .2, .06); },
    hmm:    function () { tone(330, 0, .22, .05, 'triangle'); tone(294, .12, .25, .04, 'triangle'); },
    unlock: function () { [523, 659, 784, 1047].forEach(function (f, i) { tone(f, i * .06, .3, .04); }); },
    seed:   function () { [392, 523, 659].forEach(function (f, i) { tone(f, i * .05, .18, .045, 'triangle'); }); },
    /* a part finished: a short, bright rising chime (was a low square thud that read as an error) */
    stamp:  function () { [523, 659, 784].forEach(function (f, i) { tone(f, i * .07, .22, .045, 'sine'); });
                          tone(1047, .21, .45, .05, 'sine'); tone(1568, .23, .35, .018, 'sine'); }
  };
  function cue(name) { if (on && Date.now() - lastGesture < 2500 && CUE[name]) CUE[name](); }
  window.LLPlay = { cue: cue };                  /* types.js borrows the cues */

  function soundButton() {
    var h = document.getElementById('pagetitle');
    var inRail = !!window.LLRail;          /* theme.js's side rail (15 Dec 2026) */
    if (!h && !inRail) return;
    var b = document.createElement('button');
    b.type = 'button'; b.className = 'pl-sound';
    function label() {
      if (inRail) { b.textContent = on ? '🔈' : '🔇'; b.title = b.ariaLabel = on ? 'Sounds on (tap to mute)' : 'Sounds off (tap to turn on)'; }
      else b.textContent = on ? '🔈 Sounds on' : '🔇 Sounds off';
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
    }
    label();
    b.addEventListener('click', function () {
      on = !on; try { localStorage.setItem(KEY, on ? 'on' : 'off'); } catch (e) {}
      label(); if (on) { lastGesture = Date.now(); CUE.tick(); }
    });
    if (inRail) { b.className = ''; window.LLRail.add(b); }
    else h.parentNode.insertBefore(b, h.nextSibling);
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
    /* the student's own words only: a box still holding just its starter
       has nothing to echo or seed yet (2 Dec 2026 starter rule) */
    var v = own(el);
    if (v) return v;
    var stage = el.closest('section.stage');
    var showing = stage && !stage.hidden;
    if (showing) return '';
    var saved = savedValue(el.getAttribute('data-q') || '').trim();
    return saved === String(el.defaultValue || '').trim() ? '' : saved;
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
      var f = fieldAbove(m), o = f ? own(f) : '', d = f ? String(f.defaultValue || '').trim() : '';
      var len = !o ? 0 : (d && o.indexOf(d) === 0 ? o.length - d.length : o.length);   /* the starter doesn't count */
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
        if (own(ta)) { b.disabled = true; b.textContent = '✍️ Started — keep building'; }
        else if (!has) { b.disabled = true; b.textContent = '✨ Your earlier sentences will be ready to drop in here'; }
        else { b.disabled = false; b.textContent = '✨ Drop my sentences in to start (' + has + ' ready)'; }
      }
      b._refresh = refresh; refresh();
      b.addEventListener('click', function () {
        if (own(ta)) return;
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
    workshop: { tab: function (n) { return 'DRAFT v' + n; },         stamp: 'SAVED ✓',   cls: 'pl-s-workshop' },
    /* 15 Dec 2026 */
    lab:        { tab: function (n) { return 'TRIAL ' + pad(n); },     stamp: '🧪 TESTED',  cls: 'pl-s-lab' },
    boss:       { tab: function (n) { return 'ROUND ' + n; },          stamp: '⚔️ BEATEN',  cls: 'pl-s-boss' },
    expedition: { tab: function (n) { return 'CAMP ' + n; },           stamp: '🚩 REACHED', cls: 'pl-s-expedition' }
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

  /* -------------------------------------------------------------- said */
  /* input[data-said]: the out-loud step. One tap fills "Answered out loud";
     the student can also type their own words. Writes like seed: only an
     empty box, then a bubbling input event so the normal save path runs. */
  var SAID = 'Answered out loud';
  function setupSaid() {
    var ins = document.querySelectorAll('input[data-said]');
    for (var i = 0; i < ins.length; i++) (function (inp) {
      var b = document.createElement('button');
      b.type = 'button'; b.className = 'pl-said';
      inp.parentNode.insertBefore(b, inp);
      function refresh() {
        var v = String(inp.value).trim();
        b.textContent = v ? '✅ ' + (v === SAID ? SAID : 'Done') : '🎙️ Tap: ' + SAID;
        b.classList.toggle('on', !!v);
      }
      inp._saidRefresh = refresh; refresh();
      b.addEventListener('click', function () {
        if (String(inp.value).trim()) return;
        inp.value = SAID;
        inp.dispatchEvent(new Event('input', { bubbles: true }));
        inp.dispatchEvent(new Event('change', { bubbles: true }));
        cue('tick'); refresh();
        try { inp.focus({ preventScroll: true }); inp.blur(); } catch (e) {}
      });
      inp.addEventListener('input', refresh);
    })(ins[i]);
  }
  function refreshSaid() {
    var ins = document.querySelectorAll('input[data-said]');
    for (var i = 0; i < ins.length; i++) if (ins[i]._saidRefresh) ins[i]._saidRefresh();
  }

  /* --------------------------------------------------------------- cap */
  /* A word budget, never a wall: typing is never blocked, the value never
     touched. Under the soft budget the bar fills; past it, amber; at the hard
     limit, red, and the glow grows with every extra word. */
  /* blanks (___) left from a starter are not words */
  function own(el) { var v = String(el && el.value || '').trim(), d = String(el && el.defaultValue || '').trim(); return (d && v === d) ? '' : v; }
  function words(t) { return String(t || '').trim().split(/\s+/).filter(function (w) { return w && !/^_+[.,;:!?]*$/.test(w); }).length; }
  function setupCaps() {
    var ts = document.querySelectorAll('textarea[data-cap][data-capmax]');
    for (var i = 0; i < ts.length; i++) (function (ta) {
      var lo = +ta.getAttribute('data-cap'), hi = +ta.getAttribute('data-capmax');
      if (!(lo > 0 && hi > lo)) return;
      /* The starter typed into the box doesn't count against the student:
         only the starter's real words are subtracted (its ___ blanks are
         the student's to fill). */
      var given = words(ta.defaultValue);
      var box = document.createElement('div');
      box.className = 'pl-cap'; box.setAttribute('data-state', 'ok');
      box.innerHTML = '<div class="pl-cap-row"><span class="pl-cap-count"></span>' +
        '<span class="pl-cap-msg" aria-live="polite"></span></div>' +
        '<div class="pl-cap-track" aria-hidden="true"><div class="pl-cap-fill"></div>' +
        '<div class="pl-cap-soft"></div></div><img class="pl-cap-kid" alt="">';
      ta.parentNode.insertBefore(box, ta.nextSibling);
      box.querySelector('.pl-cap-soft').style.left = (100 * lo / hi) + '%';
      var cnt = box.querySelector('.pl-cap-count'), msg = box.querySelector('.pl-cap-msg'),
          fill = box.querySelector('.pl-cap-fill'), kid = box.querySelector('.pl-cap-kid'),
          last = -1;
      function refresh() {
        var n = Math.max(0, words(ta.value) - given);
        if (n === last) return; last = n;
        var state = n >= hi ? 'red' : n > lo ? 'amber' : 'ok';
        box.setAttribute('data-state', state);
        fill.style.width = Math.min(100, 100 * n / hi) + '%';
        cnt.textContent = n ? (n + ' / ' + lo + ' words') : ('Aim: up to ' + lo + ' words');
        ta.classList.toggle('pl-capped-red', state === 'red');
        if (state === 'red') {
          var over = n - hi, g = Math.min(26, 6 + over * 2);
          fill.style.boxShadow = '0 0 ' + g + 'px ' + Math.round(g / 3) + 'px var(--alert,#ff6b6b)';
          ta.style.boxShadow = '0 0 ' + g + 'px ' + Math.round(g / 4) + 'px var(--alert,#ff6b6b)';
          msg.textContent = 'Word limit hit. Stop here or cut back.';
          if (kid.getAttribute('data-k') !== 'stuffed') { kid.src = asset('cap-stuffed.png'); kid.setAttribute('data-k', 'stuffed'); kid.alt = 'A cartoon baby, way too full'; }
        } else {
          fill.style.boxShadow = ''; ta.style.boxShadow = '';
          msg.textContent = state === 'amber' ? 'Over recommended. Consider cutting something.' : '';
          if (state === 'amber' && kid.getAttribute('data-k') !== 'full') { kid.src = asset('cap-full.png'); kid.setAttribute('data-k', 'full'); kid.alt = 'A cartoon baby, nicely full'; }
        }
      }
      ta._capRefresh = refresh; refresh();
      ta.addEventListener('input', refresh);
    })(ts[i]);
  }
  function refreshCaps() {
    var ts = document.querySelectorAll('textarea[data-cap]');
    for (var i = 0; i < ts.length; i++) if (ts[i]._capRefresh) ts[i]._capRefresh();
  }

  /* -------------------------------------------------------------- wire */
  document.addEventListener('input', function () { refreshEchoes(false); refreshModels(); refreshSeeds(); });
  document.addEventListener('change', function (e) {
    var t = e.target;
    if (t && t.tagName === 'SELECT') onSelect(t);
    else if (t && t.matches && t.matches('textarea[data-q], input[data-q]') && own(t)) cue('tick');
    refreshEchoes(true); refreshModels(); refreshSeeds();
  });

  function init() {
    soundButton(); setupShape(); setupSeeds(); setupCaps(); setupSaid();
    refreshEchoes(false); refreshModels();
    /* student.js restores values without firing events; catch up cheaply */
    setInterval(function () { refreshEchoes(false); refreshModels(); refreshSeeds(); refreshCaps(); refreshSaid(); }, 1200);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
