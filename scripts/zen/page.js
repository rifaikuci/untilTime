// Tam ekran sayfasının denetçisi (WebView içinde). Zamanlayıcının kendisi uygulamadadır (util/pomodoroStore.js);
// bu sayfa yalnızca durumu çizer, dokunuşları uygulamaya bildirir ve tik-tak sesini çalar.
(function () {
    'use strict';
    const $ = (id) => document.getElementById(id);
    const post = (type, data) => window.ReactNativeWebView.postMessage(JSON.stringify({ type, ...data }));
    const sounds = window.UT.tickSounds;
    const CIRC = 2 * Math.PI * 96;
    const NAMES = { WORK: t('Odaklanma'), SHORT_BREAK: t('Kısa Mola'), LONG_BREAK: t('Uzun Mola') };
    const FIELD = { WORK: 'workMinutes', SHORT_BREAK: 'shortBreakMinutes', LONG_BREAK: 'longBreakMinutes' };
    const pad = (n) => String(n).padStart(2, '0');
    let app = null; // { state, settings, prefs, busy, sub }
    $('ringProgress').style.strokeDasharray = CIRC;

    const st = () => app?.state;
    const ticking = () => !!st() && !st().waiting && !st().pausedAt;
    const minutes = (phase) => Number(app.settings[FIELD[phase]]);
    const left = () => (!st() || st().waiting ? 0 : Math.max(0, Math.round((st().endsAt - (st().pausedAt || Date.now())) / 1000)));

    // ── Rutin kronometresi ── (web rutin-detay tam ekranı: yalnızca süre ve başlat/durdur; durum uygulamadan gelir)
    let rt = null; // { id, color, active, startedAt, busy }
    function renderRoutineClock() {
        const s = rt.active ? Math.max(0, Math.floor((Date.now() - rt.startedAt) / 1000)) : 0;
        $('timerTime').textContent = `${pad(Math.floor(s / 3600))}:${pad(Math.floor((s % 3600) / 60))}:${pad(s % 60)}`;
    }
    function renderRoutine() {
        $('focusCard').style.setProperty('--c', rt.color);
        $('focusCard').classList.toggle('is-running', rt.active);
        $('focusCard').classList.remove('is-paused');
        $('btnMain').innerHTML = rt.busy ? '<span class="spinner"></span>' : `<i class="bi ${rt.active ? 'bi-stop-fill' : 'bi-play-fill'}"></i>`;
        $('btnMain').setAttribute('aria-label', rt.active ? t('Durdur') : t('Başlat'));
        $('btnMain').disabled = rt.busy;
        renderRoutineClock();
    }
    function setRoutine(next) {
        rt = next;
        document.body.classList.toggle('mode-rt', !!rt);
        $('focusCard').classList.toggle('rtz', !!rt);
        if (rt) renderRoutine();
        else if (app) render();
    }

    function renderClock() {
        if (rt) { renderRoutineClock(); return; }
        if (!app) return;
        const s = st();
        const phase = s?.phase || 'WORK';
        const live = s && !s.waiting;
        const total = live ? Math.max(1, Math.round((s.endsAt - s.startedAt - (s.pausedMs || 0)) / 1000)) : minutes(phase) * 60;
        const sec = live ? left() : total;
        $('timerTime').textContent = `${pad(Math.floor(sec / 60))}:${pad(sec % 60)}`;
        $('ringProgress').style.strokeDashoffset = String(CIRC * (1 - sec / total));
    }

    function render() {
        if (rt) { renderRoutine(); return; }
        const s = st();
        const phase = s?.phase || 'WORK';
        const waiting = !!s?.waiting;
        const paused = !!s?.pausedAt;
        document.body.dataset.phase = phase;
        document.documentElement.style.setProperty('--primary', app.accent);
        $('focusCard').classList.toggle('is-running', ticking());
        $('focusCard').classList.toggle('is-paused', paused);
        $('timerLabel').textContent = !s ? t('Hazır mısın?')
            : waiting ? t('Sırada: {phase}', { phase: NAMES[phase] })
            : paused ? t('Duraklatıldı · Tur {n}', { n: s.cycleIndex })
            : t('{phase} · Tur {n}', { phase: NAMES[phase], n: s.cycleIndex });
        $('timerSub').textContent = app.sub || '';

        // Tur akışı: web'deki assets/js/cycle-flow.js çizer.
        window.UT.cycleFlow($('cycleFlow'), (s?.settings || app.settings).sessionsBeforeLongBreak, s);

        const label = !s || waiting ? t('Başlat') : paused ? t('Devam et') : t('Duraklat');
        $('btnMain').innerHTML = app.busy ? '<span class="spinner"></span>' : `<i class="bi ${ticking() ? 'bi-pause-fill' : 'bi-play-fill'}"></i>`;
        $('btnMain').setAttribute('aria-label', label);
        $('btnMain').disabled = app.busy;
        $('mainCaption').textContent = label;
        $('btnLeft').innerHTML = `<i class="bi ${s ? 'bi-stop-fill' : 'bi-sliders'}"></i>`;
        $('leftCaption').textContent = s ? t('Bitir') : t('Ayarlar');
        $('btnLeft').setAttribute('aria-label', $('leftCaption').textContent);
        $('btnSkip').disabled = !s || app.busy;
        renderSound();
        renderClock();
    }

    // ── Tik-tak ── Mobilde ses bu sayfada çalınmaz: uygulamanın kendi ses sistemi çalar (src/zen/TickHost.js, native TickPlayer).
    // iOS'ta web sayfalarında ses (Web Audio ve <audio>) kapalı olabiliyor. Sayfa yalnızca önizleme isteğini uygulamaya iletir.
    function preview(key, volume) { post('preview', { sound: key, volume }); }

    function renderSound() {
        const p = app.prefs;
        $('btnTick').setAttribute('aria-pressed', String(!!p.tick));
        $('btnTick').innerHTML = `<i class="bi ${p.tick ? 'bi-volume-up' : 'bi-volume-mute'}"></i><span>${t('Tik-tak')}</span><b>${p.tick ? t('Açık') : t('Kapalı')}</b>`;
        $('soundName').textContent = (sounds.list.find((x) => x.key === p.tickSound) || sounds.list[0]).name;
        document.querySelectorAll('[data-sound]').forEach((b) => b.classList.toggle('active', b.dataset.sound === p.tickSound));
    }
    $('soundPop').innerHTML = `<div class="sound-grid">${sounds.list.map((x) => `<button type="button" class="sound-opt" data-sound="${x.key}"><i class="bi ${x.icon}"></i><span>${x.name}</span></button>`).join('')}</div>
        <div class="volume-row"><i class="bi bi-volume-down"></i><input type="range" id="tickVolume" min="0.1" max="1" step="0.05"><i class="bi bi-volume-up"></i></div>`;
    $('btnSound').addEventListener('click', (e) => { e.stopPropagation(); $('soundPop').hidden = !$('soundPop').hidden; $('tickVolume').value = app.prefs.tickVolume; });
    $('soundPop').addEventListener('click', (e) => {
        e.stopPropagation();
        const b = e.target.closest('[data-sound]');
        if (!b) return;
        post('pref', { key: 'tickSound', value: b.dataset.sound });
        preview(b.dataset.sound, app.prefs.tickVolume);
    });
    $('tickVolume').addEventListener('change', (e) => { const v = Number(e.target.value); post('pref', { key: 'tickVolume', value: v }); preview(app.prefs.tickSound, v); });
    document.addEventListener('click', () => { $('soundPop').hidden = true; });

    $('btnTick').addEventListener('click', () => post('pref', { key: 'tick', value: !app.prefs.tick }));
    $('btnMain').addEventListener('click', () => post(rt ? 'routine' : 'main'));
    $('btnSkip').addEventListener('click', () => post('skip'));
    $('btnLeft').addEventListener('click', () => post(st() ? 'stop' : 'settings'));

    // ── Geri sayım ── (içerik ve sıra uygulamadan gelir; saniyeler burada sayılır)
    let cds = null; // { id, items: [{ id, emoji, title, color, sub, today, at, from }] }
    const esc = window.UT.esc;
    const current = () => cds?.items.find((x) => x.id === cds.id) || null;
    function renderCountdown() {
        const cd = current();
        if (!cd) return;
        const i = cds.items.indexOf(cd);
        const unit = (k, l) => `<div class="cd-unit"><b data-u="${k}"></b><span>${l}</span></div>`;
        $('cdzBody').innerHTML = `<div class="cdz-card" style="--c:${esc(cd.color)}"><span class="cdz-emoji" aria-hidden="true">${esc(cd.emoji)}</span><h2 class="cdz-title">${esc(cd.title)}</h2><p class="cdz-date">${esc(cd.sub)}</p>
            <div data-live>${cd.today ? `<div class="cd-today">🎉 ${t('Bugün!')}</div>` : `<div class="cd-units">${unit('d', t('gün'))}${unit('h', t('saat'))}${unit('m', t('dakika'))}${unit('s', t('saniye'))}</div>`}</div>
            <div class="cd-progress"><span id="cdzFill"></span></div>${cds.items.length > 1 ? `<p class="cdz-count">${i + 1} / ${cds.items.length}</p>` : ''}</div>`;
        $('cdzPrev').hidden = $('cdzNext').hidden = cds.items.length < 2;
        $('focusCard').style.setProperty('--c', cd.color);
        tickCountdown();
    }
    function tickCountdown() {
        const cd = current();
        if (!cd) return;
        const s = Math.max(0, Math.floor((cd.at - Math.floor(Date.now() / 1000) * 1000) / 1000));
        const v = { d: Math.floor(s / 86400), h: pad(Math.floor((s % 86400) / 3600)), m: pad(Math.floor((s % 3600) / 60)), s: pad(s % 60) };
        document.querySelectorAll('#cdzBody [data-u]').forEach((el) => { el.textContent = v[el.dataset.u]; });
        $('cdzFill').style.width = `${cd.today ? 100 : Math.min(100, Math.max(0, ((Date.now() - cd.from) / (cd.at - cd.from)) * 100))}%`;
    }
    function setCountdown(next) {
        const was = cds?.id;
        cds = next && next.items.length ? next : null;
        document.body.classList.toggle('mode-cd', !!cds);
        $('focusCard').classList.toggle('cdz', !!cds);
        $('focusCard').toggleAttribute('data-zen-idle-always', !!cds);
        // Her geri sayımın arka planı ve hava efekti ayrı hatırlanır.
        if (cds?.id !== was) window.UT.zen.usePrefs(cds ? `ut-cd-scene-${cds.id}` : 'ut-zen-scene', cds ? `ut-cd-weather-${cds.id}` : 'ut-zen-weather');
        renderCountdown();
    }
    $('cdzPrev').addEventListener('click', () => post('step', { dir: -1 }));
    $('cdzNext').addEventListener('click', () => post('step', { dir: 1 }));

    // Çıkış düğmesi ya da başka bir yolla kapanırsa uygulamaya bildir.
    let silent = false;
    document.addEventListener('ut:zen', (e) => { if (!e.detail.open && !silent) post('close'); });

    setInterval(() => { renderClock(); tickCountdown(); }, 250);

    window.UTApp = {
        update(next) { app = next; render(); },
        setOpen(open) { silent = true; open ? window.UT.zen.open() : window.UT.zen.close(); silent = false; },
        setCountdown,
        setRoutine,
        // preview: önizleme artık uygulamada çalınır (TickHost); sayfaya istek gelmez.
        diag() { post('diag', { scene: document.querySelector('.zen-scene')?.className, kids: document.querySelector('.zen-scene')?.childElementCount, fx: document.querySelectorAll('.zs-fx').length, photo: !!document.querySelector('.zs-photo.in, .zs-video.in') }); },
    };
    post('ready');
})();
