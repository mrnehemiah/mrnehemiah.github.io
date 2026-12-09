import { supabase } from "./supabase.js";

const root = document.getElementById("account-root");
const LANG_KEY = "zune_language";
const THEME_KEY = "zune_theme";
let lang = localStorage.getItem(LANG_KEY) === "en" ? "en" : "sw";
let user = null, profile = {}, avatarUrl = "", posts = [], busy = false;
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
 qr:'<rect x="4" y="4" width="6" height="6" rx="1"/><rect x="14" y="4" width="6" height="6" rx="1"/><rect x="4" y="14" width="6" height="6" rx="1"/><path d="M14 14h2v2h-2zM18 14h2v6h-6v-2"/>',
 bell:'<path d="M18 9a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4"/>',
 settings:'<circle cx="12" cy="12" r="3"/><path d="m19 13 2 1-2 4-2-1a7 7 0 0 1-2 1l-.5 2h-5L9 18a7 7 0 0 1-2-1l-2 1-2-4 2-1a7 7 0 0 1 0-2l-2-1 2-4 2 1a7 7 0 0 1 2-1l.5-2h5L15 6a7 7 0 0 1 2 1l2-1 2 4-2 1a7 7 0 0 1 0 2Z"/>'
};
const ico = key => '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+(icons[key]||icons.about)+'</svg>';
function verified(){return profile.is_verified===true?'<span class="fb-verified" title="Account verified" aria-label="Account verified">✓</span>':'';}
function avatarMarkup(){return avatarUrl?'<img src="'+esc(avatarUrl)+'" alt="Profile photo">':'<span>'+esc(initials(profile.full_name||user?.email))+'</span>';}
function formatDate(value){const date=new Date(value);return new Intl.DateTimeFormat(lang==="sw"?"sw-TZ":"en-GB",{day:"numeric",month:"short",year:"numeric"}).format(date);}
function publicMedia(path){return supabase.storage.from("zune-profile-posts").getPublicUrl(path).data.publicUrl;}
function renderShell(tab="posts"){
 const name=profile.full_name||user.email?.split("@")[0]||"ZUNE Member";
 root.innerHTML = `
 <section class="fb-cover">
   <div class="fb-cover-top"><a href="./index.html" aria-label="Back to marketplace">‹</a><strong>ⓏⓊⓃⒺ</strong><div><a href="./index.html" aria-label="Search">⌕</a><a href="./notifications.html" aria-label="Notifications">${ico("bell")}</a><a href="./privacy-security.html" aria-label="Settings">${ico("settings")}</a></div></div>
   <div class="fb-cover-brand"><span>SHOP SMART. LIVE BETTER.</span><b>ZUNE MARKETPLACE</b></div>
 </section>
 <section class="fb-profile-head">
   <div class="fb-avatar-wrap"><div class="fb-avatar">${avatarMarkup()}</div><span class="fb-online-dot"></span></div>
   <div class="fb-profile-name"><h1>${esc(name)} ${verified()}</h1><p>${esc(user.email||"")}</p><div class="fb-profile-meta"><span>🛡 ${profile.is_verified===true?t("Akaunti imethibitishwa","Verified account"):t("Mwanachama wa ZUNE","ZUNE member")}</span>${profile.zune_id?'<span>· ZUNE ID '+esc(profile.zune_id)+'</span>':''}</div></div>
   <div class="fb-profile-actions"><a class="fb-primary-action" href="./profile-edit.html">✎ ${t("Hariri wasifu","Edit profile")}</a><button type="button" class="fb-more-action" data-action="more" aria-label="More options">•••</button></div>
   <nav class="fb-tabs" aria-label="Profile sections">
    ${["posts","about","activity","friends","more"].map(k=>'<button type="button" class="'+(tab===k?'active':'')+'" data-tab="'+k+'">'+t(({posts:"Machapisho",about:"Kuhusu",activity:"Shughuli",friends:"Marafiki",more:"Zaidi"})[k],({posts:"Posts",about:"About",activity:"Activity",friends:"Friends",more:"More"})[k])+'</button>').join("")}
   </nav>
 </section>
 <section class="fb-content" id="fb-tab-content"></section>
 `;
 root.querySelectorAll("[data-tab]").forEach(btn=>btn.addEventListener("click",()=>renderTab(btn.dataset.tab)));
 root.querySelector('[data-action="more"]')?.addEventListener("click",()=>renderTab("more"));
 renderTab(tab);
}
function renderTab(tab){
 const host=root.querySelector("#fb-tab-content");if(!host)return;
 if(tab==="posts")host.innerHTML=renderPosts();
 if(tab==="about")host.innerHTML=renderAbout();
 if(tab==="activity")host.innerHTML=renderActivity();
 if(tab==="friends")host.innerHTML=renderFriends();
 if(tab==="more")host.innerHTML=renderMore();
 root.querySelectorAll("[data-tab]").forEach(b=>b.classList.toggle("active",b.dataset.tab===tab));
 wireTab(tab);
}
function renderPosts(){
 const name=profile.full_name||user.email?.split("@")[0]||"ZUNE Member";
 const list=posts.map(post=>{
  const liked=post.likes?.some(x=>x.user_id===user.id);
  const media=post.media_path&&post.media_url?(post.media_type==="video"?'<video controls playsinline preload="metadata" src="'+esc(post.media_url)+'"></video>':'<img loading="lazy" src="'+esc(post.media_url)+'" alt="Post media">'):"";
  const comments=(post.comments||[]).map(c=>'<p class="fb-comment"><b>'+esc(c.author_name||"ZUNE Member")+'</b> '+esc(c.body)+'</p>').join("");
  return '<article class="fb-post" data-post="'+post.id+'"><header><div class="fb-mini-avatar">'+esc(initials(name))+'</div><div><b>'+esc(name)+' '+verified()+'</b><small>'+formatDate(post.created_at)+' · '+(post.visibility==="public"?"🌐":"🔒")+'</small></div><button class="fb-post-menu" data-delete-post="'+post.id+'" aria-label="Delete post">•••</button></header>'+(post.body?'<p class="fb-post-body">'+esc(post.body).replace(/\n/g,"<br>")+'</p>':"")+media+'<div class="fb-post-stats"><span>'+post.like_count+' '+t("likes","likes")+'</span><span>'+post.comment_count+' '+t("maoni","comments")+'</span></div><div class="fb-post-actions" '+(post.visibility!=="public"?'hidden':"")+'><button data-like="'+post.id+'" class="'+(liked?"liked":"")+'">'+ico("like")+t("Like","Like")+'</button><button data-focus-comment="'+post.id+'">'+ico("comment")+t("Maoni","Comment")+'</button><button data-share="'+post.id+'">'+ico("share")+t("Shiriki","Share")+'</button></div><div class="fb-comments">'+comments+'</div><form class="fb-comment-form" '+(post.visibility!=="public"?'hidden':"")+' data-comment-form="'+post.id+'"><input name="comment" maxlength="2000" placeholder="'+t("Andika maoni...","Write a comment...")+'" required><button type="submit">'+t("Tuma","Send")+'</button></form></article>';
 }).join("");
 return '<div class="fb-two-col"><aside class="fb-side-card"><h2>'+t("Kuhusu","About")+'</h2><p>'+t("Mwanachama wa ZUNE Marketplace.","ZUNE Marketplace member.")+'</p><div class="fb-about-line">✉ '+esc(user.email||"")+'</div><div class="fb-about-line">🛡 '+t("Akaunti ya ZUNE","ZUNE account")+'</div><a href="./profile.html" class="fb-see-more">'+t("Tazama taarifa zote","See all details")+'</a></aside><div class="fb-feed"><section class="fb-composer"><div class="fb-composer-top"><div class="fb-mini-avatar">'+esc(initials(name))+'</div><button type="button" data-open-composer>'+t("Una mawazo gani? Shiriki na ZUNE...","What’s on your mind? Share with ZUNE...")+'</button></div><div class="fb-composer-tools"><label>'+ico("photo")+' '+t("Picha / Video","Photo / Video")+'<input id="fb-media" type="file" accept="image/jpeg,image/png,image/webp,video/mp4,video/webm,video/quicktime" hidden></label><span>🌐 '+t("Public","Public")+'</span></div><form id="fb-post-form" class="fb-post-form"><textarea name="body" maxlength="5000" rows="3" placeholder="'+t("Andika chapisho lako...","Write your post...")+'"></textarea><div class="fb-selected-file" id="fb-selected-file"></div><div class="fb-form-footer"><select name="visibility" aria-label="Post visibility"><option value="public">'+t("Wote wanaweza kuona","Public")+'</option><option value="private">'+t("Mimi pekee","Only me")+'</option></select><button type="submit" class="fb-publish">'+t("Chapisha","Post")+'</button></div></form></section>'+(list||'<section class="fb-empty"><div>✎</div><h3>'+t("Bado hujaweka chapisho","No posts yet")+'</h3><p>'+t("Shiriki picha, video au mawazo yako na jamii ya ZUNE.","Share a photo, video or thought with the ZUNE community.")+'</p></section>')+'</div></div>';
}
function renderAbout(){return '<div class="fb-panel"><h2>'+t("Taarifa za wasifu","Profile information")+'</h2><div class="fb-info-row"><span>'+t("Jina kamili","Full name")+'</span><b>'+esc(profile.full_name||"—")+'</b></div><div class="fb-info-row"><span>Email</span><b>'+esc(user.email||"—")+'</b></div><div class="fb-info-row"><span>ZUNE ID</span><b>'+esc(profile.zune_id||"—")+'</b></div><div class="fb-info-row"><span>'+t("Hali ya akaunti","Account status")+'</span><b>'+esc(profile.account_status||"active")+'</b></div><div class="fb-info-row"><span>'+t("Amejiunga","Joined")+'</span><b>'+ (profile.created_at?formatDate(profile.created_at):"—")+'</b></div><a class="fb-wide-link" href="./profile.html">'+t("Hariri taarifa binafsi","Edit personal information")+' →</a></div>';}
function renderActivity(){return '<div class="fb-panel"><h2>'+t("Shughuli zako","Your activity")+'</h2><p>'+t("Machapisho yako ya hivi karibuni yataonekana hapa.","Your recent posts appear here.")+'</p>'+(posts.length?posts.slice(0,5).map(p=>'<div class="fb-activity-row"><span>✎</span><div><b>'+t("Umechapisha kwenye wasifu wako","You posted on your profile")+'</b><small>'+formatDate(p.created_at)+'</small></div></div>').join(""):'<div class="fb-empty compact">'+t("Hakuna shughuli mpya bado.","No recent activity yet.")+'</div>')+'</div>';}
function renderFriends(){return '<div class="fb-panel"><h2>'+t("Marafiki wa ZUNE","ZUNE friends")+'</h2><div class="fb-empty compact"><div>♧</div><h3>'+t("Sehemu ya marafiki","Friends")+'</h3><p>'+t("Muunganisho wa marafiki utaongezwa baada ya mfumo wa Friends kukamilika. Kwa sasa unaweza kushiriki wasifu wako.","Friend connections will be enabled when the Friends feature is ready. You can share your profile for now.")+'</p><button type="button" class="fb-wide-link" data-share-profile>'+t("Shiriki wasifu","Share profile")+'</button></div></div>';}
function renderMore(){return '<div class="fb-panel"><h2>'+t("Huduma za akaunti","Account services")+'</h2><div class="fb-service-grid"><a href="./tracking.html">'+ico("truck")+'<b>'+t("Fuatilia oda","Track orders")+'</b></a><a href="./wallet.html">'+ico("wallet")+'<b>Wallet</b></a><a href="./following-stores.html">'+ico("heart")+'<b>'+t("Maduka ninayofuatilia","Following stores")+'</b></a><a href="./privacy-security.html">'+ico("settings")+'<b>'+t("Usalama na faragha","Security & privacy")+'</b></a><a href="./notifications.html">'+ico("bell")+'<b>'+t("Arifa","Notifications")+'</b></a><a href="./support.html">'+ico("about")+'<b>'+t("Msaada","Support")+'</b></a></div></div>';}
function wireTab(tab){
 if(tab==="posts"){
  const form=root.querySelector("#fb-post-form"),file=root.querySelector("#fb-media");
  root.querySelector("[data-open-composer]")?.addEventListener("click",()=>form.querySelector("textarea").focus());
  file?.addEventListener("change",()=>{const f=file.files?.[0];root.querySelector("#fb-selected-file").textContent=f?f.name+" · "+(f.size/1024/1024).toFixed(1)+" MB":"";if(f)form.classList.add("is-open");});
  form?.addEventListener("submit",publishPost);
  root.querySelectorAll("[data-like]").forEach(b=>b.addEventListener("click",()=>toggleLike(b.dataset.like)));
  root.querySelectorAll("[data-focus-comment]").forEach(b=>b.addEventListener("click",()=>root.querySelector('[data-comment-form="'+b.dataset.focusComment+'"] input')?.focus()));
  root.querySelectorAll("[data-comment-form]").forEach(f=>f.addEventListener("submit",submitComment));
  root.querySelectorAll("[data-delete-post]").forEach(b=>b.addEventListener("click",()=>deletePost(b.dataset.deletePost)));
  root.querySelectorAll("[data-share]").forEach(b=>b.addEventListener("click",()=>sharePost(b.dataset.share)));
 }
 root.querySelector("[data-share-profile]")?.addEventListener("click",shareProfile);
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
 const {data,error}=await supabase.from("profiles").select("full_name,is_verified,zune_id,avatar_path,account_status,created_at").eq("id",user.id).maybeSingle();
 if(error)throw error;profile=data||{};
 if(profile.avatar_path){const {data:blob,error:avatarError}=await supabase.storage.from("zune-avatars").download(profile.avatar_path);if(!avatarError&&blob)avatarUrl=URL.createObjectURL(blob);}
 await loadPosts();const tab=new URLSearchParams(location.search).get("tab")||"posts";renderShell(["posts","about","activity","friends","more"].includes(tab)?tab:"posts");
}
init().catch(error=>{console.error("ZUNE Social Buyer Profile:",error);root.innerHTML='<div class="account-error" role="alert">'+t("Imeshindikana kupakia wasifu. Jaribu tena.","Could not load profile. Please try again.")+'<br><button class="account-primary-button" onclick="location.reload()">'+t("Jaribu tena","Retry")+'</button></div>';});
