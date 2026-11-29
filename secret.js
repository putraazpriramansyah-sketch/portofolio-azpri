/* GuideFs V7 - Ruang Secret.
   Toggle TERSEMBUNYI: ketuk area kosong di bawah About 5x (jeda antar ketukan <1.3 dtk) -> toggle muncul. Keluar dari ruang -> toggle hilang & semua terkunci lagi (tidak ada yang disimpan).
   Alur: tanggal+bulan lahir (DDMM) -> sapaan + level A-E + penjelasan -> clue ciphertext (Caesar Cipher) -> masukkan kunci tiap clue -> berubah jadi plaintext.
   Data terenkripsi: secret-data.js (dibuat via secret-builder.html atau tools/build-secret.js). */
(function () {
  const btn = document.getElementById('secret-open'), spot = document.getElementById('secret-spot'); if (!btn || !spot) return;
  const core = window.GFSecretCore, S = (n, a) => window.GFSfx && GFSfx.play(n, a), reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let root = null, busy = false, fails = 0, lockUntil = 0, taps = 0, tapT = 0, hideT = 0, person = null, solved = false;
  const el = h => { const t = document.createElement('template'); t.innerHTML = h.trim(); return t.content.firstChild; };
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const LOCK = '<svg class="sx-lock" viewBox="0 0 64 64" aria-hidden="true"><circle class="ring" cx="32" cy="32" r="30"/><path class="shackle" d="M22 29v-7a10 10 0 0 1 20 0v7"/><rect x="17" y="29" width="30" height="21" rx="5"/><circle class="hole" cx="32" cy="38.5" r="3"/><path class="hole" d="M32 40v5"/></svg>';
  const GR = ['A', 'B', 'C', 'D', 'E'];

  /* ---- 5 ketukan membuka toggle ---- */
  function reveal() { clearTimeout(hideT); spot.hidden = true; btn.hidden = false; btn.classList.remove('reveal-in'); void btn.offsetWidth; btn.classList.add('reveal-in'); S('appear'); hideT = setTimeout(hideToggle, 60000); }
  function hideToggle() { clearTimeout(hideT); btn.hidden = true; btn.classList.remove('reveal-in', 'is-on', 'is-open'); btn.setAttribute('aria-pressed', 'false'); btn.querySelector('small').textContent = 'terkunci'; spot.hidden = false; taps = 0; }
  spot.addEventListener('click', () => {
    const now = Date.now(); taps = now - tapT < 1300 ? taps + 1 : 1; tapT = now;
    if (taps >= 3 && taps < 5) { S('tap', taps); if (navigator.vibrate) navigator.vibrate(10); }
    if (taps >= 5) { taps = 0; reveal(); }
  });

  /* ---- ruang ---- */
  function build() {
    root = el(`<div class="sx" id="sx" data-sfx="none" hidden role="dialog" aria-modal="true" aria-labelledby="sx-title"><div class="sx-bg"></div>
      <div class="sx-card"><button class="sx-close" type="button" aria-label="Tutup">&times;</button>
        <section class="sx-gate">${LOCK}<p class="sx-eyebrow">Ruang rahasia</p><h2 id="sx-title">Siapa kamu?</h2>
          <p class="sx-sub">Masukkan tanggal dan bulan lahirmu. Tanggal dulu, lalu bulan.</p>
          <form class="sx-form" autocomplete="off"><div class="sx-field"><input type="text" class="sx-in sx-dob" inputmode="numeric" maxlength="5" placeholder="DDMM" aria-label="Tanggal dan bulan lahir (DDMM)" autocomplete="off" autocorrect="off" spellcheck="false"></div>
          <button class="sx-go" type="submit">Masuk</button></form><p class="sx-fmt">Contoh: <b>0201</b> berarti 2 Januari.</p>
          <p class="sx-msg" role="status" aria-live="polite"></p><div class="sx-pick" hidden></div></section>
        <section class="sx-arc" hidden></section></div></div>`);
    document.body.appendChild(root);
    root.querySelector('.sx-close').onclick = close; root.querySelector('.sx-bg').onclick = close;
    const form = root.querySelector('.sx-form'), inp = root.querySelector('.sx-dob');
    inp.addEventListener('input', () => { inp.value = inp.value.replace(/[^\d/ .-]/g, ''); });
    form.onsubmit = async e => { e.preventDefault(); if (busy) return; const msg = root.querySelector('.sx-msg'); if (!guard(msg)) return; await identify(inp.value, msg, form); };
  }
  function guard(msg) { if (Date.now() < lockUntil) { msg.textContent = 'Terlalu banyak percobaan. Tunggu ' + Math.ceil((lockUntil - Date.now()) / 1000) + ' detik.'; msg.className = 'sx-msg bad'; return false; } return true; }
  function wrong(msg, form, text) { fails++; if (fails % 5 === 0) lockUntil = Date.now() + 6000; msg.textContent = text; msg.className = 'sx-msg bad'; form.classList.remove('shake'); void form.offsetWidth; form.classList.add('shake'); S('err'); }

  async function identify(val, msg, form) {
    const d = core && core.normDob(val); msg.className = 'sx-msg'; msg.textContent = '';
    if (!core || !core.available) { msg.textContent = 'Browser ini belum mendukung enkripsi. Buka lewat https (GitHub Pages) ya.'; msg.className = 'sx-msg bad'; return; }
    if (!window.GF_SECRET) { msg.textContent = 'Data rahasia belum dipasang (secret-data.js).'; msg.className = 'sx-msg bad'; return; }
    if (!d) { wrong(msg, form, 'Formatnya belum pas. Contoh: 0201 (2 Januari).'); return; }
    busy = true; const go = root.querySelector('.sx-go'); go.disabled = true; go.textContent = '...';
    try {
      const k = await core.deriveKey(d, Uint8Array.from(atob(GF_SECRET.salt), c => c.charCodeAt(0))), found = [];
      for (const p of GF_SECRET.people) { try { found.push(await core.open(k, p)); } catch (e) {} }
      if (!found.length) wrong(msg, form, 'Tanggal itu belum terdaftar.');
      else { fails = 0; if (found.length === 1) enter(found[0]); else pick(found); }
    } catch (e) { wrong(msg, form, 'Terjadi masalah. Coba lagi.'); }
    busy = false; go.disabled = false; go.textContent = 'Masuk';
  }
  function pick(list) { /* tanggal lahir yang sama dipakai >1 orang */
    const box = root.querySelector('.sx-pick'); box.hidden = false; box.innerHTML = '<p>Ada lebih dari satu. Kamu yang mana?</p>';
    list.forEach(p => { const b = el('<button type="button" class="sx-chip"></button>'); b.textContent = p.n; b.onclick = () => enter(p); box.appendChild(b); });
  }
  function enter(p) {
    person = p; root.querySelector('.sx-lock').classList.add('open'); S('unlock'); setTimeout(showArc, reduce ? 0 : 850);
  }
  function list(a) { return a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' dan ' + a[a.length - 1]; }
  const nick = p => (p.k && p.k.trim()) || String(p.n || '').split(' ')[0];
  const ATT = 3, RESET = 'ded6cddf3ff65e961fb98e5e811f5dad3474554c7e85483d098959bd64b41414'; /* kode reset = SHA-256 (kode ditanya langsung ke Azpri) */
  let tries = [], unlimited = false, introT = [];
  const isReset = async v => { try { const d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(core.norm(v))); return [...new Uint8Array(d)].map(x => x.toString(16).padStart(2, '0')).join('') === RESET; } catch (e) { return false; } };
  const cipherTxt = c => c.c;
  function greet(p) { /* panel di tampilan utama: hobi + kesamaan dengan pemilik (kota sudah di animasi pembuka) */
    const s = p.s || {}, o = [];
    if (p.h && p.h.length) o.push('<p>Hobimu ' + esc(list(p.h)) + ', kan?</p>');
    if (s.h && s.h.length) o.push('<p class="sx-same">Hobimu sama kayak Azpri: ' + esc(list(s.h)) + '.</p>');
    if (s.p) o.push('<p class="sx-same">Kamu dan Azpri lahir di tempat yang sama.</p>');
    if (s.d) o.push('<p class="sx-same">Ultahmu sama kayak Azpri.</p>');
    return o.length ? '<div class="sx-hello">' + o.join('') + '</div>' : '';
  }
  function showArc() {
    const a = root.querySelector('.sx-arc'), g = GR.includes(person.l) ? person.l : 'B';
    root.querySelector('.sx-gate').hidden = true; a.hidden = false; solved = false; unlimited = false; tries = GF_SECRET.clues.map(() => 0);
    root.querySelector('.sx-card').classList.add('wide'); root.querySelector('.sx-card').scrollTo({ top: 0 });
    intro(a, g, () => main(a, g));
  }
  /* animasi pembuka: Halo, nama -> nama lengkap -> asal -> level (huruf A-E diacak lalu mendarat) -> tampilan utama */
  function intro(a, g, done) {
    const place = person.p ? person.p + (person.r ? ' (' + person.r + ')' : '') : '';
    a.innerHTML = `<div class="sx-stage"><p class="sx-i sx-i1">Halo,</p><h2 class="sx-i sx-i1 sx-iname" id="sx-iname">${esc(nick(person))}</h2><p class="sx-i sx-i2">${esc(person.n)}</p>${place ? `<p class="sx-i sx-i3">Asal dari ${esc(place)}</p>` : ''}
      <div class="sx-i sx-i4"><div class="sx-medal sx-m">?</div><div class="sx-scale" aria-hidden="true">${GR.map(x => `<span>${x}</span>`).join('')}</div><p class="sx-lvl">Level kamu</p></div><button class="sx-skip" type="button">lewati</button></div>`;
    const st = a.querySelector('.sx-stage'), med = st.querySelector('.sx-m'), sc = [...st.querySelectorAll('.sx-scale span')], q = n => st.querySelectorAll(n);
    let ended = false; introT.forEach(clearTimeout); introT = [];
    const live = () => !ended && root && st.isConnected, at = (ms, f) => introT.push(setTimeout(() => { if (live()) f(); }, reduce ? 0 : ms));
    const finish = () => { if (ended) return; ended = true; introT.forEach(clearTimeout); st.classList.add('out'); setTimeout(() => { if (root && a.isConnected) done(); }, reduce ? 0 : 450); };
    st.querySelector('.sx-skip').onclick = finish; st.addEventListener('click', e => { if (e.target === st) finish(); });
    const mark = l => { med.textContent = l; sc.forEach(x => x.classList.toggle('on', x.textContent === l)); };
    at(150, () => q('.sx-i1').forEach(x => x.classList.add('in'))); at(800, () => q('.sx-i2').forEach(x => x.classList.add('in'))); at(1450, () => q('.sx-i3').forEach(x => x.classList.add('in')));
    at(2100, () => q('.sx-i4').forEach(x => x.classList.add('in')));
    at(2500, () => {
      if (reduce) { mark(g); med.classList.add('land'); introT.push(setTimeout(finish, 900)); return; }
      let i = 0, last = '', n = 13;
      (function tick() {
        if (!live()) return;
        if (i >= n) { mark(g); med.classList.add('land'); S('reveal'); introT.push(setTimeout(finish, 1250)); return; }
        let l; do { l = GR[(Math.random() * 5) | 0]; } while (l === last || (i === n - 1 && l === g)); last = l; mark(l); S('type'); i++; introT.push(setTimeout(tick, 45 + i * 12));
      })();
    });
  }
  function main(a, g) {
    const D = window.GF_SECRET, hello = greet(person);
    a.innerHTML = `<div class="sx-main"><p class="sx-eyebrow">Halo</p><h2 class="sx-atitle">${esc(nick(person))}</h2><p class="sx-full">${esc(person.n)}</p>${hello}
      <div class="sx-grade"><div class="sx-medal">${g}</div><div class="sx-gtxt"><small>Level ${g}</small><p>${esc((D.levels && D.levels[g]) || '')}</p></div></div>
      <div class="sx-scale" aria-hidden="true">${GR.map(x => `<span${x === g ? ' class="on"' : ''}>${x}</span>`).join('')}</div>
      <div class="sx-sep"></div><p class="sx-eyebrow">Petunjuk terenkripsi</p>
      <p class="sx-intro">Tiap petunjuk dikunci dengan Caesar Cipher: tiap huruf digeser sebanyak kunci (modulo 26), dan tiap petunjuk punya kunci sendiri. Ketuk teks pudar "petunjuk kunci" kalau butuh bantuan. Salah ${ATT}x, clue itu terkunci: minta kode reset langsung ke Azpri.</p>
      <div class="sx-clues">${D.clues.map((c, i) => `<article class="sx-clue" data-i="${i}"><header><span>${esc(c.t)}</span><em>terenkripsi</em></header>
        <div class="sx-cbody"><pre class="sx-cipher">${cipherTxt(c)}</pre>
          <div class="sx-kp"><form class="sx-kf" autocomplete="off"><div class="sx-field"><input type="password" inputmode="numeric" class="sx-in sx-pk" placeholder="Kunci" aria-label="Kunci ${esc(c.t)}" autocomplete="off" spellcheck="false"><button type="button" class="sx-eye" aria-label="Tampilkan kunci">&#128065;</button></div><button class="sx-go" type="submit">Buka</button></form>
            <button type="button" class="sx-hintbtn" aria-expanded="false">petunjuk kunci</button><p class="sx-hint" hidden>${esc(c.k || 'Tanya langsung ke Azpri.')}</p><p class="sx-msg" role="status" aria-live="polite"></p></div></div></article>`).join('')}</div></div>`;
    const arts = [...a.querySelectorAll('.sx-clue')];
    const mode = (art, locked) => { const inp = art.querySelector('.sx-pk'); inp.inputMode = locked ? 'text' : 'numeric'; inp.placeholder = locked ? 'Kode reset' : 'Kunci'; };
    arts.forEach((art, i) => {
      const c = D.clues[i], form = art.querySelector('.sx-kf'), inp = art.querySelector('.sx-pk'), msg = art.querySelector('.sx-msg'), hb = art.querySelector('.sx-hintbtn'), hn = art.querySelector('.sx-hint');
      const say = (t, cls) => { msg.textContent = t; msg.className = 'sx-msg' + (cls ? ' ' + cls : ''); };
      art.querySelector('.sx-eye').onclick = () => { inp.type = inp.type === 'password' ? 'text' : 'password'; S('tick'); };
      hb.onclick = () => { const o = hn.hidden; hn.hidden = !o; hb.setAttribute('aria-expanded', String(o)); hb.classList.toggle('on', o); S('soft'); };
      form.onsubmit = async e => {
        e.preventDefault(); if (busy || art.classList.contains('open')) return; const v = inp.value.trim(); if (!v) return;
        const bad = t => { say(t, 'bad'); form.classList.remove('shake'); void form.offsetWidth; form.classList.add('shake'); S('err'); };
        if (!/^\d+$/.test(v)) { /* kode reset */
          if (await isReset(v)) { unlimited = true; tries = tries.map(() => 0); arts.forEach(x => { mode(x, false); const m = x.querySelector('.sx-msg'); if (!x.classList.contains('open')) { m.textContent = ''; m.className = 'sx-msg'; } }); inp.value = ''; say('Kode benar. Percobaan di-reset dan tanpa batas.', 'ok'); S('unlock'); }
          else bad(tries[i] >= ATT && !unlimited ? 'Percobaan habis. Minta kode reset ke Azpri.' : 'Kunci berupa angka.');
          return;
        }
        if (!unlimited && tries[i] >= ATT) { mode(art, true); bad('Percobaan habis. Minta kode reset ke Azpri.'); return; }
        const out = await core.openClue(c, v);
        if (out == null) {
          tries[i]++; const left = ATT - tries[i];
          if (unlimited) bad('Kunci belum tepat.');
          else if (left > 0) bad('Kunci belum tepat. Sisa percobaan: ' + left + '.');
          else { mode(art, true); inp.value = ''; bad('Percobaan habis. Minta kode reset ke Azpri.'); }
          return;
        }
        S('reveal'); say(''); art.classList.add('open'); art.querySelector('em').textContent = 'terbuka'; art.querySelector('.sx-kp').hidden = true;
        const pre = art.querySelector('.sx-cipher'); pre.classList.add('plain'); scramble(pre, out);
      };
    });
    a.scrollTop = 0; root.querySelector('.sx-card').scrollTo({ top: 0 });
  }
  function scramble(node, text) { /* ciphertext "terurai" jadi plaintext */
    if (reduce) { node.textContent = text; return; } const G = '░▒▓#%&@*+=?/<>0123456789ABCDEF', chars = [...text], n = chars.length, dur = Math.min(2000, 700 + n * 30), t0 = performance.now(); let last = 0;
    (function f(now) { const p = Math.min(1, (now - t0) / dur), fix = Math.floor(p * n); let o = ''; for (let k = 0; k < n; k++) o += (k < fix || chars[k] === ' ') ? chars[k] : G[(Math.random() * G.length) | 0]; node.textContent = o;
      if (now - last > 90 && p < 1) { last = now; S('type'); } if (p < 1) requestAnimationFrame(f); else node.textContent = text; })(t0);
  }

  function open() {
    if (!root) build(); root.hidden = false; document.documentElement.classList.add('sx-lock-scroll'); btn.setAttribute('aria-pressed', 'true'); btn.classList.add('is-on'); btn.querySelector('small').textContent = 'terbuka'; S('open'); clearTimeout(hideT);
    requestAnimationFrame(() => root.classList.add('show')); setTimeout(() => { const i = root.querySelector('.sx-dob'); if (i && !root.querySelector('.sx-gate').hidden) i.focus({ preventScroll: true }); }, 140);
  }
  function close() { /* keluar = semua terkunci lagi: ruang dibuang dari DOM, toggle disembunyikan, tidak ada yang diingat */
    if (!root || root.hidden) return; const r = root; r.classList.remove('show'); S('lock');
    setTimeout(() => { introT.forEach(clearTimeout); introT = []; r.remove(); if (root === r) root = null; unlimited = false; tries = []; person = null; solved = false; busy = false; fails = 0; document.documentElement.classList.remove('sx-lock-scroll'); hideToggle(); try { sessionStorage.removeItem('gf-sx'); } catch (e) {} }, reduce ? 0 : 320);
  }
  addEventListener('keydown', e => { if (e.key === 'Escape' && root && !root.hidden) close(); });
  btn.addEventListener('click', open);
})();
