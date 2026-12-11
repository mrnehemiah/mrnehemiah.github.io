(() => {
  'use strict';
  const root = document.getElementById('zune-splash');
  if (!root) return;
  // The splash is visual only: it must never intercept marketplace taps.
  root.style.pointerEvents = 'none';
  const defaults = {
    enabled:true, duration_ms:6000, transition:'zoom', sound_enabled:true,
    sound_url:'', sound_volume:0.35, logo_url:'', logo_alt:'ZUNE',
    background_type:'gradient', background_url:'',
    gradient:['#101a42','#6a1b9a','#007c91','#101a42'],
    tagline:'Everything You Need, One Marketplace.'
  };
  const safe = (v) => String(v || '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const finish = () => {
    if (root.dataset.finished === '1') return;
    root.dataset.finished = '1';
    root.classList.add('zune-splash-exit');
    window.setTimeout(() => root.remove(), 720);
  };
  let config = {...defaults};
  const apply = (value) => {
    config = {...defaults, ...(value || {})};
    if (!config.enabled) { finish(); return; }
    root.style.setProperty('--splash-duration', Math.max(2500, Math.min(12000, Number(config.duration_ms)||6000))+'ms');
    const bg = root.querySelector('.zune-splash-bg');
    if (bg) {
      if (config.background_type === 'image' && config.background_url) {
        bg.innerHTML = '<img class="zune-splash-media" alt="" src="'+safe(config.background_url)+'">';
      } else if (config.background_type === 'video' && config.background_url) {
        bg.innerHTML = '<video class="zune-splash-media" autoplay muted loop playsinline><source src="'+safe(config.background_url)+'"></video>';
      } else {
        const g = Array.isArray(config.gradient) && config.gradient.length >= 2 ? config.gradient : defaults.gradient;
        bg.style.background = 'linear-gradient(135deg,'+g.map(safe).join(',')+')';
      }
    }
    const logo = root.querySelector('.zune-splash-brand');
    if (logo) {
      logo.innerHTML = config.logo_url
        ? '<img class="zune-splash-logo-image" src="'+safe(config.logo_url)+'" alt="'+safe(config.logo_alt)+'">'
        : '<div class="zune-splash-wordmark" aria-label="ZUNE"><span>Z</span><span>U</span><span>N</span><span>E</span></div>';
    }
    const tagline = root.querySelector('.zune-splash-tagline');
    if (tagline) tagline.textContent = config.tagline || defaults.tagline;
    const audio = root.querySelector('audio');
    if (audio) {
      audio.volume = Math.max(0, Math.min(1, Number(config.sound_volume)||0.35));
      if (config.sound_enabled && config.sound_url) audio.src = config.sound_url;
    }
    root.dataset.transition = config.transition || 'zoom';
  };
  let durationDone = false;
  let appReady = window.__zuneSplashAppReady === true;
  const maybeFinish = () => { if (durationDone && appReady) finish(); };
  window.addEventListener('zune:splash-app-ready', () => { appReady = true; maybeFinish(); }, {once:true});
  window.addEventListener('zune:app-ready', () => { appReady = true; maybeFinish(); }, {once:true});
  // Browsers may block audible autoplay. Retry on the first real user gesture.
  const trySound = () => {
    const audio = root.querySelector('audio');
    if (!audio || !config.sound_enabled || !config.sound_url || audio.dataset.started) return;
    audio.dataset.started = '1';
    audio.play().catch(() => { audio.dataset.started = ''; });
  };
  const reveal = () => {
    const duration = Math.max(2500, Math.min(12000, Number(config.duration_ms)||6000));
    trySound();
    window.setTimeout(() => { durationDone = true; maybeFinish(); }, duration);
  };
  // Supabase public read only. The database policy exposes only the active config.
  // Never let a stalled settings request keep the full-screen splash alive.
  const settingsController = new AbortController();
  const settingsTimeout = window.setTimeout(() => settingsController.abort(), 2500);
  fetch('https://rpkogiieegqgxqbzwxwo.supabase.co/rest/v1/zune_splash_settings?id=eq.1&select=config', {
    headers:{apikey:'sb_publishable_2TEqZv-NBM9n5knU46ngqA_wqO3V1uf'},
    signal:settingsController.signal,
    cache:'no-store'
  }).then(r => r.ok ? r.json() : []).then(rows => {
    if (rows && rows[0] && rows[0].config) apply(rows[0].config);
  }).catch(() => {}).finally(() => {
    window.clearTimeout(settingsTimeout);
    reveal();
  });
  // Browsers may block audible autoplay. Retry once on the first real user gesture.
  const trySound = () => {
    const audio = root.querySelector('audio');
    if (!audio || !config.sound_enabled || !config.sound_url || audio.dataset.started) return;
    audio.dataset.started = '1';
    audio.play().catch(() => { audio.dataset.started = ''; });
  };
  document.addEventListener('pointerdown', trySound);
  document.addEventListener('touchstart', trySound, {passive:true});
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') trySound(); });
  apply(defaults);
})();