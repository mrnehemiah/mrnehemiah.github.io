import { supabase } from "./supabase.js";
import { loadAccountPreferences, saveAccountPreferenceSection } from "./account-preferences.js?v=account-preferences-v1-20261129";

const root = document.getElementById("account-root");
const LANG_KEY = "zune_language";
const THEME_KEY = "zune_theme";
let lang = localStorage.getItem(LANG_KEY) === "en" ? "en" : "sw";
let user = null, profile = {}, avatarUrl = "", bannerUrl = "", posts = [], busy = false;
const t = (sw,en) => lang === "sw" ? sw : en;
const esc = value => String(value ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const initials = name => String(name || "ZUNE").trim().split(/\s+/).slice(0,2).map(x=>x[0]||"").join("").toUpperCase();
const icons = {
 home:'<path d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1z"/>',
 posts:'<rect x="4" y="4" width="16" height="16" rx="2"/><path d="M8 9h8M8 13h8M8 17h5"/>',
 about:'<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/>',
 activity:'<path d="M3 12h4l3-8 4 16 3-8h4"/>',
 friends:'<circle cx="9" cy="8" r="3"/><path d="M3 20a6 6 0 0 1 12 0M16 5a3 3 0 0 1 0 6M17 14a5 5 0 0 1 4 5"/>',
 more:'<circle cx="5" cy="12" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/>',
 like:'<path d="M7 10v10H4V10h3Zm0 10h9.4a2 2 0 0 0 1.9-1.4l2-6A2 2 0 0 0 18.4 10H14l.7-3.2A2.3 2.3 0 0 0 12.5 4L7 10v10Z"/>',
 comment:'<path d="M20 11.5a7.5 7.5 0 0 1-8 7.5 8.8 8.8 0 0 1-3.6-.8L4 20l1.2-3.5A7.2 7.2 0 0 1 4 12c0-4.1 3.6-7.5 8-7.5s8 3.1 8 7Z"/>',
 share:'<path d="m12 15 0-11m-4 4 4-4 4 4M5 13v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6"/>',
 photo:'<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="8.5" cy="9" r="1.5"/><path d="m21 15-5-5L5 20"/>',
 cart:'<path d="M3 4h2l2.2 11.2a2 2 0 0 0 2 1.6h8.6a2 2 0 0 0 2-1.6L21 8H6"/><circle cx="10" cy="20" r="1"/><circle cx="18" cy="20" r="1"/>',
 truck:'<path d="M3 6h11v11H3zM14 10h4l3 3v4h-7z"/><circle cx="7.5" cy="18" r="1.8"/><circle cx="17.5" cy="18" r="1.8"/>',
 wallet:'<rect x="3" y="5" width="18" height="15" rx="2"/><path d="M3 9h18M16 14h2"/>',
 heart:'<path d="M20.8 8.8c0 5.2-8.8 10-8.8 10s-8.8-4.8-8.8-10A4.8 4.8 0 0 1 12 6.1a4.8 4.8 0 0 1 8.8 2.7Z"/>',
 refresh:'<path d="M20 7v5h-5M4 17v-5h5M5.6 9A7 7 0 0 1 18 6l2 1M4 17l2-1a7 7 0 0 0 12.4-3"/>',
 message:'<path d="M20 11.5a7.5 7.5 0 0 1-8 7.5 8.8 8.8 0 0 1-3.6-.8L4 20l1.2-3.5A7.2 7.2 0 0 1 4 12c0-4.1 3.6-7.5 8-7.5s8 3.1 8 7Z"/>',
 star:'<path d="m12 3 2.8 5.7 6.2.9-4.5 4.4 1.1 6.2-5.6-3-5.6 3 1.1-6.2L3 9.6l6.2-.9L12 3Z"/>',
 qr:'<rect x="4" y="4" width="6" height="6" rx="1"/><rect x="14" y="4" width="6" height="6" rx="1"/><rect x="4" y="14" width="6" height="6" rx="1"/><path d="M14 14h2v2h-2zM18 14h2v6h-6v-2"/>',
 bell:'<path d="M18 9a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4"/>',
 settings:'<circle cx="12" cy="12" r="3"/><path d="m19 13 2 1-2 4-2-1a7 7 0 0 1-2 1l-.5 2h-5L9 18a7 7 0 0 1-2-1l-2 1-2-4 2-1a7 7 0 0 1 0-2l-2-1 2-4 2 1a7 7 0 0 1 2-1l.5-2h5L15 6a7 7 0 0 1 2 1l2-1 2 4-2 1a7 7 0 0 1 0 2Z"/>'
};
const ico = key => '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+(icons[key]||icons.about)+'</svg>';
function verified(){return profile.is_verified===true?'<span class="fb-verified" title="Account verified" aria-label="Account verified">✓</span>':'';}
async function uploadBanner(event){
 const file=event.currentTarget.files?.[0];if(!file)return;
 if(!["image/jpeg","image/png","image/webp"].includes(file.type)||file.size>5*1024*1024){notify(t("Chagua JPG, PNG au WebP isiyozidi 5MB.","Choose JPG, PNG or WebP up to 5MB."));event.currentTarget.value="";return;}
 const path=user.id+"/banner-"+Date.now()+"."+file.type.split("/")[1].replace("jpeg","jpg");
 const input=event.currentTarget;input.disabled=true;
 try{const {error:uploadError}=await supabase.storage.from("zune-profile-banners").upload(path,file,{contentType:file.type,upsert:true,cacheControl:"3600"});if(uploadError)throw uploadError;
 const {error:updateError}=await supabase.from("profiles").update({banner_path:path}).eq("id",user.id);if(updateError)throw updateError;
 if(profile.banner_path)await supabase.storage.from("zune-profile-banners").remove([profile.banner_path]);profile.banner_path=path;const {data,error}=await supabase.storage.from("zune-profile-banners").download(path);if(error)throw error;if(bannerUrl.startsWith("blob:"))URL.revokeObjectURL(bannerUrl);bannerUrl=URL.createObjectURL(data);const cover=root.querySelector(".fb-cover");if(cover)cover.style.backgroundImage="linear-gradient(180deg,#001b13a8,#001b1366),url("+JSON.stringify(bannerUrl)+")";notify(t("Banner imebadilishwa.","Banner updated."));
 }catch(error){notify(error.message||t("Imeshindikana kubadilisha banner.","Could not update banner."));}finally{input.disabled=false;input.value="";}
}
function avatarMarkup(){return avatarUrl?'<img src="'+esc(avatarUrl)+'" alt="Profile photo">':'<span>'+esc(initials(profile.full_name||user?.email))+'</span>';}
function formatDate(value){const date=new Date(value);return new Intl.DateTimeFormat(lang==="sw"?"sw-TZ":"en-GB",{day:"numeric",month:"short",year:"numeric"}).format(date);}
function publicMedia(path){return supabase.storage.from("zune-profile-posts").getPublicUrl(path).data.publicUrl;}

function renderShell(tab="overview"){
 const name=profile.full_name||user.email?.split("@")[0]||"ZUNE Member";
 root.innerHTML = `
 <section class="fb-cover" ${bannerUrl?'style="background-image:linear-gradient(180deg,#001b13a8,#001b1366),url(\''+esc(bannerUrl)+'\');background-size:cover;background-position:center"':''}>
   <div class="fb-cover-top"><a href="./index.html" aria-label="Back to marketplace">‹</a><strong>ⓏⓊⓃⒺ</strong><div><a href="./index.html" aria-label="Marketplace">⌕</a><a href="./notifications.html" aria-label="Notifications">${ico("bell")}</a><a href="./privacy-security.html" aria-label="Settings">${ico("settings")}</a></div></div>
   <div class="fb-cover-brand"><span>YOUR SHOPPING ACCOUNT</span><b>ZUNE MARKETPLACE</b></div><label class="fb-banner-edit" for="fb-banner-input">✎ ${t("Badilisha banner","Change banner")}</label><input id="fb-banner-input" class="fb-banner-input" type="file" accept="image/jpeg,image/png,image/webp">
 </section>
 <section class="fb-profile-head">
   <div class="fb-avatar-wrap"><div class="fb-avatar">${avatarMarkup()}</div></div>
   <div class="fb-profile-name"><h1>${esc(name)} ${verified()}</h1><p>${esc(user.email||"")}</p><div class="fb-profile-meta"><span>🛡 ${profile.is_verified===true?t("Akaunti imethibitishwa","Verified account"):t("Mwanachama wa ZUNE","ZUNE member")}</span>${profile.zune_id?'<span>· ZUNE ID '+esc(profile.zune_id)+'</span>':''}</div></div>
   <div class="fb-profile-actions"><a class="fb-primary-action" href="./profile-edit.html">✎ ${t("Hariri wasifu","Edit profile")}</a><a class="fb-more-action" href="./privacy-security.html" aria-label="Account settings">${ico("settings")}</a></div>
   <nav class="fb-tabs" aria-label="Shopping account sections">
    ${["overview","shopping","reviews","about"].map(k=>'<button type="button" class="'+(tab===k?'active':'')+'" data-tab="'+k+'">'+t(({overview:"Muhtasari",shopping:"Manunuzi",reviews:"Reviews",about:"Taarifa"})[k],({overview:"Overview",shopping:"Shopping",reviews:"Reviews",about:"About"})[k])+'</button>').join("")}
   </nav>
 </section>
 <section class="fb-content" id="fb-tab-content"></section>`;
 root.querySelectorAll("[data-tab]").forEach(btn=>btn.addEventListener("click",()=>renderTab(btn.dataset.tab)));
 const bannerInput=root.querySelector("#fb-banner-input");if(bannerInput)bannerInput.addEventListener("change",uploadBanner);
 renderTab(tab);
 if(tab==="overview") mountFontSettings(root.querySelector("#fb-tab-content"));
}
function serviceCard(icon,title,desc,url,tag=""){
 return '<a class="fb-shopping-card" href="'+url+'"><span class="fb-shopping-icon">'+ico(icon)+'</span><span class="fb-shopping-copy"><b>'+title+'</b><small>'+desc+'</small></span><span class="fb-shopping-arrow">›</span>'+(tag?'<em>'+tag+'</em>':'')+'</a>';
}

const FONT_CHOICES = [
 ["Inter","Inter"],["Poppins","Poppins"],["DM Sans","DM Sans"],
 ["Roboto","Roboto"],["Nunito Sans","Nunito Sans"],["Playfair Display","Playfair Display"]
];
function applyAccountFont(font){
 const choice=FONT_CHOICES.some(([id])=>id===font)?font:"Inter";
 document.documentElement.style.setProperty("--zune-account-font", '"'+choice+'", sans-serif');
 localStorage.setItem("zune_account_font:"+user.id,choice);
 return choice;
}
async function mountFontSettings(host){
 if(!host||host.querySelector("#fb-font-settings"))return;
 const local=localStorage.getItem("zune_account_font:"+user.id)||"Inter";
 host.insertAdjacentHTML("beforeend",'<section class="fb-shopping-panel fb-font-panel" id="fb-font-settings"><div class="fb-font-heading"><div><span>PERSONALIZATION</span><h2>'+t("Font & Typography","Font & Typography")+'</h2><p>'+t("Chagua mwonekano wa maandishi kwenye akaunti na Marketplace yako.","Choose the typeface used across your account and Marketplace.")+'</p></div><b>Aa</b></div><div class="fb-font-grid">'+FONT_CHOICES.map(([id,label])=>'<button type="button" class="fb-font-choice'+(id===local?' active':'')+'" data-account-font="'+id+'" aria-pressed="'+(id===local?'true':'false')+'"><span style="font-family:\''+id+'\',sans-serif">Aa</span><strong>'+label+'</strong><small>'+t("Mfano wa maandishi","Typography preview")+'</small><i>'+(id===local?"✓":"")+'</i></button>').join("")+'</div><p class="fb-font-status" role="status">'+t("Inatumia font: ","Current font: ")+local+'</p></section>');
 applyAccountFont(local);
 try{
  const prefs=await loadAccountPreferences(supabase,user.id);
  const selected=applyAccountFont(prefs.appearance?.fontFamily||local);
  updateFontChoices(host,selected);
 }catch(error){console.warn("ZUNE font preference load:",error.message);}
 host.querySelectorAll("[data-account-font]").forEach(button=>button.addEventListener("click",async()=>{
  const selected=applyAccountFont(button.dataset.accountFont);
  updateFontChoices(host,selected);
  const status=host.querySelector(".fb-font-status");
  status.textContent=t("Inahifadhi...","Saving...");
  try{
   await saveAccountPreferenceSection(supabase,user.id,"appearance",{fontFamily:selected});
   status.textContent=t("Font imehifadhiwa kwenye akaunti yako.","Font saved to your account.");
  }catch(error){
   status.textContent=t("Imeshindwa kusawazisha mtandaoni; chaguo limehifadhiwa kwenye kifaa hiki.","Could not sync online; this choice is saved on this device.");
   console.warn("ZUNE font preference save:",error.message);
  }
 }));
}
function updateFontChoices(host,selected){
 host.querySelectorAll("[data-account-font]").forEach(button=>{
  const active=button.dataset.accountFont===selected;
  button.classList.toggle("active",active);
  button.setAttribute("aria-pressed",String(active));
  button.querySelector("i").textContent=active?"✓":"";
 });
 const status=host.querySelector(".fb-font-status");
 if(status)status.textContent=t("Inatumia font: ","Current font: ")+selected;
}

function renderTab(tab){
 const host=root.querySelector("#fb-tab-content");if(!host)return;
 const name=esc(profile.full_name||user.email?.split("@")[0]||"ZUNE Member");
 if(tab==="overview")host.innerHTML='<div class="fb-shopping-layout"><div class="fb-shopping-main"><section class="fb-shopping-welcome"><span>'+t("KARIBU TENA","WELCOME BACK")+'</span><h2>'+t("Ununuzi wako, sehemu moja.","Your shopping, all in one place.")+'</h2><p>'+t("Simamia oda, malipo, maduka unayopenda na huduma za akaunti yako.","Manage orders, payments, followed stores and your account services.")+'</p><a href="./index.html">'+t("Endelea kununua","Continue shopping")+' →</a></section><section class="fb-shopping-section"><h2>'+t("Ununuzi wangu","My shopping")+'</h2><div class="fb-shopping-grid">'+serviceCard("package",t("Oda zangu","My orders"),t("Angalia oda na hali zake","View orders and their status"),"./orders.html")+serviceCard("truck",t("Fuatilia oda","Track orders"),t("Fuatilia usafirishaji","Follow delivery progress"),"./tracking.html")+serviceCard("cart",t("Nunua bidhaa","Browse products"),t("Gundua bidhaa za ZUNE","Discover ZUNE products"),"./index.html")+serviceCard("store",t("Maduka ninayofuatilia","Following stores"),t("Habari za maduka yako","Updates from your stores"),"./following-stores.html")+'</div></section><section class="fb-shopping-section"><h2>'+t("Huduma za manunuzi","Shopping services")+'</h2><div class="fb-shopping-grid">'+serviceCard("refresh",t("Returns & Refunds","Returns & Refunds"),t("Omba au fuatilia marejesho","Request or track a return"),"./returns.html")+serviceCard("wallet","Wallet",t("Salio na miamala","Balance and transactions"),"./wallet.html")+serviceCard("message",t("Messages","Messages"),t("Wasiliana kuhusu manunuzi","Shopping conversations"),"./messages.html")+serviceCard("bell",t("Arifa","Notifications"),t("Taarifa za akaunti na oda","Account and order updates"),"./notifications.html")+'</div></section></div><aside class="fb-shopping-aside"><section class="fb-side-card"><h2>'+t("Akaunti yangu","My account")+'</h2><div class="fb-about-line">✉ '+esc(user.email||"")+'</div><div class="fb-about-line">🛡 '+t("Hali ya uthibitisho","Verification status")+': '+(profile.is_verified===true?t("Imethibitishwa","Verified"):t("Haijathibitishwa","Not verified"))+'</div><a class="fb-see-more" href="./profile.html">'+t("Taarifa za akaunti","Account details")+'</a></section><section class="fb-side-card"><h2>'+t("Usalama","Security")+'</h2><p>'+t("Linda taarifa na mipangilio ya akaunti yako.","Protect your account information and settings.")+'</p><a class="fb-see-more" href="./privacy-security.html">'+t("Faragha na usalama","Privacy & security")+'</a></section></aside></div>';
 if(tab==="shopping")host.innerHTML='<div class="fb-shopping-panel"><h2>'+t("Shughuli za manunuzi","Shopping activity")+'</h2><p>'+t("Sehemu hii inaunganisha huduma zako za manunuzi za ZUNE.","Access your ZUNE shopping services here.")+'</p><div class="fb-shopping-grid">'+serviceCard("package",t("Oda zangu","My orders"),t("Oda zote ulizoweka","All orders you placed"),"./orders.html")+serviceCard("truck",t("Ufuatiliaji wa oda","Order tracking"),t("Hali ya usafirishaji","Delivery status"),"./tracking.html")+serviceCard("cart",t("Nunua bidhaa","Browse products"),t("Gundua bidhaa za ZUNE","Discover ZUNE products"),"./index.html")+serviceCard("store",t("Following Stores","Following Stores"),t("Maduka unayofuatilia","Stores you follow"),"./following-stores.html")+serviceCard("refresh",t("Returns & Refunds","Returns & Refunds"),t("Marejesho na marejesho ya fedha","Returns and refunds"),"./returns.html")+serviceCard("wallet","Wallet",t("Malipo na miamala","Payments and transactions"),"./wallet.html")+'</div></div>';
 if(tab==="reviews")host.innerHTML='<div class="fb-shopping-panel"><h2>'+t("Maoni ya bidhaa","Product reviews")+'</h2><div class="fb-review-guidance"><span>'+ico("star")+'</span><div><b>'+t("Shiriki uzoefu wa bidhaa ulizonunua","Share your experience with products you purchased")+'</b><p>'+t("Reviews zinapaswa kuhusishwa na bidhaa halisi. Fungua oda iliyokamilika ili kuchagua bidhaa na kutoa rating, maoni na picha pale huduma hiyo inapopatikana.","Reviews should be tied to real products. Open a completed order to select a product and submit a rating, review and photos where available.")+'</p><a href="./orders.html">'+t("Fungua oda zangu","Open my orders")+' →</a></div></div><p class="fb-note">'+t("Reviews zilizothibitishwa na ununuzi husaidia wanunuzi wengine kufanya maamuzi bora.","Verified-purchase reviews help other customers make better decisions.")+'</p></div>';
 if(tab==="about")host.innerHTML='<div class="fb-shopping-panel"><h2>'+t("Taarifa za akaunti","Account information")+'</h2><div class="fb-info-row"><span>'+t("Jina kamili","Full name")+'</span><b>'+esc(profile.full_name||"—")+'</b></div><div class="fb-info-row"><span>Email</span><b>'+esc(user.email||"—")+'</b></div><div class="fb-info-row"><span>ZUNE ID</span><b>'+esc(profile.zune_id||"—")+'</b></div><div class="fb-info-row"><span>'+t("Hali ya akaunti","Account status")+'</span><b>'+esc(profile.account_status||"active")+'</b></div><div class="fb-info-row"><span>'+t("Tarehe ya kujiunga","Member since")+'</span><b>'+(profile.created_at?formatDate(profile.created_at):"—")+'</b></div><a class="fb-wide-link" href="./profile-edit.html">'+t("Hariri wasifu","Edit profile")+'</a><a class="fb-wide-link" href="./privacy-security.html">'+t("Faragha na usalama","Privacy & security")+'</a></div>';
 root.querySelectorAll("[data-tab]").forEach(b=>b.classList.toggle("active",b.dataset.tab===tab));
}
async function publishPost(event){
 event.preventDefault();if(busy)return;
 const form=event.currentTarget,body=String(new FormData(form).get("body")||"").trim(),file=root.querySelector("#fb-media")?.files?.[0],visibility=new FormData(form).get("visibility")||"public";
 if(!body&&!file)return notify(t("Andika ujumbe au chagua picha/video.","Write a message or choose a photo/video."));
 if(file){
  const allowed=["image/jpeg","image/png","image/webp","video/mp4","video/webm","video/quicktime"];
  if(!allowed.includes(file.type)||file.size>50*1024*1024)return notify(t("Chagua picha/video inayokubalika isiyozidi 50MB.","Choose a supported image/video up to 50MB."));
 }
 busy=true;const button=form.querySelector("button[type=submit]");button.disabled=true;button.textContent=t("Inachapisha...","Posting...");
 let path=null;
 try{
  let media_type="text";
  if(file){const ext=(file.name.split(".").pop()||"bin").toLowerCase().replace(/[^a-z0-9]/g,"");path=user.id+"/"+crypto.randomUUID()+"."+ext;media_type=file.type.startsWith("video/")?"video":"image";const {error}=await supabase.storage.from("zune-profile-posts").upload(path,file,{contentType:file.type,upsert:false,cacheControl:"3600"});if(error)throw error;}
  const {error}=await supabase.from("zune_profile_posts").insert({author_id:user.id,body,media_path:path,media_type,visibility,status:"published"});
  if(error)throw error;
  await loadPosts();renderTab("posts");
 }catch(error){if(path)await supabase.storage.from("zune-profile-posts").remove([path]);notify(error.message||t("Imeshindikana kuchapisha.","Could not publish post."));}
 finally{busy=false;}
}
async function toggleLike(postId){
 const existing=posts.find(p=>p.id===postId)?.likes?.some(x=>x.user_id===user.id);
 const query=existing?supabase.from("zune_profile_post_likes").delete().eq("post_id",postId).eq("user_id",user.id):supabase.from("zune_profile_post_likes").insert({post_id:postId,user_id:user.id});
 const {error}=await query;if(error)return notify(error.message);await loadPosts();renderTab("posts");
}
async function submitComment(event){
 event.preventDefault();const form=event.currentTarget,postId=form.dataset.commentForm,body=String(new FormData(form).get("comment")||"").trim();if(!body)return;
 const {error}=await supabase.from("zune_profile_post_comments").insert({post_id:postId,user_id:user.id,body});
 if(error)return notify(error.message);await loadPosts();renderTab("posts");
}
async function deletePost(id){
 if(!confirm(t("Ufute chapisho hili?","Delete this post?")))return;
 const post=posts.find(p=>p.id===id);const {error}=await supabase.from("zune_profile_posts").delete().eq("id",id).eq("author_id",user.id);
 if(error)return notify(error.message);
 if(post?.media_path)await supabase.storage.from("zune-profile-posts").remove([post.media_path]);
 await loadPosts();renderTab("posts");
}
async function sharePost(id){const url=new URL("./account.html",location.href);url.searchParams.set("post",id);await share(url.toString(),t("Angalia chapisho langu kwenye ZUNE","Check out my post on ZUNE"));}
async function shareProfile(){await share(location.href,t("Angalia wasifu wangu wa ZUNE","View my ZUNE profile"));}
async function share(url,title){try{if(navigator.share)await navigator.share({title,text:title,url});else{await navigator.clipboard.writeText(url);notify(t("Kiungo kimenakiliwa.","Link copied."));}}catch(e){if(e.name!=="AbortError")notify(t("Imeshindikana kushiriki kiungo.","Could not share link."));}}
function notify(message){const n=document.createElement("div");n.className="fb-toast";n.textContent=message;root.append(n);setTimeout(()=>n.remove(),3500);}
async function loadPosts(){
 const {data,error}=await supabase.from("zune_profile_posts").select("id,author_id,body,media_path,media_type,visibility,created_at").eq("author_id",user.id).order("created_at",{ascending:false}).limit(40);
 if(error)throw error;posts=data||[];
 for(const p of posts){
  if(p.media_path){const signed=await supabase.storage.from("zune-profile-posts").createSignedUrl(p.media_path,3600);p.media_url=signed.data?.signedUrl||""}
  const [likes,comments]=await Promise.all([
   supabase.from("zune_profile_post_likes").select("user_id",{count:"exact"}).eq("post_id",p.id),
   supabase.from("zune_profile_post_comments").select("id,body,user_id,created_at",{count:"exact"}).eq("post_id",p.id).order("created_at",{ascending:true}).limit(3)
  ]);
  p.likes=likes.data||[];p.like_count=likes.count??p.likes.length;p.comments=comments.data||[];p.comment_count=comments.count??p.comments.length;
 }
}
function applyTheme(){const v=localStorage.getItem(THEME_KEY)||"system";document.documentElement.dataset.accountTheme=(v==="dark"||v==="luxury")?"dark":"light";}
async function init(){
 applyTheme();const {data:{user:current},error:authError}=await supabase.auth.getUser();if(authError)throw authError;if(!current){root.innerHTML='<div class="account-guest"><h2>'+t("Karibu ZUNE","Welcome to ZUNE")+'</h2><p>'+t("Ingia ili kuona wasifu wako.","Sign in to view your profile.")+'</p><a class="account-primary-button" href="./index.html">'+t("Ingia","Sign in")+'</a></div>';return;}
 user=current;
 const {data,error}=await supabase.from("profiles").select("full_name,is_verified,zune_id,avatar_path,banner_path,account_status,created_at").eq("id",user.id).maybeSingle();
 if(error)throw error;profile=data||{};
 if(profile.avatar_path){const {data:blob,error:avatarError}=await supabase.storage.from("zune-avatars").download(profile.avatar_path);if(!avatarError&&blob)avatarUrl=URL.createObjectURL(blob);}
 if(profile.banner_path){const {data:blob,error:bannerError}=await supabase.storage.from("zune-profile-banners").download(profile.banner_path);if(!bannerError&&blob)bannerUrl=URL.createObjectURL(blob);}
 const tab=new URLSearchParams(location.search).get("tab")||"overview";renderShell(["overview","shopping","reviews","about"].includes(tab)?tab:"overview");
}
init().catch(error=>{console.error("ZUNE Social Buyer Profile:",error);root.innerHTML='<div class="account-error" role="alert">'+t("Imeshindikana kupakia wasifu. Jaribu tena.","Could not load profile. Please try again.")+'<br><button class="account-primary-button" onclick="location.reload()">'+t("Jaribu tena","Retry")+'</button></div>';});
