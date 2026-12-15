/* ===========================================================================
   types.js: answer types beyond typing and dropdowns (15 Dec 2026)

   mark     tap words in a passage to highlight them        (close reading)
   fix      tap the sentence(s) that need fixing, Check     (error hunt)
   rank     put items in order: drag, or the ▲ ▼ buttons    (ranking)
   judge    two versions side by side: pick the stronger    (comparative judgment)
   scale    a slider between two ideas                      (position / confidence)
   combine  merge short sentences into one, live checks     (sentence combining)
   check:   a self-check list under a writing box           (self-regulation, SRSD)

   How it fits the rest (read before changing anything):
   - Every widget keeps its answer in ONE hidden textarea[data-q][data-ty]
     inside its .abox, as readable text ("Marked: lone · level [w4,w5]").
     student.js saves and restores it, Copy pastes it, guide.js counts it as
     the question's puzzle piece. types.js never saves anything itself,
     except the check: ticks (data-own-save, see below).
   - student.js restores values without firing events, so every widget
     re-reads its hidden value on start and then every 1.2 s (cheap).
   - A widget writes its value, then fires bubbling `input` and `change`:
     input -> student.js saves; change -> guide.js moves "current" on.
   - Untouched widgets stay EMPTY. A shuffled ranking is not an answer until
     the student moves something or presses "This is my order".
   - check: ticks are per-browser comfort, not graded, so they are kept under
     their own key (ll:<path>:<part>:chk) and the boxes carry data-own-save.
   - fix: the page never carries the right sentence numbers, only salted
     djb2 hashes of each one (data-salt + data-right), so Check can say
     "1 of 2 found" without saying which.
   =========================================================================== */
(function () {
  'use strict';

  /* ---------------------------------------------------------------- css */
  var css = [
    '.ty-hide{display:none!important}',
    /* tap units (mark, fix) */
    '.ty-passage{font-size:1.05rem;line-height:2.05;margin:.2rem 0 .4rem;user-select:none;-webkit-user-select:none}',
    '.ty-u{cursor:pointer;border-radius:5px;padding:.08rem .12rem;margin:0 -.02rem;transition:background .15s,box-shadow .15s;outline:0}',
    '.ty-u:hover{background:var(--accent-soft,#16323f)}',
    '.ty-u:focus-visible{box-shadow:0 0 0 2px var(--accent,#6fbde3)}',
    '.ty-u.on{background:var(--hl,#5c4a12);color:var(--ink,#eee);box-shadow:0 0 0 2px var(--gold,#f2c75c) inset;font-weight:700}',
    '.ty-fix .ty-u{display:inline;padding:.12rem .2rem}',
    '.ty-fix .ty-u.on{background:var(--warn-soft,#3a2a12);box-shadow:0 0 0 2px var(--warn,#e8a94e) inset;font-weight:400}',
    '.ty-n{font-size:.7rem;font-weight:700;color:var(--soft,#aab);vertical-align:super;margin-right:.1rem}',
    '.ty-bar{display:flex;flex-wrap:wrap;align-items:center;gap:.5rem .8rem;font-size:.88rem;color:var(--soft,#aab);margin-top:.35rem}',
    '.ty-btn{font:inherit;font-size:.88rem;cursor:pointer;padding:.35rem .85rem;border-radius:999px;border:1px solid var(--accent-line,#2b5a72);background:var(--accent-soft,#16323f);color:var(--ink,#eee)}',
    '.ty-btn:hover,.ty-btn:focus-visible{border-color:var(--accent,#6fbde3)}',
    '.ty-btn[disabled]{opacity:.45;cursor:default}',
    '.ty-say{font-weight:700}',
    '.ty-say.good{color:var(--calm,#5ecb92)}.ty-say.warn{color:var(--warn,#e8a94e)}',
    /* rank */
    '.ty-rank{list-style:none;margin:.2rem 0;padding:0;display:flex;flex-direction:column;gap:.4rem}',
    '.ty-ri{display:flex;align-items:center;gap:.6rem;padding:.55rem .7rem;border-radius:8px;border:1px solid var(--line,#2e343d);background:var(--card,#1d2128);cursor:grab;touch-action:none}',
    '.ty-ri.drag{opacity:.55;border-style:dashed}',
    '.ty-ri.over{border-color:var(--accent,#6fbde3);box-shadow:0 -3px 0 var(--accent,#6fbde3)}',
    '.ty-ri .ty-pos{font-weight:700;min-width:1.6rem;text-align:center;color:var(--accent,#6fbde3)}',
    '.ty-ri .ty-txt{flex:1}',
    '.ty-ri .ty-mv{display:flex;flex-direction:column;gap:.15rem}',
    '.ty-ri .ty-mv button{font-size:.75rem;line-height:1;padding:.2rem .45rem;border-radius:5px;border:1px solid var(--line,#2e343d);background:var(--field,#14171c);color:var(--ink,#eee);cursor:pointer}',
    '.ty-ends{display:flex;justify-content:space-between;font-size:.8rem;font-weight:700;letter-spacing:.04em;text-transform:uppercase;color:var(--soft,#aab)}',
    /* judge */
    '.ty-judge{display:grid;grid-template-columns:1fr 1fr;gap:.8rem}',
    '@media (max-width:40rem){.ty-judge{grid-template-columns:1fr}}',
    '.ty-card{border:2px solid var(--line,#2e343d);border-radius:10px;padding:.8rem .95rem;background:var(--card,#1d2128);display:flex;flex-direction:column;gap:.6rem}',
    '.ty-card .ty-lab{font-size:.75rem;font-weight:700;letter-spacing:.06em;text-transform:uppercase;color:var(--soft,#aab)}',
    '.ty-card p{margin:0}',
    '.ty-card.on{border-color:var(--calm,#5ecb92);box-shadow:0 0 0 3px var(--calm-soft,#123123)}',
    '.ty-card .ty-btn{align-self:flex-start;margin-top:auto}',
    /* scale */
    '.ty-scale input[type=range]{width:100%;accent-color:var(--accent,#6fbde3);height:2rem;cursor:pointer}',
    '.ty-scale .ty-ticks{display:flex;justify-content:space-between;font-size:.75rem;color:var(--soft,#aab);padding:0 .35rem}',
    '.ty-scale .ty-now{text-align:center;font-weight:700;font-size:1rem;margin-top:.2rem}',
    '.ty-scale.unset input[type=range]{opacity:.55}',
    /* combine */
    '.ty-pieces{display:flex;flex-wrap:wrap;gap:.4rem;margin:.1rem 0 .55rem}',
    '.ty-piece{padding:.3rem .7rem;border-radius:8px;border:1px dashed var(--accent-line,#2b5a72);background:var(--accent-soft,#16323f);font-size:.98rem}',
    '.ty-checks{list-style:none;padding:0;margin:.4rem 0 0;display:flex;flex-wrap:wrap;gap:.3rem .9rem;font-size:.86rem;color:var(--soft,#aab)}',
    '.ty-checks li.ok{color:var(--calm,#5ecb92);font-weight:700}',
    /* check: self-check list */
    '.ty-self{margin:.55rem 0 0;padding:.6rem .8rem;border-radius:8px;border:1px solid var(--calm-line,#2a5c44);background:var(--calm-soft,#123123)}',
    '.ty-self .ty-lab{font-size:.72rem;font-weight:700;letter-spacing:.06em;text-transform:uppercase;color:var(--calm,#5ecb92);margin:0 0 .3rem}',
    '.ty-self label{display:flex;gap:.55rem;align-items:flex-start;font-size:.95rem;line-height:1.45;margin:.25rem 0;cursor:pointer}',
    '.ty-self input{width:1.15rem;height:1.15rem;margin-top:.15rem;accent-color:var(--calm,#5ecb92);flex:none}',
    '.ty-self .ty-all{font-size:.86rem;font-weight:700;color:var(--calm,#5ecb92);margin:.3rem 0 0}',
    '@media print{.ty-btn,.ty-mv{display:none}}'
  ].join('\n');
  var st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);

  /* ------------------------------------------------------------ helpers */
  function djb2(s) { var h = 5381; for (var i = 0; i < s.length; i++) h = ((h * 33) ^ s.charCodeAt(i)) >>> 0; return h.toString(36); }
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  function emit(ta, v) {
    if (ta.value === v) return;
    ta.value = v;
    ta.dispatchEvent(new Event('input', { bubbles: true }));
    ta.dispatchEvent(new Event('change', { bubbles: true }));
    if (window.LLPlay && LLPlay.cue) LLPlay.cue('tick');
  }
  function bare(w) { return w.replace(/^[^\w'’-]+|[^\w'’-]+$/g, ''); }
  function data(box) { try { return JSON.parse(box.getAttribute('data-cfg') || '{}'); } catch (e) { return {}; } }
  var SYNC = [];                                 /* re-read hidden values (restore) */

  /* --------------------------------------------------- tap: mark + fix */
  function setupTap(box, ta, cfg, kind) {
    var host = box.querySelector('.ty-passage'); if (!host) return;
    var units = [].slice.call(host.querySelectorAll('.ty-u'));
    var bar = el('div', 'ty-bar'), say = el('span', 'ty-say'), count = el('span', '');
    var unitWord = cfg.unit === 'word' ? 'word' : 'sentence';
    bar.appendChild(count);
    var check = null;
    if (kind === 'fix') {
      check = el('button', 'ty-btn', '🔎 Check my picks'); check.type = 'button';
      bar.appendChild(check); bar.appendChild(say);
    }
    host.parentNode.insertBefore(bar, host.nextSibling);
    function picked() { return units.filter(function (u) { return u.classList.contains('on'); }); }
    function label(u) {
      var i = +u.getAttribute('data-i');
      if (kind === 'mark') return bare(u.textContent);
      var n = u.querySelector('.ty-n'), t = (n ? u.textContent.slice(n.textContent.length) : u.textContent).replace(/\s+/g, ' ').trim();
      if (t.length > 48) t = t.slice(0, 45) + '…';
      return unitWord + ' ' + i + ' (“' + t + '”)';
    }
    function value() {
      var p = picked(); if (!p.length) return '';
      var head = kind === 'mark' ? 'Marked (' + p.length + '): ' : 'Needs fixing: ';
      return head + p.map(label).join(kind === 'mark' ? ' · ' : '; ') +
        '  [' + p.map(function (u) { return 'u' + u.getAttribute('data-i'); }).join(',') + ']';
    }
    function paint() {
      var n = picked().length, max = +cfg.pick || 0;
      if (kind === 'mark') count.textContent = max ? (n + ' of ' + max + ' marked') + (n > max ? ' (that’s more than ' + max + ', untap one)' : '') : (n ? n + ' marked' : 'Tap words to mark them. Tap again to unmark.');
      else count.textContent = n ? n + ' ' + unitWord + (n === 1 ? '' : 's') + ' picked' : 'Tap the ' + unitWord + '(s) that need fixing.';
      if (check) check.disabled = !n;
    }
    function toggle(u) {
      u.classList.toggle('on');
      u.setAttribute('aria-pressed', u.classList.contains('on') ? 'true' : 'false');
      say.textContent = ''; say.className = 'ty-say';
      emit(ta, value()); paint();
    }
    units.forEach(function (u) {
      u.setAttribute('role', 'button'); u.setAttribute('tabindex', '0'); u.setAttribute('aria-pressed', 'false');
      u.addEventListener('click', function () { toggle(u); });
      u.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggle(u); } });
    });
    if (check) check.addEventListener('click', function () {
      var salt = box.getAttribute('data-salt') || '', right = (box.getAttribute('data-right') || '').split(',').filter(Boolean);
      var p = picked(), hits = 0;
      p.forEach(function (u) { if (right.indexOf(djb2(salt + '#' + u.getAttribute('data-i'))) > -1) hits++; });
      var extra = p.length - hits, total = right.length;
      if (hits === total && !extra) { say.textContent = '✓ Found them all. Now fix it below.'; say.className = 'ty-say good'; if (window.LLPlay) LLPlay.cue('yes'); }
      else {
        var bits = ['You found ' + hits + ' of ' + total + '.'];
        if (extra) bits.push(extra === 1 ? 'One of your picks is fine as it is.' : extra + ' of your picks are fine as they are.');
        bits.push(hits < total ? 'Read it out loud: where do you trip?' : 'Untap the one that works.');
        say.textContent = bits.join(' '); say.className = 'ty-say warn'; if (window.LLPlay) LLPlay.cue('hmm');
      }
    });
    function sync() {
      var m = /\[([u\d,]+)\]\s*$/.exec(ta.value || ''), want = {};
      if (m) m[1].split(',').forEach(function (k) { want[k.replace('u', '')] = 1; });
      units.forEach(function (u) { var on = !!want[u.getAttribute('data-i')]; u.classList.toggle('on', on); u.setAttribute('aria-pressed', on ? 'true' : 'false'); });
      paint();
    }
    sync(); SYNC.push(function () { if (ta.value !== value()) sync(); });
  }

  /* --------------------------------------------------------------- rank */
  function setupRank(box, ta, cfg) {
    var list = box.querySelector('.ty-rank'); if (!list) return;
    var bar = el('div', 'ty-bar'), mine = el('button', 'ty-btn', '✓ This is my order'), say = el('span', 'ty-say');
    mine.type = 'button'; bar.appendChild(mine); bar.appendChild(say);
    var after = box.querySelector('.ty-ends:last-of-type') || list;
    after.parentNode.insertBefore(bar, after.nextSibling);
    function rows() { return [].slice.call(list.children); }
    function value() { return rows().map(function (r, i) { return (i + 1) + '. ' + r.getAttribute('data-item'); }).join('\n'); }
    function number() { rows().forEach(function (r, i) { r.querySelector('.ty-pos').textContent = i + 1; }); }
    function commit() { number(); emit(ta, value()); say.textContent = 'Saved. Move anything to change it.'; mine.disabled = true; }
    rows().forEach(function (r) {
      r.querySelector('.ty-up').addEventListener('click', function () { if (r.previousElementSibling) list.insertBefore(r, r.previousElementSibling); commit(); r.querySelector('.ty-up').focus(); });
      r.querySelector('.ty-dn').addEventListener('click', function () { if (r.nextElementSibling) list.insertBefore(r.nextElementSibling, r); commit(); r.querySelector('.ty-dn').focus(); });
      /* pointer drag (mouse, pen and touch alike) */
      r.addEventListener('pointerdown', function (e) {
        if (e.target.closest('button')) return;
        e.preventDefault(); r.classList.add('drag');
        var moved = false;
        function at(y) { var rs = rows(); for (var i = 0; i < rs.length; i++) { var b = rs[i].getBoundingClientRect(); if (y < b.top + b.height / 2) return rs[i]; } return null; }
        function move(ev) {
          var t = at(ev.clientY);
          rows().forEach(function (x) { x.classList.remove('over'); });
          if (t && t !== r) t.classList.add('over');
          if (t !== r && t !== r.nextElementSibling) { list.insertBefore(r, t); moved = true; number(); }
        }
        function up() {
          document.removeEventListener('pointermove', move); document.removeEventListener('pointerup', up); document.removeEventListener('pointercancel', up);
          r.classList.remove('drag'); rows().forEach(function (x) { x.classList.remove('over'); });
          if (moved) commit();
        }
        document.addEventListener('pointermove', move); document.addEventListener('pointerup', up); document.addEventListener('pointercancel', up);
      });
    });
    mine.addEventListener('click', commit);
    function sync() {
      var v = ta.value || '';
      if (!v) { number(); mine.disabled = false; say.textContent = 'Drag, or use ▲ ▼. The starting order is random.'; return; }
      var want = v.split('\n').map(function (l) { return l.replace(/^\d+\.\s*/, ''); });
      var rs = rows();
      want.forEach(function (w) { for (var i = 0; i < rs.length; i++) if (rs[i].getAttribute('data-item') === w) { list.appendChild(rs[i]); break; } });
      number(); mine.disabled = true; say.textContent = 'Saved. Move anything to change it.';
    }
    sync(); SYNC.push(function () { if ((ta.value || '') !== (mine.disabled ? value() : '')) sync(); });
  }

  /* -------------------------------------------------------------- judge */
  function setupJudge(box, ta) {
    var cards = [].slice.call(box.querySelectorAll('.ty-card'));
    function value(c) { return 'Picked: Version ' + c.getAttribute('data-v') + ' is stronger'; }
    cards.forEach(function (c) {
      var b = c.querySelector('.ty-btn');
      b.addEventListener('click', function () { emit(ta, value(c)); sync(); });
    });
    function sync() {
      var m = /Version ([AB])/.exec(ta.value || '');
      cards.forEach(function (c) {
        var on = !!m && c.getAttribute('data-v') === m[1];
        c.classList.toggle('on', on);
        var b = c.querySelector('.ty-btn'); b.textContent = on ? '✓ My pick' : 'This one is stronger'; b.setAttribute('aria-pressed', on ? 'true' : 'false');
      });
    }
    sync(); SYNC.push(sync);
  }

  /* -------------------------------------------------------------- scale */
  function setupScale(box, ta, cfg) {
    var w = box.querySelector('.ty-scale'), r = w.querySelector('input[type=range]'), now = w.querySelector('.ty-now');
    var lo = cfg.ends[0], hi = cfg.ends[1], n = +cfg.steps || 10;
    function value(k) { return k + ' / ' + n + '  (1 = ' + lo + ', ' + n + ' = ' + hi + ')'; }
    function word(k) { var f = (k - 1) / (n - 1); return f < .2 ? 'all ' + lo : f < .45 ? 'more ' + lo : f <= .55 ? 'right in the middle' : f <= .8 ? 'more ' + hi : 'all ' + hi; }
    function show(k) { now.textContent = k ? k + ' / ' + n + ': ' + word(k) : 'Drag the dot to where you stand.'; w.classList.toggle('unset', !k); }
    r.addEventListener('input', function () { show(+r.value); });
    r.addEventListener('change', function () { emit(ta, value(+r.value)); });
    /* a tap on the track without moving still counts as a choice */
    r.addEventListener('pointerup', function () { if (!ta.value) emit(ta, value(+r.value)); show(+r.value); });
    r.addEventListener('keyup', function () { if (!ta.value) emit(ta, value(+r.value)); });
    function sync() { var m = /^(\d+)\s*\//.exec(ta.value || ''); if (m) { r.value = m[1]; show(+m[1]); } else { r.value = Math.ceil(n / 2); show(0); } }
    sync(); SYNC.push(function () { var m = /^(\d+)/.exec(ta.value || ''); if ((m ? m[1] : '') !== (w.classList.contains('unset') ? '' : String(r.value))) sync(); });
  }

  /* ------------------------------------------------------------ combine */
  function setupCombine(box, cfg) {
    var ta = box.querySelector('textarea[data-q]'), ul = box.querySelector('.ty-checks'); if (!ta || !ul) return;
    var keep = cfg.keep || [];
    var items = [{ k: 'one', t: 'One sentence' }].concat(keep.map(function (w) { return { k: w, t: 'keeps “' + w + '”' }; }));
    items.forEach(function (it) { var li = el('li', '', '○ ' + it.t); li.setAttribute('data-k', it.k); ul.appendChild(li); });
    function test() {
      var v = (ta.value || '').trim(), low = v.toLowerCase();
      var ends = (v.match(/[.!?]+(\s|$)/g) || []).length;
      [].slice.call(ul.children).forEach(function (li) {
        var k = li.getAttribute('data-k'), ok;
        if (k === 'one') ok = v.length > 0 && ends === 1 && /[.!?]["”’)]?$/.test(v);
        else ok = new RegExp('\\b' + k.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).test(low);
        li.className = ok ? 'ok' : ''; li.textContent = (ok ? '✓ ' : '○ ') + li.textContent.slice(2);
      });
    }
    ta.addEventListener('input', test); test(); SYNC.push(test);
  }

  /* ------------------------------------------------- check: self-check */
  var CHK_KEY = 'll:' + location.pathname + ':' + (new URLSearchParams(location.search).get('part') || '') + ':chk';
  var chk = {};
  try { chk = JSON.parse(localStorage.getItem(CHK_KEY) || '{}') || {}; } catch (e) { chk = {}; }
  function saveChk() { try { localStorage.setItem(CHK_KEY, JSON.stringify(chk)); } catch (e) {} }
  function setupSelf(box) {
    var id = box.getAttribute('data-self'), boxes = [].slice.call(box.querySelectorAll('input[type=checkbox]'));
    var all = box.querySelector('.ty-all');
    function paint() { var n = boxes.filter(function (b) { return b.checked; }).length; all.textContent = n === boxes.length ? '✓ All checked. Nice work.' : ''; }
    boxes.forEach(function (b, i) {
      b.checked = !!(chk[id] && chk[id][i]);
      b.addEventListener('change', function () {
        chk[id] = boxes.map(function (x) { return x.checked ? 1 : 0; }); saveChk(); paint();
        if (b.checked && window.LLPlay) LLPlay.cue('tick');
      });
    });
    paint();
  }

  /* ---------------------------------------------------------------- run */
  function init() {
    [].slice.call(document.querySelectorAll('[data-ty-box]')).forEach(function (box) {
      var kind = box.getAttribute('data-ty-box'), cfg = data(box);
      var ta = box.querySelector('textarea[data-ty]');
      try {
        if (kind === 'mark' || kind === 'fix') setupTap(box, ta, cfg, kind);
        else if (kind === 'rank') setupRank(box, ta, cfg);
        else if (kind === 'judge') setupJudge(box, ta);
        else if (kind === 'scale') setupScale(box, ta, cfg);
        else if (kind === 'combine') setupCombine(box, cfg);
      } catch (e) { if (window.console) console.error('types.js', kind, e); }
    });
    [].slice.call(document.querySelectorAll('[data-self]')).forEach(setupSelf);
    setInterval(function () { SYNC.forEach(function (f) { try { f(); } catch (e) {} }); }, 1200);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
