import { supabase } from "./supabase.js";
import { loadAccountPreferences, saveAccountPreferenceSection } from "./account-preferences.js?v=account-preferences-v1-20261129";
const $=(s,r=document)=>r.querySelector(s), $$=(s,r=document)=>[...r.querySelectorAll(s)];
let user=null,profile={},securityData=null,privacyPreferences={};
const toast=(s)=>{const el=$("#zps-toast");el.textContent=s;el.classList.add("show");clearTimeout(toast.timer);toast.timer=setTimeout(()=>el.classList.remove("show"),2600)};
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
function tab(name){$$(".zps-tabs button").forEach(b=>b.classList.toggle("active",b.dataset.tab===name));$$(".zps-view").forEach(v=>v.classList.toggle("active",v.id==="view-"+name));}
$(".zps-tabs button").forEach(b=>b.addEventListener("click",()=>{tab(b.dataset.tab);history.replaceState(null,"",location.pathname+"#"+b.dataset.tab)}));
function modal(html){$("#zps-modal-content").innerHTML=html;$("#zps-modal").classList.add("open");$("#zps-modal").setAttribute("aria-hidden","false")}
function closeModal(){$("#zps-modal").classList.remove("open");$("#zps-modal").setAttribute("aria-hidden","true")}
$("#zps-close").onclick=closeModal;$("#zps-modal").addEventListener("click",e=>{if(e.target.id==="zps-modal")closeModal()});
function inline(html){const p=$("#security-panel");p.innerHTML=html;p.hidden=false;p.scrollIntoView({behavior:"smooth",block:"nearest"})}
async function loadSecurity(){const [{data:factorData,error:factorError},{data:activity,error:activityError}]=await Promise.all([supabase.auth.mfa.listFactors(),supabase.rpc("zune_get_my_security_activity")]);if(factorError)throw factorError;if(activityError)throw activityError;const factors=(factorData?.totp||[]).filter(x=>x.status==="verified");const sessions=Array.isArray(activity?.sessions)?activity.sessions:[];const events=Array.isArray(activity?.events)?activity.events:[];securityData={factors,sessions,events};$("#mfa-summary").textContent=factors.length?"Factor found":"Enrollment paused";$("#mfa-detail").textContent=factors.length?"Kuna Authenticator factor iliyopo; ukurasa huu hausajili factor mpya.":"Usajili mpya wa 2FA umesitishwa kwa sera ya ZUNE.";$("#session-summary").textContent=String(sessions.length);return securityData}
async function showMfa(){
 const p=$("#security-panel");
 inline('<h3>2FA enrollment policy</h3><p>Usajili mpya wa Two-factor authentication umesitishwa kwa sasa kulingana na sera ya ZUNE.</p><div id="zps-mfa-list">Inakagua Authenticator factors zilizopo...</div><p class="zps-note">Kama akaunti yako ina Authenticator factor ya zamani, bado inaonekana hapa. Mabadiliko ya factors zilizopo na sera ya uthibitishaji ya Supabase Auth hayafanywi na ukurasa huu; yanahitaji ukaguzi salama wa mipangilio ya Auth.</p>');
 try{
  const d=await loadSecurity();
  $("#zps-mfa-list",p).innerHTML=d.factors.length
   ? '<p><b>'+d.factors.length+'</b> verified Authenticator factor(s) found.</p>'+d.factors.map((f,i)=>'<div class="zps-history-row"><b>'+esc(f.friendly_name||("Authenticator "+(i+1)))+'</b><small>Verified · Existing factor</small></div>').join("")
   : '<p>Hakuna verified Authenticator factor iliyopatikana kwenye akaunti hii.</p>';
 }catch(e){$("#zps-mfa-list",p).textContent="Imeshindikana kukagua factors: "+(e.message||"Jaribu tena.");}
}
async function showSessions(){const p=$("#security-panel");inline('<h3>Devices & active sessions</h3><div id="zps-session-list">Inapakia...</div><button id="zps-revoke">Sign out other sessions</button>');try{const d=await loadSecurity();$("#zps-session-list",p).innerHTML=d.sessions.length?d.sessions.map(s=>'<div class="zps-history-row"><b>'+esc(s.user_agent||"Unknown device")+'</b><small>'+esc(new Date(s.updated_at||s.created_at).toLocaleString())+' · '+esc(s.aal||"AAL1")+'</small></div>').join(""):"<p>Hakuna sessions zilizoripotiwa.</p>";$("#zps-revoke",p).disabled=d.sessions.length<2;$("#zps-revoke",p).onclick=async()=>{if(!confirm("Toka kwenye vifaa vingine vyote? Kifaa hiki kitaendelea kuingia."))return;const {error}=await supabase.auth.signOut({scope:"others"});if(error){toast(error.message);return}toast("Sessions nyingine zimefungwa.");await showSessions()}}catch(e){$("#zps-session-list",p).textContent=e.message}}
async function showActivity(){const p=$("#security-panel");inline('<h3>Sign-in activity</h3><div id="zps-event-list">Inapakia...</div>');try{const d=await loadSecurity();$("#zps-event-list",p).innerHTML=d.events.length?d.events.map(e=>'<div class="zps-history-row"><b>'+esc(e.action||"Security event")+'</b><small>'+esc(new Date(e.created_at).toLocaleString())+' · '+esc(e.provider||"")+'</small></div>').join(""):"<p>Hakuna matukio yaliyorekodiwa.</p>"}catch(e){$("#zps-event-list",p).textContent=e.message}}
function showPassword(){modal('<h3>Change password</h3><p>Tumia nenosiri refu na la kipekee ambalo hutumii kwenye tovuti nyingine.</p><label>New password<input id="zps-new-pass" type="password" minlength="10" autocomplete="new-password"></label><label>Confirm password<input id="zps-confirm-pass" type="password" minlength="10" autocomplete="new-password"></label><button id="zps-save-pass">Update password</button>');$("#zps-save-pass").onclick=async()=>{const a=$("#zps-new-pass").value,b=$("#zps-confirm-pass").value;if(a.length<10||a!==b){toast("Hakikisha password zinafanana na zina angalau herufi 10.");return}const {error}=await supabase.auth.updateUser({password:a});if(error){toast(error.message);return}closeModal();toast("Password imebadilishwa.")}}
async function exportData(){try{const [p,o,orders]=await Promise.all([supabase.from("profiles").select("*").eq("id",user.id).maybeSingle(),supabase.from("seller_applications").select("*").eq("user_id",user.id),supabase.from("orders").select("id,created_at,status,total_amount").eq("buyer_id",user.id).limit(500)]);for(const x of [p,o,orders])if(x.error)throw x.error;const payload={exported_at:new Date().toISOString(),account:{id:user.id,email:user.email,created_at:user.created_at},profile:p.data,seller_applications:o.data,orders:orders.data,note:"This export includes only records accessible through the current account policies; it may not include every ZUNE data category."};const blob=new Blob([JSON.stringify(payload,null,2)],{type:"application/json"});const url=URL.createObjectURL(blob);const a=document.createElement("a");a.href=url;a.download="zune-account-data.json";a.click();URL.revokeObjectURL(url);toast("Data export imetayarishwa.")}catch(e){toast("Data export haikufaulu: "+e.message)}}

async function showDelete(){
 const p=$("#security-panel");
 tab("account");
 if(String(profile.role||"").toLowerCase()==="admin" || ["admin","super_admin"].includes(String(user?.app_metadata?.role||"").toLowerCase())){
  inline('<h3>Admin account protected</h3><p>Akaunti za Admin na Super Admin haziwezi kuombewa kufutwa kupitia Marketplace.</p>');
  return;
 }
 inline('<h3>Permanent Delete — AUTO</h3><p>Baada ya siku 30, ZUNE itakagua oda, madeni, Wallet, refunds, disputes na payouts kila baada ya dakika 15. Ombi linalostahili litaendelea moja kwa moja bila idhini ya mwisho ya Admin.</p><div id="zps-delete-state">Inakagua maombi yaliyopo...</div><label>Sababu (hiari)<input id="zps-delete-reason" maxlength="1000" placeholder="Sababu ya ombi"></label><label>Andika DELETE kuthibitisha<input id="zps-delete-confirm" autocomplete="off" spellcheck="false"></label><button id="zps-delete-submit">Omba Permanent Delete</button><div class="zps-warning"><b>Muhimu kuhusu taarifa zako</b><p>Baada ya ukaguzi kupita, taarifa binafsi za akaunti zitafutwa au kufanywa anonymous na utambulisho wa kuingia utazimwa. Rekodi za oda, malipo, miamala, seller allocations, driver payouts na audit zitabaki pale zinapohitajika kwa uhasibu, migogoro au sheria. Hii inalinda historia ya fedha badala ya kuifuta.</p></div><p class="zps-note">Una siku 30 za kughairi. Ombi likizuiwa na deni au shughuli inayoendelea, mfumo utaliweka On Hold na kulikagua tena moja kwa moja.</p>');
 const state=$("#zps-delete-state",p), submit=$("#zps-delete-submit",p);
 let current=null;
 const statusLabels={pending:"Inasubiri kipindi cha siku 30",blocked:"On Hold — kuna wajibu unaosubiri",processing:"Inatekelezwa",completed:"Imekamilika",cancelled:"Limeghairiwa",failed:"Limeshindwa"};
 const blockerLabels={admin_protected:"Akaunti ya Admin inalindwa",account_identity_missing:"Taarifa za akaunti hazijakamilika",open_buyer_orders:"Kuna oda za ununuzi ambazo hazijakamilika",open_seller_orders:"Kuna oda za duka ambazo hazijakamilika",pending_payments:"Kuna malipo yanayosubiri",open_disputes:"Kuna mgogoro wa malipo unaoendelea",wallet_balance:"Kuna salio la Wallet",pending_refunds:"Kuna refund inayosubiri",pending_withdrawals:"Kuna withdrawal inayosubiri",pending_seller_payouts:"Kuna malipo ya muuzaji yanayosubiri",unsettled_seller_allocations:"Kuna mgao wa mapato ya muuzaji ambao haujalipwa",pending_driver_payouts:"Kuna malipo ya dereva yanayosubiri",open_return_requests:"Kuna ombi la return linaloendelea",active_storefront:"Duka bado linafanya kazi",active_seller_products:"Kuna bidhaa za duka ambazo hazijaondolewa au kuwekewa archive",driver_offboarding_review:"Akaunti ya dereva inahitaji kufungwa salama na nyaraka zake kukaguliwa"};
 async function refresh(){
  const {data,error}=await supabase.from("account_deletion_requests").select("id,deletion_type,status,requested_at,scheduled_for,blocker_details,completed_at").eq("user_id",user.id).eq("deletion_type","permanent").in("status",["pending","blocked","processing","completed"]).order("requested_at",{ascending:false}).limit(1);
  if(error)throw error;
  current=data?.[0]||null;
  if(!current){state.textContent="Hakuna ombi la Permanent Delete linalosubiri.";submit.disabled=false;return}
  const blockers=Array.isArray(current.blocker_details)?current.blocker_details.map(x=>blockerLabels[x.code]||x.code):[];
  state.innerHTML='<p><b>Status:</b> '+esc(statusLabels[current.status]||current.status)+'</p><p><b>Ombi:</b> '+esc(new Date(current.requested_at).toLocaleString())+'</p><p><b>Tarehe ya kuanza ukaguzi wa mwisho:</b> '+esc(new Date(current.scheduled_for).toLocaleString())+'</p>'+(blockers.length?'<ul>'+blockers.map(x=>'<li>'+esc(x)+'</li>').join("")+'</ul>':'')+(current.status==="completed"?'<p>Utambulisho wa kuingia umezimwa na taarifa binafsi zimefutwa au kufanywa anonymous. Rekodi za kifedha zinazotakiwa zimehifadhiwa.</p>':'');
  submit.disabled=!!current && ["pending","blocked","processing"].includes(current.status);
  const canCancel=["pending","blocked"].includes(current.status);
  const old=$("#zps-delete-cancel",p);if(old)old.remove();
  if(canCancel){
   const cancel=document.createElement("button");cancel.id="zps-delete-cancel";cancel.textContent="Ghairi ombi";cancel.className="zps-action";state.append(cancel);
   cancel.onclick=async()=>{cancel.disabled=true;try{const {error}=await supabase.rpc("zune_cancel_my_account_deletion",{p_request_id:current.id});if(error)throw error;toast("Ombi limeghairiwa.");await refresh()}catch(e){cancel.disabled=false;toast("Imeshindikana kughairi: "+e.message)}};
  }
 }
 try{await refresh()}catch(e){state.textContent="Imeshindikana kusoma ombi: "+e.message;submit.disabled=true;return}
 submit.onclick=async()=>{
  if($("#zps-delete-confirm",p).value.trim()!=="DELETE"){toast("Andika DELETE ili kuthibitisha.");return}
  submit.disabled=true;submit.textContent="Inatuma ombi...";
  try{
   const now=new Date(),scheduled=new Date(now.getTime()+30*24*60*60*1000);
   const {error}=await supabase.from("account_deletion_requests").insert({user_id:user.id,deletion_type:"permanent",reason:$("#zps-delete-reason",p).value.trim()||null,status:"pending",requested_at:now.toISOString(),scheduled_for:scheduled.toISOString(),blocker_details:[]});
   if(error)throw error;
   toast("Ombi la Permanent Delete limewasilishwa.");
   $("#zps-delete-confirm",p).value="";
   await refresh();
  }catch(e){toast("Ombi halikufaulu: "+e.message);submit.disabled=false;submit.textContent="Omba Permanent Delete"}
 };
}
async function showDeactivation(){
 const p=$("#security-panel");
 tab("account");
 if(String(profile.role||"").toLowerCase()==="admin"){
  inline('<h3>Admin account protected</h3><p>Akaunti ya Admin inalindwa na haiwezi kusimamishwa kupitia Marketplace.</p>');
  return;
 }
 if(profile.removed_at || profile.account_status==="removed"){
  inline('<h3>Account unavailable</h3><p>Akaunti hii imeondolewa. Temporary reactivation haiwezi kutumika kurejesha akaunti iliyoondolewa.</p>');
  return;
 }
 const suspended=profile.account_status==="suspended" && profile.removal_type==="temporary";
 const copy=suspended
  ?"Akaunti yako imesimamishwa kwa muda. Itabaki hivyo hadi wewe mwenyewe uichague kuirejesha."
  :"Akaunti yako itasimamishwa hadi utakapoamua mwenyewe kuirejesha. Hakuna tarehe ya kujiwasha yenyewe.";
 inline('<h3>'+(suspended?'Reactivate account':'Temporarily deactivate')+'</h3><p>'+copy+'</p>'+
  '<ul class="zps-lifecycle-points"><li>Wasifu na akaunti havitaonekana kama akaunti hai.</li><li>Hutaweza kutumia Marketplace, Seller au Delivery mpaka urejeshe akaunti.</li><li>Oda, wallet, malipo na rekodi za kifedha hazitafutwa.</li><li>Hakuna 2FA inayohitajika kwa hatua hii.</li></ul>'+
  '<label>Andika '+(suspended?'REACTIVATE':'DEACTIVATE')+' kuthibitisha<input id="zps-life-confirm" autocomplete="off" spellcheck="false"></label>'+
  '<button id="zps-life-submit">'+(suspended?'Reactivate my account':'Confirm temporary deactivation')+'</button>'+
  '<p class="zps-note">'+(suspended?'Ukiendelea, akaunti yako itawashwa tena.':'Akaunti haitarejeshwa yenyewe. Utahitaji kuingia tena kwa email na password kisha kuchagua Reactivate my account.')+'</p>');
 $("#zps-life-submit",p).onclick=async()=>{
  const word=suspended?"REACTIVATE":"DEACTIVATE";
  if($("#zps-life-confirm",p).value.trim()!==word){toast("Andika "+word+" ili kuthibitisha.");return}
  const button=$("#zps-life-submit",p);
  button.disabled=true;
  button.textContent=suspended?"Inarejesha...":"Inasimamisha akaunti...";
  try{
   const {data,error}=await supabase.rpc("zune_set_my_account_lifecycle",{p_action:suspended?"reactivate":"deactivate"});
   if(error)throw error;
   if(data?.ok===false)throw new Error(data.message||"Ombi limekataliwa.");
   if(!suspended){
    const globalSignOut=await supabase.auth.signOut({scope:"global"});
    if(globalSignOut.error)await supabase.auth.signOut({scope:"local"});
    profile={...profile,account_status:"suspended",removal_type:"temporary",removed_at:null};
    inline('<h3>Akaunti imesimamishwa kwa muda</h3><p>Akaunti yako imezimwa. Itabaki hivyo mpaka utakapoingia tena kwa email na password na kuchagua <b>Reactivate my account</b>.</p><p>Oda, wallet na rekodi zako hazijafutwa.</p><a class="zps-action" href="./index.html">Rudi ZUNE Login ↗</a>');
    $("#account-status").textContent="Temporarily deactivated";
    toast("Akaunti imesimamishwa kwa muda.");
    return;
   }
   const result=await supabase.from("profiles").select("full_name,role,account_status,removed_at,removal_type").eq("id",user.id).maybeSingle();
   if(result.error)throw result.error;
   profile=result.data||profile;
   $("#account-status").textContent="Active";
   toast("Akaunti imewashwa tena.");
   await showDeactivation();
  }catch(e){
   toast("Imeshindikana: "+(e.message||"Jaribu tena."));
   button.disabled=false;
   button.textContent=suspended?"Reactivate my account":"Confirm temporary deactivation";
  }
 };
}

$$("[data-action]").forEach(b=>b.addEventListener("click",()=>({password:showPassword,mfa:showMfa,sessions:showSessions,activity:showActivity,export:exportData,"data-info":()=>modal("<h3>Data permissions</h3><p>ZUNE hutumia taarifa za akaunti kwa uendeshaji wa huduma, usalama, oda na msaada. Mapendeleo ya faragha yanahifadhiwa kwenye akaunti yako. Kwa ombi maalum la data au ruhusa, wasiliana na Support.</p>"),delete:showDelete,deactivate:showDeactivation}[b.dataset.action]||(()=>{}))()));
async function bindPrivacyPreferences(){
 const saved=await loadAccountPreferences(supabase,user.id);
 let section=saved.privacy&&typeof saved.privacy==="object"?saved.privacy:null;
 if(!section){
  const legacyRaw=localStorage.getItem("zune_privacy_preferences:"+user.id);
  if(legacyRaw){
   try{
    const legacy=JSON.parse(legacyRaw);
    if(legacy&&typeof legacy==="object"&&!Array.isArray(legacy)){
     section=legacy;
     await saveAccountPreferenceSection(supabase,user.id,"privacy",legacy);
    }
   }catch(migrationError){console.warn("ZUNE legacy privacy preferences migration:",migrationError)}
  }
 }
 privacyPreferences=section||{};
 const visibilitySelect=$("#zps-profile-visibility");
 const legacyVisibility=privacyPreferences.profile_visibility || (privacyPreferences.profile_public===false?"private":privacyPreferences.profile_public===true?"everyone":"registered");
 if(visibilitySelect){
  visibilitySelect.value=["everyone","registered","private"].includes(legacyVisibility)?legacyVisibility:"registered";
  visibilitySelect.addEventListener("change",async()=>{
   const previous=privacyPreferences.profile_visibility||legacyVisibility;
   visibilitySelect.disabled=true;
   try{
    await saveAccountPreferenceSection(supabase,user.id,"privacy",{profile_visibility:visibilitySelect.value,profile_public:visibilitySelect.value==="everyone"});
    privacyPreferences.profile_visibility=visibilitySelect.value;
    privacyPreferences.profile_public=visibilitySelect.value==="everyone";
    toast("Profile visibility imehifadhiwa.");
   }catch(error){visibilitySelect.value=previous;toast("Imeshindikana kuhifadhi: "+(error.message||"Jaribu tena."))}
   finally{visibilitySelect.disabled=false}
  });
 }
 $(".zps-tabs button").forEach(()=>{});
 $("[data-pref]") && $("[data-pref]").forEach(input=>{
  const key=input.dataset.pref;
  input.checked=privacyPreferences[key]!==false;
  input.addEventListener("change",async()=>{
   const previous=!input.checked;
   input.disabled=true;
   try{
    await saveAccountPreferenceSection(supabase,user.id,"privacy",{[key]:input.checked});
    privacyPreferences[key]=input.checked;
    toast("Mapendeleo yamehifadhiwa kwenye akaunti yako.");
   }catch(error){
    input.checked=previous;
    toast("Imeshindikana kuhifadhi: "+(error.message||"Jaribu tena."));
   }finally{input.disabled=false}
  });
 });
}
async function readAccountProfile(){
 const result=await supabase.from("profiles")
  .select("full_name,role,account_status,removed_at,removal_type")
  .eq("id",user.id).maybeSingle();
 if(result.error)throw result.error;
 return result.data;
}
async function init(){
 try{
  let auth=await supabase.auth.getUser();
  if(auth.error)throw auth.error;
  if(!auth.data.user){location.replace("./");return}
  user=auth.data.user;
  let profileError=null;
  try{profile=await readAccountProfile()}catch(error){profileError=error}
  // The profile policy validates the JWT session against auth.sessions. Refresh
  // once before reporting failure so a rotated/expired access token can recover.
  if(profileError || !profile){
   const refreshed=await supabase.auth.refreshSession();
   if(!refreshed.error && refreshed.data?.user){
    user=refreshed.data.user;
    const verified=await supabase.auth.getUser();
    if(verified.error)throw verified.error;
    if(!verified.data.user){location.replace("./");return}
    user=verified.data.user;
    profileError=null;
    try{profile=await readAccountProfile()}catch(error){profileError=error}
   }else if(refreshed.error){
    const sessionError=new Error("Session ya ZUNE imeisha au haiwezi kuthibitishwa. Ingia tena kwa email na password.");
    sessionError.cause=refreshed.error;
    throw sessionError;
   }
  }
  if(profileError)throw profileError;
  if(!profile)throw new Error("Wasifu haujasomeka kwa session hii. Toka kwenye akaunti kisha ingia tena.");
  // Account status depends only on the authenticated profile query.
  $("#account-status").textContent=profile.removed_at?"Restricted":(profile.account_status||"Active");
  $("#email-summary").textContent=user.email_confirmed_at?"Verified":"Pending";
 }catch(e){
  const message=e.message||"Imeshindikana kuthibitisha akaunti.";
  $("#account-status").textContent=/session|token|jwt/i.test(message)?"Sign in required":"Unable to verify";
  toast("Account status: "+message);
  return;
 }
 // Other panels must fail independently; they must never overwrite a valid account status.
 try{await bindPrivacyPreferences()}catch(e){console.warn("ZUNE privacy preferences:",e);toast("Privacy preferences hazijapakia: "+(e.message||"Jaribu tena."))}
 try{await loadSecurity()}catch(e){
  $("#mfa-summary").textContent="Unavailable";
  $("#mfa-detail").textContent="Taarifa za usalama hazijapatikana kwa sasa.";
  $("#session-summary").textContent="—";
  console.warn("ZUNE security activity:",e);
 }
 const requestedTab=location.hash.replace("#","");
 if(["security","privacy","data","account"].includes(requestedTab))tab(requestedTab);
}
init();