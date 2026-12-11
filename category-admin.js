import { supabase } from "./supabase.js?v=jsdelivr-sdk-20261128";

const $ = (selector, root=document) => root.querySelector(selector);
const $$ = (selector, root=document) => [...root.querySelectorAll(selector)];
const esc = value => String(value ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
let rows = [];
let currentUser = null;
let draggingId = null;

function message(text, error=false) {
  const node=$("#ca-message");
  if(node){node.textContent=text;node.style.color=error?"#b53c36":"#087a55";}
}
function slugify(value){return String(value||"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().trim().replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"");}
function treeDepth(row){
  let depth=0, parent=row.parent_id, seen=new Set([row.id]);
  while(parent && depth<30){if(seen.has(parent))break;seen.add(parent);const p=rows.find(x=>x.id===parent);if(!p)break;depth++;parent=p.parent_id;}
  return depth;
}
function fillParents(selected=""){
  const select=$('[name="parent_id"]');
  select.innerHTML='<option value="">Main Category</option>'+rows.filter(x=>x.is_active).map(x=>'<option value="'+esc(x.id)+'">'+('— '.repeat(Math.min(treeDepth(x)+1,8)))+esc(x.name)+'</option>').join("");
  select.value=selected||"";
}
function resetForm(){
  const form=$("#ca-form");form.reset();form.elements.id.value="";
  form.elements.icon_emoji.value="🛍️";form.elements.background_start.value="#e7f2eb";form.elements.background_end.value="#ffffff";
  form.elements.sort_order.value="10";form.elements.home_order.value="100";form.elements.is_active.checked=true;
  $("#ca-form-title").textContent="Kundi jipya";fillParents();message("");
}
function editRow(id){
  const row=rows.find(x=>x.id===id);if(!row)return;
  const form=$("#ca-form");form.reset();
  for(const key of ["id","name","slug","parent_id","icon_emoji","category_badge","background_start","background_end","sort_order","home_order","seo_title","seo_description"]){
    if(form.elements[key])form.elements[key].value=row[key]??"";
  }
  form.elements.display_on_home.checked=!!row.display_on_home;
  form.elements.is_active.checked=!!row.is_active;
  fillParents(row.parent_id||"");$("#ca-form-title").textContent="Hariri: "+row.name;message("");
  $("#ca-editor").scrollIntoView({behavior:"smooth",block:"start"});
}
function renderList(){
  const needle=String($("#ca-filter").value||"").trim().toLowerCase(), homeOnly=$("#ca-home-only").checked;
  const visible=rows.filter(row=>(!homeOnly||row.display_on_home)&&(!needle||[row.name,row.slug].some(v=>String(v||"").toLowerCase().includes(needle))));
  const host=$("#ca-list");
  if(!visible.length){host.innerHTML='<div class="ca-empty">Hakuna Category iliyopatikana.</div>';return;}
  host.innerHTML=visible.map(row=>{
    const depth=treeDepth(row), gradient=/^#[0-9a-f]{6}$/i.test(row.background_start||"")?row.background_start:"#e7f2eb";
    const end=/^#[0-9a-f]{6}$/i.test(row.background_end||"")?row.background_end:"#fff";
    return '<article class="ca-row" draggable="true" data-row-id="'+esc(row.id)+'" style="margin-left:'+Math.min(depth*13,90)+'px"><span class="ca-row-icon" style="--a:'+gradient+';--b:'+end+'">'+esc(row.icon_emoji||"🛍️")+'</span><span class="ca-row-main"><strong>'+esc(row.name)+' '+(row.category_badge?'<span class="ca-pill">'+esc(row.category_badge)+'</span>':'')+'</strong><small>'+esc(row.slug)+' · '+(row.display_on_home?"Home":"Hidden from Home")+' · '+(row.is_active?"Active":"Inactive")+'</small></span><span class="ca-row-actions"><button type="button" data-move="-1" title="Panda juu">↑</button><button type="button" data-move="1" title="Shusha chini">↓</button><button type="button" class="ca-edit" data-edit="'+esc(row.id)+'">Edit</button><button type="button" data-toggle="'+esc(row.id)+'">'+(row.is_active?"Zima":"Washa")+'</button></span></article>';
  }).join("");
  fillParents($("#ca-form").elements.parent_id.value);
}
async function loadRows(){
  const {data,error}=await supabase.from("product_categories").select("id,name,slug,parent_id,image_url,sort_order,is_active,icon_emoji,background_start,background_end,category_badge,display_on_home,home_order,seo_title,seo_description,updated_at").order("sort_order").limit(1500);
  if(error)throw error;rows=data||[];renderList();renderStats();
}
function renderStats(){
  const roots=rows.filter(x=>!x.parent_id), active=rows.filter(x=>x.is_active), home=rows.filter(x=>x.is_active&&x.display_on_home);
  $("#ca-stats").innerHTML=[["Main Categories",roots.length],["Subcategories",rows.length-roots.length],["Active",active.length],["Home Featured",home.length]].map(([label,value])=>'<div class="ca-stat"><strong>'+value+'</strong><span>'+label+'</span></div>').join("");
}
async function saveCategory(event){
  event.preventDefault();const form=event.currentTarget;
  const name=form.elements.name.value.trim(), slug=slugify(form.elements.slug.value||name);
  if(!name||!slug){message("Jaza jina na slug.",true);return;}
  const payload={name,slug,parent_id:form.elements.parent_id.value||null,icon_emoji:form.elements.icon_emoji.value.trim()||"🛍️",category_badge:form.elements.category_badge.value||null,background_start:form.elements.background_start.value,background_end:form.elements.background_end.value,sort_order:Number(form.elements.sort_order.value||0),home_order:Number(form.elements.home_order.value||100),seo_title:form.elements.seo_title.value.trim()||null,seo_description:form.elements.seo_description.value.trim()||null,display_on_home:form.elements.display_on_home.checked,is_active:form.elements.is_active.checked,updated_by:currentUser.id,updated_at:new Date().toISOString()};
  if(payload.display_on_home&&payload.parent_id){message("Subcategory haiwezi kuwekwa kama Main Category ya Home. Chagua Parent Category = Main Category.",true);return;}
  const id=form.elements.id.value;
  const query=id?supabase.from("product_categories").update(payload).eq("id",id):supabase.from("product_categories").insert(payload);
  const {error}=await query;if(error){message(error.message,true);return;}
  message("Category imehifadhiwa.");await loadRows();resetForm();
}
async function toggleActive(id){
  const row=rows.find(x=>x.id===id);if(!row)return;
  const {error}=await supabase.from("product_categories").update({is_active:!row.is_active,updated_by:currentUser.id,updated_at:new Date().toISOString()}).eq("id",id);
  if(error){message(error.message,true);return;}await loadRows();
}
async function moveRow(id,direction){
  const row=rows.find(x=>x.id===id);if(!row)return;
  const siblings=rows.filter(x=>(x.parent_id||null)===(row.parent_id||null)).sort((a,b)=>a.sort_order-b.sort_order);
  const at=siblings.findIndex(x=>x.id===id), next=siblings[at+direction];if(!next)return;
  const {error}=await supabase.from("product_categories").update({sort_order:next.sort_order,updated_by:currentUser.id,updated_at:new Date().toISOString()}).eq("id",row.id);
  if(error){message(error.message,true);return;}
  const {error:second}=await supabase.from("product_categories").update({sort_order:row.sort_order,updated_by:currentUser.id,updated_at:new Date().toISOString()}).eq("id",next.id);
  if(second){message(second.message,true);return;}await loadRows();
}
async function reorderDrop(targetId){
  if(!draggingId||draggingId===targetId)return;
  const source=rows.find(x=>x.id===draggingId),target=rows.find(x=>x.id===targetId);if(!source||!target||source.parent_id!==target.parent_id)return;
  const {error}=await supabase.from("product_categories").update({sort_order:target.sort_order,updated_by:currentUser.id,updated_at:new Date().toISOString()}).eq("id",source.id);
  if(error){message(error.message,true);return;}await loadRows();
}
async function loadAnalytics(){
  const host=$("#ca-analytics-content");host.textContent="Inapakia analytics…";
  const since=new Date(Date.now()-30*86400000).toISOString();
  const {data,error}=await supabase.from("zune_category_events").select("category_id,event_type,created_at").gte("created_at",since).limit(10000);
  if(error){host.innerHTML='<p class="ca-empty">Analytics haijapatikana: '+esc(error.message)+'</p>';return;}
  const counts=new Map(),types=new Map();
  (data||[]).forEach(event=>{const key=event.category_id||"unknown";counts.set(key,(counts.get(key)||0)+1);types.set(event.event_type,(types.get(event.event_type)||0)+1);});
  const leaders=[...counts.entries()].sort((a,b)=>b[1]-a[1]).slice(0,8);
  const names=new Map(rows.map(x=>[x.id,x.name]));
  host.innerHTML='<div class="ca-stats">'+[["Events · siku 30",data?.length||0],["Category views",types.get("category_view")||0],["Category clicks",types.get("category_click")||0],["Filter actions",types.get("filter_apply")||0]].map(([label,value])=>'<div class="ca-stat"><strong>'+value+'</strong><span>'+label+'</span></div>').join("")+'</div><table class="ca-analytics-table"><thead><tr><th>Category</th><th>Events</th></tr></thead><tbody>'+leaders.map(([id,count])=>'<tr><td>'+esc(names.get(id)||"Category removed")+'</td><td>'+count+'</td></tr>').join("")+'</tbody></table>';
}
async function init(){
  const access=$("#ca-access"),workspace=$("#ca-workspace");
  try{
    const {data:{user},error:userError}=await supabase.auth.getUser();if(userError)throw userError;
    if(!user){access.innerHTML='<div class="ca-empty">Ingia kwanza kwa akaunti ya Admin ya ZUNE.</div>';return;}
    currentUser=user;
    const {data:isAdmin,error}=await supabase.rpc("zune_is_admin");if(error)throw error;
    if(isAdmin!==true){access.innerHTML='<div class="ca-empty">Huna ruhusa ya Admin kufungua Category Management.</div>';return;}
    access.hidden=true;workspace.hidden=false;
    await loadRows();await loadAnalytics();
  }catch(error){access.innerHTML='<div class="ca-empty">Imeshindikana kuthibitisha Admin: '+esc(error.message)+'</div>';}
}
$("#ca-form").addEventListener("submit",saveCategory);
$("#ca-new").addEventListener("click",resetForm);
$("#ca-cancel").addEventListener("click",resetForm);
$("#ca-filter").addEventListener("input",renderList);
$("#ca-home-only").addEventListener("change",renderList);
$("#ca-refresh").addEventListener("click",loadAnalytics);
$("#ca-list").addEventListener("click",event=>{
  const edit=event.target.closest("[data-edit]");if(edit)return editRow(edit.dataset.edit);
  const toggle=event.target.closest("[data-toggle]");if(toggle)return void toggleActive(toggle.dataset.toggle);
  const move=event.target.closest("[data-move]");if(move){const id=move.closest("[data-row-id]")?.dataset.rowId;return void moveRow(id,Number(move.dataset.move));}
});
$("#ca-list").addEventListener("dragstart",event=>{const row=event.target.closest("[data-row-id]");if(row){draggingId=row.dataset.rowId;event.dataTransfer.effectAllowed="move";}});
$("#ca-list").addEventListener("dragover",event=>{if(event.target.closest("[data-row-id]"))event.preventDefault();});
$("#ca-list").addEventListener("drop",event=>{const row=event.target.closest("[data-row-id]");if(row){event.preventDefault();void reorderDrop(row.dataset.rowId);}draggingId=null;});
$("#ca-form").elements.name.addEventListener("input",event=>{const slug=$("#ca-form").elements.slug;if(!$("#ca-form").elements.id.value||!slug.value)slug.value=slugify(event.target.value);});
void init();
