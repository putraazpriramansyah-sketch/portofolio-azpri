/* =====================================================================
   GuideFs gallery.js v14
   1) Astrophotography : PINNED section + horizontal scroll + parallax (scroll vertikal -> foto bergeser ke samping)
   2) Mobile Legends   : tumpukan kartu 3:4; TAP kartu = ganti ke foto berikutnya, TAHAN = foto penuh, seret/swipe = lempar (Pointer Events)
   3) Lightbox galeri  : panah / swipe / keyboard / Esc

   Aturan performa (kenapa halus di HP & laptop):
   - Satu listener scroll pasif; render lewat requestAnimationFrame HANYA saat ada perubahan, lalu berhenti (idle = 0% CPU).
   - Per frame: 1x baca layout (getBoundingClientRect) lalu tulis transform/opacity saja. Tidak ada layout thrash.
   - IntersectionObserver: render & will-change aktif hanya ketika section terlihat.
   - Posisi kartu dihitung dari angka yang di-cache (bukan baca DOM per kartu).
   - Saat pinned aktif, kanvas latar (fx.js & theme.js) menurunkan frame-rate lewat class html.gf-pin-on.
   - Resize di HP (address-bar naik-turun) tidak memicu ukur ulang; hanya perubahan LEBAR.
   ===================================================================== */
(function () {
    'use strict';

    var d = document, root = d.documentElement;
    var $ = function (s, r) { return (r || d).querySelector(s); };
    var $$ = function (s, r) { return Array.prototype.slice.call((r || d).querySelectorAll(s)); };
    var clamp = function (v, a, b) { return v < a ? a : (v > b ? b : v); };
    var pad2 = function (n) { return n < 10 ? '0' + n : '' + n; };
    var reduceMQ = matchMedia('(prefers-reduced-motion: reduce)');
    var coarseMQ = matchMedia('(pointer: coarse)');
    var centerOf = function (el) { return el.offsetLeft + el.offsetWidth / 2; };
    var suppressFocusNav = false;

    /* =================================================================
       3) LIGHTBOX
       ================================================================= */
    var lb = null, lbImg, lbCap, lbCount, lbItems = [], lbIdx = 0, lbOpener = null, lbOpen = false;

    function buildLB() {
        lb = d.createElement('div');
        lb.className = 'gf-lb';
        lb.setAttribute('role', 'dialog');
        lb.setAttribute('aria-modal', 'true');
        lb.setAttribute('aria-label', 'Galeri foto');
        lb.innerHTML =
            '<button class="gf-lb-btn gf-lb-close" type="button" aria-label="Tutup foto">&times;</button>' +
            '<button class="gf-lb-btn gf-lb-prev" type="button" aria-label="Foto sebelumnya">&#8592;</button>' +
            '<button class="gf-lb-btn gf-lb-next" type="button" aria-label="Foto berikutnya">&#8594;</button>' +
            '<figure><img alt="" draggable="false"><figcaption><span class="gf-lb-cap"></span><span class="gf-lb-count"></span></figcaption></figure>';
        d.body.appendChild(lb);
        lbImg = $('img', lb); lbCap = $('.gf-lb-cap', lb); lbCount = $('.gf-lb-count', lb);

        $('.gf-lb-close', lb).addEventListener('click', closeLB);
        $('.gf-lb-prev', lb).addEventListener('click', function () { lbShow(lbIdx - 1); });
        $('.gf-lb-next', lb).addEventListener('click', function () { lbShow(lbIdx + 1); });

        // swipe: kiri/kanan = ganti foto, tarik ke bawah = tutup, tap area gelap = tutup
        var sx = 0, sy = 0, st = 0, tracking = false;
        lb.addEventListener('pointerdown', function (e) {
            if (e.target.closest('.gf-lb-btn')) return;
            tracking = true; sx = e.clientX; sy = e.clientY; st = Date.now();
        });
        lb.addEventListener('pointerup', function (e) {
            if (!tracking) return; tracking = false;
            var dx = e.clientX - sx, dy = e.clientY - sy, adx = Math.abs(dx), ady = Math.abs(dy);
            if (adx > 48 && adx > ady * 1.3) lbShow(lbIdx + (dx < 0 ? 1 : -1));
            else if (dy > 90 && ady > adx * 1.3) closeLB();
            else if (adx < 8 && ady < 8 && Date.now() - st < 400 && !e.target.closest('img')) closeLB();
        });
        lb.addEventListener('pointercancel', function () { tracking = false; });

        // fokus tidak keluar dari dialog
        lb.addEventListener('keydown', function (e) {
            if (e.key !== 'Tab') return;
            var f = $$('button', lb), first = f[0], last = f[f.length - 1];
            if (e.shiftKey && d.activeElement === first) { e.preventDefault(); last.focus(); }
            else if (!e.shiftKey && d.activeElement === last) { e.preventDefault(); first.focus(); }
        });
    }

    function lbShow(i) {
        if (!lbItems.length) return;
        lbIdx = (i + lbItems.length) % lbItems.length;
        var it = lbItems[lbIdx], pre = new Image();
        lbImg.classList.add('out');
        pre.onload = pre.onerror = function () {
            if (lbItems[lbIdx] !== it) return;           // user sudah pindah foto lagi
            lbImg.src = it.full; lbImg.alt = it.alt;
            lbImg.classList.remove('out');
        };
        pre.src = it.full;
        lbCap.textContent = it.cap;
        lbCount.textContent = pad2(lbIdx + 1) + ' / ' + pad2(lbItems.length);
        // preload tetangga supaya geser berikutnya instan
        [lbIdx + 1, lbIdx - 1].forEach(function (n) {
            var t = lbItems[(n + lbItems.length) % lbItems.length]; if (t) (new Image()).src = t.full;
        });
    }

    function openLB(cardSel, card) {
        if (!lb) buildLB();
        var cards = $$(cardSel);
        lbItems = cards.map(function (c) {
            var im = $('img', c), fc = $('figcaption', c);
            return { full: c.getAttribute('data-full') || im.currentSrc || im.src, alt: im.alt || 'Foto', cap: fc ? fc.textContent : '' };
        });
        lbOpener = card;
        lbOpen = true;
        lb.classList.add('open');
        root.classList.add('gf-lb-open');          // latar (kanvas) tertutup lightbox -> fx.js/theme.js menurunkan frame-rate
        d.body.style.overflow = 'hidden';
        lbShow(cards.indexOf(card));
        $('.gf-lb-close', lb).focus({ preventScroll: true });
    }

    function closeLB() {
        if (!lbOpen) return;
        lbOpen = false;
        lb.classList.remove('open');
        root.classList.remove('gf-lb-open');
        d.body.style.overflow = '';
        if (lbOpener) {
            suppressFocusNav = true;                       // jangan memicu goTo() karena fokus balik ke kartu
            lbOpener.focus({ preventScroll: true });
            setTimeout(function () { suppressFocusNav = false; }, 60);
        }
    }

    var justDragged = false;
    function bindLightbox() {
        d.addEventListener('click', function (e) {
            var card = e.target.closest('.ap-card, .ml-card');
            if (!card || justDragged) return;
            if (card.classList.contains('ml-card')) return;   // ML: tap = ganti foto, tahan = lightbox (lihat initML)
            openLB('.ap-card', card);
        });
        d.addEventListener('keydown', function (e) {
            if (lbOpen) {
                if (e.key === 'Escape') closeLB();
                else if (e.key === 'ArrowRight') lbShow(lbIdx + 1);
                else if (e.key === 'ArrowLeft') lbShow(lbIdx - 1);
                return;
            }
            var card = e.target.closest && e.target.closest('.ap-card, .ml-card');
            if (card && (e.key === 'Enter' || e.key === ' ')) {
                e.preventDefault();
                if (card.classList.contains('ml-card')) { if (card.classList.contains('is-top')) openLB('.ml-card', card); }   // keyboard: langsung foto penuh
                else card.click();
            }
        });
    }

    /* =================================================================
       1) ASTROPHOTOGRAPHY: pinned + horizontal scroll + parallax
       ================================================================= */
    function initPin(ap) {
        var stage = $('.ap-stage', ap), rail = $('#ap-rail', ap);
        var cards = $$('.ap-card', ap);
        var frames = cards.map(function (c) { return $('.ap-frame', c); });
        var imgs = cards.map(function (c) { return $('img', c); });
        var bgw = $('.ap-bgword', ap), bar = $('.ap-bar i', ap), cur = $('#ap-cur');
        var prev = $('#astro-prev'), next = $('#astro-next');
        var N = cards.length;

        var pinned = false, on = false, raf = 0, sp = 0, curIdx = -1;
        var travel = 0, vw = 0, centers = [], prog = [], lastW = 0, fade = 0.55;

        function canPin() { return !reduceMQ.matches && innerHeight >= 440 && innerWidth >= 300; }

        function measure() {
            vw = innerWidth; lastW = vw;
            ap.style.height = '';                                  // ukur stage dalam kondisi natural
            var stageH = stage.offsetHeight;
            travel = Math.max(0, rail.scrollWidth - vw);
            centers = cards.map(centerOf);
            prog = centers.map(function (c) { return travel > 0 ? clamp((c - vw / 2) / travel, 0, 1) : 0; });   // progres saat kartu tepat di tengah
            // tinggi wrapper = jarak geser horizontal + tinggi stage + sedikit jeda di akhir
            ap.style.height = Math.round(travel + stageH + stageH * 0.12) + 'px';
        }

        // seberapa redup kartu di tepi layar: tergantung tema (lihat --ap-fade di gallery.css), dibaca saat tema berganti saja
        function readFade() { var v = parseFloat(getComputedStyle(ap).getPropertyValue('--ap-fade')); fade = isNaN(v) ? 0.55 : v; schedule(); }
        new MutationObserver(readFade).observe(root, { attributes: true, attributeFilter: ['data-theme'] });
        readFade();

        function setCount(i) {
            if (i === curIdx) return;
            curIdx = i;
            if (cur) cur.textContent = pad2(i + 1);
        }

        function render() {
            raf = 0;
            if (!pinned) return;
            var top = ap.getBoundingClientRect().top;                         // satu-satunya baca layout
            var raw = travel > 0 ? clamp(-top / travel, 0, 1) : 0;
            var diff = raw - sp;
            if (Math.abs(diff) > 0.3) { sp = raw; diff = 0; }          // lompatan jauh (klik menu / anchor): langsung pindah, jangan meluncur
            // sedikit "lag" halus supaya terasa sinematik; HP lebih responsif karena scroll-nya sudah punya inertia
            sp = Math.abs(diff) < 0.0004 ? raw : sp + diff * (coarseMQ.matches ? 0.3 : 0.17);

            var x = -sp * travel, half = vw / 2, best = 0, bd = 9;
            rail.style.transform = 'translate3d(' + x.toFixed(2) + 'px,0,0)';
            if (bgw) bgw.style.transform = 'translate3d(' + (x * 0.38).toFixed(2) + 'px,0,0)';

            for (var i = 0; i < N; i++) {
                var c = centers[i] + x - half;                  // jarak kartu dari tengah layar (px)
                var dn = c / vw;
                var a = Math.min(1, Math.abs(dn) * 1.6);        // 0 = di tengah, 1 = di tepi
                var dd = clamp(dn * 1.8, -1, 1);
                frames[i].style.transform = 'perspective(1200px) translate3d(0,' + (a * a * 26).toFixed(1) + 'px,0) rotateY(' + (-dd * 9).toFixed(2) + 'deg) scale(' + (1 - a * 0.12).toFixed(3) + ')';
                imgs[i].style.transform = 'translate3d(' + (-dd * 7).toFixed(2) + '%,0,0)';      // parallax di dalam bingkai
                cards[i].style.opacity = (1 - a * fade).toFixed(3);
                var df = Math.abs(prog[i] - sp);
                if (sp < 0.5 ? df < bd : df <= bd) { bd = df; best = i; }   // ujung kiri -> kartu 1, ujung kanan -> kartu terakhir
            }
            if (bar) bar.style.transform = 'scaleX(' + sp.toFixed(4) + ')';
            setCount(best);

            if (sp !== raw) schedule();                         // masih mengejar target -> frame berikutnya
        }

        function schedule() { if (!raf && on && pinned) raf = requestAnimationFrame(render); }

        function reset() {
            ap.style.height = '';
            rail.style.transform = '';
            if (bgw) bgw.style.transform = '';
            if (bar) bar.style.transform = '';
            cards.forEach(function (c, i) { c.style.opacity = ''; frames[i].style.transform = ''; imgs[i].style.transform = ''; });
        }

        function setMode() {
            var want = canPin();
            if (want !== pinned) {
                pinned = want;
                ap.classList.toggle('is-pinned', pinned);
                rail.scrollLeft = 0;
                if (pinned) {
                    measure();
                    var raw = travel > 0 ? clamp(-ap.getBoundingClientRect().top / travel, 0, 1) : 0;
                    sp = raw;                                    // mulai langsung di posisi benar (tanpa meluncur dari 0)
                } else { reset(); }
            } else if (pinned) { measure(); }
            root.classList.toggle('gf-pin-on', pinned && on);
            schedule();
            if (!pinned) onRailScroll();
        }

        /* petunjuk posisi saat mode carousel biasa (fallback) */
        var railRaf = 0;
        function onRailScroll() {
            if (pinned || railRaf) return;
            railRaf = requestAnimationFrame(function () {
                railRaf = 0;
                var mid = rail.scrollLeft + rail.clientWidth / 2, best = 0, bd = 1e9;
                for (var i = 0; i < N; i++) { var dd = Math.abs(centerOf(cards[i]) - mid); if (dd < bd) { bd = dd; best = i; } }
                setCount(best);
            });
        }
        rail.addEventListener('scroll', onRailScroll, { passive: true });

        /* navigasi panah */
        function goTo(i) {
            i = clamp(i, 0, N - 1);
            var smooth = reduceMQ.matches ? 'auto' : 'smooth';
            if (pinned) {
                var tx = clamp(centerOf(cards[i]) - vw / 2, 0, travel);
                var absTop = ap.getBoundingClientRect().top + (window.pageYOffset || root.scrollTop);
                scrollTo({ top: absTop + tx, behavior: smooth });
            } else {
                rail.scrollTo({ left: centerOf(cards[i]) - rail.clientWidth / 2, behavior: smooth });
            }
        }
        prev && prev.addEventListener('click', function () { goTo((curIdx < 0 ? 0 : curIdx) - 1); });
        next && next.addEventListener('click', function () { goTo((curIdx < 0 ? 0 : curIdx) + 1); });

        // Tab ke kartu yang di luar layar -> geser ke sana (tanpa merusak transform)
        ap.addEventListener('focusin', function (e) {
            var c = e.target.closest && e.target.closest('.ap-card');
            if (c && pinned && !suppressFocusNav) goTo(cards.indexOf(c));
        });
        stage.addEventListener('scroll', function () { stage.scrollLeft = 0; stage.scrollTop = 0; }, { passive: true });

        // panah keyboard saat section terlihat (tidak mengganggu input / slider musik)
        d.addEventListener('keydown', function (e) {
            if (lbOpen || !on || e.altKey || e.ctrlKey || e.metaKey) return;
            var t = e.target, tag = t && t.tagName;
            if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || (t && t.isContentEditable)) return;
            if (e.key === 'ArrowRight') { e.preventDefault(); goTo((curIdx < 0 ? 0 : curIdx) + 1); }
            else if (e.key === 'ArrowLeft') { e.preventDefault(); goTo((curIdx < 0 ? 0 : curIdx) - 1); }
        });

        /* aktif hanya saat terlihat */
        new IntersectionObserver(function (es) {
            var v = es[0].isIntersecting;
            if (v === on) return;
            on = v;
            ap.classList.toggle('on', v);
            root.classList.toggle('gf-pin-on', pinned && on);
            if (v && pinned) {
                sp = travel > 0 ? clamp(-ap.getBoundingClientRect().top / travel, 0, 1) : 0;   // masuk dari jauh: langsung di posisi benar, tidak "terbang" dari posisi lama
            }
            if (v) schedule();
        }, { rootMargin: '150px 0px' }).observe(ap);

        addEventListener('scroll', schedule, { passive: true });

        /* resize: di HP abaikan perubahan tinggi saja (address-bar); desktop ukur ulang */
        var rt = 0;
        function onResize() {
            clearTimeout(rt);
            rt = setTimeout(function () {
                if (coarseMQ.matches && innerWidth === lastW && canPin() === pinned) return;
                setMode();
            }, 160);
        }
        addEventListener('resize', onResize);
        addEventListener('orientationchange', onResize);
        addEventListener('load', function () { if (pinned) { measure(); schedule(); } });
        d.fonts && d.fonts.ready && d.fonts.ready.then(function () { if (pinned) { measure(); schedule(); } });
        (reduceMQ.addEventListener ? reduceMQ.addEventListener('change', setMode) : reduceMQ.addListener(setMode));

        setMode();
        setCount(0);
    }

    /* =================================================================
       2) MOBILE LEGENDS: tumpukan kartu (seret / swipe), semua kartu 3:4
       Hanya transform + opacity pada 4 elemen; tidak ada listener scroll sama sekali.
       ================================================================= */
    function initML(wrap) {
        var deck = $('#ml-deck', wrap);
        if (!deck) return;
        var cards = $$('.ml-card', deck), N = cards.length;
        var order = cards.map(function (_, i) { return i; });          // order[0] = kartu teratas
        var numEl = $('.ml-num', wrap), titleEl = $('.ml-title', wrap), nowEl = $('.ml-now', wrap);
        var dots = $$('.ml-dot', wrap);
        var titles = cards.map(function (c) { var f = $('figcaption', c); return f ? f.textContent : ''; });
        var busy = false, drag = null, on = false, hinted = false, holdT = 0, held = false;
        var HOLD_MS = 420;                                              // lama menahan sebelum foto penuh terbuka
        function clearHold() { if (holdT) { clearTimeout(holdT); holdT = 0; } deck.classList.remove('holding'); }

        // pose kartu pada kedalaman d (boleh pecahan supaya bisa mengikuti jari saat drag)
        function pose(d) {
            var s = 1 - d * 0.055, y = d * 16, sign = (Math.round(d) % 2) ? 1 : -1;
            return 'translate3d(' + (sign * d * 5).toFixed(1) + 'px,' + y.toFixed(1) + 'px,0) rotate(' + (sign * d * 2.2).toFixed(2) + 'deg) scale(' + s.toFixed(3) + ')';
        }
        function updateInfo() {
            var top = order[0];
            if (numEl) numEl.textContent = pad2(top + 1);
            if (titleEl) titleEl.textContent = titles[top];
            dots.forEach(function (dt, i) { dt.setAttribute('aria-current', i === top ? 'true' : 'false'); });
            if (nowEl) { nowEl.classList.remove('swap'); void nowEl.offsetWidth; nowEl.classList.add('swap'); }
        }
        function layout(skip) {
            order.forEach(function (ci, d) {
                if (ci === skip) return;
                var c = cards[ci];
                c.style.zIndex = N - d;
                c.style.setProperty('--d', d);
                c.style.transform = pose(d);
                c.style.opacity = d > 3 ? 0 : 1;
                c.classList.toggle('is-top', d === 0);
                c.tabIndex = d === 0 ? 0 : -1;
            });
        }

        // lempar kartu teratas (dir: -1 kiri, +1 kanan) lalu taruh di belakang
        function commit(dir) {
            if (busy) return; busy = true;
            var ci = order[0], c = cards[ci], fast = reduceMQ.matches;
            c.style.transition = 'transform .42s cubic-bezier(.4,0,.2,1), opacity .42s ease';
            c.style.transform = 'translate3d(' + (dir * Math.min(innerWidth * 0.7, 560)) + 'px,-24px,0) rotate(' + (dir * 24) + 'deg)';
            c.style.opacity = 0;
            order.push(order.shift());
            layout(ci); updateInfo();
            setTimeout(function () {
                c.style.transition = 'none';
                c.style.opacity = 0;
                c.style.zIndex = 1;
                c.style.setProperty('--d', N - 1);
                c.style.transform = pose(N - 1);
                c.classList.remove('is-top');
                void c.offsetWidth;
                c.style.transition = '';
                c.style.opacity = N - 1 > 3 ? 0 : 1;
                busy = false;
            }, fast ? 20 : 430);
        }
        // kartu paling belakang meluncur masuk ke depan
        function back() {
            if (busy) return; busy = true;
            var ci = order.pop(); order.unshift(ci);
            var c = cards[ci];
            c.style.transition = 'none';
            c.style.zIndex = N + 1; c.style.opacity = 0;
            c.style.transform = 'translate3d(' + (-Math.min(innerWidth * 0.5, 420)) + 'px,-12px,0) rotate(-18deg)';
            void c.offsetWidth;
            c.style.transition = '';
            layout(); updateInfo();
            setTimeout(function () { busy = false; }, reduceMQ.matches ? 20 : 520);
        }
        function bringToFront(ci) {
            var k = order.indexOf(ci); if (k <= 0 || busy) return;
            order = order.slice(k).concat(order.slice(0, k));
            layout(); updateInfo();
        }

        /* seret kartu teratas (mouse + sentuhan lewat Pointer Events) */
        deck.addEventListener('pointerdown', function (e) {
            if (busy || (e.pointerType === 'mouse' && e.button !== 0)) return;
            var c = e.target.closest('.ml-card');
            if (!c || c !== cards[order[0]]) return;
            drag = { id: e.pointerId, x: e.clientX, y: e.clientY, lx: e.clientX, lt: performance.now(), v: 0, dx: 0, moved: false, c: c };
            held = false; clearHold();
            deck.classList.add('holding');                              // kartu sedikit "tertekan" sebagai tanda sedang ditahan
            holdT = setTimeout(function () {
                holdT = 0; deck.classList.remove('holding');
                if (!drag || drag.moved) return;
                held = true; drag = null;                               // tahan = batal drag, buka foto asli utuh
                if (navigator.vibrate) try { navigator.vibrate(12); } catch (err) {}
                openLB('.ml-card', c);
            }, HOLD_MS);
        });
        deck.addEventListener('pointermove', function (e) {
            if (!drag || e.pointerId !== drag.id) return;
            var dx = e.clientX - drag.x, dy = e.clientY - drag.y;
            if (!drag.moved) {
                if (Math.abs(dx) < 6) return;
                if (e.pointerType === 'touch' && Math.abs(dy) > Math.abs(dx)) { drag = null; return; }   // niatnya scroll halaman
                drag.moved = true; clearHold(); deck.classList.add('dragging');
                try { deck.setPointerCapture(e.pointerId); } catch (err) {}
            }
            var now = performance.now();
            drag.v = ((e.clientX - drag.lx) / Math.max(1, now - drag.lt)) * 0.6 + drag.v * 0.4;
            drag.lx = e.clientX; drag.lt = now; drag.dx = dx;
            drag.c.style.transform = 'translate3d(' + dx.toFixed(1) + 'px,' + (dy * 0.25).toFixed(1) + 'px,0) rotate(' + (dx * 0.05).toFixed(2) + 'deg)';
            var p = Math.min(1, Math.abs(dx) / 170);                    // kartu di belakang ikut maju saat kartu depan ditarik
            for (var k = 1; k < N; k++) cards[order[k]].style.transform = pose(k - p);
        });
        function endDrag(e) {
            if (!drag || (e && e.pointerId !== undefined && e.pointerId !== drag.id)) return;
            var d = drag; drag = null;
            clearHold();
            deck.classList.remove('dragging');
            if (!d.moved) return;
            justDragged = true; setTimeout(function () { justDragged = false; }, 60);
            if (Math.abs(d.dx) > 90 || (Math.abs(d.v) > 0.55 && Math.abs(d.dx) > 32)) commit(d.dx < 0 ? -1 : 1);   // jauh, atau lemparan cepat (flick)
            else layout();                                                // kurang jauh -> pegas kembali
        }
        deck.addEventListener('pointerup', endDrag);
        deck.addEventListener('pointercancel', endDrag);
        deck.addEventListener('lostpointercapture', endDrag);

        /* tap: kartu teratas -> langsung ganti ke foto berikutnya; kartu belakang -> dibawa ke depan.
           Tahan (>= HOLD_MS) tidak dihitung tap: sudah membuka foto penuh lewat pointerdown di atas. */
        deck.addEventListener('click', function (e) {
            var c = e.target.closest('.ml-card');
            if (!c || justDragged || held) { held = false; return; }
            if (c.classList.contains('is-top')) commit(-1);
            else bringToFront(cards.indexOf(c));
        });
        deck.addEventListener('contextmenu', function (e) { e.preventDefault(); });   // tahan di HP / klik kanan jangan memunculkan menu gambar
        deck.addEventListener('keydown', function (e) {
            if (e.key === 'ArrowRight') { e.preventDefault(); commit(-1); }
            else if (e.key === 'ArrowLeft') { e.preventDefault(); back(); }
        });
        var pv = $('#ml-prev', wrap), nx = $('#ml-next', wrap);
        pv && pv.addEventListener('click', back);
        nx && nx.addEventListener('click', function () { commit(-1); });
        dots.forEach(function (dt, i) { dt.addEventListener('click', function () { bringToFront(i); }); });

        /* terlihat -> will-change aktif; pertama kali terlihat -> kartu "mengayun" sekali sebagai petunjuk bisa digeser */
        new IntersectionObserver(function (es) {
            on = es[0].isIntersecting;
            wrap.classList.toggle('on', on);
            if (on && !hinted && !reduceMQ.matches) {
                hinted = true;
                var c = cards[order[0]];
                c.classList.add('wiggle');
                c.addEventListener('animationend', function () { c.classList.remove('wiggle'); }, { once: true });
            }
        }, { threshold: 0.55 }).observe(deck);

        layout(); updateInfo();
    }

    /* ---------- start ---------- */
    function init() {
        var ap = $('#ap'); if (ap) initPin(ap);
        var ml = $('#ml'); if (ml) initML(ml);
        bindLightbox();
    }
    if (d.readyState === 'loading') d.addEventListener('DOMContentLoaded', init); else init();
})();
