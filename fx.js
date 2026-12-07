/* GuideFs V5 - latar partikel interaktif, beda per tema, dipakai index.html & partisi.html.
   night : bintang 3 lapis (parallax mouse + scroll), debu lembut, bintang jatuh, garis rasi dari kursor ke bintang terdekat
   light : serbuk sari / benih melayang berkilau, hanyut tertiup angin, menghindari kursor
   sunset: bara & debu emas naik pelan, kunang-kunang berkedip, berputar lembut di sekitar kursor
   Klik / ketuk = ledakan percikan. Pause saat tab tersembunyi. Hemat di HP (partikel lebih sedikit, 30 fps). */
(function () {
  const sky = document.querySelector('.sky'); if (!sky) return;
  const root = document.documentElement, cv = document.createElement('canvas'); cv.id = 'sky-fx'; cv.setAttribute('aria-hidden', 'true'); sky.appendChild(cv);
  const ctx = cv.getContext('2d'), mob = matchMedia('(max-width:820px)'), reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const LITE = (navigator.hardwareConcurrency || 8) <= 4 || (navigator.deviceMemory || 8) <= 3;
  let touching = false, tEnd = 0, trail = [], SP = {};
  let W = 0, H = 0, d = 1, mode = 'night', P = [], S = [], bursts = [], raf = 0, last = 0, mx = -999, my = -999, mvx = 0, mvy = 0, sy0 = scrollY, shoot = null, nextShoot = 3;
  const R = (a, b) => a + Math.random() * (b - a);
  function count() { const base = mob.matches ? (LITE ? .5 : .8) : 1.9; return Math.round((mode === 'night' ? 70 : 46) * base * Math.min(1.4, W / 1100 + .35)); }
  function make(layer) {
    const o = { x: R(0, W), y: R(0, H), l: layer == null ? (Math.random() * 3) | 0 : layer, ph: R(0, 6.28), tw: R(.6, 2.2), vx: 0, vy: 0 };
    if (mode === 'night') { o.r = [.6, 1, 1.6][o.l] * R(.7, 1.2); o.a = [.35, .6, .9][o.l] * R(.6, 1); o.dx = R(-.4, .4) * (o.l + 1) * .5; o.dy = R(-.15, .15); }
    else if (mode === 'light') { o.r = R(1.4, 3.6); o.a = R(.45, .9); o.dx = R(8, 22); o.dy = R(-6, 4); o.l = o.r > 2.7 ? 2 : 1; }
    else { o.r = R(.9, 2.8); o.a = R(.35, .95); o.dx = R(-6, 6); o.dy = -R(10, 30); o.l = o.r > 1.9 ? 2 : 1; o.hot = Math.random() < .3; }
    return o;
  }
  function sprite(rgb) { if (SP[rgb]) return SP[rgb]; const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    r.addColorStop(0, 'rgba(' + rgb + ',1)'); r.addColorStop(.22, 'rgba(' + rgb + ',.55)'); r.addColorStop(1, 'rgba(' + rgb + ',0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); return (SP[rgb] = c); }
  function build() {
    P = []; const n = count(); for (let i = 0; i < n; i++) P.push(make());
    S = []; if (mode === 'night') for (let i = 0; i < (mob.matches ? 6 : 14); i++) { const o = make(0); o.r = R(14, 34); o.a = R(.02, .05); o.dx *= .4; S.push(o); }
  }
  function resize() { d = Math.min(devicePixelRatio || 1, mob.matches ? 1 : 1.5); W = innerWidth; H = innerHeight; cv.width = Math.round(W * d); cv.height = Math.round(H * d); ctx.setTransform(d, 0, 0, d, 0, 0); build(); }
  function theme() { const t = root.getAttribute('data-theme') || 'night'; if (t !== mode) { mode = t; build(); cv.style.opacity = 0; requestAnimationFrame(() => cv.style.opacity = 1); } }
  function col(a) { return mode === 'night' ? 'rgba(214,228,255,' + a + ')' : mode === 'light' ? 'rgba(255,255,255,' + a + ')' : 'rgba(255,196,128,' + a + ')'; }
  /* ---- Rasi zodiak (night): 12 rasi tersebar dari atas sampai bawah halaman (parallax scroll). Scorpio & Aries paling terang. ---- */
  const ZD = [
    ['Aries', .74, 1, [[8,70],[40,46],[56,38],[88,24]], [[0,1],[1,2],[2,3]]],
    ['Scorpio', .14, 1, [[86,12],[76,18],[70,30],[62,40],[56,52],[52,64],[46,74],[38,82],[28,80],[22,70],[24,60],[96,26],[88,36]], [[0,1],[1,2],[2,3],[3,4],[4,5],[5,6],[6,7],[7,8],[8,9],[9,10],[1,11],[2,12]]],
    ['Taurus', .68, 0, [[10,60],[28,48],[40,60],[52,50],[64,40],[96,12],[90,70]], [[0,1],[1,2],[2,3],[3,4],[4,5],[3,6]]],
    ['Gemini', .1, 0, [[20,10],[34,6],[24,30],[38,34],[26,54],[40,60],[14,82],[46,84]], [[0,2],[2,4],[4,6],[1,3],[3,5],[5,7],[2,3]]],
    ['Cancer', .7, 0, [[50,50],[30,20],[78,16],[22,82],[84,74]], [[0,1],[0,2],[0,3],[0,4]]],
    ['Leo', .12, 0, [[22,74],[26,54],[24,34],[34,18],[48,14],[50,30],[60,52],[86,62],[70,74]], [[0,1],[1,2],[2,3],[3,4],[4,5],[5,1],[1,6],[6,7],[7,8],[8,6]]],
    ['Virgo', .66, 0, [[14,24],[36,32],[52,46],[74,36],[90,22],[60,70],[38,84],[78,88]], [[0,1],[1,2],[2,3],[3,4],[2,5],[5,6],[5,7]]],
    ['Libra', .1, 0, [[50,10],[16,46],[84,46],[34,86],[72,88]], [[0,1],[0,2],[1,3],[2,4],[3,4]]],
    ['Sagittarius', .7, 0, [[30,40],[44,30],[58,34],[70,48],[62,64],[44,66],[34,56],[80,30],[22,22]], [[0,1],[1,2],[2,3],[3,4],[4,5],[5,6],[6,0],[2,7],[0,8]]],
    ['Capricorn', .12, 0, [[10,24],[34,16],[66,32],[90,48],[70,70],[44,66],[24,50]], [[0,1],[1,2],[2,3],[3,4],[4,5],[5,6],[6,0]]],
    ['Aquarius', .66, 0, [[10,30],[28,22],[44,34],[58,26],[74,38],[90,30],[40,60],[56,70],[70,82]], [[0,1],[1,2],[2,3],[3,4],[4,5],[2,6],[6,7],[7,8]]],
    ['Pisces', .1, 0, [[10,30],[24,22],[38,34],[30,46],[50,56],[66,66],[80,52],[92,40],[86,28]], [[0,1],[1,2],[2,3],[3,0],[2,4],[4,5],[5,6],[6,7],[7,8],[8,6]]]
  ];
  let docH = 0, docT = 0;
  function rasi(now, px, py) {
    if (now - docT > 1500) { docT = now; docH = Math.max(document.documentElement.scrollHeight, H + 1); }
    const k = .5, step = Math.max(150, (k * (docH - H) - .35 * H) / 11), sz = mob.matches ? 130 : 220, y0 = scrollY * k;
    ctx.textAlign = 'center'; ctx.font = '500 ' + (mob.matches ? 9 : 10) + 'px Poppins, sans-serif'; if ('letterSpacing' in ctx) ctx.letterSpacing = '3px';
    ZD.forEach((z, i) => {
      const hi = z[2], S = sz * (hi ? 1.25 : 1), cx = z[1] * W - S / 2 + (-px * 6), cy = H * .9 + (i === 1 ? .7 : i) * step - y0 + (-py * 5) - S * .3;
      if (cy < -S - 40 || cy > H + 40) return;
      const mid = Math.max(.35, 1 - Math.abs(cy + S * .3 - H / 2) / (H * .8)), lit = (hi ? 1.25 : .85) * mid, pts = z[3].map(q => [cx + q[0] / 100 * S, cy + q[1] / 100 * S * .8]);
      ctx.lineWidth = hi ? 1.3 : .9; ctx.strokeStyle = col(Math.min(.8, (hi ? .5 : .3) * lit));
      ctx.beginPath(); z[4].forEach(l => { ctx.moveTo(pts[l[0]][0], pts[l[0]][1]); ctx.lineTo(pts[l[1]][0], pts[l[1]][1]); }); ctx.stroke();
      pts.forEach((q, j) => {
        const big = hi && (j === 3 && z[0] === 'Scorpio' || j === 0 && z[0] === 'Aries'), tw = .8 + .2 * Math.sin(now / 700 + i * 2 + j), r = (hi ? 2.5 : 1.7) * (big ? 1.7 : 1), a = Math.min(1, (hi ? 1 : .85) * mid * tw), g = r * (hi ? 10 : 6.5) * (big ? 1.6 : 1);
        ctx.globalAlpha = a * (hi ? .8 : .45); ctx.drawImage(sprite(big ? (z[0] === 'Scorpio' ? '255,170,130' : '255,226,160') : '214,228,255'), q[0] - g, q[1] - g, g * 2, g * 2);
        ctx.globalAlpha = a; ctx.fillStyle = col(1); ctx.beginPath(); ctx.arc(q[0], q[1], r, 0, 6.283); ctx.fill(); ctx.globalAlpha = 1;
      });
      ctx.fillStyle = col((hi ? .9 : .55) * mid); ctx.fillText(z[0].toUpperCase(), cx + S * .5, cy + S * .8 + 16);
    });
    if ('letterSpacing' in ctx) ctx.letterSpacing = '0px'; ctx.textAlign = 'start';
  }
  function frame(now) {
    raf = requestAnimationFrame(frame); if (now - last < (mob.matches ? 33 : 20) * (root.classList.contains('gf-lb-open') ? 4 : root.classList.contains('gf-pin-on') ? 1.6 : 1)) return;   // lightbox / pinned galeri aktif -> latar lebih hemat
    const dt = Math.min(.06, (now - last) / 1000); last = now; ctx.clearRect(0, 0, W, H);
    const sc = scrollY - sy0; sy0 = scrollY; const px = (mx - W / 2) / W, py = (my - H / 2) / H;
    for (const s of S) { s.x += s.dx * dt * 6; if (s.x < -40) s.x = W + 40; if (s.x > W + 40) s.x = -40; ctx.globalAlpha = Math.min(1, s.a * 2.4); ctx.drawImage(sprite('214,228,255'), s.x - s.r * 2.2, s.y - s.r * 2.2, s.r * 4.4, s.r * 4.4); ctx.globalAlpha = 1; }
    const near = [];
    for (const p of P) {
      p.ph += dt * p.tw;
      let ox = 0, oy = 0;
      if (mode === 'night') { p.x += p.dx * dt * 8; p.y += p.dy * dt * 8 - sc * (p.l + 1) * .045; ox = -px * (p.l + 1) * 9; oy = -py * (p.l + 1) * 7; }
      else if (mode === 'light') { p.x += (p.dx + Math.sin(p.ph) * 10) * dt; p.y += (p.dy + Math.cos(p.ph * .8) * 8) * dt - sc * .03 * p.l; }
      else { p.x += (p.dx + Math.sin(p.ph) * 8) * dt; p.y += p.dy * dt - sc * .05 * p.l; }
      /* interaksi kursor */
      const ddx = p.x - mx, ddy = p.y - my, dd = ddx * ddx + ddy * ddy, rad = (mode === 'night' ? 90 : 130) * (touching ? 1.5 : 1);
      if (dd < rad * rad && dd > 1) { const f = (1 - Math.sqrt(dd) / rad); const k = f * f * (mode === 'sunset' ? 40 : 90) * dt; const dn = Math.sqrt(dd);
        if (mode === 'sunset') { p.x += (-ddy / dn) * k * 1.4 + ddx / dn * k * .3; p.y += (ddx / dn) * k * 1.4 + ddy / dn * k * .3; } else { p.x += ddx / dn * k; p.y += ddy / dn * k; } }
      if (p.x < -20) p.x = W + 20; else if (p.x > W + 20) p.x = -20; if (p.y < -20) p.y = H + 20; else if (p.y > H + 20) p.y = -20;
      const x = p.x + ox, y = p.y + oy, tw = .55 + .45 * Math.sin(p.ph);
      if (mode === 'night') {
        const a = p.a * (p.l ? tw : .8 + .2 * tw); ctx.fillStyle = col(a); ctx.beginPath(); ctx.arc(x, y, p.r, 0, 6.283); ctx.fill();
        if (p.l === 2 && a > .55) { ctx.fillStyle = col(a * .12); ctx.beginPath(); ctx.arc(x, y, p.r * 4, 0, 6.283); ctx.fill(); }
        if (p.l > 0 && mx > -900) { const q = (x - mx) * (x - mx) + (y - my) * (y - my); if (q < 150 * 150) near.push([x, y, q]); }
      } else {
        const a = p.a * (mode === 'sunset' ? (.4 + .6 * tw) : (.7 + .3 * tw));
        const rgb = mode === 'sunset' ? (p.hot ? '255,150,90' : '255,206,140') : '255,255,255'; ctx.globalAlpha = Math.min(1, a * 1.1); ctx.drawImage(sprite(rgb), x - p.r * 4, y - p.r * 4, p.r * 8, p.r * 8); ctx.globalAlpha = 1;
      }
    }
    if (mode === 'night') rasi(now, px, py);
    if (mode === 'night') { /* garis rasi dari kursor ke bintang terdekat */
      near.sort((a, b) => a[2] - b[2]); const m = near.slice(0, 6); ctx.lineWidth = .7;
      m.forEach(n => { ctx.strokeStyle = col(.32 * (1 - Math.sqrt(n[2]) / 150)); ctx.beginPath(); ctx.moveTo(mx, my); ctx.lineTo(n[0], n[1]); ctx.stroke(); });
      for (let i = 0; i < m.length; i++) for (let j = i + 1; j < m.length; j++) { const dx = m[i][0] - m[j][0], dy = m[i][1] - m[j][1]; if (dx * dx + dy * dy < 90 * 90) { ctx.strokeStyle = col(.16); ctx.beginPath(); ctx.moveTo(m[i][0], m[i][1]); ctx.lineTo(m[j][0], m[j][1]); ctx.stroke(); } }
      nextShoot -= dt; if (nextShoot <= 0 && !shoot && !mob.matches || (nextShoot <= 0 && !shoot)) { const a = R(.35, .7); shoot = { x: R(W * .1, W * .9), y: R(0, H * .4), vx: Math.cos(a) * 640, vy: Math.sin(a) * 640, life: 0 }; nextShoot = R(4, 10); }
      if (shoot) { shoot.life += dt; shoot.x += shoot.vx * dt; shoot.y += shoot.vy * dt; const k = Math.sin(Math.min(1, shoot.life / .9) * Math.PI), L = 120;
        const g = ctx.createLinearGradient(shoot.x, shoot.y, shoot.x - shoot.vx / 640 * L, shoot.y - shoot.vy / 640 * L); g.addColorStop(0, 'rgba(255,255,255,' + .9 * k + ')'); g.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.strokeStyle = g; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(shoot.x, shoot.y); ctx.lineTo(shoot.x - shoot.vx / 640 * L, shoot.y - shoot.vy / 640 * L); ctx.stroke(); if (shoot.life > .9) shoot = null; }
    }
    if (trail.length) { /* jejak jari: komet halus yang memudar */
      const nowT = performance.now(); trail = trail.filter(q => nowT - q.t < 520); ctx.lineCap = 'round';
      for (let i = 1; i < trail.length; i++) { const a = 1 - (nowT - trail[i].t) / 520; ctx.strokeStyle = col(.55 * a); ctx.lineWidth = 1 + 3.2 * a; ctx.beginPath(); ctx.moveTo(trail[i - 1].x, trail[i - 1].y); ctx.lineTo(trail[i].x, trail[i].y); ctx.stroke(); }
      if (touching && trail.length) { const q = trail[trail.length - 1]; ctx.globalAlpha = .9; ctx.drawImage(sprite(mode === 'sunset' ? '255,206,140' : mode === 'light' ? '255,255,255' : '214,228,255'), q.x - 22, q.y - 22, 44, 44); ctx.globalAlpha = 1; }
    }
    for (let i = bursts.length - 1; i >= 0; i--) { const b = bursts[i]; b.life -= dt; if (b.life <= 0) { bursts.splice(i, 1); continue; } b.x += b.vx * dt; b.y += b.vy * dt; b.vx *= .96; b.vy = b.vy * .96 + (mode === 'sunset' ? -8 : 14) * dt;
      const a = b.life / b.max; ctx.fillStyle = col(a * .9); ctx.beginPath(); ctx.arc(b.x, b.y, b.r * a + .3, 0, 6.283); ctx.fill(); }
  }
  function burst(x, y) { const n = mob.matches ? 9 : 16; for (let i = 0; i < n; i++) { const a = R(0, 6.283), v = R(30, 150); bursts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, r: R(1, 2.4), life: R(.5, 1.2), max: 1.2 }); } if (bursts.length > 80) bursts.splice(0, bursts.length - 80); }
  function sync() { const go = !document.hidden && !reduce.matches; if (go && !raf) { last = performance.now(); raf = requestAnimationFrame(frame); } else if (!go && raf) { cancelAnimationFrame(raf); raf = 0; } }
  /* sentuhan HP: jari = kursor (touchmove tetap jalan walau halaman sedang di-scroll) */
  const tp = e => { const t = e.touches[0]; if (!t) return; mx = t.clientX; my = t.clientY; touching = true; trail.push({ x: mx, y: my, t: performance.now() }); if (trail.length > 16) trail.shift(); };
  addEventListener('touchstart', tp, { passive: true }); addEventListener('touchmove', tp, { passive: true });
  const te = () => { touching = false; clearTimeout(tEnd); tEnd = setTimeout(() => { if (!touching) mx = my = -999; }, 900); };
  addEventListener('touchend', te, { passive: true }); addEventListener('touchcancel', te, { passive: true });
  addEventListener('pointermove', e => { if (e.pointerType === 'touch') return; mx = e.clientX; my = e.clientY; }, { passive: true });
  document.addEventListener('mouseleave', () => { mx = my = -999; });
  addEventListener('pointerdown', e => { if (e.target.closest && e.target.closest('input,textarea,select')) return; burst(e.clientX, e.clientY); }, { passive: true });
  addEventListener('resize', () => { clearTimeout(resize.t); resize.t = setTimeout(() => { if (Math.abs(innerWidth - W) > 40 || Math.abs(innerHeight - H) > H * .3) resize(); }, 150); });
  document.addEventListener('visibilitychange', sync);
  new MutationObserver(theme).observe(root, { attributes: true, attributeFilter: ['data-theme'] });
  cv.style.transition = 'opacity .6s'; mode = root.getAttribute('data-theme') || 'night'; resize(); sync();
})();
