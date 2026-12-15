/* ===========================================================================
   LIGHT / DARK TOGGLE — shared by every hosted page that links lesson.css.

   Dark is the default. A student who reads better on a light page flips it
   here and the choice sticks in their browser. The button builds itself, so
   no page carries markup for it.

   Split out of lesson.js on 2026-09-01 so that pages which are NOT lessons —
   resources, reference sheets — can have the toggle without pulling in the
   lesson engine, which requires PARTS and friends and throws without them.
   Lesson pages load this file and then lesson.js. Do not copy it into a page.
   =========================================================================== */
(function(){
  const KEY = 'll-theme', root = document.documentElement;
  const isLight = () => root.getAttribute('data-theme') === 'light';
  try { if (localStorage.getItem(KEY) === 'light') root.setAttribute('data-theme','light'); }
  catch(e){}
  const build = () => {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'themetog';
    const paint = () => {
      b.textContent = isLight() ? '☾' : '☀';
      b.title = b.ariaLabel = isLight() ? 'Switch to the dark page' : 'Switch to the light page';
    };
    b.addEventListener('click', () => {
      const light = isLight();
      if (light) root.removeAttribute('data-theme'); else root.setAttribute('data-theme','light');
      try { localStorage.setItem(KEY, light ? 'dark' : 'light'); } catch(e){}
      paint();
    });
    paint();
    document.body.appendChild(b);
    rail(b);
  };
  if (document.body) build();
  else document.addEventListener('DOMContentLoaded', build);

  /* ---------------------------------------------------------------- rail
     The side rail (Sean, 15 Dec 2026): theme, sound and full screen float at
     the right edge and stay on screen while the student scrolls.
     Inside Canvas the iframe is as tall as the page, so position:fixed would
     scroll away with Canvas. Instead, a stack of 100px strips watched by an
     IntersectionObserver tells us which slice of the page is on screen (the
     same trick as guide.js's jump pill), and the rail is placed absolutely at
     the top of that slice. Standalone (own tab, full screen) it is simply
     fixed. Lesson pages only (they have .stage); other pages keep the old
     corner button. Other scripts add buttons with LLRail.add(button). */
  function rail(themeBtn) {
    if (!document.querySelector('.stage')) return;
    const framed = window.self !== window.top;
    let band = null;
    const R = document.createElement('div');
    R.className = 'll-rail'; R.setAttribute('role', 'toolbar');
    R.setAttribute('aria-label', 'Page tools');
    document.body.appendChild(R);
    document.documentElement.classList.add('has-rail');
    const add = (btn) => { btn.classList.add('ll-rail-btn'); R.appendChild(btn); place(); };
    themeBtn.classList.remove('themetog'); add(themeBtn);
    window.LLRail = { add: add, el: R };

    /* full screen: only where the frame allows it (allow="fullscreen" on the
       Canvas iframe; every section rendered from 15 Dec 2026 has it). Where it
       doesn't, the button is left out rather than offered and broken. */
    const fsOK = document.fullscreenEnabled || document.webkitFullscreenEnabled;
    if (fsOK) {
      const f = document.createElement('button');
      f.type = 'button';
      const fsEl = () => document.fullscreenElement || document.webkitFullscreenElement;
      const paintF = () => { const on = !!fsEl(); f.textContent = on ? '🗗' : '⛶';
        f.title = f.ariaLabel = on ? 'Leave full screen' : 'Full screen'; };
      f.addEventListener('click', () => {
        const d = document.documentElement;
        if (fsEl()) (document.exitFullscreen || document.webkitExitFullscreen).call(document);
        else (d.requestFullscreen || d.webkitRequestFullscreen).call(d);
      });
      document.addEventListener('fullscreenchange', () => { paintF(); place(); });
      paintF(); add(f);
    }

    function place() {
      if (!framed || document.fullscreenElement) { R.classList.add('fixed'); R.style.top = ''; return; }
      R.classList.remove('fixed');
      if (!band) return;
      const max = document.body.offsetHeight - R.offsetHeight - 16;
      R.style.top = Math.max(16, Math.min(max, band.top + 16)) + 'px';
    }
    if (!framed || !('IntersectionObserver' in window)) { place(); return; }
    const strips = document.createElement('div');
    strips.style.cssText = 'position:absolute;top:0;left:0;width:1px;pointer-events:none;visibility:hidden';
    document.body.appendChild(strips);
    const seen = new Map(); let io = null;
    const build = () => {
      const H = Math.max(200, document.body.offsetHeight);   /* in-flow height: see lesson.js fitFrame */
      const n = Math.ceil(H / 100);
      if (strips.childElementCount === n) return;
      if (io) io.disconnect(); seen.clear(); strips.innerHTML = '';
      io = new IntersectionObserver(es => {
        es.forEach(e => { if (e.isIntersecting) seen.set(e.target, e.intersectionRect.top + window.scrollY); else seen.delete(e.target); });
        let t = Infinity; seen.forEach(v => { if (v < t) t = v; });
        band = isFinite(t) ? { top: t } : null; place();
      }, { threshold: [0, .1, .2, .3, .4, .5, .6, .7, .8, .9, 1] });
      for (let k = 0; k < n; k++) {
        const d = document.createElement('div');
        d.style.cssText = 'position:absolute;left:0;width:1px;height:100px;top:' + (k * 100) + 'px';
        strips.appendChild(d); io.observe(d);
      }
    };
    build();
    if (window.ResizeObserver) new ResizeObserver(build).observe(document.body);
  }
})();
