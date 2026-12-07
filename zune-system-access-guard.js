(() => {
  'use strict';

  const file = (location.pathname.split('/').pop() || 'index.html').toLowerCase();
  const accountPages = new Set([
    'account.html','account-data.html','account-lifecycle.html','addresses.html',
    'orders.html','wallet.html','notifications.html','messages.html',
    'privacy-security.html','settings.html','verification.html','profile.html',
    'public-profile.html','zune-public-profile.html','qr-code.html','profile-edit.html',
    'seller-application.html'
  ]);
  const deliveryPages = new Set([
    'driver.html','driver-login.html','driver-dashboard.html','driver-portal.html',
    'driver-deliveries.html','delivery.html','delivery-dashboard.html','seller-deliveries.html'
  ]);
  const sellerPages = new Set([
    'seller-dashboard.html','seller-portal.html','seller-home.html','seller-login.html',
    'seller-products.html','seller-orders.html','seller-settings.html','seller-store.html'
  ]);
  const marketplacePages = new Set(['index.html','live.html','cart.html','checkout.html','delivery.html']);

  let moduleKey = null;
  if (deliveryPages.has(file) || /^(driver|delivery)-/.test(file)) moduleKey = 'delivery';
  else if (sellerPages.has(file) || (/^seller-/.test(file) && file !== 'seller-application.html')) moduleKey = 'seller_dashboard';
  else if (accountPages.has(file)) moduleKey = 'accounts';
  else if (marketplacePages.has(file)) moduleKey = 'marketplace';
  if (!moduleKey) moduleKey = 'marketplace';

  const projectUrl = 'https://rpkogiieegqgxqbzwxwo.supabase.co';
  const publishableKey = 'sb_publishable_2TEqZv-NBM9n5knU46ngqA_wqO3V1uf';
  const storageKey = 'sb-rpkogiieegqgxqbzwxwo-auth-token';
  let blocked = false;
  document.documentElement.style.visibility = 'hidden';

  function showLock(key) {
    blocked = true;
    const copy = {
      marketplace: ['Marketplace imefungwa kwa muda','Huduma za soko zimesitishwa kwa muda na Admin. Jaribu tena baadaye.'],
      accounts: ['Huduma za Akaunti zimesitishwa','Huduma za akaunti hazipatikani kwa sasa. Taarifa zako hazijafutwa.'],
      seller_dashboard: ['Seller Dashboard imefungwa','Huduma za Seller zimesitishwa kwa muda na Admin.'],
      delivery: ['ZUNE Delivery imefungwa','Huduma za madereva na ufuatiliaji wa delivery zimesitishwa kwa muda.']
    }[key];
    document.documentElement.innerHTML = `<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="theme-color" content="#071d17"><title>Huduma imesitishwa · ZUNE</title><style>
      *{box-sizing:border-box}body{margin:0;min-height:100vh;background:radial-gradient(ellipse at 50% 0%,#155b43 0%,#0b3024 43%,#061812 100%);font-family:Inter,system-ui,-apple-system,Segoe UI,sans-serif;color:#f5f8f6;display:grid;place-items:center;padding:22px}
      .z-maint{width:min(100%,470px);text-align:center;padding:26px 23px 24px;border:1px solid #ffffff24;border-radius:28px;background:linear-gradient(145deg,#ffffff15,#ffffff07);box-shadow:0 25px 80px #0008;backdrop-filter:blur(18px)}
      .z-brand{width:54px;height:54px;margin:0 auto 12px;border-radius:17px;display:grid;place-items:center;background:linear-gradient(145deg,#f0d89b,#b98738);color:#163326;font-size:25px;font-weight:1000;box-shadow:0 8px 24px #d5ad5a35}
      .z-kicker{font-size:10px;letter-spacing:2.2px;font-weight:900;color:#e0c889;margin:0 0 13px}.z-status{display:inline-flex;align-items:center;gap:7px;padding:8px 12px;border:1px solid #d7bd8050;border-radius:30px;background:#d7bd8014;color:#f1dca5;font-size:9px;font-weight:900;letter-spacing:1px}
      .z-status:before{content:"";width:6px;height:6px;border-radius:50%;background:#e5c777;box-shadow:0 0 0 4px #e5c77720}
      .z-scene{position:relative;width:min(100%,340px);height:190px;margin:12px auto 8px;overflow:hidden;border-radius:22px;background:radial-gradient(ellipse at 50% 100%,#1d6048 0%,#103b2c 54%,#0a2b20 100%);border:1px solid #ffffff15}
      .z-scene:after{content:"";position:absolute;left:12%;right:12%;bottom:21px;height:1px;background:#d7bd8048}
      .z-gear{position:absolute;color:#e4c77e;opacity:.85;animation:z-spin 24s linear infinite}.z-gear.one{width:31px;right:37px;top:24px}.z-gear.two{width:19px;left:39px;top:52px;animation-direction:reverse;animation-duration:18s}
      .z-person{position:absolute;bottom:22px;width:102px;height:145px}.z-person.left{left:42px}.z-person.right{right:42px;transform:scaleX(-1)}
      .z-head{position:absolute;left:34px;top:3px;width:35px;height:39px;border-radius:48% 48% 45% 45%;background:#8d573e;box-shadow:inset 0 8px #211b18}
      .z-body{position:absolute;left:20px;top:42px;width:62px;height:69px;border-radius:19px 19px 9px 9px;background:linear-gradient(145deg,#e1bd72,#a87839)}
      .z-arm{position:absolute;left:66px;top:50px;width:43px;height:13px;border-radius:12px;background:#8d573e;transform-origin:7px 7px;animation:z-work 4.8s ease-in-out infinite}
      .z-person.right .z-arm{animation-delay:.45s}
      .z-leg{position:absolute;top:102px;left:30px;width:15px;height:37px;border-radius:9px;background:#243b32;transform:rotate(7deg)}.z-leg.b{left:53px;transform:rotate(-7deg)}
      .z-laptop{position:absolute;z-index:2;left:calc(50% - 32px);bottom:37px;width:65px;height:45px;border:4px solid #b9d1c2;border-bottom-width:7px;border-radius:7px 7px 3px 3px;background:#173c30;box-shadow:0 0 22px #72d6a42a}
      .z-laptop:after{content:"";position:absolute;left:-9px;right:-9px;bottom:-12px;height:5px;border-radius:5px;background:#c1d5c9}
      .z-laptop i{display:block;width:23px;height:3px;margin:11px auto 0;background:#e2c77e;border-radius:4px;box-shadow:0 7px #4d9e78}
      .z-spark{position:absolute;color:#f0d58c;font-size:15px;animation:z-float 6.5s ease-in-out infinite}.z-spark.s1{left:26%;top:23%}.z-spark.s2{right:24%;top:19%;animation-delay:.8s}.z-spark.s3{right:14%;bottom:29%;animation-delay:1.4s}
      .z-workshop{width:100%;height:100%;display:block}
      .z-tech{transform-box:fill-box;transform-origin:center bottom}
      .z-tech-left{animation:z-breathe 5.8s ease-in-out infinite}
      .z-tech-mid{animation:z-breathe 6.4s ease-in-out infinite reverse}
      .z-tech-right{animation:z-breathe 5.2s ease-in-out infinite}
      .z-arm-a{transform-box:fill-box;transform-origin:left center;animation:z-reach 4.8s ease-in-out infinite}
      .z-arm-b{transform-box:fill-box;transform-origin:left center;animation:z-point 5.6s ease-in-out infinite}
      .z-arm-c{transform-box:fill-box;transform-origin:right center;animation:z-repair 4.2s ease-in-out infinite}
      .z-fan{transform-box:fill-box;transform-origin:center;animation:z-spin 12s linear infinite}
      .z-gear-svg{transform-box:fill-box;transform-origin:center;animation:z-spin 24s linear infinite}
      @keyframes z-breathe{0%,100%{translate:0 0}50%{translate:0 -3px}}
      @keyframes z-reach{0%,100%{transform:rotate(-7deg)}50%{transform:rotate(13deg)}}
      @keyframes z-point{0%,100%{transform:rotate(4deg)}45%,65%{transform:rotate(-13deg)}}
      @keyframes z-repair{0%,100%{transform:rotate(9deg)}50%{transform:rotate(-12deg)}}
      @keyframes z-work{0%,100%{transform:rotate(-12deg)}50%{transform:rotate(24deg)}}@keyframes z-spin{to{transform:rotate(360deg)}}@keyframes z-float{0%,100%{transform:translateY(0);opacity:.55}50%{transform:translateY(-9px);opacity:1}}
      h1{font-size:clamp(24px,6vw,30px);line-height:1.18;margin:8px 0 10px;letter-spacing:-.5px}.z-desc{font-size:13px;line-height:1.8;color:#c3d5ca;margin:0 auto 18px;max-width:360px}
      .z-note{padding:12px;border:1px solid #ffffff12;border-radius:13px;background:#ffffff09;color:#e3eee7;font-size:11px;line-height:1.6}
      .z-retry{display:inline-flex;justify-content:center;align-items:center;min-height:47px;margin-top:16px;padding:0 24px;border:0;border-radius:13px;background:linear-gradient(135deg,#e9d18f,#bd9147);color:#183326;text-decoration:none;font-size:12px;font-weight:900;cursor:pointer;box-shadow:0 9px 22px #0003}
      .z-foot{font-size:10px;color:#8ba69a;margin:20px 0 0}.z-foot strong{color:#c5d8cc}
      @media(prefers-reduced-motion:reduce){.z-gear,.z-arm,.z-spark{animation:none!important}}
      @media(max-width:380px){.z-maint{padding:22px 16px}.z-scene{height:170px}.z-person.left{left:24px}.z-person.right{right:24px}}
    </style></head><body><main class="z-maint"><div class="z-brand" aria-label="ZUNE">Z</div><p class="z-kicker">ZUNE · YOUR MARKETPLACE</p><span class="z-status">HUDUMA IMESIMAMISHWA</span>
      <div class="z-scene" role="img" aria-label="Timu ya mafundi wa ZUNE inafanya matengenezo ya mifumo">
        <svg class="z-workshop" viewBox="0 0 600 330" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
          <defs>
            <linearGradient id="wall" x2="0" y2="1"><stop stop-color="#174d39"/><stop offset="1" stop-color="#09281e"/></linearGradient>
            <linearGradient id="gold" x2="1" y2="1"><stop stop-color="#f4d995"/><stop offset="1" stop-color="#b47c32"/></linearGradient>
            <linearGradient id="shirt" x2="1" y2="1"><stop stop-color="#16815a"/><stop offset="1" stop-color="#06412f"/></linearGradient>
            <linearGradient id="skin" x2="0" y2="1"><stop stop-color="#a96d4c"/><stop offset="1" stop-color="#75432f"/></linearGradient>
            <filter id="glow"><feGaussianBlur stdDeviation="5" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
          </defs>
          <rect width="600" height="330" rx="24" fill="url(#wall)"/>
          <path d="M0 260H600V330H0Z" fill="#071c15"/>
          <path d="M28 34H572" stroke="#d9bd79" stroke-opacity=".25" stroke-width="2"/>
          <rect x="34" y="48" width="145" height="104" rx="9" fill="#08251d" stroke="#b8a06a" stroke-opacity=".55"/>
          <path d="M48 65H164M48 80H134M48 95H153M48 110H119" stroke="#4dbb8a" stroke-width="4" stroke-linecap="round" opacity=".6"/>
          <circle cx="155" cy="130" r="5" fill="#e5c77f" filter="url(#glow)"/>
          <rect x="421" y="42" width="144" height="122" rx="10" fill="#071e19" stroke="#c6a65e" stroke-opacity=".55"/>
          <g fill="#1b8c65"><rect x="438" y="59" width="16" height="8" rx="2"/><rect x="462" y="59" width="16" height="8" rx="2"/><rect x="486" y="59" width="16" height="8" rx="2"/><rect x="510" y="59" width="16" height="8" rx="2"/></g>
          <g fill="#e3c77e" opacity=".8"><circle cx="446" cy="91" r="4"/><circle cx="470" cy="91" r="4"/><circle cx="494" cy="91" r="4"/><circle cx="518" cy="91" r="4"/></g>
          <path d="M18 246H582" stroke="#c9aa65" stroke-opacity=".6" stroke-width="5"/>
          <path d="M42 250V286M558 250V286" stroke="#8c693c" stroke-width="8"/>
          <!-- technician at the workstation -->
          <g class="z-tech z-tech-left">
            <path d="M83 260Q80 196 115 174Q149 158 180 185L196 260Z" fill="url(#shirt)"/>
            <path d="M111 179Q139 150 164 177L171 192Q142 205 111 194Z" fill="#10271f"/>
            <ellipse cx="143" cy="145" rx="29" ry="34" fill="url(#skin)"/>
            <path d="M114 143Q112 108 145 108Q176 108 173 143L163 128Q140 136 116 126Z" fill="#171b18"/>
            <path d="M126 150h10m14 0h10" stroke="#241b16" stroke-width="3" stroke-linecap="round"/>
            <path d="M138 165q8 6 15 0" stroke="#f0c5a4" stroke-width="2" fill="none" stroke-linecap="round"/>
            <path d="M166 194Q190 202 218 215" stroke="url(#skin)" stroke-width="14" stroke-linecap="round" class="z-arm-a"/>
          </g>
          <!-- technician explaining the repair -->
          <g class="z-tech z-tech-mid">
            <path d="M220 260Q220 178 259 165Q300 153 329 183L345 260Z" fill="url(#shirt)"/>
            <ellipse cx="284" cy="132" rx="31" ry="36" fill="url(#skin)"/>
            <path d="M254 128Q250 94 286 96Q318 98 315 132L302 113Q280 122 256 114Z" fill="#171a18"/>
            <path d="M271 139h9m14 0h9" stroke="#251b16" stroke-width="3" stroke-linecap="round"/>
            <path d="M281 153q8 6 15 0" stroke="#f0c5a4" stroke-width="2" fill="none" stroke-linecap="round"/>
            <path d="M315 188Q342 164 362 147" stroke="url(#skin)" stroke-width="14" stroke-linecap="round" class="z-arm-b"/>
            <circle cx="365" cy="143" r="7" fill="url(#skin)"/>
          </g>
          <!-- technician repairing the server tower -->
          <g class="z-tech z-tech-right">
            <path d="M392 260Q389 185 427 171Q468 158 500 190L515 260Z" fill="#0a513b"/>
            <ellipse cx="454" cy="139" rx="29" ry="34" fill="url(#skin)"/>
            <path d="M425 137Q423 104 455 103Q487 103 484 140L474 120Q450 129 427 119Z" fill="#171a18"/>
            <path d="M440 145h9m13 0h9" stroke="#251b16" stroke-width="3" stroke-linecap="round"/>
            <path d="M451 159q8 5 15 0" stroke="#f0c5a4" stroke-width="2" fill="none" stroke-linecap="round"/>
            <path d="M425 195Q400 207 385 225" stroke="url(#skin)" stroke-width="14" stroke-linecap="round" class="z-arm-c"/>
          </g>
          <!-- monitor and open server -->
          <g>
            <rect x="185" y="203" width="119" height="67" rx="7" fill="#071711" stroke="#c7d9ce" stroke-width="4"/>
            <rect x="194" y="212" width="101" height="48" rx="3" fill="#0b3327"/>
            <path d="M204 225h54M204 236h72M204 247h42" stroke="#52c391" stroke-width="3" stroke-linecap="round" opacity=".8"/>
            <path d="M244 271v10m-28 4h57" stroke="#c5d8cb" stroke-width="5" stroke-linecap="round"/>
            <rect x="356" y="184" width="76" height="91" rx="8" fill="#101e19" stroke="#d1b36d" stroke-width="3"/>
            <rect x="366" y="195" width="56" height="68" rx="4" fill="#092a20" stroke="#4a9874"/>
            <circle cx="394" cy="228" r="17" fill="none" stroke="#4ac18b" stroke-width="4" class="z-fan"/>
            <path d="M394 211v34m-17-17h34m-29-12 24 24m0-24-24 24" stroke="#4ac18b" stroke-width="2" opacity=".7"/>
            <circle cx="394" cy="228" r="4" fill="#e7ce8a" filter="url(#glow)"/>
          </g>
          <g class="z-gear-svg" fill="none" stroke="url(#gold)" stroke-width="5">
            <circle cx="90" cy="70" r="19"/><circle cx="90" cy="70" r="7"/><path d="M90 42v10m0 36v10M62 70h10m36 0h10M70 50l7 7m26 26 7 7m0-40-7 7m-26 26-7 7"/>
          </g>
          <g fill="#f2d58f" filter="url(#glow)"><circle cx="204" cy="70" r="3"/><circle cx="375" cy="54" r="3"/><circle cx="540" cy="195" r="3"/></g>
          <path d="M35 298H565" stroke="#d7bd80" stroke-opacity=".18" stroke-width="2"/>
        </svg>
      </div>
      <h1>Tunarudi hivi karibuni!</h1><p class="z-desc">${copy[1]} Tunafanya maboresho ili kukupa uzoefu bora na salama zaidi.</p>
      <div class="z-note">Tafadhali jaribu tena baadaye. Huduma itapatikana tena baada ya Admin kuifungua.</div>
      <button class="z-retry" type="button" onclick="location.reload()">↻ &nbsp; Jaribu tena</button>
      <p class="z-foot">© ZUNE · <strong>Your Marketplace, Your World.</strong></p></main></body>`;
    document.documentElement.style.visibility = 'visible';
  }

  function readStoredSession() {
    try {
      const raw = localStorage.getItem(storageKey);
      return raw ? JSON.parse(raw) : null;
    } catch (_) {
      return null;
    }
  }

  async function refreshStoredSession(session) {
    if (!session?.refresh_token) return null;
    const response = await fetch(projectUrl + '/auth/v1/token?grant_type=refresh_token', {
      method: 'POST',
      headers: {
        apikey: publishableKey,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ refresh_token: session.refresh_token }),
      cache: 'no-store'
    });
    if (!response.ok) return null;

    const refreshed = await response.json();
    if (!refreshed?.access_token || !refreshed?.refresh_token) return null;

    // Preserve Supabase's session object while replacing the rotated credentials.
    const nextSession = {
      ...session,
      ...refreshed,
      expires_at: refreshed.expires_at ||
        (refreshed.expires_in ? Math.floor(Date.now() / 1000) + refreshed.expires_in : session.expires_at)
    };
    try {
      localStorage.setItem(storageKey, JSON.stringify(nextSession));
    } catch (_) { /* The current page can still use the refreshed token. */ }
    return nextSession;
  }

  async function check() {
    let session = readStoredSession();
    let token = session?.access_token || null;
    let refreshedThisCheck = false;
    let anonymousFallbackUsed = false;

    // Status is public, read-only service metadata. The publishable key belongs in
    // apikey only; sending it as a Bearer token makes PostgREST reject it with 401.
    // Authenticated requests may use a real Supabase access token, then safely fall
    // back to the public role if that session has expired or cannot be refreshed.
    const maxAttempts = 3;
    const timeoutMs = 15000;
    let lastError;

    for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), timeoutMs);
      try {
        const headers = {
          apikey: publishableKey,
          'Content-Type': 'application/json'
        };
        if (token) headers.Authorization = 'Bearer ' + token;

        const response = await fetch(projectUrl + '/rest/v1/rpc/zune_system_access_status', {
          method: 'POST',
          headers,
          body: '{}',
          cache: 'no-store',
          signal: controller.signal
        });

        if (response.status === 401) {
          if (session?.refresh_token && !refreshedThisCheck) {
            refreshedThisCheck = true;
            const refreshed = await refreshStoredSession(session).catch(() => null);
            if (refreshed?.access_token) {
              session = refreshed;
              token = refreshed.access_token;
              continue;
            }
          }

          // The endpoint only returns enabled/disabled flags, so checking it as
          // anon is sufficient and does not grant access to protected app data.
          if (token && !anonymousFallbackUsed) {
            token = null;
            anonymousFallbackUsed = true;
            continue;
          }
        }

        if (!response.ok) {
          const error = new Error('System status check failed (' + response.status + ').');
          error.status = response.status;
          throw error;
        }

        const status = await response.json();
        const enabled = status?.[moduleKey];
        if (typeof enabled !== 'boolean') {
          throw new Error('System access status is incomplete.');
        }

        // Admin privilege is for the separate Admin console only. It must not bypass
        // a service lock on the public Marketplace/Seller/Delivery user-facing apps.
        if (!enabled) showLock(moduleKey);
        return;
      } catch (error) {
        lastError = error;
        const status = error?.status;
        const retryable = error?.name === 'AbortError' ||
          !Number.isFinite(status) || status === 408 || status === 429 || status >= 500;
        if (!retryable || attempt === maxAttempts) throw error;
        await new Promise(resolve => setTimeout(resolve, 800));
      } finally {
        clearTimeout(timeout);
      }
    }

    throw lastError || new Error('System status check failed.');
  }

  function showVerificationFailure() {
    blocked = true;
    document.documentElement.innerHTML = `<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="theme-color" content="#073b2d"><title>Huduma haijathibitishwa · ZUNE</title></head><body style="margin:0;min-height:100vh;background:radial-gradient(circle at 15% 10%,#155b45,#061d17 68%);font-family:Inter,system-ui,-apple-system,Segoe UI,sans-serif;color:#f5f8f6;display:grid;place-items:center;padding:22px;box-sizing:border-box"><main style="width:min(100%,460px);text-align:center;padding:34px 25px;border:1px solid #ffffff24;border-radius:26px;background:linear-gradient(145deg,#ffffff13,#ffffff05);box-shadow:0 25px 80px #0007"><h1 style="font-size:25px;margin:0 0 12px">Huduma haijathibitishwa</h1><p style="font-size:13px;line-height:1.8;color:#c3d5ca">Imeshindikana kuthibitisha hali ya huduma kwa usalama. Jaribu tena baada ya muda au wasiliana na Support.</p><button onclick="location.reload()" style="min-height:46px;padding:0 20px;border:0;border-radius:13px;background:linear-gradient(135deg,#e9d18f,#bd9147);color:#183326;font-weight:900">Jaribu tena</button></main></body>`;
    document.documentElement.style.visibility = 'visible';
  }

  check().catch(error => {
    console.error('ZUNE system access verification failed:', error.message || error);
    showVerificationFailure();
  }).finally(() => {
    if (!blocked) document.documentElement.style.visibility = 'visible';
  });
})();