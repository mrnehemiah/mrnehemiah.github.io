import { supabase } from "./supabase.js";

const root=document.getElementById("support-tickets");
const form=document.getElementById("support-form");
const submitButton=document.getElementById("support-submit");
const messageNode=document.getElementById("support-message");
const ticketCount=document.getElementById("ticket-count");
const PAGE_SIZE=3;
const esc=value=>String(value??"").replace(/[&<>"']/g,char=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[char]));
const date=value=>value?new Intl.DateTimeFormat("sw-TZ",{dateStyle:"medium",timeStyle:"short"}).format(new Date(value)):"—";
const categories={order:"Oda",payment:"Malipo",delivery:"Delivery",account:"Akaunti",product:"Bidhaa",other:"Mengineyo"};
const statuses={
 pending:{label:"Linasubiri",className:"pending"},
 open:{label:"Limepokelewa",className:"pending"},
 in_progress:{label:"Linafanyiwa kazi",className:"progress"},
 processing:{label:"Linafanyiwa kazi",className:"progress"},
 resolved:{label:"Limetatuliwa",className:"resolved"},
 closed:{label:"Limefungwa",className:"closed"}
};
let user=null;
let profile=null;
let nextOffset=0;
let loadedCount=0;
let loadingMore=false;

function statusFor(value){
 const key=String(value||"pending").toLowerCase();
 return statuses[key]||{label:key.replaceAll("_"," "),className:"pending"};
}

function ticketMarkup(ticket){
 const status=statusFor(ticket.status);
 const shortId=String(ticket.id||"").split("-")[0].toUpperCase();
 return '<article class="zhc-ticket"><div class="zhc-ticket-top"><div><span class="zhc-ticket-ref">OMBI #'+esc(shortId)+'</span><b>'+esc(categories[ticket.category]||ticket.category||"Msaada")+'</b></div><span class="zhc-status '+esc(status.className)+'">'+esc(status.label)+'</span></div><p class="zhc-ticket-message">'+esc(ticket.message)+'</p><div class="zhc-ticket-meta"><span>Imetumwa '+esc(date(ticket.created_at))+'</span><span>Imesasishwa '+esc(date(ticket.updated_at))+'</span></div>'+(ticket.admin_reply?'<div class="zhc-reply"><b><span>Ⓩ</span> Jibu kutoka ZUNE</b><p>'+esc(ticket.admin_reply)+'</p></div>':'<div class="zhc-awaiting">Timu ya ZUNE bado haijaongeza jibu kwenye ombi hili.</div>')+'</article>';
}

function updatePagination(hasMore){
 document.getElementById("support-load-more")?.remove();
 if(!hasMore)return;
 const button=document.createElement("button");
 button.type="button";
 button.id="support-load-more";
 button.className="zhc-submit zhc-load-more";
 button.innerHTML='<span>Onyesha maombi mengine</span><b>↓</b>';
 button.addEventListener("click",loadMore);
 root.append(button);
}

async function fetchPage(offset){
 const {data,error}=await supabase.from("support_tickets")
  .select("id,category,message,status,admin_reply,created_at,updated_at")
  .eq("user_id",user.id)
  .order("created_at",{ascending:false})
  .range(offset,offset+PAGE_SIZE);
 if(error)throw error;
 return data||[];
}

async function loadTickets(){
 root.innerHTML='<div class="zhc-loading"><span></span>Inapakia maombi yako...</div>';
 nextOffset=0;
 loadedCount=0;
 const data=await fetchPage(0);
 const visible=data.slice(0,PAGE_SIZE);
 ticketCount.textContent=String(visible.length)+(data.length>PAGE_SIZE?"+":"");
 if(!visible.length){
  root.innerHTML='<div class="zhc-empty"><span>✉</span><b>Bado hujatuma ombi</b><p>Ukipata changamoto, tumia fomu iliyo juu kuwasiliana na timu ya ZUNE.</p></div>';
  return;
 }
 root.innerHTML=visible.map(ticketMarkup).join("");
 loadedCount=visible.length;
 nextOffset=visible.length;
 updatePagination(data.length>PAGE_SIZE);
}

async function loadMore(){
 if(loadingMore)return;
 const button=document.getElementById("support-load-more");
 loadingMore=true;
 if(button){button.disabled=true;button.querySelector("span").textContent="Inapakia...";}
 try{
  const data=await fetchPage(nextOffset);
  const visible=data.slice(0,PAGE_SIZE);
  visible.forEach(ticket=>root.insertAdjacentHTML("beforeend",ticketMarkup(ticket)));
  loadedCount+=visible.length;
  nextOffset+=visible.length;
  ticketCount.textContent=String(loadedCount)+(data.length>PAGE_SIZE?"+":"");
  updatePagination(data.length>PAGE_SIZE);
 }catch(error){
  console.error("ZUNE support ticket pagination:",error);
  if(button){button.disabled=false;button.querySelector("span").textContent="Imeshindikana — jaribu tena";}
 }finally{loadingMore=false;}
}

async function submitTicket(event){
 event.preventDefault();
 const values=new FormData(form);
 const category=String(values.get("category")||"other");
 const body=String(values.get("message")||"").trim();
 if(body.length<10){messageNode.textContent="Tafadhali eleza changamoto kwa angalau herufi 10.";return;}
 submitButton.disabled=true;
 submitButton.querySelector("span").textContent="Inatuma ombi...";
 messageNode.textContent="";
 try{
  const {error}=await supabase.from("support_tickets").insert({
   user_id:user.id,
   customer_name:profile?.full_name||user.email||"ZUNE Customer",
   category,
   message:body
  });
  if(error)throw error;
  form.reset();
  messageNode.textContent="Ombi lako limepokelewa na limehifadhiwa kwenye maombi yako.";
  await loadTickets();
  document.querySelector(".zhc-ticket-panel")?.scrollIntoView({behavior:"smooth",block:"start"});
 }catch(error){
  console.error("ZUNE support ticket submission:",error);
  messageNode.textContent="Imeshindikana kutuma ombi kwa sasa. Tafadhali jaribu tena au tumia WhatsApp Support.";
 }finally{
  submitButton.disabled=false;
  submitButton.querySelector("span").textContent="Tuma ombi la msaada";
 }
}

async function init(){
 const {data:{user:current},error}=await supabase.auth.getUser();
 if(error)throw error;
 if(!current){location.href="./index.html";return;}
 user=current;
 const {data,error:profileError}=await supabase.from("profiles").select("full_name").eq("id",user.id).maybeSingle();
 if(profileError)throw profileError;
 profile=data||{};
 form.addEventListener("submit",submitTicket);
 document.querySelectorAll("[data-topic]").forEach(link=>link.addEventListener("click",()=>{
  const category=document.getElementById("support-category");
  if(category)category.value=link.dataset.topic||"other";
 }));
 await loadTickets();
}

init().catch(error=>{
 console.error("ZUNE Help Center:",error);
 root.innerHTML='<div class="zhc-load-error"><b>Imeshindikana kupakia maombi yako</b><p>Jaribu tena. Unaweza pia kuwasiliana na timu ya ZUNE kupitia WhatsApp Support.</p><button type="button" id="support-retry">Jaribu tena</button></div>';
 document.getElementById("support-retry")?.addEventListener("click",()=>loadTickets().catch(()=>{root.innerHTML='<p class="zhc-load-error">Bado imeshindikana kupakia. Jaribu tena baadaye.</p>';}));
});
