import { supabase } from "./supabase.js";

const app=document.getElementById("orders-app");
let currentFilter="all",orders=[],checkouts=[],deliveries=[],items=[],deliveryEvents=[],returns=[],rewardLedger=[],hasLoaded=false,refreshBusy=false,loadPromise=null;
const lang=localStorage.getItem("zune_language")==="en"?"en":"sw";
const sw={
 title:"Oda zangu",subtitle:"Orodha ya manunuzi yako na hali ya kila oda.",all:"Zote",pending:"Inasubiri",confirmed:"Imethibitishwa",in_progress:"Zinaendelea",completed:"Imekamilika",cancelled:"Imeghairiwa",empty:"Bado huna oda",emptyText:"Bidhaa utakazonunua zitaonekana hapa pamoja na taarifa za ufuatiliaji.",shop:"Endelea kununua",loading:"Inapakia oda zako...",error:"Imeshindikana kupakia oda zako.",retry:"Jaribu tena",order:"Oda",placed:"Tarehe ya oda",qty:"Idadi",total:"Jumla ya oda",payment:"Malipo",paymentStatus:"Hali ya malipo",delivery:"Usafirishaji",address:"Anwani ya kufikishiwa",recipient:"Mpokeaji",phone:"Simu",method:"Njia ya malipo",tracking:"Hali ya usafirishaji",details:"Taarifa zaidi",hide:"Ficha taarifa",noPayment:"Haijawekwa",notAvailable:"Bado hakuna taarifa",paid:"Imelipwa",failed:"Imeshindikana",shipped:"Imesafirishwa",delivered:"Imefikishwa",inTransit:"Inaendelea",notFound:"Hakuna oda katika kundi hili."
};
const en={title:"My orders",subtitle:"Your purchases and the latest status of each order.",all:"All",pending:"Pending",confirmed:"Confirmed",in_progress:"In progress",completed:"Completed",cancelled:"Cancelled",empty:"No orders yet",emptyText:"Products you purchase will appear here with their order and delivery details.",shop:"Continue shopping",loading:"Loading your orders...",error:"Unable to load your orders.",retry:"Try again",order:"Order",placed:"Order date",qty:"Quantity",total:"Order total",payment:"Payment",paymentStatus:"Payment status",delivery:"Delivery",address:"Delivery address",recipient:"Recipient",phone:"Phone",method:"Payment method",tracking:"Delivery status",details:"More details",hide:"Hide details",noPayment:"Not specified",notAvailable:"Not available yet",paid:"Paid",failed:"Failed",shipped:"Shipped",delivered:"Delivered",inTransit:"In progress",notFound:"No orders in this group."};
const t=k=>(lang==="en"?en:sw)[k]||k;
const esc=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const money=v=>new Intl.NumberFormat(lang==="en"?"en-TZ":"sw-TZ").format(Number(v||0))+" TSh";
const date=v=>v?new Intl.DateTimeFormat(lang==="en"?"en-TZ":"sw-TZ",{dateStyle:"medium",timeStyle:"short"}).format(new Date(v)):"—";
function statusKey(s){return String(s||"pending").trim().toLowerCase()||"pending";}
function statusLabel(s){const v=statusKey(s);const known=["pending","confirmed","completed","cancelled"];return known.includes(v)?t(v):v.replace(/[_-]+/g," ").replace(/\b\w/g,x=>x.toUpperCase());}
function groupStatus(group){
 const values=group.orders.map(o=>statusKey(o.status));
 if(values.every(v=>v===values[0]))return values[0];
 if(values.includes("pending"))return "pending";
 if(values.includes("confirmed"))return "confirmed";
 if(values.every(v=>v==="completed"))return "completed";
 if(values.every(v=>v==="cancelled"))return "cancelled";
 return "mixed";
}
function groupDeliveryStatus(group){
 const vendorId=group.vendorId;
 const delivery=deliveries.find(d=>d.checkout_id===group.checkoutId&&(!vendorId||d.vendor_id===vendorId))||{};
 return String(delivery.status||"").toLowerCase();
}
function isInProgress(group){
 const ds=groupDeliveryStatus(group);
 return ["assigned","ready_for_pickup","picked_up","in_transit","delivered"].includes(ds)||["confirmed","processing","shipped","in_transit"].includes(groupStatus(group));
}
function buildOrderGroups(){
 const grouped=new Map();
 for(const order of orders){
  const orderItems=items.filter(item=>item.order_id===order.id);
  const vendorId=order.vendor_id||orderItems[0]?.seller_id||order.products?.vendor_id||"";
  const key=order.checkout_id?String(order.checkout_id)+":"+String(vendorId||order.id):"order:"+order.id;
  if(!grouped.has(key))grouped.set(key,{key,checkoutId:order.checkout_id,vendorId,orders:[],items:[]});
  const group=grouped.get(key);group.orders.push(order);
  if(orderItems.length)group.items.push(...orderItems.map(item=>({...item,__order:order})));
  else group.items.push({order_id:order.id,product_name:order.products?.title||"ZUNE Product",quantity:order.quantity,price:Number(order.total_price||0)/Math.max(1,Number(order.quantity)||1),seller_id:vendorId,__order:order});
 }
 return [...grouped.values()].sort((a,b)=>new Date(b.orders[0]?.created_at||0)-new Date(a.orders[0]?.created_at||0));
}
function render(){
 const groups=buildOrderGroups();
 const visible=groups.filter(group=>currentFilter==="all"||(currentFilter==="in_progress"?isInProgress(group):groupStatus(group)===currentFilter));
 const filters=["all","pending","in_progress","completed","cancelled"];
 const inProgressCount=groups.filter(isInProgress).length;
 const completedCount=groups.filter(group=>groupStatus(group)==="completed").length;
 app.setAttribute("aria-busy","false");
 const trackingMode=location.pathname.split("/").pop()==="tracking.html"||location.hash.toLowerCase().includes("tracking");
 const headingTitle=trackingMode?(lang==="en"?"Track your deliveries":"Ufuatiliaji wa oda"):t("title");
 const headingSubtitle=trackingMode?(lang==="en"?"See the latest delivery status and timeline for each order.":"Angalia hali ya usafirishaji na hatua za kila oda."):t("subtitle");
 app.innerHTML='<div class="orders-heading"><div><span class="orders-kicker">ⓏⓊⓃⒺ MARKETPLACE</span><h1>'+headingTitle+'</h1><p>'+headingSubtitle+'</p></div><span class="orders-count">'+groups.length+' '+(lang==="en"?"orders":"oda")+'</span></div><section class="orders-overview" aria-label="Muhtasari wa oda"><article class="orders-stat orders-stat-all"><span class="orders-stat-icon">▣</span><small>'+ (lang==="en"?"All orders":"Oda zote") +'</small><strong>'+groups.length+'</strong></article><article class="orders-stat orders-stat-progress"><span class="orders-stat-icon">↗</span><small>'+ (lang==="en"?"In progress":"Zinaendelea") +'</small><strong>'+inProgressCount+'</strong></article><article class="orders-stat orders-stat-done"><span class="orders-stat-icon">✓</span><small>'+ (lang==="en"?"Completed":"Zilizokamilika") +'</small><strong>'+completedCount+'</strong></article></section><label class="orders-searchbox"><span aria-hidden="true">⌕</span><input type="search" data-orders-search placeholder="'+(lang==="en"?"Search by order number or product":"Tafuta kwa namba ya oda au bidhaa")+'" aria-label="'+(lang==="en"?"Search orders":"Tafuta oda")+'"></label><nav class="orders-filters" aria-label="Chuja oda">'+filters.map(k=>'<button type="button" class="orders-filter '+(currentFilter===k?"active":"")+'" data-filter="'+k+'">'+t(k)+'</button>').join("")+'</nav><section class="orders-list">'+(visible.length?visible.map(orderCard).join(""):'<div class="orders-empty"><div class="orders-empty-icon">🛍️</div><h2>'+(groups.length?t("notFound"):t("empty"))+'</h2><p>'+(!groups.length?t("emptyText"):"")+'</p><a class="orders-primary" href="./index.html">'+t("shop")+'</a></div>')+'</section>'+renderReturnsHistory();
 app.querySelectorAll("[data-filter]").forEach(b=>b.addEventListener("click",()=>{currentFilter=b.dataset.filter;render();}));
 const search=app.querySelector("[data-orders-search]");
 search?.addEventListener("input",()=>{const q=search.value.trim().toLocaleLowerCase();app.querySelectorAll(".order-card").forEach(card=>{card.hidden=!!q&&!card.textContent.toLocaleLowerCase().includes(q);});});
 app.querySelectorAll("[data-order-toggle]").forEach(b=>{const panel=document.getElementById("details-"+b.dataset.orderToggle);b.addEventListener("click",()=>{if(!panel)return;const opening=panel.hidden;panel.hidden=!opening;b.textContent=opening?t("hide"):t("details");});});
 const params=new URLSearchParams(window.location.search);
 const requestedOrderId=params.get("order_id")||params.get("order_uuid");
 const requestedCheckoutId=params.get("checkout_id");
 const requestedPublicId=params.get("public_order_id");
 const requestedOrderNumber=params.get("order_number");
 if(requestedOrderId||requestedCheckoutId||requestedPublicId||requestedOrderNumber){
  const target=groups.find(group=>
   (requestedCheckoutId&&String(group.checkoutId||"")===requestedCheckoutId)||
   group.orders.some(order=>
    (requestedOrderId&&String(order.id)===requestedOrderId)||
    (requestedPublicId&&String(order.public_order_id||"")===requestedPublicId)||
    (requestedOrderNumber&&String(order.order_number||"")===requestedOrderNumber)
   )
  );
  if(target){
   const toggle=[...app.querySelectorAll("[data-order-toggle]")].find(button=>button.dataset.orderToggle===target.key);
   const panel=document.getElementById("details-"+target.key);
   if(panel){
    panel.hidden=false;
    if(toggle)toggle.textContent=t("hide");
    const card=panel.closest(".order-card");
    if(card){card.classList.add("order-notification-target");window.requestAnimationFrame(()=>card.scrollIntoView({behavior:"smooth",block:"center"}));}
   }
  }
 }
 app.querySelectorAll("[data-confirm-delivery]").forEach(b=>b.addEventListener("click",async()=>{
  if(!(await window.ZUNE_DIALOG.confirm("Unathibitisha kuwa umepokea bidhaa? Hatua hii itakamilisha delivery.",{title:"Thibitisha kupokea bidhaa",confirmText:"Nimepokea",cancelText:"Ghairi"})))return;
  b.disabled=true;
  try{
   const {error}=await supabase.rpc("zune_delivery_buyer_confirm_received",{p_delivery_id:b.dataset.confirmDelivery,p_note:"Mnunuzi amethibitisha kupokea bidhaa."});
   if(error)throw error;
   window.alert("Umethibitisha kupokea bidhaa. Delivery imekamilika.");await load();
  }catch(error){b.disabled=false;window.alert(error.message||"Imeshindikana kuthibitisha kupokea bidhaa.");}
 }));
}
function renderReturnsHistory(){if(!returns.length)return '';return '<section class="returns-history"><div><small>ZUNE RETURNS</small><h2>Maombi yangu ya marejesho</h2></div>'+returns.map(r=>'<article><div><b>'+esc(r.product_name)+'</b><small>Oda '+esc(r.order_id)+' · '+date(r.created_at)+'</small></div><span class="return-state">'+esc(String(r.status||'').replace(/_/g,' '))+'</span><strong>'+money(r.requested_refund_amount)+'</strong>'+(r.refund_status?'<small>Refund: '+esc(r.refund_status)+'</small>':'')+(r.admin_note?'<p>'+esc(r.admin_note)+'</p>':'')+'</article>').join('')+'</section>';}
function deliveryEventLabel(type){
 const map={driver_assigned:"Dereva amechaguliwa",seller_handover_confirmed:"Muuzaji amekabidhi mzigo",driver_pickup_confirmed:"Dereva amepokea mzigo",in_transit:"Mzigo uko njiani",driver_marked_delivered:"Dereva amefikisha mzigo",buyer_confirmed_received:"Mnunuzi amethibitisha kupokea",location_updated:"Eneo la dereva limesasishwa"};
 return map[type]||type;
}
function orderCard(group){
 const o=group.orders[0]||{};
 const checkout=checkouts.find(c=>c.id===group.checkoutId)||{};
 const firstCheckoutGroup=group.checkoutId?buildOrderGroups().find(x=>x.checkoutId===group.checkoutId):group;
 const showRewards=!group.checkoutId||firstCheckoutGroup?.key===group.key;
 const checkoutRewards=rewardLedger.filter(x=>x.source_id===group.checkoutId);
 const earnedPoints=checkoutRewards.filter(x=>x.source_type==="completed_checkout"&&x.points>0).reduce((sum,x)=>sum+Number(x.points||0),0);
 const redeemedPoints=checkoutRewards.filter(x=>x.source_type==="checkout_redemption"&&x.points<0).reduce((sum,x)=>sum+Math.abs(Number(x.points||0)),0);
 const vendorId=group.vendorId;
 const delivery=deliveries.find(d=>d.checkout_id===group.checkoutId&&(!vendorId||d.vendor_id===vendorId))||{};
 const status=groupStatus(group),paymentStates=group.orders.map(x=>String(x.payment_status||"pending").toLowerCase());
 const payment=paymentStates.includes("failed")?"failed":paymentStates.every(x=>x==="paid")?"paid":paymentStates.every(x=>x==="refunded")?"refunded":"pending";
 const address=[checkout.delivery_address||o.delivery_address,checkout.ward,checkout.district||o.delivery_district,checkout.region||o.delivery_region,checkout.country].filter(Boolean).join(", ");
 const recipient=checkout.recipient_name||o.recipient_name||"—";
 const phone=checkout.recipient_phone||o.recipient_phone||"—";
 const deliveryStatus=String(delivery.status||"").toLowerCase();
 const deliveryText=deliveryStatus==="completed"?"Mnunuzi amethibitisha kupokea":deliveryStatus==="delivered"?"Dereva amefikisha · thibitisha kupokea":deliveryStatus==="in_transit"?"Mzigo uko njiani":deliveryStatus==="picked_up"?"Dereva amepokea mzigo":deliveryStatus==="ready_for_pickup"?"Muuzaji amekabidhi mzigo":deliveryStatus==="assigned"?"Dereva amechaguliwa":deliveryStatus||t("notAvailable");
 const timeline=deliveryEvents.filter(e=>e.delivery_id===delivery.id).map(e=>'<div class="order-timeline">'+esc(deliveryEventLabel(e.event_type))+' · '+date(e.created_at)+'</div>').join("");
 const gps=delivery.last_latitude!=null&&delivery.last_longitude!=null?'<a target="_blank" rel="noopener noreferrer" href="https://www.openstreetmap.org/?mlat='+Number(delivery.last_latitude)+'&mlon='+Number(delivery.last_longitude)+'#map=16/'+Number(delivery.last_latitude)+'/'+Number(delivery.last_longitude)+'">Angalia eneo la dereva kwenye ramani ↗</a>':'';
 const destinationMap=checkout.latitude!=null&&checkout.longitude!=null?'<a target="_blank" rel="noopener noreferrer" href="https://www.openstreetmap.org/?mlat='+Number(checkout.latitude)+'&mlon='+Number(checkout.longitude)+'#map=16/'+Number(checkout.latitude)+'/'+Number(checkout.longitude)+'">Angalia anwani ya kufikishia kwenye ramani ↗</a>':'';
 const confirm=deliveryStatus==="delivered"?'<button class="orders-primary" type="button" data-confirm-delivery="'+esc(delivery.id)+'">Nimem pokea bidhaa · Thibitisha</button>':"";
 const liveTracking=delivery.id?'<a class="orders-live-track orders-live-track-prominent" href="./delivery.html?delivery_id='+encodeURIComponent(delivery.id)+'" aria-label="Fuatilia delivery yako moja kwa moja">📍 Fuatilia Live Delivery <span>↗</span></a>':"";
 const total=group.orders.reduce((sum,row)=>sum+Number(row.total_price||0),0);
 const qty=group.items.reduce((sum,item)=>sum+Number(item.quantity||0),0);
 const productsHtml=group.items.map(item=>{
  const source=item.__order||group.orders.find(row=>row.id===item.order_id)||o;
  const product=source.products||{};
  const name=item.product_name||product.title||"ZUNE Product";
  const image=product.image_url||"";
  const variantLabel=item.variant_label||source.variant_label||"";
  const quantity=Number(item.quantity||source.quantity||1);
  const unitPrice=Number(item.price??(Number(source.total_price||0)/Math.max(1,Number(source.quantity)||1)));
  const itemReturns=returns.filter(r=>r.order_item_id===item.id);
  const reservedQty=itemReturns.filter(r=>r.status!=="rejected").reduce((sum,r)=>sum+Number(r.quantity||0),0);
  const remainingQty=Math.max(0,quantity-reservedQty);
  const priorRequests=itemReturns.length?'<div class="order-return-history">'+itemReturns.map(r=>'<span class="order-return-chip">'+esc(String(r.status||"requested").replace(/_/g," "))+' · '+Number(r.quantity||0)+' '+(lang==="en"?"item(s)":"bidhaa")+'</span>').join("")+'</div>':"";
  const returnEligible=String(source.payment_status||"").toLowerCase()==="paid"&&item.id&&remainingQty>0;
  const returnForm=returnEligible?'<details class="order-return"><summary><span>↶</span> '+(lang==="en"?"Request return / refund":"Omba kurejesha bidhaa / Refund")+'</summary><div class="order-return-intro">'+(lang==="en"?"Submit a request for this item only.":"Tuma ombi la bidhaa hii pekee.")+' <b>'+(lang==="en"?"Available quantity: ":"Idadi inayoweza kurejeshwa: ")+remainingQty+'</b></div><form data-return-form data-order-item-id="'+esc(item.id)+'" data-unit-price="'+unitPrice+'" data-remaining="'+remainingQty+'"><label>'+(lang==="en"?"Quantity to return":"Idadi ya kurejesha")+'<input name="quantity" type="number" min="1" max="'+remainingQty+'" value="1" required><small class="order-return-estimate">'+(lang==="en"?"Estimated refund: ":"Makadirio ya refund: ")+money(unitPrice)+'</small></label><label>'+(lang==="en"?"Reason":"Sababu")+'<select name="reason" required><option value="damaged">'+(lang==="en"?"Item damaged":"Bidhaa imeharibika")+'</option><option value="wrong_item">'+(lang==="en"?"Wrong item received":"Nimeletewa bidhaa tofauti")+'</option><option value="not_as_described">'+(lang==="en"?"Not as described":"Haifanani na maelezo")+'</option><option value="missing_parts">'+(lang==="en"?"Missing parts/accessories":"Vipande/vifaa vinakosekana")+'</option><option value="changed_mind">'+(lang==="en"?"Changed my mind":"Nimebadili mawazo")+'</option><option value="other">'+(lang==="en"?"Other reason":"Sababu nyingine")+'</option></select></label><label>'+(lang==="en"?"Explain the issue":"Maelezo ya tatizo")+'<textarea name="details" minlength="5" maxlength="1200" required placeholder="'+(lang==="en"?"Describe why you want to return this item...":"Eleza kwa nini unataka kurudisha bidhaa hii...")+'"></textarea></label><label>'+(lang==="en"?"Evidence links (up to 5 HTTPS links, comma-separated)":"Viungo vya ushahidi (hadi 5 vya HTTPS, tenganisha kwa koma)")+'<input name="evidence" type="text" placeholder="https://..."><small>'+(lang==="en"?"Use secure links to photos or supporting evidence.":"Tumia viungo salama vya picha au ushahidi.")+'</small></label><button class="orders-primary" type="submit">'+(lang==="en"?"Submit return request":"Tuma ombi la kurejesha")+'</button></form></details>':(source.payment_status!=="paid"?"":!item.id?"":'<div class="order-return-locked">'+(lang==="en"?"All purchased units of this item already have an active return request.":"Idadi yote ya bidhaa hii tayari ina maombi ya marejesho yanayoendelea.")+'</div>');

  return '<div class="order-product">'+(image?'<img class="order-product-image" src="'+esc(image)+'" alt="" loading="lazy">':'<div class="order-product-image order-product-placeholder">📦</div>')+'<div class="order-product-info"><h3>'+esc(name)+'</h3><p>'+t("qty")+': '+quantity+' × '+money(unitPrice)+'</p>'+(variantLabel?'<p class="order-variant-label">Chaguo: '+esc(variantLabel)+'</p>':'')+'</div><div class="order-total"><small>'+t("total")+'</small><strong>'+money(unitPrice*quantity)+'</strong></div></div>'+priorRequests+returnForm;
 }).join("");
 const groupId=esc(group.key);
 const statusClass=["pending","confirmed","completed","cancelled"].includes(status)?status:"other";
 const reference=o.public_order_id||o.order_number||o.id?.slice(0,8).toUpperCase()||"—";
 return '<article class="order-card"><header class="order-card-head"><div><div class="order-reference">'+t("order")+' #'+esc(reference)+'</div><div class="order-date">'+date(o.created_at)+'</div></div><span class="order-status '+statusClass+'">'+esc(statusLabel(status))+'</span></header><div class="order-group-items">'+productsHtml+'</div>'+liveTracking+'<footer class="order-card-foot"><span class="order-payment">'+t("qty")+': '+qty+' · '+t("payment")+': '+esc(o.payment_method||checkout.payment_method||t("noPayment"))+'</span><strong class="order-group-total">'+money(total)+'</strong><button class="order-details-toggle" type="button" data-order-toggle="'+groupId+'">'+t("details")+' ↓</button></footer><section class="order-details" id="details-'+groupId+'" hidden><div class="order-detail-grid"><div class="order-detail"><small>'+t("recipient")+'</small><strong>'+esc(recipient)+'</strong></div><div class="order-detail"><small>'+t("phone")+'</small><strong>'+esc(phone)+'</strong></div><div class="order-detail"><small>'+t("address")+'</small><strong>'+esc(address||"—")+'</strong></div><div class="order-detail"><small>'+t("paymentStatus")+'</small><strong>'+esc(payment==="paid"?t("paid"):payment==="failed"?t("failed"):payment)+'</strong></div><div class="order-detail"><small>'+t("tracking")+'</small><strong>'+esc(deliveryText)+'</strong></div><div class="order-detail"><small>Gharama ya delivery</small><strong>'+money(delivery.delivery_fee||0)+'</strong></div></div>'+(showRewards?'<div class="order-rewards-summary"><b>Ⓩ ZUNE Benefits & Checkout Summary</b><span>Jumla ya checkout: <strong>'+money(checkout.grand_total||0)+'</strong></span><span>Punguzo la coupon: <strong>'+money(checkout.discount_total||0)+'</strong></span><span>Points ulizopata: <strong>'+earnedPoints.toLocaleString()+'</strong></span><span>Points ulizotumia: <strong>'+redeemedPoints.toLocaleString()+'</strong></span><span>Punguzo la points: <strong>'+money(checkout.points_discount||0)+'</strong></span></div>':'')+'<div class="order-timeline">Ufuatiliaji wa mzigo · '+esc(deliveryText)+'</div>'+timeline+(gps?'<p>'+gps+'</p>':'')+(destinationMap?'<p>'+destinationMap+'</p>':'')+(confirm?'<p>'+confirm+'</p>':'')+'</section></article>';
}
async function loadData(){
 if(!hasLoaded)app.innerHTML='<div class="orders-loading"><span class="orders-spinner"></span><p>'+t("loading")+'</p></div>';
 const {data:{session},error:authError}=await supabase.auth.getSession();
 if(authError)throw authError;
 if(!session?.user){app.innerHTML='<div class="orders-empty"><h2>'+ (lang==="en"?"Sign in required":"Ingia kwanza")+'</h2><p>'+t("emptyText")+'</p><a class="orders-primary" href="./index.html">'+(lang==="en"?"Go to marketplace":"Rudi sokoni")+'</a></div>';return;}
 const uid=session.user.id;
 const {data:rows,error}=await supabase.from("orders").select("id,buyer_id,product_id,quantity,total_price,status,created_at,recipient_name,recipient_phone,delivery_address,delivery_region,delivery_district,payment_method,payment_status,payment_reference,delivery_method,delivery_time,checkout_id,order_number,public_order_id,products!orders_product_id_fkey(title,image_url,vendor_id)").eq("buyer_id",uid).order("created_at",{ascending:false});
 if(error)throw error;
 orders=rows||[];
 const checkoutIds=[...new Set(orders.map(o=>o.checkout_id).filter(Boolean))];
 const orderIds=orders.map(o=>o.id);
 const [checkoutResult,deliveryResult,itemResult]=await Promise.all([
  checkoutIds.length?supabase.from("order_checkouts").select("id,recipient_name,recipient_phone,recipient_email,country,region,district,ward,delivery_address,latitude,longitude,grand_total,discount_total,points_redeemed,points_discount,payment_method,status,created_at").in("id",checkoutIds):Promise.resolve({data:[],error:null}),
  checkoutIds.length?supabase.from("order_deliveries").select("id,checkout_id,vendor_id,delivery_fee,currency,status,assigned_driver_id,seller_handover_confirmed_at,driver_pickup_confirmed_at,driver_delivered_at,buyer_confirmed_at,last_latitude,last_longitude,last_location_at,created_at").in("checkout_id",checkoutIds):Promise.resolve({data:[],error:null}),
  orderIds.length?supabase.from("order_items").select("id,order_id,product_name,price,quantity,seller_id,variant_id,variant_label,variant_attributes,variant_sku").in("order_id",orderIds):Promise.resolve({data:[],error:null})
 ]);
 if(checkoutResult.error)throw checkoutResult.error;
 if(deliveryResult.error)throw deliveryResult.error;
 if(itemResult.error)throw itemResult.error;
 checkouts=checkoutResult.data||[];deliveries=deliveryResult.data||[];items=itemResult.data||[];
 const rewardsResult=checkoutIds.length?await supabase.from("zune_reward_ledger").select("source_id,source_type,points").eq("user_id",uid).in("source_id",checkoutIds).in("source_type",["completed_checkout","checkout_redemption"]):{data:[],error:null};
 if(rewardsResult.error)throw rewardsResult.error;rewardLedger=rewardsResult.data||[];
 const deliveryIds=deliveries.map(d=>d.id);
 const eventResult=deliveryIds.length?await supabase.from("zune_delivery_events").select("id,delivery_id,event_type,note,latitude,longitude,created_at").in("delivery_id",deliveryIds).order("created_at",{ascending:true}):{data:[],error:null};
 if(eventResult.error)throw eventResult.error;
 deliveryEvents=eventResult.data||[];
 const returnResult=await supabase.rpc("zune_list_my_return_requests");
 if(returnResult.error){console.warn("Returns workflow haijapatikana bado:",returnResult.error.message);returns=[];}else returns=returnResult.data||[];
 render();hasLoaded=true;
}
function load(){if(loadPromise)return loadPromise;loadPromise=loadData().finally(()=>{loadPromise=null;});return loadPromise;}
app.addEventListener("input",event=>{const input=event.target.closest('[data-return-form] input[name="quantity"]');if(!input)return;const form=input.closest("[data-return-form]");const max=Number(form.dataset.remaining||1);const qty=Math.max(1,Math.min(max,Number(input.value||1)));form.querySelector(".order-return-estimate").textContent=(lang==="en"?"Estimated refund: ":"Makadirio ya refund: ")+money(qty*Number(form.dataset.unitPrice||0));});
app.addEventListener("submit",async event=>{const form=event.target.closest("[data-return-form]");if(!form)return;event.preventDefault();const button=form.querySelector('button[type="submit"]');button.disabled=true;const fd=new FormData(form);try{const evidence=String(fd.get("evidence")||"").split(",").map(x=>x.trim()).filter(Boolean);if(evidence.length>5||evidence.some(url=>!/^https:\/\//i.test(url)||url.length>2048))throw Error(lang==="en"?"Provide up to five valid HTTPS evidence links.":"Weka viungo vya HTTPS visivyozidi vitano.");const requestedQty=Number(fd.get("quantity"));if(!Number.isInteger(requestedQty)||requestedQty<1||requestedQty>Number(form.dataset.remaining))throw Error(lang==="en"?"Return quantity is greater than the remaining eligible quantity.":"Idadi ya kurejesha imezidi bidhaa zinazostahili.");const {data,error}=await supabase.rpc("zune_create_return_request",{p_order_item_id:form.dataset.orderItemId,p_quantity:Number(fd.get("quantity")),p_reason:String(fd.get("reason")),p_details:String(fd.get("details")||"").trim(),p_evidence_urls:evidence});if(error)throw error;if(!data?.success)throw Error("Ombi halikuthibitishwa.");window.alert(lang==="en"?"Your return request was submitted. Track its progress in Returns & Refunds.":"Ombi lako limetumwa. Fuatilia hatua zake kwenye Returns & Refunds.");form.reset();await load();}catch(error){window.alert(error.message||"Imeshindikana kutuma ombi. Tafadhali jaribu tena.");}finally{button.disabled=false;}});
load().catch(error=>{console.error("ZUNE orders:",error);app.setAttribute("aria-busy","false");app.innerHTML='<div class="orders-error"><h2>'+t("error")+'</h2><p>'+esc(error.message||"")+'</p><button type="button" class="orders-primary" id="orders-retry">'+t("retry")+'</button></div>';document.getElementById("orders-retry")?.addEventListener("click",()=>load().catch(()=>{}));});

setInterval(()=>{if(!document.hidden&&!refreshBusy){refreshBusy=true;load().catch(error=>console.warn("Order status refresh:",error)).finally(()=>{refreshBusy=false;});}},30000);
document.addEventListener("visibilitychange",()=>{if(!document.hidden&&!refreshBusy){refreshBusy=true;load().catch(error=>console.warn("Order status refresh:",error)).finally(()=>{refreshBusy=false;});}});
