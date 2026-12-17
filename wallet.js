if (!document.querySelector("link[data-zune-wallet-css]")) {
  const link = document.createElement("link");
  link.rel = "stylesheet";
  link.href = "./wallet.css?v=20261217-hybrid-premium";
  link.dataset.zuneWalletCss = "true";
  document.head.appendChild(link);
}

const esc = value => String(value ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const money = value => new Intl.NumberFormat("sw-TZ", {style:"currency", currency:"TZS", maximumFractionDigits:0}).format(Number(value || 0));
const dateLabel = value => {
  const d = new Date(value);
  return value && !Number.isNaN(d.getTime()) ? new Intl.DateTimeFormat("sw-TZ", {dateStyle:"medium", timeStyle:"short"}).format(d) : "—";
};
const methodLabel = value => ({
  mpesa:"M-Pesa", airtel_money:"Airtel Money", tigo_pesa:"Mixx by Yas",
  mixx_by_yas:"Mixx by Yas", halopesa:"HaloPesa", bank:"Benki",
  visa_mastercard:"Visa / Mastercard", card:"Visa / Mastercard"
}[String(value || "").toLowerCase()] || value || "—");
const typeLabel = row => {
  const type = String(row.entry_type || "").toLowerCase();
  const ref = String(row.reference_type || "").toLowerCase();
  if (type === "refund" || ref.includes("refund")) return "Refund";
  if (["hold","withdrawal"].includes(type) || ref.includes("withdrawal")) return "Withdraw";
  if (type === "release") return "Withdraw iliyorejeshwa";
  if (type === "commission") return "Mapato";
  if (ref.includes("wallet_transfer")) return Number(row.amount) < 0 ? "Umetuma fedha" : "Umepokea fedha";
  return Number(row.amount) > 0 ? "Fedha zimeingia" : "Malipo";
};
const rpcError = error => {
  const raw = String(error?.message || "Tafadhali jaribu tena.");
  const messages = {
    "Payment method is not activated by Admin/provider yet":"Njia hii ya malipo bado haijawezeshwa na Admin/mtoa huduma.",
    "Set your Wallet PIN first":"Weka PIN ya Wallet kwanza.",
    "Select an Admin-approved payout account":"Chagua akaunti ya kupokea fedha iliyoidhinishwa na Admin.",
    "Choose an account already approved by Admin":"Chagua akaunti ambayo Admin ameshaidhinisha.",
    "Daily withdrawal limit exceeded":"Umefikia kikomo cha kutoa fedha kwa siku.",
    "Amount is outside Admin withdrawal limits":"Kiasi kiko nje ya viwango vya kutoa fedha vilivyowekwa na Admin.",
    "Biometric verification is required for this withdrawal":"Uthibitishaji wa biometriki unahitajika kwa ombi hili."
  };
  return messages[raw] || raw;
};

export async function mountWallet({root, supabase, user, language = "sw"}) {
  if (!root) return;
  const sw = language !== "en";
  const t = (a,b) => sw ? a : b;
  if (!user?.id) {
    root.innerHTML = "<div class='zw-empty'><h2>" + t("Ingia kwanza","Sign in first") + "</h2><p>" + t("Ingia kwenye akaunti yako ili kutumia Wallet.","Sign in to use your Wallet.") + "</p></div>";
    return;
  }

  const state = {
    balance:0, balanceVisible:true, updatedAt:null, ledger:[], withdrawals:[], accounts:[],
    topupMethods:[], refunds:[], settings:{}, filter:"all", loading:true,
    busy:false, error:"", notice:""
  };

  const render = () => {
    const totalIn = state.ledger.filter(x => Number(x.amount) > 0).reduce((n,x) => n + Number(x.amount), 0);
    const totalOut = Math.abs(state.ledger.filter(x => Number(x.amount) < 0).reduce((n,x) => n + Number(x.amount), 0));
    const reserved = state.withdrawals.filter(x => ["pending","under_review","approved","processing"].includes(String(x.status || "").toLowerCase())).reduce((n,x) => n + Number(x.amount || 0), 0);
    const visible = state.ledger.filter(row => {
      const type = String(row.entry_type || "").toLowerCase();
      const ref = String(row.reference_type || "").toLowerCase();
      if (state.filter === "refunds") return type === "refund" || ref.includes("refund");
      if (state.filter === "withdrawals") return ["hold","withdrawal","release"].includes(type) || ref.includes("withdrawal");
      if (state.filter === "incoming") return Number(row.amount) > 0;
      if (state.filter === "payments") return Number(row.amount) < 0 && !["hold","withdrawal"].includes(type);
      return true;
    });
    let html = "<section class='zw-page'><header class='zw-header'><div><span class='zw-eyebrow'>ZUNE FINANCIAL</span><h1>Wallet</h1><p>" + t("Simamia fedha zako kwa usalama sehemu moja.","Manage your money securely in one place.") + "</p></div><button class='zw-refresh' type='button' data-zw-refresh aria-label='Refresh' title='Refresh'>↻</button></header>";
    if (state.error) html += "<div class='zw-alert' role='alert'>" + esc(state.error) + "</div>";
    if (state.notice) html += "<div class='zw-alert zw-success' role='status'>" + esc(state.notice) + "</div>";
    html += "<section class='zw-balance-card'><div class='zw-balance-top'><span>" + t("SALIO LINALOPATIKANA","AVAILABLE BALANCE") + "</span><span class='zw-live-dot'>" + t("Limehakikiwa","Verified") + "</span></div><div class='zw-balance-value-row'><div class='zw-balance-amount'>" + (state.loading || !state.balanceVisible ? "••••••" : money(state.balance)) + "</div><button type='button' class='zw-balance-visibility' data-zw-toggle-balance aria-label='" + (state.balanceVisible ? t("Ficha salio","Hide balance") : t("Onyesha salio","Show balance")) + "' title='" + (state.balanceVisible ? t("Ficha salio","Hide balance") : t("Onyesha salio","Show balance")) + "'>" + (state.balanceVisible ? "◉" : "◎") + "</button></div><div class='zw-balance-foot'>" + t("Fedha unazoweza kutumia sasa","Funds ready to use now") + " · " + esc(dateLabel(state.updatedAt)) + "</div><div class='zw-balance-pending'><span>" + t("Fedha zilizohifadhiwa kwa withdrawal","Funds reserved for withdrawals") + "</span><strong>" + (state.loading ? "—" : money(reserved)) + "</strong></div><div class='zw-card-foot'><span>ⓏⓊⓃⒺ WALLET</span><span>" + t("TZS · Salama","TZS · Secure") + "</span></div></section>";
    html += "<section class='zw-section zw-quick-section'><div class='zw-section-heading'><div><span class='zw-eyebrow'>QUICK ACTIONS</span><h2>" + t("Huduma za Wallet","Wallet services") + "</h2></div></div><div class='zw-service-grid zw-quick-grid'>";
    html += "<button type='button' data-zw-add><span class='zw-service-icon'>＋</span><b>" + t("Weka fedha","Add money") + "</b></button>";
    html += "<button type='button' data-zw-withdraw><span class='zw-service-icon'>↗</span><b>" + t("Toa fedha","Withdraw") + "</b></button>";
    html += "<button type='button' data-zw-transfer><span class='zw-service-icon'>⇄</span><b>" + t("Tuma fedha","Send money") + "</b></button>";
    html += "<button type='button' data-zw-accounts><span class='zw-service-icon'>▣</span><b>" + t("Akaunti za kupokea","Payout accounts") + "</b></button>";
    html += "<button type='button' data-zw-pin><span class='zw-service-icon'>⌑</span><b>" + t("PIN ya Wallet","Wallet PIN") + "</b></button></div></section>";
    html += "<section class='zw-stat-grid'><article class='zw-stat'><span>" + t("Fedha zilizoingia","Money in") + "</span><strong>" + (state.loading ? "—" : money(totalIn)) + "</strong><small>" + t("Jumla iliyopokelewa","Total received") + "</small></article><article class='zw-stat'><span>" + t("Fedha zilizotoka","Money out") + "</span><strong>" + (state.loading ? "—" : money(totalOut)) + "</strong><small>" + t("Jumla iliyotumika","Total spent") + "</small></article><article class='zw-stat'><span>" + t("Zinazosubiri","On hold") + "</span><strong>" + (state.loading ? "—" : money(reserved)) + "</strong><small>" + t("Payout / withdrawal processing","Payouts and withdrawals processing") + "</small></article></section>";
    html += "<section class='zw-section zw-payment-section'><div class='zw-section-heading'><div><span class='zw-eyebrow'>PAYMENT OPTIONS</span><h2>" + t("Njia za kuweka fedha","Top-up methods") + "</h2></div></div><div class='zw-payment-grid'>";
    const methods = state.topupMethods.length ? state.topupMethods : [];
    if (!methods.length) html += "<div class='zw-empty-inline'><b>" + t("Inapakia njia za malipo","Loading payment methods") + "</b></div>";
    methods.forEach(m => {
      const available = Boolean(m.is_available);
      html += "<article><span>" + (available ? "✓" : "·") + "</span><b>" + esc(m.display_name || methodLabel(m.code)) + "</b><small>" + (available ? t("Inapatikana","Available") : t("Bado haijawezeshwa","Not yet enabled")) + "</small></article>";
    });
    html += "</div><p class='zw-method-note'>" + t("Njia huonekana kuwa tayari tu baada ya Admin na mtoa huduma kuziidhinisha. Uthibitisho wa malipo hutoka kwa server.","A method is available only after Admin/provider approval. Payment confirmation must come from the server.") + "</p></section>";
    html += "<section class='zw-section'><div class='zw-section-heading'><div><span class='zw-eyebrow'>" + t("HISTORIA","ACTIVITY") + "</span><h2>" + t("Miamala ya hivi karibuni","Recent transactions") + "</h2></div><button type='button' class='zw-text-button' data-zw-statement>Statement ↗</button></div><div class='zw-filters'>";
    [["all",t("Yote","All")],["incoming",t("Zilizoingia","Incoming")],["payments",t("Malipo","Payments")],["refunds","Refunds"],["withdrawals","Withdrawals"]].forEach(x => { html += "<button type='button' data-zw-filter='" + x[0] + "' class='" + (state.filter === x[0] ? "active" : "") + "'>" + x[1] + "</button>"; });
    html += "</div><div class='zw-transaction-list'>";
    if (state.loading) html += "<div class='zw-loading'>" + t("Inapakia miamala...","Loading transactions...") + "</div>";
    else if (!visible.length) html += "<div class='zw-empty-inline'><b>" + t("Hakuna miamala bado","No transactions yet") + "</b><span>" + t("Miamala itaonekana hapa baada ya kuthibitishwa.","Transactions appear here after confirmation.") + "</span></div>";
    else visible.forEach(row => {
      const amount = Number(row.amount || 0), positive = amount > 0;
      html += "<article class='zw-transaction'><span class='zw-transaction-icon " + (positive ? "positive" : "negative") + "'>" + (positive ? "↓" : "↑") + "</span><div class='zw-transaction-main'><b>" + esc(typeLabel(row)) + "</b><small>" + esc(row.reason || row.reference_type || "ZUNE Wallet") + " · " + esc(dateLabel(row.created_at)) + "</small><small class='zw-ref'>" + esc(row.reference_id || "") + "</small></div><strong class='" + (positive ? "positive" : "negative") + "'>" + (positive ? "+" : "−") + money(Math.abs(amount)) + "</strong></article>";
    });
    html += "</div></section>";
    html += "<section class='zw-section'><div class='zw-section-heading'><div><span class='zw-eyebrow'>" + t("UTOAJI FEDHA","WITHDRAWALS") + "</span><h2>" + t("Maombi ya kutoa fedha","Withdrawal requests") + "</h2></div></div>";
    if (state.withdrawals.length) {
      html += "<div class='zw-withdraw-list'>";
      state.withdrawals.slice(0,8).forEach(row => {
        const status = String(row.status || "pending").toLowerCase();
        const labels = {pending:t("Inasubiri Admin","Awaiting Admin"),under_review:t("Inakaguliwa","Under review"),approved:t("Imeidhinishwa","Approved"),processing:t("Inachakatwa","Processing"),paid:t("Imelipwa","Paid"),rejected:t("Imekataliwa","Rejected"),cancelled:t("Imeghairiwa","Cancelled")};
        html += "<article><div><b>" + money(row.amount) + "</b><small>" + esc(methodLabel(row.payout_method)) + " · " + esc(dateLabel(row.created_at)) + "</small></div><span class='zw-status " + esc(status) + "'>" + esc(labels[status] || status) + "</span></article>";
      });
      html += "</div>";
    } else html += "<div class='zw-empty-inline'><b>" + t("Bado hujaomba kutoa fedha","No withdrawal requests yet") + "</b><span>" + t("Maombi na hali ya idhini ya Admin vitaonekana hapa.","Requests and Admin approval status appear here.") + "</span></div>";
    html += "</section>";
    html += "<section class='zw-section'><div class='zw-section-heading'><div><span class='zw-eyebrow'>REFUNDS</span><h2>" + t("Marejesho ya fedha","Refunds") + "</h2></div></div>";
    if (state.refunds.length) {
      html += "<div class='zw-withdraw-list'>";
      state.refunds.slice(0,6).forEach(row => { html += "<article><div><b>" + money(row.amount) + "</b><small>" + esc(row.original_method || "Refund") + " · " + esc(dateLabel(row.created_at)) + "</small></div><span class='zw-status " + esc(row.status || "pending") + "'>" + esc(row.status || "pending") + "</span></article>"; });
      html += "</div>";
    } else html += "<div class='zw-empty-inline'><b>" + t("Hakuna refund zinazoonekana","No refunds to display") + "</b><span>" + t("Refund zinazohusiana na akaunti yako zitaonekana hapa.","Refunds linked to your account will appear here.") + "</span></div>";
    html += "</section>";
    html += "<section class='zw-section zw-security'><div class='zw-security-icon'>◇</div><div><b>" + t("Usalama wa Wallet","Wallet security") + "</b><p>" + (state.settings.pin_configured ? t("PIN yako imewekwa. Uthibitishaji wa PIN unahitajika kwa malipo na kutoa fedha.","Your PIN is configured. PIN verification is required for payments and withdrawals.") : t("Weka PIN ya tarakimu 6 kabla ya kutoa fedha au kulipia oda kwa Wallet.","Set a 6-digit PIN before withdrawing or paying orders with Wallet.")) + "</p></div><span class='zw-coming'>" + (state.settings.pin_configured ? t("Imelindwa","Protected") : t("Weka PIN","Set PIN")) + "</span></section>";
    html += "<p class='zw-footnote'>" + t("Fedha ni TZS. Kila ombi la kutoa fedha linahitaji idhini ya Admin. Ada ya ZUNE Wallet Withdraw ni TSh 0. Akaunti ya kupokea lazima ithibitishwe na Admin.","Currency is TZS. Every withdrawal requires Admin approval. ZUNE Wallet withdrawal fee is TZS 0. Payout accounts require Admin verification.") + "</p></section>";
    html += "<div class='zw-modal' data-zw-modal hidden><div class='zw-modal-backdrop' data-zw-close></div><section class='zw-modal-card' role='dialog' aria-modal='true' aria-labelledby='zw-modal-title'><button type='button' class='zw-modal-close' data-zw-close aria-label='Close'>×</button><span class='zw-eyebrow'>ZUNE WALLET</span><h2 id='zw-modal-title' data-zw-title></h2><div data-zw-body></div></section></div>";
    root.innerHTML = html;
    bind();
  };

  const modalOpen = (title, body) => {
    const modal = root.querySelector("[data-zw-modal]");
    root.querySelector("[data-zw-title]").textContent = title;
    root.querySelector("[data-zw-body]").innerHTML = body;
    modal.hidden = false;
    bindModalForms();
    modal.querySelector("input,select,button")?.focus();
  };
  const closeModal = () => { const modal = root.querySelector("[data-zw-modal]"); if (modal) modal.hidden = true; };
  const setBusy = (form, busy, label) => {
    const button = form?.querySelector("[type=submit]");
    if (button) { button.disabled = busy; button.textContent = busy ? t("Inachakata...","Processing...") : label; }
  };
  const formMessage = (form, message, success = false) => {
    let node = form.querySelector("[data-form-message]");
    if (!node) { node = document.createElement("p"); node.dataset.formMessage = "true"; form.appendChild(node); }
    node.className = success ? "zw-form-success" : "zw-form-error";
    node.textContent = message;
  };
  const callRpc = async (name, args = {}) => {
    const {data,error} = await supabase.rpc(name,args);
    if (error) throw new Error(rpcError(error));
    return data;
  };

  const openTopup = () => {
    const options = state.topupMethods.filter(m => m.is_available);
    const body = options.length
      ? "<form data-zw-topup-form class='zw-form'><label>" + t("Njia ya malipo","Payment method") + "<select name='network' required>" + options.map(m => "<option value='" + esc(m.code) + "'>" + esc(m.display_name) + "</option>").join("") + "</select></label><label>" + t("Kiasi (TZS)","Amount (TZS)") + "<input name='amount' type='number' min='1000' step='1' inputmode='numeric' required placeholder='5000'></label><p class='zw-form-hint'>" + t("Utaonyeshwa maelekezo ya kulipa na reference. Salio litaongezwa baada ya uthibitisho wa provider.","You will receive payment instructions and a reference. Your balance updates only after provider confirmation.") + "</p><button type='submit' class='zw-form-submit'>" + t("Endelea","Continue") + "</button></form>"
      : "<div class='zw-modal-note'><b>" + t("Hakuna njia iliyo tayari kwa sasa.","No payment method is active yet.") + "</b><span>" + t("Admin anahitaji kuidhinisha njia na taarifa za provider kabla ya kuanza top-up.","Admin must approve a payment method and provider details before top-ups can begin.") + "</span></div>";
    modalOpen(t("Weka fedha","Add money"),body);
  };


  const openTransfer = () => {
    const body = "<form data-zw-transfer-form class='zw-form'><label>" + t("ZUNE ID au namba ya simu ya mpokeaji","Recipient ZUNE ID or phone number") + "<div class='zw-recipient-lookup'><input name='identifier' maxlength='120' autocomplete='off' required placeholder='ZUNE ID / 07...'><button type='button' data-zw-lookup>" + t("Thibitisha","Verify") + "</button></div></label><div class='zw-recipient-preview' data-zw-recipient hidden></div><label>" + t("Kiasi cha kutuma (TZS)","Amount to send (TZS)") + "<input name='amount' type='number' min='1000' step='1' inputmode='numeric' required placeholder='10000'></label><label>" + t("PIN ya Wallet (tarakimu 6)","Wallet PIN (6 digits)") + "<input name='pin' type='password' inputmode='numeric' pattern='[0-9]{6}' minlength='6' maxlength='6' autocomplete='current-password' required></label><p class='zw-form-hint'>" + t("Hakiki jina la mpokeaji kabla ya kutuma. Ada ya uhamisho kwa sasa ni TZS 0. Uhamisho ukikamilika utaonekana kwenye historia ya pande zote mbili.","Confirm the recipient name before sending. The current transfer fee is TZS 0. Completed transfers appear in both users’ histories.") + "</p><button type='submit' class='zw-form-submit' disabled data-zw-transfer-submit>" + t("Thibitisha na tuma fedha","Confirm and send") + "</button></form>";
    modalOpen(t("Tuma fedha kwa ZUNE user","Send money to a ZUNE user"),body);
    const form = root.querySelector("[data-zw-transfer-form]");
    const lookup = form?.querySelector("[data-zw-lookup]");
    const identifierInput = form?.elements.namedItem("identifier");
    identifierInput?.addEventListener("input",()=>{form.dataset.recipientVerified="false";form.querySelector("[data-zw-recipient]").hidden=true;form.querySelector("[data-zw-transfer-submit]").disabled=true;});
    lookup?.addEventListener("click",async()=>{
      const identifier=form.elements.namedItem("identifier").value.trim();
      const preview=form.querySelector("[data-zw-recipient]");
      const submit=form.querySelector("[data-zw-transfer-submit]");
      if(!identifier){formMessage(form,t("Weka ZUNE ID au namba ya simu.","Enter a ZUNE ID or phone number."));return;}
      lookup.disabled=true;lookup.textContent=t("Inatafuta...","Checking...");
      try{
        const result=await callRpc("wallet_resolve_recipient",{p_identifier:identifier});
        if(!result?.success) throw new Error(result?.code==="RECIPIENT_NOT_FOUND"?t("Mtumiaji hajapatikana.","User not found."):result?.code==="RECIPIENT_AMBIGUOUS"?t("Namba hii inahusishwa na akaunti zaidi ya moja. Tumia ZUNE ID.","This phone number matches multiple accounts. Use a ZUNE ID."):t("Taarifa za mpokeaji si sahihi.","Recipient details are invalid."));
        const person=result.recipient||{};
        preview.innerHTML="<b>"+esc(person.full_name||"ZUNE User")+"</b><span>"+esc(person.zune_id||"")+"</span><small>"+t("Mpokeaji amethibitishwa","Recipient verified")+"</small>";
        preview.hidden=false;submit.disabled=false;form.dataset.recipientVerified="true";
      }catch(error){preview.hidden=true;submit.disabled=true;form.dataset.recipientVerified="false";formMessage(form,error.message);}
      finally{lookup.disabled=false;lookup.textContent=t("Thibitisha","Verify");}
    });
  };

  const openAccounts = () => {
    const rows = state.accounts.map(a => "<article class='zw-account-row'><div><b>" + esc(methodLabel(a.payout_method)) + " · •••• " + esc(a.account_last4) + "</b><small>" + esc(a.account_holder_name) + (a.bank_name ? " · " + esc(a.bank_name) : "") + "</small><small>" + esc(a.verification_status) + (a.is_default ? " · " + t("Default","Default") : "") + "</small></div>" + (a.verification_status === "approved" && !a.is_default ? "<button type='button' data-zw-default='" + esc(a.id) + "'>" + t("Weka Default","Set default") + "</button>" : "") + "</article>").join("");
    const body = (rows || "<div class='zw-empty-inline'><b>" + t("Bado hakuna akaunti","No payout accounts yet") + "</b><span>" + t("Ongeza akaunti ya simu au benki. Admin atathibitisha kabla ya kuitumia kutoa fedha.","Add a mobile money or bank account. Admin approval is required before withdrawals.") + "</span></div>") +
      "<form data-zw-account-form class='zw-form'><h3>" + t("Ongeza akaunti","Add an account") + "</h3><label>" + t("Aina ya akaunti","Account type") + "<select name='method' required><option value='mpesa'>M-Pesa</option><option value='airtel_money'>Airtel Money</option><option value='tigo_pesa'>Mixx by Yas</option><option value='halopesa'>HaloPesa</option><option value='bank'>Benki</option></select></label><label>" + t("Jina la mwenye akaunti","Account holder name") + "<input name='holder' maxlength='120' required></label><label>" + t("Namba ya akaunti / simu","Account or phone number") + "<input name='reference' maxlength='120' autocomplete='off' required></label><div data-zw-bank-fields hidden><label>" + t("Jina la benki","Bank name") + "<input name='bank_name' maxlength='120'></label><label>" + t("Tawi la benki (hiari)","Bank branch (optional)") + "<input name='bank_branch' maxlength='120'></label></div><p class='zw-form-hint'>" + t("Taarifa huhifadhiwa kwa usimbaji fiche. Usiongeze namba ya kadi; Visa/Mastercard haitumiki kama akaunti ya kupokea withdrawal.","Details are encrypted. Do not enter card numbers; Visa/Mastercard cannot be used as a withdrawal account.") + "</p><button type='submit' class='zw-form-submit'>" + t("Hifadhi akaunti","Save account") + "</button></form>";
    modalOpen(t("Akaunti za kupokea","Payout accounts"),body);
    const select = root.querySelector("[name=method]");
    select?.addEventListener("change", () => { root.querySelector("[data-zw-bank-fields]").hidden = select.value !== "bank"; });
    root.querySelectorAll("[data-zw-default]").forEach(button => button.addEventListener("click", async () => {
      button.disabled = true;
      try { await callRpc("wallet_set_default_payout_account",{p_account_id:button.dataset.zwDefault}); state.notice = t("Akaunti ya Default imebadilishwa.","Default payout account updated."); await load(); openAccounts(); }
      catch (e) { button.disabled = false; state.error = e.message; render(); openAccounts(); }
    }));
  };

  const openWithdraw = () => {
    const approved = state.accounts.filter(a => a.verification_status === "approved");
    const body = !state.settings.pin_configured
      ? "<div class='zw-modal-note'><b>" + t("Unahitaji PIN kwanza","PIN required first") + "</b><span>" + t("Weka PIN ya tarakimu 6 kabla ya kuomba kutoa fedha.","Set a 6-digit PIN before requesting a withdrawal.") + "</span><button type='button' class='zw-form-submit' data-zw-goto-pin>" + t("Weka PIN","Set PIN") + "</button></div>"
      : !approved.length
        ? "<div class='zw-modal-note'><b>" + t("Hakuna akaunti iliyoidhinishwa","No approved payout account") + "</b><span>" + t("Ongeza akaunti kisha subiri Admin aihakiki kabla ya kutoa fedha.","Add an account and wait for Admin verification before withdrawing.") + "</span><button type='button' class='zw-form-submit' data-zw-goto-accounts>" + t("Ongeza akaunti","Add account") + "</button></div>"
        : "<form data-zw-withdraw-form class='zw-form'><label>" + t("Akaunti ya kupokea","Payout account") + "<select name='account_id' required>" + approved.map(a => "<option value='" + esc(a.id) + "'>" + esc(methodLabel(a.payout_method)) + " •••• " + esc(a.account_last4) + (a.is_default ? " · Default" : "") + "</option>").join("") + "</select></label><label>" + t("Kiasi (TZS)","Amount (TZS)") + "<input name='amount' type='number' min='1000' step='1' inputmode='numeric' required></label><label>" + t("PIN ya Wallet (tarakimu 6)","Wallet PIN (6 digits)") + "<input name='pin' type='password' inputmode='numeric' pattern='[0-9]{6}' minlength='6' maxlength='6' autocomplete='current-password' required></label><p class='zw-form-hint'>" + t("Kila ombi linahitaji idhini ya Admin. Ada ya ZUNE ni TSh 0. Kiasi kinaweza kuwa chini ya mipaka iliyowekwa na Admin.","Every request requires Admin approval. ZUNE fee is TZS 0. Admin withdrawal limits apply.") + "</p><button type='submit' class='zw-form-submit'>" + t("Tuma ombi","Submit request") + "</button></form>";
    modalOpen(t("Toa fedha","Withdraw"),body);
    root.querySelector("[data-zw-goto-pin]")?.addEventListener("click",openPin);
    root.querySelector("[data-zw-goto-accounts]")?.addEventListener("click",openAccounts);
  };

  const openPin = () => {
    const body = "<form data-zw-pin-form class='zw-form'><label>" + t("PIN mpya (tarakimu 6)","New PIN (6 digits)") + "<input name='new_pin' type='password' inputmode='numeric' pattern='[0-9]{6}' minlength='6' maxlength='6' autocomplete='new-password' required></label><label>" + t("Rudia PIN mpya","Confirm new PIN") + "<input name='confirm_pin' type='password' inputmode='numeric' pattern='[0-9]{6}' minlength='6' maxlength='6' autocomplete='new-password' required></label>" + (state.settings.pin_configured ? "<label>" + t("PIN ya sasa","Current PIN") + "<input name='current_pin' type='password' inputmode='numeric' pattern='[0-9]{6}' minlength='6' maxlength='6' autocomplete='current-password' required></label>" : "") + "<p class='zw-form-hint'>" + t("PIN itahifadhiwa kama hash salama upande wa seva. Usimshirikishe mtu yeyote.","Your PIN is stored as a secure hash on the server. Never share it.") + "</p><button type='submit' class='zw-form-submit'>" + t("Hifadhi PIN","Save PIN") + "</button></form>";
    modalOpen(t("Usalama wa Wallet","Wallet security"),body);
  };

  const bindModalForms = () => {

    root.querySelector("[data-zw-transfer-form]")?.addEventListener("submit",async event=>{
      event.preventDefault();const form=event.currentTarget;
      if(form.dataset.recipientVerified!=="true") {formMessage(form,t("Thibitisha kwanza jina la mpokeaji.","Verify the recipient first."));return;}
      setBusy(form,true,t("Thibitisha na tuma fedha","Confirm and send"));
      try{
        const amount=Number(form.amount.value);
        if(!Number.isSafeInteger(amount)||amount<1000) throw new Error(t("Kiasi cha chini ni TZS 1,000.","Minimum transfer is TZS 1,000."));
        const keyStorageName="zune-wallet-transfer:"+user.id+":"+form.identifier.value.trim().toUpperCase()+":"+amount;
        let idempotencyKey;
        try {
          if(form.dataset.idempotencyKeyName===keyStorageName && form.dataset.idempotencyKey) idempotencyKey=form.dataset.idempotencyKey;
          else idempotencyKey=sessionStorage.getItem(keyStorageName)||crypto.randomUUID();
          sessionStorage.setItem(keyStorageName,idempotencyKey);
          form.dataset.idempotencyKeyName=keyStorageName;
          form.dataset.idempotencyKey=idempotencyKey;
        } catch (_) {
          idempotencyKey=form.dataset.idempotencyKeyName===keyStorageName&&form.dataset.idempotencyKey
            ? form.dataset.idempotencyKey : crypto.randomUUID();
          form.dataset.idempotencyKeyName=keyStorageName;
          form.dataset.idempotencyKey=idempotencyKey;
        }
        const result=await callRpc("wallet_transfer_funds",{p_identifier:form.identifier.value.trim(),p_amount:amount,p_pin:form.pin.value,p_idempotency_key:idempotencyKey});
        if(!result?.success){
          const messages={IDEMPOTENCY_KEY_REUSED:t("Ombi hili la uhamisho limetumika kwa taarifa tofauti. Fungua ombi jipya.","This transfer key was already used with different details. Start a new transfer."),INVALID_PIN:t("PIN si sahihi.","Incorrect PIN."),PIN_LOCKED:t("PIN imefungwa kwa muda. Jaribu baadaye.","PIN is temporarily locked. Try later."),PIN_NOT_CONFIGURED:t("Weka PIN ya Wallet kwanza.","Set your Wallet PIN first."),INSUFFICIENT_BALANCE:t("Salio linalopatikana halitoshi.","Insufficient available balance."),SELF_TRANSFER:t("Huwezi kujitumia fedha mwenyewe.","You cannot transfer money to yourself."),BIOMETRIC_REQUIRED:t("Uthibitishaji wa biometriki unahitajika. Washa njia ya uthibitishaji kisha jaribu tena.","Biometric verification is required. Complete biometric verification and try again.")};
          throw new Error(messages[result.code]||t("Uhamisho haujakamilika.","Transfer could not be completed."));
        }
        form.innerHTML="<div class='zw-transfer-success'><span>✓</span><b>"+t("Uhamisho umekamilika","Transfer completed")+"</b><strong>"+money(result.amount)+"</strong><small>"+esc(result.recipient?.full_name||"ZUNE User")+" · "+esc(result.recipient?.zune_id||"")+"</small><small>"+t("Ada: TZS 0","Fee: TZS 0")+"</small><small>Ref: "+esc(result.transfer_id)+"</small></div>";
        try{sessionStorage.removeItem(keyStorageName);}catch(_){}
        state.notice=t("Fedha zimetumwa kwa mafanikio.","Money sent successfully.");await load();
      }catch(error){setBusy(form,false,t("Thibitisha na tuma fedha","Confirm and send"));formMessage(form,error.message);}
    });

    root.querySelector("[data-zw-topup-form]")?.addEventListener("submit",async event => {
      event.preventDefault(); const form=event.currentTarget; setBusy(form,true,t("Endelea","Continue"));
      try {
        const amount=Number(form.amount.value);
        if(!Number.isSafeInteger(amount)||amount<1000) throw new Error(t("Weka kiasi sahihi cha angalau TSh 1,000.","Enter a valid amount of at least TZS 1,000."));
        const result=await callRpc("wallet_create_topup",{p_network_code:form.network.value,p_amount:amount});
        if(!result?.success) throw new Error(result?.message||t("Ombi la top-up halikukubaliwa.","Top-up request was not accepted."));
        form.innerHTML="<div class='zw-modal-note'><b>"+t("Ombi limeundwa — halijalipwa bado","Request created — not paid yet")+"</b><span>Reference: "+esc(result.reference_code)+"</span><span>"+t("Lipa kwa: ","Pay to: ")+esc(result.pay_to_number)+(result.pay_to_name?" · "+esc(result.pay_to_name):"")+"</span><span>"+esc(result.instructions||"")+"</span><span>"+t("Muda wa mwisho: ","Expires: ")+esc(dateLabel(result.expires_at))+"</span><p>"+t("Salio litaongezwa baada ya provider kuthibitisha malipo.","Your wallet will be credited after provider confirmation.")+"</p></div>";
        state.notice=t("Maelekezo ya malipo yameandaliwa. Subiri uthibitisho wa provider.","Payment instructions created. Await provider confirmation.");
      } catch(e) { setBusy(form,false,t("Endelea","Continue")); formMessage(form,e.message); }
    });
    root.querySelector("[data-zw-account-form]")?.addEventListener("submit",async event => {
      event.preventDefault(); const form=event.currentTarget; setBusy(form,true,t("Hifadhi akaunti","Save account"));
      try {
        const result=await callRpc("wallet_add_payout_account",{p_method:form.elements.namedItem('method').value,p_account_holder_name:form.holder.value.trim(),p_account_reference:form.reference.value.trim(),p_bank_name:form.bank_name?.value.trim()||null,p_bank_branch:form.bank_branch?.value.trim()||null});
        if(!result?.success) throw new Error(result?.message||t("Akaunti haijahifadhiwa.","Account was not saved."));
        state.notice=t("Akaunti imehifadhiwa na inasubiri uthibitisho wa Admin.","Account saved and awaiting Admin verification."); await load(); openAccounts();
      } catch(e) { setBusy(form,false,t("Hifadhi akaunti","Save account")); formMessage(form,e.message); }
    });
    root.querySelector("[data-zw-withdraw-form]")?.addEventListener("submit",async event => {
      event.preventDefault(); const form=event.currentTarget; setBusy(form,true,t("Tuma ombi","Submit request"));
      try {
        const amount=Number(form.amount.value);
        if(!Number.isSafeInteger(amount)||amount<1000) throw new Error(t("Weka kiasi sahihi cha angalau TSh 1,000.","Enter a valid amount of at least TZS 1,000."));
        const result=await callRpc("wallet_create_withdrawal",{p_account_id:form.account_id.value,p_amount:amount,p_pin:form.pin.value,p_idempotency_key:crypto.randomUUID(),p_passkey_challenge_id:null});
        if(!result?.success) throw new Error(result?.code==="INVALID_PIN"?t("PIN si sahihi.","Incorrect PIN."):result?.code==="PIN_LOCKED"?t("PIN imefungwa kwa muda. Jaribu tena baadaye.","PIN is temporarily locked. Try again later."):result?.message||t("Ombi halikukubaliwa.","Request was not accepted."));
        state.notice=t("Ombi limetumwa. Linasubiri idhini ya Admin.","Withdrawal request submitted. Awaiting Admin approval."); await load(); closeModal();
      } catch(e) { setBusy(form,false,t("Tuma ombi","Submit request")); formMessage(form,e.message); }
    });
    root.querySelector("[data-zw-pin-form]")?.addEventListener("submit",async event => {
      event.preventDefault(); const form=event.currentTarget; setBusy(form,true,t("Hifadhi PIN","Save PIN"));
      try {
        if(form.new_pin.value!==form.confirm_pin.value) throw new Error(t("PIN mpya hazifanani.","The new PINs do not match."));
        const result=await callRpc("wallet_set_pin",{p_new_pin:form.new_pin.value,p_current_pin:form.current_pin?.value||null});
        if(!result?.success) throw new Error(result?.code==="INVALID_CURRENT_PIN"?t("PIN ya sasa si sahihi.","Current PIN is incorrect."):result?.message||t("PIN haijahifadhiwa.","PIN was not saved."));
        state.notice=t("PIN ya Wallet imewekwa salama.","Wallet PIN saved securely."); await load(); closeModal();
      } catch(e) { setBusy(form,false,t("Hifadhi PIN","Save PIN")); formMessage(form,e.message); }
    });
  };

  const bind = () => {
    root.querySelector("[data-zw-refresh]")?.addEventListener("click",load);
    root.querySelector("[data-zw-toggle-balance]")?.addEventListener("click",() => { state.balanceVisible = !state.balanceVisible; render(); });
    root.querySelectorAll("[data-zw-close]").forEach(x => x.addEventListener("click",closeModal));
    root.querySelector("[data-zw-add]")?.addEventListener("click",openTopup);
    root.querySelector("[data-zw-withdraw]")?.addEventListener("click",openWithdraw);
    root.querySelector("[data-zw-transfer]")?.addEventListener("click",openTransfer);
    root.querySelector("[data-zw-accounts]")?.addEventListener("click",openAccounts);
    root.querySelector("[data-zw-pin]")?.addEventListener("click",openPin);
    root.querySelectorAll("[data-zw-filter]").forEach(x => x.addEventListener("click",() => { state.filter = x.dataset.zwFilter; render(); }));
    root.querySelector("[data-zw-statement]")?.addEventListener("click",() => {
      const rows = [["Date","Type","Amount","Currency","Reference","Description"], ...state.ledger.map(x => [x.created_at || "",typeLabel(x),x.amount,x.currency || "TZS",x.reference_id || "",x.reason || ""])];
      const csv = rows.map(row => row.map(v => '"' + String(v ?? "").replace(/"/g,'""') + '"').join(",")).join("\r\n");
      const url = URL.createObjectURL(new Blob(["\uFEFF" + csv],{type:"text/csv;charset=utf-8"}));
      const a = document.createElement("a"); a.href = url; a.download = "zune-wallet-statement.csv"; a.click(); URL.revokeObjectURL(url);
    });
    root.querySelector("[data-zw-topup-form]")?.addEventListener("submit",async event => {
      event.preventDefault(); const form = event.currentTarget; setBusy(form,true,t("Endelea","Continue"));
      try {
        const amount = Number(form.amount.value);
        if (!Number.isSafeInteger(amount) || amount < 1000) throw new Error(t("Weka kiasi sahihi cha angalau TSh 1,000.","Enter a valid amount of at least TZS 1,000."));
        const result = await callRpc("wallet_create_topup",{p_network_code:form.network.value,p_amount:amount});
        if (!result?.success) throw new Error(result?.message || t("Ombi la top-up halikukubaliwa.","Top-up request was not accepted."));
        form.innerHTML = "<div class='zw-modal-note'><b>" + t("Ombi limeundwa — halijalipwa bado","Request created — not paid yet") + "</b><span>" + t("Reference: ","Reference: ") + esc(result.reference_code) + "</span><span>" + t("Lipa kwa: ","Pay to: ") + esc(result.pay_to_number) + (result.pay_to_name ? " · " + esc(result.pay_to_name) : "") + "</span><span>" + esc(result.instructions || "") + "</span><span>" + t("Muda wa mwisho: ","Expires: ") + esc(dateLabel(result.expires_at)) + "</span><p>" + t("Wallet itaongezewa fedha baada ya provider kuthibitisha malipo.","Your wallet will be credited after provider confirmation.") + "</p></div>";
        state.notice = t("Maelekezo ya malipo yameandaliwa. Subiri uthibitisho wa provider.","Payment instructions created. Await provider confirmation.");
        await load();
      } catch(e) { setBusy(form,false,t("Endelea","Continue")); formMessage(form,e.message); }
    });
    root.querySelector("[data-zw-account-form]")?.addEventListener("submit",async event => {
      event.preventDefault(); const form = event.currentTarget; setBusy(form,true,t("Hifadhi akaunti","Save account"));
      try {
        const result = await callRpc("wallet_add_payout_account",{p_method:form.elements.namedItem('method').value,p_account_holder_name:form.holder.value.trim(),p_account_reference:form.reference.value.trim(),p_bank_name:form.bank_name?.value.trim() || null,p_bank_branch:form.bank_branch?.value.trim() || null});
        if (!result?.success) throw new Error(result?.message || t("Akaunti haijahifadhiwa.","Account was not saved."));
        state.notice = t("Akaunti imehifadhiwa na inasubiri uthibitisho wa Admin.","Account saved and awaiting Admin verification.");
        await load(); openAccounts();
      } catch(e) { setBusy(form,false,t("Hifadhi akaunti","Save account")); formMessage(form,e.message); }
    });
    root.querySelector("[data-zw-withdraw-form]")?.addEventListener("submit",async event => {
      event.preventDefault(); const form = event.currentTarget; setBusy(form,true,t("Tuma ombi","Submit request"));
      try {
        const amount = Number(form.amount.value);
        if (!Number.isSafeInteger(amount) || amount < 1000) throw new Error(t("Weka kiasi sahihi cha angalau TSh 1,000.","Enter a valid amount of at least TZS 1,000."));
        const result = await callRpc("wallet_create_withdrawal",{p_account_id:form.account_id.value,p_amount:amount,p_pin:form.pin.value,p_idempotency_key:crypto.randomUUID(),p_passkey_challenge_id:null});
        if (!result?.success) throw new Error(result?.code === "INVALID_PIN" ? t("PIN si sahihi.","Incorrect PIN.") : result?.code === "PIN_LOCKED" ? t("PIN imefungwa kwa muda. Jaribu tena baadaye.","PIN is temporarily locked. Try again later.") : result?.message || t("Ombi halikukubaliwa.","Request was not accepted."));
        state.notice = t("Ombi limetumwa. Linasubiri idhini ya Admin.","Withdrawal request submitted. Awaiting Admin approval.");
        await load(); closeModal();
      } catch(e) { setBusy(form,false,t("Tuma ombi","Submit request")); formMessage(form,e.message); }
    });
    root.querySelector("[data-zw-pin-form]")?.addEventListener("submit",async event => {
      event.preventDefault(); const form = event.currentTarget; setBusy(form,true,t("Hifadhi PIN","Save PIN"));
      try {
        if (form.new_pin.value !== form.confirm_pin.value) throw new Error(t("PIN mpya hazifanani.","The new PINs do not match."));
        const result = await callRpc("wallet_set_pin",{p_new_pin:form.new_pin.value,p_current_pin:form.current_pin?.value || null});
        if (!result?.success) throw new Error(result?.code === "INVALID_CURRENT_PIN" ? t("PIN ya sasa si sahihi.","Current PIN is incorrect.") : result?.message || t("PIN haijahifadhiwa.","PIN was not saved."));
        state.notice = t("PIN ya Wallet imewekwa salama.","Wallet PIN saved securely.");
        await load(); closeModal();
      } catch(e) { setBusy(form,false,t("Hifadhi PIN","Save PIN")); formMessage(form,e.message); }
    });
  };

  const load = async () => {
    state.loading = true; state.error = ""; render();
    try {
      const queries = await Promise.all([
        supabase.from("wallets").select("balance,updated_at").eq("user_id",user.id).maybeSingle(),
        supabase.from("wallet_ledger").select("amount,currency,entry_type,reference_type,reference_id,reason,created_at").eq("user_id",user.id).order("created_at",{ascending:false}).limit(200),
        supabase.from("withdrawal_requests").select("id,amount,currency,payout_method,status,created_at,updated_at").eq("user_id",user.id).order("created_at",{ascending:false}).limit(50),
        callRpc("wallet_get_settings"),
        callRpc("wallet_list_payout_accounts"),
        callRpc("wallet_list_topup_methods"),
        callRpc("wallet_list_refund_requests")
      ]);
      for (const q of queries.slice(0,3)) if (q.error) throw q.error;
      state.balance = Number(queries[0].data?.balance || 0);
      state.updatedAt = queries[0].data?.updated_at || null;
      state.ledger = queries[1].data || [];
      state.withdrawals = queries[2].data || [];
      state.settings = queries[3] || {};
      state.accounts = queries[4] || [];
      state.topupMethods = queries[5] || [];
      state.refunds = queries[6] || [];
    } catch(e) {
      state.error = rpcError(e);
    } finally {
      state.loading = false; render();
    }
  };
  await load();
}
