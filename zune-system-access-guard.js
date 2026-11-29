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
    document.documentElement.innerHTML = `<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="theme-color" content="#073b2d"><title>Huduma imesitishwa · ZUNE</title></head><body style="margin:0;min-height:100vh;background:radial-gradient(circle at 15% 10%,#155b45,#061d17 68%);font-family:Inter,system-ui,-apple-system,Segoe UI,sans-serif;color:#f5f8f6;display:grid;place-items:center;padding:22px;box-sizing:border-box"><main style="width:min(100%,460px);text-align:center;padding:34px 25px;border:1px solid #ffffff24;border-radius:26px;background:linear-gradient(145deg,#ffffff13,#ffffff05);box-shadow:0 25px 80px #0007;backdrop-filter:blur(18px)"><div style="width:64px;height:64px;margin:0 auto 18px;border-radius:20px;display:grid;place-items:center;background:linear-gradient(145deg,#f0d89b,#b98738);color:#163326;font-size:28px;font-weight:900">Z</div><p style="font-size:10px;letter-spacing:2px;font-weight:900;color:#d7bd80;margin:0 0 10px">ZUNE MARKETPLACE</p><h1 style="font-size:clamp(23px,6vw,30px);line-height:1.2;margin:0 0 12px">${copy[0]}</h1><p style="font-size:13px;line-height:1.8;color:#c3d5ca;margin:0 0 23px">${copy[1]}</p><a href="https://wa.me/255691067855" style="display:inline-flex;justify-content:center;align-items:center;min-height:46px;padding:0 20px;border-radius:13px;background:linear-gradient(135deg,#e9d18f,#bd9147);color:#183326;text-decoration:none;font-size:12px;font-weight:900">Wasiliana na Support</a><p style="font-size:10px;color:#8ba69a;margin:22px 0 0">Huduma zitarudi baada ya Admin kufungua mfumo.</p></main></body>`;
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