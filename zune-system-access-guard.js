(() => {
  'use strict';

  const file = (location.pathname.split('/').pop() || 'index.html').toLowerCase();
  const accountPages = new Set([
    'account.html','account-data.html','account-lifecycle.html','addresses.html',
    'orders.html','wallet.html','notifications.html','messages.html',
    'privacy-security.html','settings.html','verification.html','profile.html',
    'public-profile.html','zune-public-profile.html','qr-code.html',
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
  const marketplacePages = new Set(['index.html','live.html','cart.html','checkout.html']);

  let moduleKey = null;
  if (deliveryPages.has(file) || /^(driver|delivery)-/.test(file)) moduleKey = 'delivery';
  else if (sellerPages.has(file) || (/^seller-/.test(file) && file !== 'seller-application.html')) moduleKey = 'seller_dashboard';
  else if (accountPages.has(file)) moduleKey = 'accounts';
  else if (marketplacePages.has(file)) moduleKey = 'marketplace';
  if (!moduleKey) return;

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
      @keyframes z-work{0%,100%{transform:rotate(-12deg)}50%{transform:rotate(24deg)}}@keyframes z-spin{to{transform:rotate(360deg)}}@keyframes z-float{0%,100%{transform:translateY(0);opacity:.55}50%{transform:translateY(-9px);opacity:1}}
      h1{font-size:clamp(24px,6vw,30px);line-height:1.18;margin:8px 0 10px;letter-spacing:-.5px}.z-desc{font-size:13px;line-height:1.8;color:#c3d5ca;margin:0 auto 18px;max-width:360px}
      .z-note{padding:12px;border:1px solid #ffffff12;border-radius:13px;background:#ffffff09;color:#e3eee7;font-size:11px;line-height:1.6}
      .z-retry{display:inline-flex;justify-content:center;align-items:center;min-height:47px;margin-top:16px;padding:0 24px;border:0;border-radius:13px;background:linear-gradient(135deg,#e9d18f,#bd9147);color:#183326;text-decoration:none;font-size:12px;font-weight:900;cursor:pointer;box-shadow:0 9px 22px #0003}
      .z-foot{font-size:10px;color:#8ba69a;margin:20px 0 0}.z-foot strong{color:#c5d8cc}
      @media(prefers-reduced-motion:reduce){.z-gear,.z-arm,.z-spark{animation:none!important}}
      @media(max-width:380px){.z-maint{padding:22px 16px}.z-scene{height:170px}.z-person.left{left:24px}.z-person.right{right:24px}}
    </style></head><body><main class="z-maint"><div class="z-brand" aria-label="ZUNE">Z</div><p class="z-kicker">ZUNE · YOUR MARKETPLACE</p><span class="z-status">HUDUMA IMESIMAMISHWA</span>
      <div class="z-scene" role="img" aria-label="Watu wawili wanafanya matengenezo ya mfumo"><span class="z-spark s1">✦</span><span class="z-spark s2">✧</span><span class="z-spark s3">✦</span>
        <svg class="z-gear one" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><path d="M12 2v3m0 14v3M2 12h3m14 0h3M4.93 4.93l2.12 2.12m9.9 9.9 2.12 2.12m0-14.14-2.12 2.12m-9.9 9.9-2.12 2.12"/><circle cx="12" cy="12" r="6"/></svg>
        <svg class="z-gear two" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="3"/><path d="M12 1v3m0 16v3M1 12h3m16 0h3"/></svg>
        <div class="z-person left"><span class="z-head"></span><span class="z-body"></span><span class="z-arm"></span><span class="z-leg"></span><span class="z-leg b"></span></div>
        <div class="z-person right"><span class="z-head"></span><span class="z-body"></span><span class="z-arm"></span><span class="z-leg"></span><span class="z-leg b"></span></div>
        <div class="z-laptop"><i></i></div>
      </div>
      <h1>Tunarudi hivi karibuni!</h1><p class="z-desc">${copy[1]} Tunafanya maboresho ili kukupa uzoefu bora na salama zaidi.</p>
      <div class="z-note">Tafadhali jaribu tena baadaye. Huduma itapatikana tena baada ya Admin kuifungua.</div>
      <button class="z-retry" type="button" onclick="location.reload()">↻ &nbsp; Jaribu tena</button>
      <p class="z-foot">© ZUNE · <strong>Your Marketplace, Your World.</strong></p></main></body>`;
    document.documentElement.style.visibility = 'visible';
  }

  async function check() {
    let token = publishableKey;
    try {
      const raw = localStorage.getItem(storageKey);
      const session = raw ? JSON.parse(raw) : null;
      if (session?.access_token) token = session.access_token;
    } catch (_) { /* anonymous visitor */ }

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 4500);
    let response;
    try {
      response = await fetch(projectUrl + '/rest/v1/rpc/zune_system_access_status', {
      method: 'POST',
      headers: {
        apikey: publishableKey,
        Authorization: 'Bearer ' + token,
        'Content-Type': 'application/json'
      },
      body: '{}',
      cache: 'no-store',
      signal: controller.signal
      });
    } finally { clearTimeout(timeout); }
    if (!response.ok) throw new Error('System status check failed (' + response.status + ').');
    const status = await response.json();
    const enabled = status?.[moduleKey];
    if (typeof enabled !== 'boolean') {
      throw new Error('System access status is incomplete.');
    }
    // Admin privilege is for the separate Admin console only. It must not bypass
    // a service lock on the public Marketplace/Seller/Delivery user-facing apps.
    if (!enabled) showLock(moduleKey);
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