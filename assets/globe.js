/* globe.js — a small draggable globe with a "crow flies" path (Dec 2026).
 *
 *   <div class="ll-globe" data-from="17.12,-61.85,Antigua" data-to="51.51,-0.13,London"
 *        data-label="about 4,100 miles as the crow flies"></div>
 *   <script src="../../assets/globe.js"></script>
 *
 * Plain canvas, no libraries, no network: land outlines come from
 * globe-land.js beside this file (Natural Earth 1:110m, public domain).
 * The land is painted once onto a flat world map (a mask), and every frame
 * each pixel of the disc looks up the mask. That can't break at any angle
 * (drawing the outlines as polygons on the sphere filled the whole disc green
 * when a ring wrapped round the back, e.g. near Papua New Guinea).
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

  /* ---- the flat land mask, built once and shared ---- */
  var MASK = null, MW = 2048, MH = 1024;
  function mask() {
    if (MASK) return MASK;
    var c = document.createElement('canvas'); c.width = MW; c.height = MH;
    var g = c.getContext('2d'); g.fillStyle = '#000';
    function X(lon) { return (lon + 180) / 360 * MW; }
    function Y(lat) { return (90 - lat) / 180 * MH; }
    (window.LL_LAND || []).forEach(function (ring) {
      /* unwrap longitudes so a ring crossing the 180° line stays in one piece */
      var pts = [], off = 0, prev = null;
      for (var i = 0; i < ring.length; i += 2) {
        var lon = ring[i];
        if (prev !== null) { if (lon + off - prev > 180) off -= 360; else if (lon + off - prev < -180) off += 360; }
        prev = lon + off; pts.push([prev, ring[i + 1]]);
      }
      /* a ring that goes all the way round (Antarctica) closes over the pole */
      var span = pts[pts.length - 1][0] - pts[0][0];
      if (Math.abs(span) > 180) {
        var pole = pts.reduce(function (a, p) { return a + p[1]; }, 0) < 0 ? -90 : 90;
        pts.push([pts[pts.length - 1][0], pole], [pts[0][0], pole]);
      }
      [-360, 0, 360].forEach(function (shift) {
        g.beginPath();
        pts.forEach(function (p, k) { if (k) g.lineTo(X(p[0] + shift), Y(p[1])); else g.moveTo(X(p[0] + shift), Y(p[1])); });
        g.closePath(); g.fill();
      });
    });
    MASK = g.getImageData(0, 0, MW, MH).data;
    return MASK;
  }
  function rgb(col) {
    var c = document.createElement('canvas').getContext('2d');
    c.fillStyle = '#000'; c.fillStyle = col; var v = c.fillStyle;
    if (v[0] === '#') return [parseInt(v.slice(1, 3), 16), parseInt(v.slice(3, 5), 16), parseInt(v.slice(5, 7), 16)];
    var m = v.match(/[\d.]+/g) || [0, 0, 0]; return [+m[0], +m[1], +m[2]];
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
    var buf = document.createElement('canvas'), bctx = buf.getContext('2d');

    /* each pixel of the disc: which lat/lon is it? land or sea? */
    function paintSphere(N, oceanC, landC) {
      if (buf.width !== N) { buf.width = N; buf.height = N; }
      var img = bctx.createImageData(N, N), d = img.data, M = mask();
      var la0 = rot.lat * D2R, sl0 = Math.sin(la0), cl0 = Math.cos(la0), h = N / 2;
      for (var py = 0; py < N; py++) {
        var y = (h - py - .5) / h;
        for (var px = 0; px < N; px++) {
          var x = (px + .5 - h) / h, rho = Math.sqrt(x * x + y * y);
          if (rho > 1) continue;
          var c = Math.asin(rho), sc = Math.sin(c), cc = Math.cos(c);
          var lat = rho ? Math.asin(cc * sl0 + y * sc * cl0 / rho) : la0;
          var lon = rot.lon * D2R + Math.atan2(x * sc, rho * cl0 * cc - y * sl0 * sc);
          var mx = ((lon * R2D + 180) % 360 + 360) % 360 / 360 * MW | 0, my = (90 - lat * R2D) / 180 * MH | 0;
          if (my >= MH) my = MH - 1;
          var land = M[(my * MW + mx) * 4 + 3] > 127, col = land ? landC : oceanC;
          var shade = .78 + .22 * cc, k = (py * N + px) * 4;
          d[k] = col[0] * shade; d[k + 1] = col[1] * shade; d[k + 2] = col[2] * shade; d[k + 3] = 255;
        }
      }
      bctx.putImageData(img, 0, 0);
    }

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
      var N = Math.max(120, Math.round(2 * r / dpr * Math.min(dpr, 1.5)));   /* cap the work on hi-dpi screens */
      paintSphere(N, rgb(ocean), rgb(land));
      ctx.save(); ctx.beginPath(); ctx.arc(cx, cy, r, 0, 2 * Math.PI); ctx.clip();
      ctx.imageSmoothingEnabled = true; ctx.drawImage(buf, cx - r, cy - r, 2 * r, 2 * r);
      /* graticule */
      ctx.strokeStyle = line; ctx.lineWidth = 1 * dpr; ctx.globalAlpha = .7;
      for (var g = -60; g <= 60; g += 30) seg(lineOf(function (k) { return [g, -180 + k * 5]; }, 72), r, cx, cy);
      for (var m = -180; m < 180; m += 30) seg(lineOf(function (k) { return [-90 + k * 5, m]; }, 36), r, cx, cy);
      ctx.globalAlpha = 1;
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
