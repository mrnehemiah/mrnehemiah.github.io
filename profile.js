import { supabase } from "./supabase.js?v=profile-control-20261212";
const root=document.getElementById("profile-root");
const $=(s,scope=document)=>scope.querySelector(s);
const esc=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const path=location.pathname.toLowerCase();
const mode=path.endsWith("profile-field-edit.html")?"field":path.endsWith("profile-edit.html")?"list":"info";
const field=new URLSearchParams(location.search).get("field")||"";
let user=null,profile={},status={},avatarUrl="",pendingOtp=false,saving=false,pendingCurrentEmail="",oldEmailOtpVerified=false;
const fields={
 full_name:{sw:"Jina Kamili",kind:"approval",value:()=>profile.full_name||"",hint:"Mabadiliko ya jina yanahitaji sababu na idhini ya Admin."},
 date_of_birth:{sw:"Tarehe ya Kuzaliwa",kind:"approval",value:()=>profile.date_of_birth||"",hint:"Mabadiliko ya tarehe ya kuzaliwa yanahitaji mapitio ya Admin."},
 gender:{sw:"Jinsia",kind:"approval",value:()=>profile.gender||"",hint:"Mabadiliko ya jinsia yanahitaji mapitio ya Admin."},
 email:{sw:"Barua Pepe",kind:"otp",value:()=>user.email||"",hint:"OTP itatumwa kuthibitisha barua pepe mpya."},
 phone_number:{sw:"Namba ya Simu",kind:"otp",value:()=>profile.phone_number||"",hint:"OTP ya SMS itatumwa kuthibitisha namba mpya."},
 avatar_path:{sw:"Picha ya Wasifu",kind:"photo",value:()=>profile.avatar_path||"",hint:"Picha mpya itatumika baada ya kuhifadhi."}
};
const labels={male:"Mwanaume",female:"Mwanamke",other:"Nyingine",prefer_not_to_say:"Sitaki kusema"};
const today=()=>{const d=new Date();return new Date(d.getTime()-d.getTimezoneOffset()*60000).toISOString().slice(0,10)};
const lockFor=k=>status[k]?.locked_until&&new Date(status[k].locked_until)>new Date()?new Date(status[k].locked_until):null;
const pendingFor=k=>status[k]?.pending===true;
const dateLabel=d=>new Date(d).toLocaleDateString("sw-TZ",{day:"numeric",month:"long",year:"numeric"});
function avatar(name){return avatarUrl?'<img class="personal-avatar" src="'+esc(avatarUrl)+'" alt="Profile photo">':'<div class="personal-avatar personal-avatar-fallback">'+esc((name||"ZUNE").trim().split(/\s+/).slice(0,2).map(x=>x[0]||"").join("").toUpperCase())+'</div>';}
function topbar(title,back){return '<header class="personal-topbar"><a href="'+back+'" class="personal-back" aria-label="Rudi">‹</a><div class="personal-topcopy"><div class="personal-brand">ⓏⓊⓃⒺ</div><h1>'+title+'</h1></div><a class="personal-toplink" href="./account.html">Akaunti</a></header>';}
function showMessage(message,error=false){const el=$("#personal-message");if(el){el.textContent=message;el.className="form-message "+(error?"error-message":"success-message");}}
function badgeFor(k){return pendingFor(k)?'<span class="profile-state pending">Inasubiri Admin</span>':lockFor(k)?'<span class="profile-state locked">Imefungwa · '+status[k].days_remaining+' siku</span>':'<span class="profile-state ready">Inaweza kuhaririwa</span>';}
function renderInfo(){
 const name=profile.full_name||user.email?.split("@")[0]||"Mtumiaji wa ZUNE";
 const details=[["full_name","Jina Kamili",profile.full_name],["email","Barua Pepe",user.email],["phone_number","Namba ya Simu",profile.phone_number],["date_of_birth","Tarehe ya Kuzaliwa",profile.date_of_birth],["gender","Jinsia",labels[profile.gender]||profile.gender]];
 root.innerHTML= `
 <section class="personal-card">
  <div class="personal-card-heading"><div><span class="eyebrow">AKAUNTI YAKO</span><h2>Taarifa Binafsi</h2><p>Angalia taarifa zako na hali ya mabadiliko.</p></div>
   <div class="profile-menu-wrap"><button class="profile-more" id="profile-more" type="button" aria-label="Chaguo zaidi" aria-expanded="false">⋮</button><div class="profile-more-menu" id="profile-more-menu" hidden><button type="button" id="profile-edit-open">✎ &nbsp; Edit</button></div></div>
  </div>
  <div class="personal-identity"><div class="avatar-wrap">${avatar(name)}</div><div class="identity-copy"><h3>${esc(name)}</h3><p>ZUNE ID · ${esc(profile.zune_id||"—")}</p><div class="identity-badges"><span class="status-pill">${esc(profile.role==="vendor"?"MUUZAJI":profile.role==="admin"?"ADMIN":"MTEJA")}</span><span class="status-pill active-pill">${profile.is_verified?"Verified":"Account"}</span></div></div></div>
  <div class="details-heading">PERSONAL DETAILS</div>
  <div class="details-grid">${details.map(([k,label,value])=>'<div class="detail-item profile-detail"><span>'+label+'</span><strong>'+(value?esc(value):'<span class="muted">Haijawekwa</span>')+'</strong><div class="profile-detail-status">'+badgeFor(k)+'</div></div>').join("")}</div>
  <div class="profile-policy-note"><span>⏳</span><div><strong>Sera ya mabadiliko ya taarifa</strong><p>Kila taarifa inaweza kubadilishwa tena baada ya siku 60. Jina, tarehe ya kuzaliwa na jinsia vinahitaji idhini ya Admin.</p></div></div>
  <p class="form-message" id="personal-message" role="status" aria-live="polite"></p>
 </section><p class="page-footnote">ⓏⓊⓃⒺ MARKETPLACE · 2.0</p>`;
 $("#profile-more").addEventListener("click",()=>{const menu=$("#profile-more-menu");menu.hidden=!menu.hidden;$("#profile-more").setAttribute("aria-expanded",String(!menu.hidden));});
 $("#profile-edit-open").addEventListener("click",()=>location.assign("./profile-edit.html"));
}
function renderList(){
 const order=["full_name","email","phone_number","date_of_birth","gender","avatar_path"];
 root.innerHTML= `
 <section class="personal-card"><div class="personal-card-heading"><div><span class="eyebrow">PROFILE MANAGEMENT</span><h2>Chagua taarifa ya kuhariri</h2><p>Gusa taarifa unayotaka kubadilisha ili kufungua ukurasa wake.</p></div></div>
 <div class="profile-edit-list">${order.map(k=>{const f=fields[k],locked=lockFor(k);return '<a class="profile-edit-row '+(locked||pendingFor(k)?"is-locked":"")+'" href="./profile-field-edit.html?field='+k+'"><span class="profile-edit-icon">'+({full_name:"♙",email:"✉",phone_number:"☎",date_of_birth:"▦",gender:"◉",avatar_path:"▧"}[k])+'</span><span class="profile-edit-copy"><strong>'+f.sw+'</strong><small>'+esc(f.value()||"Haijawekwa")+'</small><span class="profile-edit-hint">'+(pendingFor(k)?"Ombi linasubiri Admin":locked?"Inafunguliwa "+dateLabel(locked):f.hint)+'</span></span><span class="profile-edit-trailing">'+(pendingFor(k)?"◷":locked?"🔒":"›")+'</span></a>';}).join("")}</div>
 <p class="profile-policy-note"><span>ⓘ</span><span>Muda wa siku 60 huhesabiwa baada ya mabadiliko kukamilika. Kila taarifa ina muda wake tofauti.</span></p></section>`;
}
function renderField(){
 const f=fields[field];
 if(!f){root.innerHTML=topbar("Edit Information","./profile-edit.html")+'<section class="personal-card"><p>Taarifa uliyochagua haipo.</p><a href="./profile-edit.html">Rudi kwenye orodha</a></section>';return;}
 const locked=lockFor(field),pending=pendingFor(field),current=f.value();
 let form="";
 if(f.kind==="approval"){
  const input=field==="full_name"?'<label class="field field-wide">Jina jipya<input name="new_value" maxlength="100" minlength="2" required value="'+esc(current)+'" autocomplete="name"></label>':field==="date_of_birth"?'<label class="field field-wide">Tarehe mpya<input name="new_value" type="date" required max="'+today()+'" value="'+esc(current)+'"></label>':'<label class="field field-wide">Chagua jinsia<select name="new_value" required><option value="">Chagua</option><option value="male" '+(current==="male"?"selected":"")+'>Mwanaume</option><option value="female" '+(current==="female"?"selected":"")+'>Mwanamke</option><option value="other" '+(current==="other"?"selected":"")+'>Nyingine</option><option value="prefer_not_to_say" '+(current==="prefer_not_to_say"?"selected":"")+'>Sitaki kusema</option></select></label>';
  form='<form id="field-form" class="personal-form"><div class="details-heading field-wide">TAARIFA MPYA</div>'+input+'<label class="field field-wide">Sababu ya mabadiliko<textarea name="reason" minlength="15" maxlength="1000" required placeholder="Eleza kwa nini unahitaji kubadilisha taarifa hii (angalau herufi 15)."></textarea><small>Admin atakagua sababu kabla ya kuidhinisha ombi.</small></label><div class="form-actions field-wide"><button class="save-button" type="submit" id="field-submit">Tuma Ombi kwa Admin</button><a class="cancel-button" href="./profile-edit.html">Ghairi</a></div></form>';
 }else if(f.kind==="otp"){
  const otpFields=field==="email"
   ? '<label class="field">OTP ya barua pepe ya sasa <small>(ikiwa imeombwa na ZUNE)</small><input name="otp_current" inputmode="numeric" autocomplete="one-time-code" maxlength="8" placeholder="OTP ya email ya sasa"></label><label class="field">OTP ya barua pepe mpya<input name="otp" inputmode="numeric" autocomplete="one-time-code" maxlength="8" placeholder="OTP ya email mpya" required></label>'
   : '<label class="field">OTP ya uthibitisho<input name="otp" inputmode="numeric" autocomplete="one-time-code" maxlength="8" placeholder="Ingiza OTP" required></label>';
  form='<form id="field-form" class="personal-form"><label class="field field-wide">'+f.sw+' mpya<input name="new_value" required '+(field==="email"?'type="email" autocomplete="email"':'type="tel" autocomplete="tel" placeholder="+255..."')+' value="'+esc(current)+'"></label><div class="field-wide otp-panel" id="otp-panel" hidden>'+otpFields+'</div><div class="form-actions field-wide"><button class="save-button" id="field-submit" type="submit">Tuma OTP</button><a class="cancel-button" href="./profile-edit.html">Ghairi</a></div></form>';
 }else{
  form='<form id="field-form" class="personal-form"><label class="field field-wide">Chagua picha mpya<input name="photo" type="file" accept="image/jpeg,image/png,image/webp" required><small>JPG, PNG au WebP · hadi 5MB. Mabadiliko yanafungwa kwa siku 60.</small></label><div class="form-actions field-wide"><button class="save-button" id="field-submit" type="submit">Hifadhi Picha</button><a class="cancel-button" href="./profile-edit.html">Ghairi</a></div></form>';
 }
 root.innerHTML=topbar(f.sw,"./profile-edit.html")+ `
 <section class="personal-card"><div class="personal-card-heading"><div><span class="eyebrow">EDIT INFORMATION</span><h2>${f.sw}</h2><p>${f.hint}</p></div></div>
 <div class="selected-field-current"><small>TAARIFA YA SASA</small><strong>${esc(current||"Haijawekwa")}</strong></div>
 ${locked?'<div class="profile-lock-alert">🔒 Taarifa hii imefungwa hadi <strong>'+dateLabel(locked)+'</strong>. Bado siku '+status[field].days_remaining+'.</div>':pending?'<div class="profile-pending-alert">◷ Ombi lako linasubiri mapitio ya Admin. Taarifa ya zamani itaendelea kuonekana hadi uamuzi ufanyike.</div>':form}
 <p class="form-message" id="personal-message" role="status" aria-live="polite"></p></section>`;
 if(!locked&&!pending)$("#field-form").addEventListener("submit",submitField);
}
async function submitField(event){
 event.preventDefault();if(saving)return;
 const form=event.currentTarget,data=new FormData(form),btn=$("#field-submit");saving=true;btn.disabled=true;btn.textContent="Inachakata...";
 try{
  if(fields[field].kind==="approval"){
   const {error}=await supabase.rpc("zune_submit_profile_change",{p_field:field,p_new_value:String(data.get("new_value")||""),p_reason:String(data.get("reason")||"")});if(error)throw error;
   location.replace("./profile.html?request=submitted");return;
  }
  if(fields[field].kind==="otp"){
   if(!pendingOtp){
    const value=String(data.get("new_value")||"").trim();const normalized=field==="email"?value.toLowerCase():value.replace(/[\s()-]/g,"").replace(/^0(?=\d{9}$)/,"+255").replace(/^255(?=\d{9}$)/,"+255");
    if(field==="phone_number"&&!/^\+[1-9]\d{7,14}$/.test(normalized))throw new Error("Tumia namba ya kimataifa, mfano +2557XXXXXXXX.");
    if(field==="email"&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalized))throw new Error("Weka barua pepe sahihi.");
    const payload=field==="email"?{email:normalized}:{phone:normalized};
    const {error}=await supabase.auth.updateUser(payload);if(error)throw error;
    pendingOtp=true;pendingCurrentEmail=user.email||"";oldEmailOtpVerified=false;$("#otp-panel").hidden=false;$("#field-form [name=new_value]").disabled=true;
    btn.disabled=false;btn.textContent="Thibitisha OTP";showMessage(field==="email"?"OTP imetumwa. Ingiza code ya email mpya; ikiwa umepokea code pia kwenye email yako ya sasa, ijaze kwenye sehemu yake.":"OTP imetumwa kwenye namba mpya. Angalia SMS zako.");return;
   }
   const token=String(data.get("otp")||"").trim();if(!token)throw new Error("Weka OTP uliyopokea.");
   const raw=$("#field-form [name=new_value]").value;const value=field==="email"?raw.trim().toLowerCase():raw.replace(/[\s()-]/g,"").replace(/^0(?=\d{9}$)/,"+255").replace(/^255(?=\d{9}$)/,"+255");
   if(field==="email"){
    const currentToken=String(data.get("otp_current")||"").trim();
    if(currentToken&&!oldEmailOtpVerified){
     const {error:oldError}=await supabase.auth.verifyOtp({email:pendingCurrentEmail,token:currentToken,type:"email_change"});
     if(oldError)throw oldError;oldEmailOtpVerified=true;
    }
    const {error:newError}=await supabase.auth.verifyOtp({email:value,token,type:"email_change"});if(newError)throw newError;
   }else{
    const {error:verifyError}=await supabase.auth.verifyOtp({phone:value,token,type:"phone_change"});if(verifyError)throw verifyError;
   }
   const {error:syncError}=await supabase.rpc("zune_sync_verified_contact_change",{p_field:field,p_value:value});if(syncError)throw syncError;
   location.replace("./profile.html?contact=verified");return;
  }
  const file=data.get("photo");if(!file||!file.size)throw new Error("Chagua picha kwanza.");
  if(!["image/jpeg","image/png","image/webp"].includes(file.type)||file.size>5*1024*1024)throw new Error("Chagua JPG, PNG au WebP isiyozidi 5MB.");
  const ext=file.type==="image/png"?"png":file.type==="image/webp"?"webp":"jpg",path=user.id+"/"+crypto.randomUUID()+"."+ext;
  const {error:uploadError}=await supabase.storage.from("zune-avatars").upload(path,file,{contentType:file.type,upsert:false,cacheControl:"3600"});if(uploadError)throw uploadError;
  const {error:syncError}=await supabase.rpc("zune_sync_profile_avatar",{p_avatar_path:path});if(syncError){await supabase.storage.from("zune-avatars").remove([path]);throw syncError;}
  if(profile.avatar_path)await supabase.storage.from("zune-avatars").remove([profile.avatar_path]);
  location.replace("./profile.html?avatar=updated");return;
 }catch(error){showMessage(error.message||"Imeshindikana kutekeleza ombi.",true);btn.disabled=false;btn.textContent=fields[field].kind==="approval"?"Tuma Ombi kwa Admin":fields[field].kind==="photo"?"Hifadhi Picha":pendingOtp?"Thibitisha OTP":"Tuma OTP";}
 finally{saving=false;}
}
async function init(){
 try{
  const {data:{user:current},error:authError}=await supabase.auth.getUser();if(authError)throw authError;if(!current){location.replace("./index.html");return;}user=current;
  const {data,error}=await supabase.from("profiles").select("id,zune_id,full_name,email,phone_number,avatar_path,role,is_verified,account_status,date_of_birth,gender").eq("id",user.id).single();if(error)throw error;profile=data||{};
  const {data:locks,error:lockError}=await supabase.rpc("zune_get_profile_change_status");if(lockError)throw lockError;status=locks||{};
  if(profile.avatar_path){const {data:blob}=await supabase.storage.from("zune-avatars").download(profile.avatar_path);if(blob)avatarUrl=URL.createObjectURL(blob);}
  document.documentElement.setAttribute("data-theme",localStorage.getItem("zune_theme")||"emerald");
  if(mode==="info")renderInfo();else if(mode==="list")renderList();else renderField();
  const params=new URLSearchParams(location.search);
  if(params.get("request")==="submitted")showMessage("Ombi limetumwa kwa Admin. Taarifa yako ya sasa itaendelea kuonekana wakati wa ukaguzi.");
  if(params.get("contact")==="verified")showMessage("Mawasiliano yamethibitishwa na kuhifadhiwa. Taarifa hiyo imefungwa kwa siku 60.");
  if(params.get("avatar")==="updated")showMessage("Picha imebadilishwa. Huwezi kubadilisha tena kwa siku 60.");
 }catch(error){console.error("ZUNE profile management:",error);root.innerHTML=(mode==="field"?topbar("Personal Information","./profile-edit.html"):"")+'<section class="personal-card"><div class="load-error">Imeshindikana kupakia taarifa. '+esc(error.message||"")+'</div></section>';}
}
init();
