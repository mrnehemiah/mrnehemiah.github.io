import { supabase } from "./supabase.js?v=jsdelivr-sdk-20261128";

const categoryCache = new Map();
let activeUserId = null;
let observer = null;
let favoritesLoaded = false;
let favoritesLoading = false;
let searchLogTimer = null;
let lastSearchLogged = "";
const safe = value => String(value ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const validColor = value => /^#[0-9a-f]{6}$/i.test(String(value||"")) ? value : "#e7f2eb";

async function loadCategoryMetadata(){
  const {data,error}=await supabase.from("product_categories").select("id,name,slug,icon_emoji,background_start,background_end,category_badge,display_on_home,home_order").eq("is_active",true).limit(1500);
  if(error){console.warn("ZUNE category metadata:",error.message);return;}
  categoryCache.clear();(data||[]).forEach(row=>categoryCache.set(String(row.id),row));
}
async function identifyUser(){
  const {data}=await supabase.auth.getUser();activeUserId=data?.user?.id||null;
}
async function track(eventType,categoryId=null,queryText=null,metadata={}){
  try{
    const row={event_type:eventType,category_id:categoryId||null,user_id:activeUserId,query_text:queryText?String(queryText).slice(0,200):null,metadata};
    const {error}=await supabase.from("zune_category_events").insert(row);
    if(error)console.debug("ZUNE category analytics skipped:",error.message);
  }catch(error){console.debug("ZUNE category analytics skipped:",error);}
}
function decorateCategories(root=document){
  $$("[data-category-id], [data-category-page-id]",root).forEach(button=>{
    const id=button.dataset.categoryId||button.dataset.categoryPageId,meta=categoryCache.get(String(id));if(!meta)return;
    button.style.setProperty("--category-bg-start",validColor(meta.background_start));
    button.style.setProperty("--category-bg-end",validColor(meta.background_end));
    const icon=button.querySelector(".zune-category-3d-icon,.zune-category-explorer-icon,.z-home-category-icon");
    if(icon&&meta.icon_emoji)icon.textContent=meta.icon_emoji;
    if(meta.category_badge&&!button.querySelector(".zune-category-badge")){
      const badge=document.createElement("span");badge.className="zune-category-badge";badge.textContent=meta.category_badge;button.appendChild(badge);
    }
  });
}
function $(selector,root=document){return root.querySelector(selector);}
function $$(selector,root=document){return [...root.querySelectorAll(selector)];}
function ensureFavoriteControls(){
  const grid=$("#z-all-categories-grid");if(!grid||!activeUserId)return;
  $$(".z-category-group",grid).forEach(group=>{
    if(group.querySelector("[data-category-favorite]"))return;
    const card=group.querySelector("[data-category-page-id]"),id=card?.dataset.categoryPageId;if(!id)return;
    const control=document.createElement("button");control.type="button";control.className="zune-category-save";control.dataset.categoryFavorite=id;control.textContent="☆ Hifadhi kwenye My Categories";
    group.insertBefore(control,group.querySelector(".z-category-subcategory-list"));
  });
  if(!favoritesLoaded&&!favoritesLoading)void loadFavorites();
}
async function loadFavorites(force=false){
  if(!activeUserId){favoritesLoaded=true;return;}
  if(favoritesLoading||(favoritesLoaded&&!force))return;
  favoritesLoading=true;
  try{
    const {data,error}=await supabase.from("zune_user_category_preferences")
      .select("category_id").eq("user_id",activeUserId).eq("preference_type","favorite");
    if(error){console.warn("ZUNE saved categories:",error.message);return;}
    const saved=new Set((data||[]).map(x=>String(x.category_id)));
    const bar=$("#zune-my-categories");
    if(bar)bar.remove();
    if(saved.size){
      const host=$("#z-all-categories-search")?.closest("header")?.nextElementSibling;
      if(host){
        const section=document.createElement("section");
        section.id="zune-my-categories";
        section.className="zune-my-categories";
        section.innerHTML='<strong>My Categories</strong><div>'+[...saved].map(id=>{
          const row=categoryCache.get(id);
          return row?'<button type="button" data-my-category="'+safe(id)+'">'+safe(row.icon_emoji||"🛍️")+' '+safe(row.name)+'</button>':"";
        }).join("")+'</div>';
        host.prepend(section);
      }
    }
    $$("[data-category-favorite]").forEach(button=>{
      const yes=saved.has(String(button.dataset.categoryFavorite));
      button.classList.toggle("is-saved",yes);
      button.textContent=yes?"★ Imehifadhiwa kwenye My Categories":"☆ Hifadhi kwenye My Categories";
    });
    favoritesLoaded=true;
  }finally{
    favoritesLoading=false;
  }
}
async function toggleFavorite(button){
  if(!activeUserId){alert("Ingia kwenye akaunti ili kuhifadhi My Categories.");return;}
  const id=button.dataset.categoryFavorite,already=button.classList.contains("is-saved");
  const query=already
    ?supabase.from("zune_user_category_preferences").delete().eq("user_id",activeUserId).eq("category_id",id)
    :supabase.from("zune_user_category_preferences").upsert({user_id:activeUserId,category_id:id,preference_type:"favorite"},{onConflict:"user_id,category_id"});
  const {error}=await query;if(error){console.warn(error);return;}
  await track("favorite",id,null,{action:already?"remove":"add"});await loadFavorites(true);
}
function smartCategoryMatches(query){
  const q=String(query||"").trim().toLowerCase();if(!q)return [];
  const synonyms={
    fashion:["nguo","mavazi","viatu","shoes","clothes","dress","bag","mkoba","saa","watch"],
    electronics:["simu","simu janja","computer","laptop","earphone","headphone","tv","camera","electronics"],
    beauty:["urembo","makeup","vipodozi","skincare","perfume","manukato","hair","nywele"],
    groceries:["chakula","matunda","mboga","food","grocery","nafaka","juice"],
    "home-and-living":["samani","kitanda","sofa","furniture","nyumba","decor"],
    "sports-and-outdoors":["michezo","mazoezi","fitness","gym","sports","football"]
  };
  return [...categoryCache.values()].map(row=>{
    const name=String(row.name||"").toLowerCase(),slug=String(row.slug||"").toLowerCase();
    const related=Object.entries(synonyms).filter(([key])=>slug.includes(key)||name.includes(key)).flatMap(([,values])=>values);
    const terms=[name,slug,...(synonyms[slug]||[]),...related];
    const score=terms.reduce((n,term)=>n+(term.includes(q)||q.includes(term)?(term===q?4:2):0),0);
    return {row,score};
  }).filter(x=>x.score>0).sort((a,b)=>b.score-a.score).slice(0,6).map(x=>x.row);
}
function setupSmartSearch(){
  const input=$("#z-all-categories-search");if(!input||input.dataset.smartBound)return;input.dataset.smartBound="1";
  const box=document.createElement("div");box.className="zune-category-smart-suggestions";box.hidden=true;input.closest("label")?.insertAdjacentElement("afterend",box);
  input.addEventListener("input",()=>{
    const matches=smartCategoryMatches(input.value);
    box.innerHTML=matches.map(row=>'<button type="button" data-smart-category="'+safe(row.id)+'"><span>'+safe(row.icon_emoji||"🛍️")+'</span><strong>'+safe(row.name)+'</strong><small>Category suggestion</small></button>').join("");
    box.hidden=!matches.length;
    if(searchLogTimer)clearTimeout(searchLogTimer);
    const query=input.value.trim();
    if(query && query!==lastSearchLogged)searchLogTimer=setTimeout(()=>{lastSearchLogged=query;void track("search",null,query,{source:"category_explorer",suggestions:matches.length});},800);
  });
  box.addEventListener("click",event=>{
    const button=event.target.closest("[data-smart-category]");if(!button)return;
    const id=button.dataset.smartCategory;box.hidden=true;
    const target=$('[data-category-page-id="'+CSS.escape(id)+'"]');
    if(target)target.click();
  });
}
function installObserver(){
  const app=$("#app");if(!app||observer)return;
  observer=new MutationObserver(()=>{
    decorateCategories(app);
    if($("#z-all-categories-search")){ensureFavoriteControls();setupSmartSearch();}
  });
  observer.observe(app,{childList:true,subtree:true});
  decorateCategories(app);
}
document.addEventListener("click",event=>{
  const favorite=event.target.closest("[data-category-favorite]");if(favorite){event.preventDefault();event.stopPropagation();void toggleFavorite(favorite);return;}
  const saved=event.target.closest("[data-my-category]");if(saved){const id=saved.dataset.myCategory;const target=$('[data-category-page-id="'+CSS.escape(id)+'"]');if(target)target.click();return;}
  const category=event.target.closest("[data-category-id],[data-category-page-id]");
  if(category){const id=category.dataset.categoryId||category.dataset.categoryPageId;const surface=category.closest("#z-all-categories-grid")?"category_explorer":"marketplace";void track("category_click",id,null,{surface});void track("category_view",id,null,{surface});}
  if(event.target.closest("#z-search-filter"))void track("filter_apply",null,null,{surface:"marketplace"});
  if(event.target.closest("#z-search-image"))void track("search",null,null,{source:"visual"});
  if(event.target.closest("#z-search-voice"))void track("search",null,null,{source:"voice"});
});
document.addEventListener("zune:category-view",event=>void track("category_view",event.detail?.categoryId||null));
window.ZuneCategorySystem={
  track,
  async saveFilter(categoryId,label,filters){
    if(!activeUserId)throw new Error("Sign in is required to save filters.");
    const {data,error}=await supabase.from("zune_user_category_saved_filters").insert({user_id:activeUserId,category_id:categoryId,label,filters}).select("id").single();
    if(error)throw error;return data;
  },
  async getSavedFilters(categoryId){
    if(!activeUserId)return [];
    const {data,error}=await supabase.from("zune_user_category_saved_filters").select("id,label,filters,updated_at").eq("user_id",activeUserId).eq("category_id",categoryId).order("updated_at",{ascending:false});
    if(error)throw error;return data||[];
  }
};
await identifyUser();
await loadCategoryMetadata();
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",installObserver,{once:true});else installObserver();
supabase.auth.onAuthStateChange(async()=>{await identifyUser();favoritesLoaded=false;ensureFavoriteControls();if(activeUserId)void loadFavorites();});
