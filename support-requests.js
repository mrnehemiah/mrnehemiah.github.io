import {supabase} from "./supabase.js";
const host=document.getElementById("tickets"),stats=document.getElementById("support-stats"),empty=document.getElementById("support-empty"),errorBox=document.getElementById("support-error"),search=document.getElementById("ticket-search"),filter=document.getElementById("ticket-filter");
const names={order:"Oda",payment:"Malipo",delivery:"Delivery",account:"Akaunti",product:"Bidhaa",other:"Mengineyo",refund:"Marejesho",verification:"Verification",seller:"Matatizo ya muuzaji",technical:"Tatizo la kiufundi"};
const states={pending:{label:"Linasubiri",className:"pending",group:"waiting"},open:{label:"Limepokelewa",className:"pending",group:"active"},in_progress:{label:"Linafanyiwa kazi",className:"progress",group:"active"},processing:{label:"Linafanyiwa kazi",className:"progress",group:"active"},waiting_for_user:{label:"Tunahitaji majibu yako",className:"waiting",group:"waiting"},resolved:{label:"Limetatuliwa",className:"resolved",group:"resolved"},closed:{label:"Limefungwa",className:"closed",group:"closed"}};
const esc=value=>String(value??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const date=value=>value?new Intl.DateTimeFormat("sw-TZ",{day:"numeric",month:"short",year:"numeric",hour:"2-digit",minute:"2-digit"}).format(new Date(value)):"—";
let tickets=[];
function stateOf(value){return states[String(value||"pending").toLowerCase()]||{label:"Linasubiri",className:"pending",group:"waiting"};}
function shortId(id){const value=String(id||"");return value.length>13?value.slice(0,8).toUpperCase():value.toUpperCase();}
function renderStats(){
 const total=tickets.length,active=tickets.filter(t=>stateOf(t.status).group==="active").length,waiting=tickets.filter(t=>stateOf(t.status).group==="waiting").length,resolved=tickets.filter(t=>stateOf(t.status).group==="resolved").length;
 const values=[["▤",total,"Total Requests"],["◷",active,"In Progress"],["◉",waiting,"Waiting for You"],["✓",resolved,"Resolved"]];
 stats.innerHTML=values.map(([icon,value,label])=>'<article class="support-stat"><span class="support-stat-icon">'+icon+'</span><b>'+value+'</b><small>'+label+'</small></article>').join("");
}
function card(ticket){
 const state=stateOf(ticket.status),category=names[ticket.category]||ticket.category||"Msaada",id=String(ticket.id);
 const snippet=String(ticket.message||"").trim();
 return '<a class="support-ticket-card" href="./support-ticket.html?id='+encodeURIComponent(id)+'"><span class="support-ticket-symbol">✉</span><span class="support-ticket-content"><span class="support-ticket-top"><b>'+esc(category)+'</b><span class="support-status '+state.className+'">'+esc(state.label)+'</span></span><span class="support-ticket-message">'+esc(snippet)+'</span><span class="support-ticket-meta"><span>Ticket #'+esc(shortId(id))+'</span><span>'+esc(date(ticket.updated_at||ticket.created_at))+'</span></span></span><span class="support-ticket-chevron">›</span></a>';
}
function renderList(){
 const query=search.value.trim().toLocaleLowerCase(),selected=filter.value;
 const filtered=tickets.filter(ticket=>{
  const state=stateOf(ticket.status),haystack=[ticket.id,names[ticket.category]||ticket.category,ticket.message].join(" ").toLocaleLowerCase();
  return (!query||haystack.includes(query))&&(selected==="all"||state.group===selected);
 });
 empty.hidden=tickets.length!==0||query!==""||selected!=="all";
 host.hidden=filtered.length===0;
 if(filtered.length){host.innerHTML=filtered.map(card).join("");}
 else host.innerHTML="";
 if(tickets.length&&filtered.length===0){host.hidden=false;host.innerHTML='<div class="support-no-results"><b>Hakuna ombi lililopatikana</b><p>Badilisha maneno ya utafutaji au kichujio.</p></div>';}
}
async function load(){
 host.hidden=false;empty.hidden=true;errorBox.hidden=true;host.innerHTML='<div class="support-loading"><span></span>Inapakia maombi yako...</div>';
 const {data:{user},error:authError}=await supabase.auth.getUser();
 if(authError)throw authError;
 if(!user){location.replace("./index.html");return;}
 const {data,error}=await supabase.from("support_tickets").select("id,category,message,status,admin_reply,created_at,updated_at").eq("user_id",user.id).order("created_at",{ascending:false}).limit(200);
 if(error)throw error;
 tickets=data||[];renderStats();renderList();
}
search.addEventListener("input",renderList);filter.addEventListener("change",renderList);
document.getElementById("support-retry").addEventListener("click",()=>load().catch(showError));
function showError(err){console.error("ZUNE My Support Requests:",err);host.hidden=true;empty.hidden=true;errorBox.hidden=false;}
load().catch(showError);
