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

    function renderClock() {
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
        document.querySelectorAll('[data-phase-tab]').forEach((x) => x.classList.toggle('active', x.dataset.phaseTab === phase));

        const per = Number((s?.settings || app.settings).sessionsBeforeLongBreak) || 4;
        const pos = s ? (s.cycleIndex - 1) % per : -1;
        const done = !s ? 0 : phase === 'WORK' ? pos : pos + 1;
        $('cycleDots').innerHTML = Array.from({ length: per }, (_, i) => `<span class="cycle-dot ${i < done ? 'done' : phase === 'WORK' && i === pos ? 'current' : ''}"></span>`).join('');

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

    // ── Tik-tak ── (web pomodoro.js ile aynı planlama)
    let ctx = null;
    let planned = 0;
    let sources = [];
    function audio() {
        try { ctx = ctx || new (window.AudioContext || window.webkitAudioContext)(); if (ctx.state !== 'running') ctx.resume(); } catch (e) { /* desteklenmiyor */ }
        return ctx;
    }
    function tickAt(when, high, key = app.prefs.tickSound, volume = app.prefs.tickVolume) {
        if (ctx && sounds.has(key)) sources.push(sounds.play(ctx, key, when, high, volume));
    }
    function cancelTicks() {
        if (ctx) sources.forEach((x) => { if (x.end > ctx.currentTime) x.stop(); });
        sources = []; planned = 0;
    }
    function schedule() {
        if (!app) return;
        const want = app.prefs.tick && ticking() && st().phase === 'WORK';
        if (want) audio();
        if (!want || !ctx || ctx.state !== 'running') { if (planned) cancelTicks(); return; }
        const now = Date.now();
        const from = Math.max(now, planned);
        const end = st().endsAt;
        let at = end - Math.floor((end - from) / 1000) * 1000;
        if (at <= from) at += 1000;
        for (; at < now + 1100 && at < end; at += 1000) {
            tickAt(ctx.currentTime + (at - now) / 1000, Math.round((end - at) / 1000) % 2 === 0);
            planned = at;
        }
        sources = sources.filter((x) => x.end > ctx.currentTime);
    }
    function preview(key, volume) {
        if (!audio()) return;
        const go = () => { cancelTicks(); tickAt(ctx.currentTime + 0.06, true, key, volume); tickAt(ctx.currentTime + 1.06, false, key, volume); };
        ctx.state === 'running' ? go() : ctx.resume().then(go).catch(() => {});
    }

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

    $('btnTick').addEventListener('click', () => { audio(); post('pref', { key: 'tick', value: !app.prefs.tick }); });
    $('btnMain').addEventListener('click', () => { audio(); post('main'); });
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

    setInterval(() => { renderClock(); schedule(); tickCountdown(); }, 250);

    window.UTApp = {
        update(next) { app = next; render(); if (!ticking()) cancelTicks(); schedule(); },
        setOpen(open) { silent = true; open ? window.UT.zen.open() : window.UT.zen.close(); silent = false; },
        setCountdown,
        preview,
        diag() { post('diag', { audio: ctx?.state || 'none', scene: document.querySelector('.zen-scene')?.className, kids: document.querySelector('.zen-scene')?.childElementCount, fx: document.querySelectorAll('.zs-fx').length, photo: !!document.querySelector('.zs-photo.in, .zs-video.in') }); },
    };
    post('ready');
})();
