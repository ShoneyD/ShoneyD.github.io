/* globe.js — a small draggable globe with a "crow flies" path (Dec 2026).
 *
 *   <div class="ll-globe" data-from="17.12,-61.85,Antigua" data-to="51.51,-0.13,London"
 *        data-label="about 4,100 miles as the crow flies"></div>
 *   <script src="../../assets/globe.js"></script>
 *
 * Plain canvas, no libraries, no network: land outlines come from
 * globe-land.js beside this file (Natural Earth 1:110m, public domain).
 * Drag (mouse, touch, pen) to spin it; arrow keys work too. It opens centred
 * on the middle of the path, sized so the whole path shows. Never scrolls the
 * page and never touches answer boxes, so saving is unaffected.
 */
(function () {
  'use strict';
  var ME = (document.currentScript && document.currentScript.src) || '';
  var R2D = 180 / Math.PI, D2R = Math.PI / 180;

  function loadLand(done) {
    if (window.LL_LAND) return done();
    var s = document.createElement('script');
    try { s.src = new URL('globe-land.js', ME).href; } catch (e) { s.src = '../../assets/globe-land.js'; }
    s.onload = done; s.onerror = done;
    document.head.appendChild(s);
  }
  function css(name, fb) {
    var v = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
    return v || fb;
  }
  function vec(lat, lon) {
    lat *= D2R; lon *= D2R;
    return [Math.cos(lat) * Math.cos(lon), Math.cos(lat) * Math.sin(lon), Math.sin(lat)];
  }
  function ll(v) { return [Math.asin(Math.max(-1, Math.min(1, v[2]))) * R2D, Math.atan2(v[1], v[0]) * R2D]; }
  /* points along the great circle (the crow's path) */
  function arcPts(a, b, n) {
    var A = vec(a[0], a[1]), B = vec(b[0], b[1]);
    var d = Math.acos(Math.max(-1, Math.min(1, A[0] * B[0] + A[1] * B[1] + A[2] * B[2]))), out = [];
    for (var i = 0; i <= n; i++) {
      var t = i / n, s1 = Math.sin((1 - t) * d) / Math.sin(d), s2 = Math.sin(t * d) / Math.sin(d);
      out.push(ll([s1 * A[0] + s2 * B[0], s1 * A[1] + s2 * B[1], s1 * A[2] + s2 * B[2]]));
    }
    return { pts: out, rad: d };
  }

  function make(el) {
    var f = el.getAttribute('data-from').split(','), t = el.getAttribute('data-to').split(',');
    var A = [+f[0], +f[1]], B = [+t[0], +t[1]], nameA = f.slice(2).join(',').trim(), nameB = t.slice(2).join(',').trim();
    var path = arcPts(A, B, 64), mid = path.pts[32];
    var rot = { lon: mid[1], lat: mid[0] };                 /* the view centre */

    el.style.cssText += ';max-width:340px;margin:.6rem auto 1rem;text-align:center';
    var cv = document.createElement('canvas');
    cv.setAttribute('role', 'img'); cv.tabIndex = 0;
    cv.setAttribute('aria-label', 'A globe you can spin, showing the straight "crow flies" path from ' + nameA + ' to ' + nameB + '. Drag it or use the arrow keys.');
    cv.style.cssText = 'width:100%;aspect-ratio:1;display:block;touch-action:none;cursor:grab;border-radius:50%;outline-offset:4px';
    var cap = document.createElement('p');
    cap.style.cssText = 'margin:.4rem 0 0;font-size:.9rem;color:var(--soft,#c5cdd8)';
    cap.textContent = '🌍 Drag to spin it. ' + (el.getAttribute('data-label') || '');
    el.appendChild(cv); el.appendChild(cap);
    var ctx = cv.getContext('2d');

    function project(lat, lon, r, cx, cy) {
      var la = lat * D2R, lo = (lon - rot.lon) * D2R, la0 = rot.lat * D2R;
      var cosc = Math.sin(la0) * Math.sin(la) + Math.cos(la0) * Math.cos(la) * Math.cos(lo);
      var x = Math.cos(la) * Math.sin(lo);
      var y = Math.cos(la0) * Math.sin(la) - Math.sin(la0) * Math.cos(la) * Math.cos(lo);
      if (cosc < 0) { var m = Math.hypot(x, y) || 1; x /= m; y /= m; }   /* hidden side: pin to the rim */
      return [cx + r * x, cy - r * y, cosc >= 0];
    }

    function draw() {
      var dpr = window.devicePixelRatio || 1, w = cv.clientWidth || 300;
      if (cv.width !== Math.round(w * dpr)) { cv.width = Math.round(w * dpr); cv.height = cv.width; }
      var S = cv.width, cx = S / 2, cy = S / 2, r = S * .46;
      var ocean = css('--accent-soft', '#16303d'), land = css('--calm', '#5ecb92'),
          line = css('--line', '#2e343d'), ink = css('--ink', '#f3f5f8'), warn = css('--warn', '#e8a94e'),
          alert = css('--alert', '#ff6b6b'), acc = css('--accent', '#6fbde3');
      ctx.clearRect(0, 0, S, S);
      ctx.beginPath(); ctx.arc(cx, cy, r, 0, 2 * Math.PI); ctx.fillStyle = ocean; ctx.fill();
      ctx.save(); ctx.beginPath(); ctx.arc(cx, cy, r, 0, 2 * Math.PI); ctx.clip();
      /* graticule */
      ctx.strokeStyle = line; ctx.lineWidth = 1 * dpr; ctx.globalAlpha = .7;
      for (var g = -60; g <= 60; g += 30) seg(lineOf(function (k) { return [g, -180 + k * 5]; }, 72), r, cx, cy);
      for (var m = -180; m < 180; m += 30) seg(lineOf(function (k) { return [-90 + k * 5, m]; }, 36), r, cx, cy);
      ctx.globalAlpha = 1;
      /* land */
      ctx.fillStyle = land; ctx.strokeStyle = land; ctx.lineWidth = .5 * dpr;
      (window.LL_LAND || []).forEach(function (ring) {
        ctx.beginPath(); var any = false;
        for (var i = 0; i < ring.length; i += 2) {
          var p = project(ring[i + 1], ring[i], r, cx, cy); if (p[2]) any = true;
          if (i) ctx.lineTo(p[0], p[1]); else ctx.moveTo(p[0], p[1]);
        }
        if (any) { ctx.closePath(); ctx.fill(); }
      });
      /* the path */
      ctx.strokeStyle = warn; ctx.lineWidth = 3.2 * dpr; ctx.setLineDash([7 * dpr, 6 * dpr]); ctx.lineCap = 'round';
      seg(path.pts, r, cx, cy); ctx.setLineDash([]);
      ctx.restore();
      /* rim */
      ctx.beginPath(); ctx.arc(cx, cy, r, 0, 2 * Math.PI); ctx.strokeStyle = acc; ctx.lineWidth = 2 * dpr; ctx.stroke();
      pin(A, nameA, alert); pin(B, nameB, alert);

      function pin(p, name, col) {
        var q = project(p[0], p[1], r, cx, cy); if (!q[2]) return;
        ctx.beginPath(); ctx.arc(q[0], q[1], 6 * dpr, 0, 2 * Math.PI); ctx.fillStyle = col; ctx.fill();
        ctx.lineWidth = 2 * dpr; ctx.strokeStyle = ink; ctx.stroke();
        ctx.font = '700 ' + Math.round(14 * dpr) + 'px system-ui, sans-serif';
        ctx.textAlign = q[0] > cx + r * .35 ? 'right' : 'left';
        var dx = ctx.textAlign === 'right' ? -10 * dpr : 10 * dpr;
        ctx.lineWidth = 4 * dpr; ctx.strokeStyle = ocean; ctx.strokeText(name, q[0] + dx, q[1] + 5 * dpr);
        ctx.fillStyle = ink; ctx.fillText(name, q[0] + dx, q[1] + 5 * dpr);
      }
    }
    function lineOf(fn, n) { var a = []; for (var k = 0; k <= n; k++) a.push(fn(k)); return a; }
    function seg(pts, r, cx, cy) {
      ctx.beginPath(); var pen = false;
      pts.forEach(function (p) {
        var q = project(p[0], p[1], r, cx, cy);
        if (!q[2]) { pen = false; return; }
        if (pen) ctx.lineTo(q[0], q[1]); else ctx.moveTo(q[0], q[1]); pen = true;
      });
      ctx.stroke();
    }

    /* spin: drag or arrow keys */
    var drag = null;
    cv.addEventListener('pointerdown', function (e) {
      drag = { x: e.clientX, y: e.clientY, lon: rot.lon, lat: rot.lat };
      cv.setPointerCapture(e.pointerId); cv.style.cursor = 'grabbing';
    });
    cv.addEventListener('pointermove', function (e) {
      if (!drag) return;
      var k = 180 / (cv.clientWidth || 300);
      rot.lon = drag.lon - (e.clientX - drag.x) * k;
      rot.lat = Math.max(-89, Math.min(89, drag.lat + (e.clientY - drag.y) * k));
      req();
    });
    function end() { drag = null; cv.style.cursor = 'grab'; }
    cv.addEventListener('pointerup', end); cv.addEventListener('pointercancel', end);
    cv.addEventListener('keydown', function (e) {
      var k = { ArrowLeft: [0, 8], ArrowRight: [0, -8], ArrowUp: [-8, 0], ArrowDown: [8, 0] }[e.key];
      if (!k) return; e.preventDefault();
      rot.lat = Math.max(-89, Math.min(89, rot.lat + k[0])); rot.lon += k[1]; req();
    });
    var pending = false;
    function req() { if (pending) return; pending = true; requestAnimationFrame(function () { pending = false; draw(); }); }
    window.addEventListener('resize', req);
    try { new MutationObserver(req).observe(document.documentElement, { attributes: true, attributeFilter: ['class', 'data-theme'] }); } catch (e) {}
    /* draw once it has a size (a hidden stage has width 0) */
    if ('ResizeObserver' in window) new ResizeObserver(req).observe(cv);
    draw();
  }

  function init() {
    var els = document.querySelectorAll('.ll-globe:not([data-ready])');
    if (!els.length) return;
    loadLand(function () {
      for (var i = 0; i < els.length; i++) { els[i].setAttribute('data-ready', ''); make(els[i]); }
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
