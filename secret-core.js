/* GuideFs V7 - inti kripto ruang Secret (dipakai secret.js, secret-builder.html, tools/build-secret.js).
   1) IDENTITAS: data tiap orang {name, grade} dienkripsi AES-256-GCM dengan kunci dari PBKDF2(DDMM). Daftar nama TIDAK terbaca di repo.
   2) CLUE (V9.3): Caesar Cipher (kriptografi simetris, seperti materi Kriptografi-Aljabar.pdf): tiap huruf digeser sebanyak kunci mod 26 (kunci > 26 boleh, mis. 240, 1910). Kunci dicek lewat hash SHA-256 bersalt (v). [Bagian ElGamal di bawah tidak lagi dipakai build, dibiarkan sebagai arsip.]
   (lama) ElGamal (kriptografi ASIMETRIS) atas bilangan prima aman 128-bit. Kunci publik (p,g,h) ada di data; kunci privat x (angka, mis. 1910) hanya di kepala pemilik.
      Teks dipecah per 18 karakter (kode 2 digit: 01-26 A-Z, 27 spasi, 28-37 angka 0-9) -> tiap blok jadi pasangan (c1,c2). Memasukkan x yang benar mengembalikan teks asli.
   Catatan jujur: kunci privat pendek (4 digit) bisa ditebak lewat brute-force dari kunci publik; untuk keamanan lebih pakai angka acak panjang (>= 12 digit). */
(function (root) {
  const C = root.crypto || (typeof require === 'function' ? require('node:crypto').webcrypto : null), enc = new TextEncoder(), dec = new TextDecoder(), ITER = 150000;
  const b64 = u => { let s = ''; u = new Uint8Array(u); for (let i = 0; i < u.length; i++) s += String.fromCharCode(u[i]); return btoa(s); };
  const unb64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
  const norm = k => String(k || '').normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();
  /* ---- tanggal lahir DDMM ---- */
  function normDob(s) { let d = String(s || '').replace(/\D/g, ''); if (d.length === 3) d = '0' + d; if (d.length !== 4) return null; const dd = +d.slice(0, 2), mm = +d.slice(2); if (mm < 1 || mm > 12 || dd < 1 || dd > 31) return null; return d; }
  /* ---- AES (identitas) ---- */
  async function deriveKey(pass, salt) {
    const base = await C.subtle.importKey('raw', enc.encode(norm(pass)), 'PBKDF2', false, ['deriveKey']);
    return C.subtle.deriveKey({ name: 'PBKDF2', salt, iterations: ITER, hash: 'SHA-256' }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
  }
  async function seal(k, obj) { const iv = C.getRandomValues(new Uint8Array(12)); return { i: b64(iv), c: b64(await C.subtle.encrypt({ name: 'AES-GCM', iv }, k, enc.encode(JSON.stringify(obj)))) }; }
  async function open(k, blob) { return JSON.parse(dec.decode(await C.subtle.decrypt({ name: 'AES-GCM', iv: unb64(blob.i) }, k, unb64(blob.c)))); }
  /* ---- ElGamal ---- */
  const P = 0x82859c99dc397dc542590dc215dd036fn, G = 4n, BLOCK = 18;
  const modPow = (b, e, m) => { let r = 1n; b %= m; while (e > 0n) { if (e & 1n) r = r * b % m; b = b * b % m; e >>= 1n; } return r; };
  const hex = n => n.toString(16).padStart(32, '0'), unhex = s => BigInt('0x' + s);
  const ALPHA = ' ' , code = ch => { if (ch === ' ') return 27; if (ch >= 'A' && ch <= 'Z') return ch.charCodeAt(0) - 64; if (ch >= '0' && ch <= '9') return 28 + (+ch); return 0; };
  const char = n => n === 27 ? ' ' : (n >= 1 && n <= 26) ? String.fromCharCode(64 + n) : (n >= 28 && n <= 37) ? String(n - 28) : '';
  const cleanText = t => String(t || '').toUpperCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[^A-Z0-9 ]/g, '');
  const rnd = () => { const u = C.getRandomValues(new Uint8Array(16)); let x = 0n; for (const v of u) x = (x << 8n) | BigInt(v); return x % (P - 2n) + 1n; };
  const publicKey = x => hex(modPow(G, BigInt(x), P));
  function encryptText(text, h) {
    const t = cleanText(text), out = [], H = unhex(h);
    for (let i = 0; i < t.length; i += BLOCK) {
      let digits = ''; const part = t.slice(i, i + BLOCK); for (const ch of part) digits += String(code(ch)).padStart(2, '0'); digits = digits.padEnd(BLOCK * 2, '0');
      const m = BigInt(digits), k = rnd(); out.push([hex(modPow(G, k, P)), hex(m * modPow(H, k, P) % P)]);
    }
    return out;
  }
  function decryptText(blocks, x) { /* kunci salah -> null */
    let X; try { X = BigInt(String(x).replace(/\s/g, '')); } catch (e) { return null; } if (X < 1n) return null; let res = '';
    for (const [a, b] of blocks) {
      const s = modPow(unhex(a), X, P), m = unhex(b) * modPow(s, P - 2n, P) % P; if (m >= 10n ** BigInt(BLOCK * 2)) return null;
      const d = m.toString().padStart(BLOCK * 2, '0'); for (let i = 0; i < d.length; i += 2) { const n = +d.slice(i, i + 2); if (n > 37) return null; res += char(n); }
    }
    return res.replace(/\s+$/, '').toLowerCase(); /* hasil dekripsi selalu huruf kecil */
  }
  /* ---- Caesar Cipher (V9.3) ---- */
  const prep = t => String(t || '').normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();
  const kmod = k => Number(BigInt(String(k).replace(/\s/g, '')) % 26n);
  const shift = (t, k, dir) => String(t).replace(/[a-z]/gi, ch => { const up = ch <= 'Z', base = up ? 65 : 97; return String.fromCharCode(((ch.charCodeAt(0) - base + dir * kmod(k) + 26) % 26) + base); });
  const caesar = (text, key) => shift(prep(text), key, 1);               /* plaintext -> ciphertext (huruf kecil, spasi & tanda baca tetap) */
  const uncaesar = (ct, key) => shift(ct, key, -1);
  const keyStr = k => BigInt(String(k).replace(/\s/g, '')).toString();
  async function keyHash(salt, key) { const d = await C.subtle.digest('SHA-256', enc.encode(salt + ':' + keyStr(key))); return [...new Uint8Array(d)].map(x => x.toString(16).padStart(2, '0')).join(''); }
  async function openClue(clue, key) { /* kunci salah -> null */
    if (!/^\d+$/.test(String(key || '').trim())) return null; const k = String(key).trim();
    return (await keyHash(clue.v.s, k)) === clue.v.h ? uncaesar(clue.c, k) : null;
  }
  /* ---- build data ----
     cfg: {privateKey, levels:{A..E, "{n}" = jumlah level A}, owner:{dob,place,hobbies}, people:[{name,nick,dob,level,place,region,showRegion,hobbies:[]}], clues:[{title,text,key,hint}] (key = kunci privat clue itu; kosong = pakai privateKey; hint = teks petunjuk kunci)} -> teks secret-data.js */
  async function build(cfg) {
    const salt = C.getRandomValues(new Uint8Array(16)), keys = {}, people = [], ow = cfg.owner || {}, lv = Object.assign({}, cfg.levels || cfg.grades || {});
    const nA = cfg.people.filter(p => String(p.level || p.grade || 'B').toUpperCase() === 'A').length; for (const k in lv) lv[k] = String(lv[k]).replace('{n}', nA);
    const low = a => (a || []).map(x => String(x).toLowerCase()), od = ow.dob ? normDob(ow.dob) : null;
    for (const p of cfg.people) {
      const d = normDob(p.dob); if (!d) throw new Error('Tanggal lahir tidak valid: ' + p.name + ' (' + p.dob + ')');
      const oh = low(ow.hobbies), same = { h: (p.hobbies || []).filter(x => oh.includes(String(x).toLowerCase())), p: !!(p.place && ow.place && p.place.toLowerCase() === ow.place.toLowerCase()), d: !!(od && od === d) };
      keys[d] = keys[d] || await deriveKey(d, salt);
      const rg = p.showRegion ? String(p.region || '').replace(/^kab(\.|upaten)?\s*/i, '').trim() : '';
      people.push(await seal(keys[d], { n: p.name, k: p.nick || '', l: String(p.level || p.grade || 'B').toUpperCase(), p: p.place || '', r: rg, h: p.hobbies || [], s: same }));
    }
    for (let i = people.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [people[i], people[j]] = [people[j], people[i]]; }
    const clues = []; for (const c of cfg.clues) { const key = c.key || cfg.privateKey, salt2 = b64(C.getRandomValues(new Uint8Array(8))); clues.push({ t: c.title || 'Clue', k: c.hint || '', c: caesar(c.text, key), v: { s: salt2, h: await keyHash(salt2, key) } }); }
    return 'window.GF_SECRET = ' + JSON.stringify({ v: 4, salt: b64(salt), people, levels: lv, clues }) + ';\n';
  }
  const api = { caesar, uncaesar, keyHash, openClue, norm, normDob, deriveKey, seal, open, encryptText, decryptText, publicKey, build, P: hex(P), available: !!(C && C.subtle && typeof BigInt === 'function') };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.GFSecretCore = api;
})(typeof globalThis !== 'undefined' ? globalThis : window);
