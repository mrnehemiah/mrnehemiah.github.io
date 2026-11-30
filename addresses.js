import { supabase } from "./supabase.js";
const app=document.getElementById("addresses-app");
const returnToCheckout=new URLSearchParams(location.search).get("return")==="checkout";
const back=document.getElementById("za-back");if(back){back.href=returnToCheckout?"./checkout.html":"./profile.html";back.textContent=returnToCheckout?"‹ Rudi Checkout":"‹ Rudi";}
const lang=localStorage.getItem("zune_language")==="en"?"en":"sw";
const sw={title:"Anwani Zangu",sub:"Hifadhi maeneo unayopokea oda.",add:"+ Ongeza anwani",empty:"Bado huna anwani",emptySub:"Ongeza anwani ya kupokea oda zako.",edit:"Hariri",makeDefault:"Weka kuu",remove:"Futa",recipient:"Jina la mpokeaji",phone:"Namba ya simu",country:"Nchi",region:"Mkoa",district:"Wilaya",ward:"Kata",street:"Mtaa / Kijiji / Barabara",landmark:"Alama ya karibu (hiari)",notes:"Maelekezo ya ziada (hiari)",gps:"Tumia GPS – Jaza eneo moja kwa moja",fill:"Jaza anwani kutoka kwenye alama",mapHelp:"Buruta pini au gusa ramani kuweka eneo sahihi.",streets:"Ramani",satellite:"Satellite",mapKeyMissing:"Ramani inahitaji API key ya MapTiler. Weka key kwenye maptiler-config.js.",coords:"Coordinates",save:"Hifadhi anwani",cancel:"Ghairi",default:"Weka hii kuwa anwani yangu kuu",locating:"Inatafuta eneo lako…",located:"GPS imefanikiwa. Inajaza taarifa za eneo…",geocode:"Taarifa za eneo zimejazwa. Kagua kisha hifadhi.",gpsFail:"Imeshindikana kupata eneo. Ruhusu GPS kwenye simu kisha jaribu tena.",geoFail:"Majina ya eneo hayakupatikana yote. Jaza sehemu zilizo wazi mwenyewe.",saved:"Anwani imehifadhiwa.",deleted:"Anwani imefutwa.",confirmDelete:"Una uhakika unataka kufuta anwani hii? Hatua hii haiwezi kutenduliwa.",confirmDeleteTitle:"Futa anwani?",confirmDeleteAction:"Futa anwani",error:"Imeshindikana kuhifadhi anwani."};
const en={title:"My Addresses",sub:"Save the places where you receive orders.",add:"+ Add address",empty:"No saved addresses yet",emptySub:"Add an address for receiving your orders.",edit:"Edit",makeDefault:"Make default",remove:"Delete",recipient:"Recipient name",phone:"Phone number",country:"Country",region:"Region",district:"District",ward:"Ward",street:"Street / Village / Road",landmark:"Nearby landmark (optional)",notes:"Extra instructions (optional)",gps:"Use GPS – Fill location automatically",fill:"Fill address from map pin",mapHelp:"Drag the pin or tap the map to set the exact place.",streets:"Map",satellite:"Satellite",mapKeyMissing:"The map needs a MapTiler API key. Add it in maptiler-config.js.",coords:"Coordinates",save:"Save address",cancel:"Cancel",default:"Make this my default address",locating:"Finding your location…",located:"GPS acquired. Filling location details…",gpsFail:"Could not get your location. Allow GPS access and try again.",geoFail:"Some place names were unavailable. Fill the empty fields manually.",saved:"Address saved.",deleted:"Address deleted.",confirmDelete:"Are you sure you want to delete this address? This action cannot be undone.",confirmDeleteTitle:"Delete address?",confirmDeleteAction:"Delete address",error:"Unable to save address."};
const t=k=>(lang==="en"?en:sw)[k]||k,esc=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
let user=null,addresses=[],editing=null,map=null,marker=null,point=null,geocodeTimer=null,geocodeController=null,geocodeRequest=0,maplibre=null,mapStyle="streets";
function field(name,label,value="",type="text",required=true){return '<label class="za-field">'+label+'<input name="'+name+'" type="'+type+'" maxlength="180" '+(required?"required":"")+' value="'+esc(value)+'"></label>'}
function render(){app.setAttribute("aria-busy","false");app.innerHTML='<div class="za-head"><div><span class="za-kicker">ⓏⓊⓃⒺ MARKETPLACE</span><h1>'+t("title")+'</h1><p>'+t("sub")+'</p></div><button class="za-btn" id="za-add">'+t("add")+'</button></div><section id="za-list">'+(addresses.length?addresses.map(card).join(""):'<div class="za-card za-empty"><div class="za-empty-icon">📍</div><b>'+t("empty")+'</b><p class="za-muted">'+t("emptySub")+'</p></div>')+'</section><section id="za-editor"></section>';
document.getElementById("za-add").onclick=()=>showForm();app.querySelectorAll("[data-edit]").forEach(b=>b.onclick=()=>showForm(addresses.find(a=>a.id===b.dataset.edit)));app.querySelectorAll("[data-default]").forEach(b=>b.onclick=()=>setDefault(b.dataset.default));app.querySelectorAll("[data-delete]").forEach(b=>b.onclick=()=>removeAddress(b.dataset.delete));}
function card(a){return '<article class="za-card za-address"><div><strong>'+esc(a.recipient_name)+(a.is_default?'<span class="za-default">ANWANI KUU</span>':'')+'</strong><p>'+esc([a.phone,a.street,a.ward,a.district,a.region,a.country].filter(Boolean).join(", "))+(a.landmark?" · "+esc(a.landmark):"")+'</p>'+(a.latitude&&a.longitude?'<span class="za-coordinate">'+Number(a.latitude).toFixed(5)+', '+Number(a.longitude).toFixed(5)+'</span>':'')+'</div><div class="za-actions"><button data-edit="'+a.id+'">'+t("edit")+'</button><button data-default="'+a.id+'">'+t("makeDefault")+'</button><button data-delete="'+a.id+'">'+t("remove")+'</button></div></article>'}
function showForm(a=null){editing=a||null;point=a?.latitude&&a?.longitude?{lat:Number(a.latitude),lng:Number(a.longitude)}:null;document.getElementById("za-editor").innerHTML='<div class="za-card"><h2>'+(a?t("edit"):t("add"))+'</h2><form id="za-form" class="za-form">'+field("recipient_name",t("recipient"),a?.recipient_name||"")+field("phone",t("phone"),a?.phone||"","tel")+field("country",t("country"),a?.country||"Tanzania")+field("region",t("region"),a?.region||"")+field("district",t("district"),a?.district||"")+field("ward",t("ward"),a?.ward||"")+field("street",t("street"),a?.street||"")+field("landmark",t("landmark"),a?.landmark||"", "text",false)+'<label class="za-field za-wide">'+t("notes")+'<textarea name="delivery_notes">'+esc(a?.delivery_notes||"")+'</textarea></label><div class="za-wide"><div class="za-map-style" role="group" aria-label="Map style"><button class="za-map-style-btn active" type="button" data-map-style="streets">'+t("streets")+'</button><button class="za-map-style-btn" type="button" data-map-style="satellite">'+t("satellite")+'</button></div><div class="za-map-tools"><button class="za-btn" type="button" id="za-gps">'+t("gps")+'</button><button class="za-btn secondary" type="button" id="za-fill">'+t("fill")+'</button><span class="za-coordinate" id="za-coords">'+(point?point.lat.toFixed(5)+", "+point.lng.toFixed(5):t("mapHelp"))+'</span></div><div id="za-map" class="za-map"></div><p class="za-muted">'+t("mapHelp")+'</p><p class="za-status" id="za-status"></p></div><label class="za-field za-wide"><span><input type="checkbox" name="is_default" '+(a?.is_default||!addresses.length?"checked":"")+'> '+t("default")+'</span></label><div class="za-form-actions za-wide"><button class="za-btn" type="submit">'+t("save")+'</button><button class="za-btn secondary" type="button" id="za-cancel">'+t("cancel")+'</button></div></form></div>';
const editor=document.getElementById("za-editor");document.getElementById("za-cancel").onclick=()=>{editor.innerHTML="";editing=null;map=null;marker=null;point=null};document.getElementById("za-form").onsubmit=save;
initMap().catch(err=>{console.error("ZUNE MapTiler:",err);const el=document.getElementById("za-map");if(el)el.innerHTML="<div class=\"za-map-error\">"+esc(t("mapKeyMissing"))+"</div>"});
document.getElementById("za-gps").onclick=locate;document.getElementById("za-fill").onclick=()=>point?reverseGeocode(point.lat,point.lng):status(t("gpsFail"),true);}
function status(msg,bad=false){const el=document.getElementById("za-status");if(el){el.textContent=msg;el.style.color=bad?"#b33":"#087a55"}}
function setPoint(lat,lng,move=true){
point={lat:Number(lat),lng:Number(lng)};
if(map&&maplibre)placeMarker(lat,lng,move);
const c=document.getElementById("za-coords");if(c)c.textContent=lat.toFixed(6)+", "+lng.toFixed(6);
// Clear old location values immediately so a failed lookup cannot leave a mismatched address.
for(const k of ["country","region","district","ward","street"]){const input=document.querySelector('#za-form [name="'+k+'"]');if(input)input.value="";}
if(geocodeTimer)clearTimeout(geocodeTimer);
geocodeTimer=setTimeout(()=>reverseGeocode(point.lat,point.lng),1000);
}
async function locate(){if(!navigator.geolocation){status(t("gpsFail"),true);return}status(t("locating"));navigator.geolocation.getCurrentPosition(pos=>{setPoint(pos.coords.latitude,pos.coords.longitude);map?.flyTo({center:[point.lng,point.lat],zoom:17});status(t("located"))},err=>status(t("gpsFail"),true),{enableHighAccuracy:true,timeout:20000,maximumAge:30000})}
async function reverseGeocode(lat,lon){
if(geocodeTimer){clearTimeout(geocodeTimer);geocodeTimer=null}
if(geocodeController)geocodeController.abort();
const requestId=++geocodeRequest;
geocodeController=new AbortController();
const key=window.ZUNE_MAPTILER_KEY||"";
if(!key){status(t("mapKeyMissing"),true);return}
status(t("located"));
try{
 const url="https://api.maptiler.com/geocoding/"+encodeURIComponent(lon)+","+encodeURIComponent(lat)+".json?language="+(lang==="en"?"en":"sw,en")+"&key="+encodeURIComponent(key);
 const res=await fetch(url,{signal:geocodeController.signal});
 if(!res.ok)throw new Error("MapTiler geocoding unavailable ("+res.status+")");
 const data=await res.json();
 if(requestId!==geocodeRequest)return;
 const features=Array.isArray(data.features)?data.features:[];
 const typeOf=f=>Array.isArray(f.place_type)?f.place_type:(Array.isArray(f.properties?.place_type)?f.properties.place_type:[]);
 const find=prefixes=>{for(const f of features){const types=typeOf(f);if(types.some(x=>prefixes.includes(x))||prefixes.some(x=>String(f.id||"").startsWith(x+".")))return f.text||f.place_name||"";}return "";};
 const contexts=features.flatMap(f=>Array.isArray(f.context)?f.context:[]);
 const ctx=prefixes=>{const f=contexts.find(x=>prefixes.some(p=>String(x.id||"").startsWith(p+".")));return f?.text||"";};
 const main=features.find(f=>typeOf(f).some(x=>["address","road","street"].includes(x)))||features[0]||{};
 const values={
  country:ctx(["country"])||find(["country"]),
  region:ctx(["region"])||find(["region"]),
  district:ctx(["district","county","municipality"])||find(["district","county","municipality"]),
  ward:ctx(["neighborhood","locality","place","suburb"])||find(["neighborhood","locality","place"]),
  street:[main.address,main.text].filter(Boolean).join(" ").trim()
 };
 if(!values.street)values.street=find(["road","address","street"]);
 if(!values.ward)values.ward=ctx(["locality","place"])||find(["locality","place"]);
 for(const [k,v] of Object.entries(values)){const input=document.querySelector('#za-form [name="'+k+'"]');if(input&&v)input.value=v;}
 const missing=["region","district","ward","street"].some(k=>!values[k]);
 status(missing?t("geoFail"):t("geocode"),missing);
}catch(e){if(e.name==="AbortError"||requestId!==geocodeRequest)return;status(t("geoFail"),true);}
}
async function initMap(){
 const key=window.ZUNE_MAPTILER_KEY||"";
 const el=document.getElementById("za-map");
 if(!el)return;
 if(!key){el.innerHTML='<div class="za-map-error">'+esc(t("mapKeyMissing"))+'</div>';return}
 maplibre=await import("https://unpkg.com/maplibre-gl@6.11.2/dist/maplibre-gl.mjs");
 const center=point?[point.lng,point.lat]:[39.2083,-6.7924];
 map=new maplibre.Map({container:el,style:mapStyleUrl(mapStyle,key),center,zoom:point?16:10,attributionControl:true,cooperativeGestures:true});
 map.addControl(new maplibre.NavigationControl({showCompass:true}),"top-right");
 map.on("load",()=>{
  if(point)placeMarker(point.lat,point.lng,false);
  map.on("click",e=>setPoint(e.lngLat.lat,e.lngLat.lng));
  setTimeout(()=>map.resize(),150);
 });
 document.querySelectorAll("[data-map-style]").forEach(btn=>btn.addEventListener("click",()=>{
  mapStyle=btn.dataset.mapStyle;
  document.querySelectorAll("[data-map-style]").forEach(b=>b.classList.toggle("active",b===btn));
  const centerNow=map.getCenter(),zoomNow=map.getZoom();
  map.setStyle(mapStyleUrl(mapStyle,key));
  map.once("style.load",()=>{map.jumpTo({center:centerNow,zoom:zoomNow});if(point)placeMarker(point.lat,point.lng,false)});
 }));
}
function mapStyleUrl(style,key){const id=style==="satellite"?"satellite":"streets-v4";return "https://api.maptiler.com/maps/"+id+"/style.json?key="+encodeURIComponent(key)}
function placeMarker(lat,lng,move=true){
 if(!map||!maplibre)return;
 if(!marker){marker=new maplibre.Marker({color:"#087a55",draggable:true}).setLngLat([lng,lat]).addTo(map);marker.on("dragend",()=>{const p=marker.getLngLat();setPoint(p.lat,p.lng,false)})}
 else marker.setLngLat([lng,lat]);
 if(move)map.flyTo({center:[lng,lat],zoom:16});
}
async function save(e){e.preventDefault();const f=new FormData(e.currentTarget);const payload={user_id:user.id,recipient_name:String(f.get("recipient_name")||"").trim(),phone:String(f.get("phone")||"").trim(),country:String(f.get("country")||"").trim(),region:String(f.get("region")||"").trim(),district:String(f.get("district")||"").trim(),ward:String(f.get("ward")||"").trim(),street:String(f.get("street")||"").trim(),landmark:String(f.get("landmark")||"").trim()||null,delivery_notes:String(f.get("delivery_notes")||"").trim()||null,is_default:f.get("is_default")==="on",latitude:point?.lat??editing?.latitude??null,longitude:point?.lng??editing?.longitude??null};if(!payload.recipient_name||!payload.phone||!payload.country||!payload.region||!payload.district||!payload.ward||!payload.street){status("Jaza sehemu zote zinazohitajika.",true);return}try{if(payload.is_default){const {error}=await supabase.from("delivery_addresses").update({is_default:false}).eq("user_id",user.id);if(error)throw error}let result;if(editing)result=await supabase.from("delivery_addresses").update(payload).eq("id",editing.id).eq("user_id",user.id);else result=await supabase.from("delivery_addresses").insert(payload);if(result.error)throw result.error;await load();document.getElementById("za-editor").innerHTML="";editing=null;point=null;map=null;marker=null;alert(t("saved"))}catch(err){status(err.message||t("error"),true)}}
async function setDefault(id){const a=await supabase.from("delivery_addresses").update({is_default:false}).eq("user_id",user.id);if(a.error){alert(a.error.message);return}const b=await supabase.from("delivery_addresses").update({is_default:true}).eq("id",id).eq("user_id",user.id);if(b.error){alert(b.error.message);return}await load()}
async function removeAddress(id){const accepted=await window.ZUNE_DIALOG.confirm(t("confirmDelete"),{title:t("confirmDeleteTitle"),confirmText:t("confirmDeleteAction"),cancelText:t("cancel"),danger:true,kind:"warning"});if(!accepted)return;const {error}=await supabase.from("delivery_addresses").delete().eq("id",id).eq("user_id",user.id);if(error){await window.ZUNE_DIALOG.error(error.message,{title:t("error")});return}await load();await window.ZUNE_DIALOG.success(t("deleted"),{title:t("success")})}
async function load(){const {data,error}=await supabase.from("delivery_addresses").select("*").eq("user_id",user.id).order("is_default",{ascending:false}).order("created_at",{ascending:false});if(error)throw error;addresses=data||[];render()}
async function start(){const {data:{user:u},error}=await supabase.auth.getUser();if(error)throw error;if(!u){app.innerHTML='<div class="za-card za-empty"><h2>Ingia kwenye ZUNE kwanza</h2><a href="./index.html">Rudi sokoni</a></div>';return}user=u;await load()}
start().catch(e=>{console.error("ZUNE addresses:",e);app.innerHTML='<div class="za-card za-empty"><h2>'+t("error")+'</h2><p>'+esc(e.message)+'</p><a href="./profile.html">Rudi kwenye wasifu</a></div>'});