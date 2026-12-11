import { supabase } from "./supabase.js?v=jsdelivr-sdk-20261128";

const root = document.getElementById("seller-application-root");
const language = localStorage.getItem("zune_language") === "en" ? "en" : "sw";
const sw = language === "sw";
const t = (a,b) => sw ? a : b;
const esc = value => String(value ?? "").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const statusMap = {
  pending:["Maombi yanasubiri ukaguzi","Application awaiting review","pending"],
  submitted:["Maombi yamepokelewa","Application received","pending"],
  under_review:["Maombi yanakaguliwa na ZUNE Admin","Under review by ZUNE Admin","pending"],
  rejected:["Ombi limekataliwa","Application rejected","rejected"],
  more_info_required:["Taarifa zaidi zinahitajika","More information required","review"],
  needs_information:["Taarifa zaidi zinahitajika","More information required","review"],
  approved:["Ombi limeidhinishwa","Application approved","approved"]
};
const categoryFallback = [
  ["Clothing & Fashion","Nguo na Mitindo"],["Shoes & Footwear","Viatu"],
  ["Electronics","Elektroniki"],["Beauty & Cosmetics","Urembo na Vipodozi"],
  ["Home & Furniture","Nyumbani na Samani"],["Accessories","Vifaa vya Urembo"],
  ["Food & Groceries","Chakula na Mahitaji"],["Baby & Kids","Watoto"],
  ["Sports & Fitness","Michezo na Mazoezi"],["Automotive","Magari na Vipuri"],
  ["Books & Stationery","Vitabu na Vifaa vya Shule"],["Other","Nyingine"]
].map(([en,swName],i)=>({id:"fallback-"+i,name:sw?swName:en,parent_id:null}));
let user, categories=[], step=0, sellerType="", formData={}, selectedCategories=new Set(), files={};

function field(name,label,type="text",required=false,placeholder=""){
  return '<div class="seller-field"><label for="f-'+name+'">'+label+(required?' *':'')+'</label><input id="f-'+name+'" name="'+name+'" type="'+type+'" '+(required?'required':'')+' placeholder="'+esc(placeholder)+'" value="'+esc(formData[name]||"")+'"></div>';
}
function selectField(name,label,options,required=false){
  return '<div class="seller-field"><label for="f-'+name+'">'+label+(required?' *':'')+'</label><select id="f-'+name+'" name="'+name+'" '+(required?'required':'')+'><option value="">'+t("Chagua","Select")+'</option>'+options.map(o=>'<option value="'+esc(o[0])+'" '+(formData[name]===o[0]?'selected':'')+'>'+esc(o[1])+'</option>').join("")+'</select></div>';
}
function areaField(name,label,required=false){
  return '<div class="seller-field full"><label for="f-'+name+'">'+label+(required?' *':'')+'</label><textarea id="f-'+name+'" name="'+name+'" '+(required?'required':'')+'>'+esc(formData[name]||"")+'</textarea></div>';
}
function fileField(name,label,accept,required=false){
  return '<div class="seller-field"><label for="f-'+name+'">'+label+(required?' *':'')+'</label><input id="f-'+name+'" name="'+name+'" type="file" accept="'+accept+'" '+(required?'required':'')+'><small class="seller-file-note">'+t("Faili salama; picha au PDF kulingana na aina.","Secure upload; image or PDF as allowed.")+'</small></div>';
}
function section(title,desc,content){
  return '<h2>'+title+'</h2><p class="seller-muted">'+desc+'</p><div class="seller-grid">'+content+'</div>';
}
function categoriesMarkup(){
  const parents=categories.filter(c=>!c.parent_id);
  const children=categories.filter(c=>c.parent_id);
  const list=parents.length?parents:categories;
  return '<div class="seller-category-grid">'+list.map(c=>{
    const checked=selectedCategories.has(c.id);
    const child=children.filter(x=>x.parent_id===c.id);
    return '<label class="seller-category-card '+(checked?'selected':'')+'"><input type="checkbox" name="product_categories" value="'+esc(c.id)+'" '+(checked?'checked':'')+'><span class="seller-category-icon">'+esc(c.icon_emoji||"◈")+'</span><span><strong>'+esc(c.name)+'</strong><small>'+t("Chagua kundi hili","Select this category")+'</small></span><span class="seller-category-check">✓</span></label>'+
      (checked&&child.length?'<div class="seller-subcategories">'+child.map(s=>'<label><input type="checkbox" name="product_categories" value="'+esc(s.id)+'" '+(selectedCategories.has(s.id)?'checked':'')+'> '+esc(s.name)+'</label>').join("")+'</div>':"");
  }).join("")+'</div><p class="seller-help">'+t("Unaweza kuchagua category zaidi ya moja. Orodha inatoka kwenye categories zinazosimamiwa na ZUNE Admin.","You can select more than one category. The list is managed by ZUNE Admin.")+'</p>';
}
function renderTypeChoice(){
  root.innerHTML='<h2>'+t("Chagua aina ya muuzaji","Choose seller type")+'</h2><p class="seller-muted">'+t("Chagua aina inayokuelezea. Kila aina ina fomu yake.","Choose the option that describes you. Each option has its own application form.")+'</p><div class="seller-type-grid">'+
    '<button type="button" class="seller-type-card" data-type="individual"><span class="seller-type-icon">♙</span><strong>Individual Seller</strong><small>'+t("Muuzaji binafsi bila ulazima wa kuwa na kampuni iliyosajiliwa.","An individual seller; company registration is not required.")+'</small><span class="seller-type-cta">'+t("Chagua","Choose")+' →</span></button>'+
    '<button type="button" class="seller-type-card" data-type="business"><span class="seller-type-icon">▦</span><strong>Business Seller</strong><small>'+t("Duka, biashara au kampuni; taarifa za usajili hujazwa pale zinapohusika.","A shop, business or company; registration details are provided where applicable.")+'</small><span class="seller-type-cta">'+t("Chagua","Choose")+' →</span></button></div>';
  root.querySelectorAll("[data-type]").forEach(b=>b.addEventListener("click",()=>{sellerType=b.dataset.type;step=0;renderWizard();}));
}
const steps = [
  [t("Taarifa binafsi","Personal information"),t("Taarifa za msingi za mmiliki wa duka.","Basic details about the store owner.")],
  [t("Taarifa za duka","Store information"),t("Taarifa zitakazoonekana kwenye ukurasa wa duka.","Information shown on your store page.")],
  [t("Categories za bidhaa","Product categories"),t("Chagua makundi ya bidhaa utakazouza.","Choose the categories of products you plan to sell.")],
  [t("Taarifa za biashara","Business information"),t("Tueleze aina ya biashara na bidhaa zako.","Tell us about your business and products.")],
  [t("Uhakiki wa utambulisho","Identity verification"),t("Taarifa na nyaraka zitakazotumiwa na Admin kuthibitisha ombi.","Details and documents used by Admin to verify your application.")],
  [t("Taarifa za malipo","Payment information"),t("Namba ya kupokea malipo ya mauzo yako baada ya masharti ya malipo kutimizwa.","Where you want eligible seller payouts sent.")],
  [t("Kagua na tuma","Review and submit"),t("Kagua taarifa zako kabla ya kutuma ombi.","Review your information before submitting.")]
];
function stepContent(){
  if(step===0){
    return section(steps[0][0],steps[0][1],
      field("owner_name",t("Jina kamili","Full name"),"text",true)+
      field("phone",t("Namba ya simu","Phone number"),"tel",true)+
      field("email",t("Barua pepe","Email address"),"email",false)+
      field("date_of_birth",t("Tarehe ya kuzaliwa","Date of birth"),"date",false)+
      field("country",t("Nchi","Country"),"text",true)+
      field("region",t("Mkoa","Region"),"text",true)+
      field("district",t("Wilaya","District"),"text",true)+
      field("ward",t("Kata / Mtaa","Ward / Street"),"text",false)+
      areaField("residential_address",t("Anwani ya makazi","Residential address")));
  }
  if(step===1){
    return section(steps[1][0],steps[1][1],
      field("store_name",t("Jina la duka","Store name"),"text",true)+
      field("store_phone",t("Simu ya huduma kwa wateja","Customer service phone"),"tel",false)+
      field("city",t("Jiji / Mji wa duka","Store city / town"),"text",true)+
      field("store_region",t("Mkoa wa duka","Store region"),"text",true)+
      areaField("store_address",t("Anwani ya duka","Store address"),true)+
      areaField("store_description",t("Maelezo ya duka","Store description"),true));
  }
  if(step===2){
    return '<h2>'+steps[2][0]+'</h2><p class="seller-muted">'+steps[2][1]+'</p>'+categoriesMarkup();
  }
  if(step===3){
    const business=sellerType==="business";
    return section(steps[3][0],steps[3][1],
      (business?field("business_name",t("Jina rasmi la biashara","Registered / trading business name"),"text",true):field("business_name",t("Jina la biashara (kama linatofautiana na duka)","Business name (if different from store)"),"text",false))+
      (business?selectField("business_type",t("Aina ya biashara","Business type"),[["sole_proprietor",t("Mmiliki mmoja","Sole proprietor")],["partnership",t("Ushirikiano","Partnership")],["company",t("Kampuni","Company")],["other",t("Nyingine","Other")]],true):selectField("seller_model",t("Unafanya biashara kama","You operate as"),[["retailer",t("Retailer","Retailer")],["wholesaler",t("Wholesaler","Wholesaler")],["manufacturer",t("Mtengenezaji","Manufacturer")],["reseller",t("Reseller","Reseller")],["other",t("Nyingine","Other")]],true))+
      (business?selectField("registration_status",t("Hali ya usajili wa biashara","Business registration status"),[["registered",t("Imesajiliwa","Registered")],["not_registered",t("Haijasajiliwa","Not registered")],["in_progress",t("Usajili unaendelea","Registration in progress")]],true):"")+
      (business?field("registration_number",t("Namba ya usajili (ikiwa ipo)","Registration number (if available)"),"text",false):"")+
      (business?field("business_license",t("Namba ya leseni (ikiwa inahusika)","Business licence number (if applicable)"),"text",false):"")+
      (business?field("established_year",t("Mwaka wa kuanzishwa","Year established"),"number",false):"")+
      field("product_source",t("Unapata bidhaa wapi? (si lazima)","Where do you source products? (optional)"),"text",false)+
      field("experience",t("Uzoefu wa biashara (miaka)","Business experience (years)"),"number",false)+
      areaField("business_description",t("Eleza bidhaa na shughuli za biashara yako","Describe your products and business activity"),true));
  }
  if(step===4){
    return section(steps[4][0],steps[4][1],
      selectField("id_type",t("Aina ya kitambulisho","ID type"),[["national_id",t("NIDA","National ID")],["passport",t("Pasipoti","Passport")],["driving_license",t("Leseni ya udereva","Driving licence")],["voter_id",t("Kitambulisho cha mpiga kura","Voter ID")],["other",t("Nyingine","Other")]],true)+
      field("id_number",t("Namba ya kitambulisho","ID number"),"text",true)+
      fileField("id_front",t("Picha ya mbele ya kitambulisho","ID front image"),"image/jpeg,image/png,image/webp,application/pdf",true)+
      fileField("id_back",t("Picha ya nyuma ya kitambulisho","ID back image"),"image/jpeg,image/png,image/webp,application/pdf",false)+
      fileField("selfie",t("Picha yako ya uthibitisho","Your verification selfie"),"image/jpeg,image/png,image/webp",true)+
      (sellerType==="business"?fileField("business_document",t("Cheti cha usajili (ikiwa kipo)","Business registration certificate (if available)"),"image/jpeg,image/png,image/webp,application/pdf",false):"")+
      '<div class="seller-help full">'+t("Nyaraka zako zitahifadhiwa kwenye sehemu binafsi ya Supabase. Hazitawekwa hadharani; Admin walioidhinishwa pekee ndio wanaoweza kuzikagua.","Your documents are stored in private Supabase storage. They are not public; only authorized admins can review them.")+'</div>');
  }
  if(step===5){
    return section(steps[5][0],steps[5][1],
      selectField("payment_network",t("Mtandao wa malipo","Payment network"),[["mpesa","M-Pesa"],["tigopesa","Mixx by Yas"],["airtelmoney","Airtel Money"],["halopesa","HaloPesa"],["bank","Benki"]],true)+
      field("payment_phone",t("Namba ya kupokea malipo","Payout phone / account number"),"tel",true)+
      field("payment_name",t("Jina la mwenye akaunti","Account holder name"),"text",true)+
      '<div class="seller-help full">'+t("Taarifa hizi zitatumika kwa malipo ya muuzaji baada ya oda kukamilika na malipo kuthibitishwa. Kutuma ombi hakumaanishi malipo yanaanza mara moja.","These details are used for eligible seller payouts after orders and payments are confirmed. Submitting an application does not trigger an immediate payout.")+'</div>');
  }
  return reviewMarkup();
}
function reviewMarkup(){
  const keys=["owner_name","phone","email","country","region","district","store_name","city","store_address","business_name","business_type","registration_status","registration_number","id_type","id_number","payment_network","payment_phone","payment_name"];
  const rows=keys.filter(k=>formData[k]).map(k=>'<div class="seller-review-row"><span>'+esc(k.replaceAll("_"," "))+'</span><strong>'+esc(formData[k])+'</strong></div>').join("");
  const names=categories.filter(c=>selectedCategories.has(c.id)).map(c=>c.name);
  return '<h2>'+steps[6][0]+'</h2><p class="seller-muted">'+steps[6][1]+'</p><div class="seller-review-card"><div class="seller-review-row"><span>Seller type</span><strong>'+ (sellerType==="individual"?"Individual Seller":"Business Seller")+'</strong></div>'+rows+'<div class="seller-review-row"><span>Categories</span><strong>'+esc(names.join(", ")||"—")+'</strong></div></div><label class="seller-terms"><input id="seller-terms" type="checkbox"> '+t("Nimehakikisha taarifa ni sahihi na nimekubali Masharti ya Wauzaji na Sera ya Faragha ya ZUNE.","I confirm the information is accurate and agree to ZUNE Seller Terms and Privacy Policy.")+'</label>';
}
function collect(){
  root.querySelectorAll("input:not([type=file]):not([type=checkbox]),textarea,select").forEach(el=>{if(el.name)formData[el.name]=el.value.trim();});
  root.querySelectorAll('input[name="product_categories"]').forEach(el=>{if(el.checked)selectedCategories.add(el.value);else selectedCategories.delete(el.value);});
  root.querySelectorAll('input[type=file]').forEach(el=>{if(el.files?.[0])files[el.name]=el.files[0];});
}
function validateStep(){
  const panel=root.querySelector(".seller-grid");
  if(panel){
    const required=[...panel.querySelectorAll("[required]")];
    for(const el of required){if(!el.value.trim()){el.focus();el.reportValidity?.();return false;}}
  }
  if(step===2&&!selectedCategories.size){alert(t("Chagua angalau category moja.","Select at least one category."));return false;}
  if(step===4){
    for(const name of ["id_front","selfie"]){if(!files[name]&&!document.getElementById("f-"+name)?.files?.[0]){alert(t("Pakia picha zinazohitajika za uthibitisho.","Upload the required verification documents."));return false;}}
  }
  return true;
}
function renderWizard(){
  const progress=steps.map((s,i)=>'<span class="'+(i<=step?'active':'')+'"></span>').join("");
  root.innerHTML='<div class="seller-wizard-head"><div><span class="seller-step-kicker">'+t("HATUA","STEP")+' '+(step+1)+' / 7</span><strong>'+(sellerType==="individual"?"Individual Seller":"Business Seller")+'</strong></div><button type="button" class="seller-change-type" id="change-type">'+t("Badili aina","Change type")+'</button></div><div class="seller-progress">'+progress+'</div><div class="seller-step-content">'+stepContent()+'</div><div class="seller-wizard-actions">'+
    '<button type="button" class="seller-secondary" id="seller-prev" '+(step===0?'disabled':'')+'>'+t("Rudi nyuma","Back")+'</button>'+
    '<button type="button" class="seller-submit" id="seller-next">'+(step===6?t("Tuma maombi","Submit application"):t("Endelea","Continue"))+'</button></div><p class="seller-message" id="seller-message" role="status"></p>';
  root.querySelector("#change-type").addEventListener("click",()=>{collect();renderTypeChoice();});
  root.querySelector("#seller-prev").addEventListener("click",()=>{collect();step=Math.max(0,step-1);renderWizard();});
  root.querySelector("#seller-next").addEventListener("click",async()=>{
    collect();
    if(step===6){await submitApplication();return;}
    if(!validateStep())return;
    step++;renderWizard();
  });
  root.querySelectorAll('input[name="product_categories"]').forEach(el=>el.addEventListener("change",()=>{collect();renderWizard();}));
}
async function uploadDocuments(){
  const uploaded={};
  for(const [key,file] of Object.entries(files)){
    if(!file)continue;
    if(file.size>7*1024*1024)throw new Error(t("Kila faili lisizidi MB 7.","Each file must be 7 MB or smaller."));
    const allowed=["image/jpeg","image/png","image/webp","application/pdf"];
    if(!allowed.includes(file.type))throw new Error(t("Aina ya faili hairuhusiwi.","This file type is not allowed."));
    const ext=(file.name.split(".").pop()||"bin").toLowerCase().replace(/[^a-z0-9]/g,"");
    const path=user.id+"/seller-application/"+crypto.randomUUID()+"."+ext;
    const {error}=await supabase.storage.from("zune-verification-documents").upload(path,file,{contentType:file.type,upsert:false});
    if(error)throw error;
    uploaded[key]=path;
  }
  return uploaded;
}
async function submitApplication(){
  const terms=root.querySelector("#seller-terms");
  const message=root.querySelector("#seller-message");
  const button=root.querySelector("#seller-next");
  if(!terms?.checked){message.textContent=t("Kubali masharti ili kuendelea.","Please accept the terms to continue.");return;}
  if(!validateStep())return;
  const {data:{user:current},error:authError}=await supabase.auth.getUser();
  if(authError||!current){message.textContent=t("Ingia kwenye akaunti yako kwanza.","Please sign in first.");return;}
  button.disabled=true;button.textContent=t("Inatuma...","Submitting...");
  let uploaded={};
  try{
    uploaded=await uploadDocuments();
    const detail={...formData,seller_type:sellerType,documents:uploaded,submitted_language:language,terms_accepted_at:new Date().toISOString()};
    const categoryNames=categories.filter(c=>selectedCategories.has(c.id)).map(c=>c.name);
    const payload={
      user_id:user.id,seller_type:sellerType,product_categories:[...selectedCategories],
      store_name:formData.store_name, business_name:formData.business_name||formData.store_name,
      owner_name:formData.owner_name,phone:formData.phone,country:formData.country,
      city:formData.city,email:formData.email||user.email||null,
      category:categoryNames.join(", "),region:formData.store_region||formData.region||null,
      district:formData.district||null,address:formData.store_address||formData.residential_address||null,
      tin_number:formData.tin_number||null,id_type:formData.id_type,id_number:formData.id_number,
      application_details:detail,status:"pending"
    };
    const {data,error}=await supabase.from("seller_applications").insert(payload).select("id,store_name,status,admin_note,created_at,seller_type").single();
    if(error)throw error;
    showStatus(data);
  }catch(error){
    console.error("ZUNE seller registration:",error);
    if(Object.values(uploaded).length)await supabase.storage.from("zune-verification-documents").remove(Object.values(uploaded)).catch(()=>{});
    button.disabled=false;button.textContent=t("Tuma maombi","Submit application");
    message.textContent=error.message||t("Imeshindikana kutuma maombi. Jaribu tena.","Could not submit the application. Please try again.");
  }
}
function showStatus(application){
  const key=String(application.status||"pending").toLowerCase(), info=statusMap[key]||statusMap.pending;
  root.innerHTML='<h2>'+t("Hali ya ombi lako","Your application status")+'</h2><div class="seller-status '+info[2]+'"><strong>'+t(info[0],info[1])+'</strong><p>'+esc(application.admin_note||application.store_name||"")+'</p><small>'+esc(application.seller_type||sellerType||"individual")+'</small></div><p class="seller-muted" style="margin-top:16px">'+t("ZUNE Admin atakagua taarifa zako. Utapokea taarifa ombi likibadilika. Seller Dashboard itafunguliwa baada ya idhini na activation ya akaunti.","ZUNE Admin will review your information. You will be notified when the status changes. Seller Dashboard becomes available after approval and account activation.")+'</p>';
  if(key==="rejected"||key==="more_info_required"||key==="needs_information"){root.insertAdjacentHTML("beforeend",'<button type="button" class="seller-submit" id="seller-edit">'+t("Sasisha maombi","Update application")+'</button>');root.querySelector("#seller-edit").addEventListener("click",()=>{step=0;renderWizard();});}
}
async function loadCategories(){
  const {data,error}=await supabase.from("product_categories").select("id,name,parent_id,icon_emoji,sort_order").eq("is_active",true).is("deleted_at",null).order("sort_order",{ascending:true}).limit(200);
  if(error){console.warn("Category list unavailable:",error);categories=categoryFallback;return;}
  categories=data||[];
  if(!categories.length)categories=categoryFallback;
}
async function init(){
  const {data:{user:current},error}=await supabase.auth.getUser();
  if(error)throw error;
  if(!current){root.innerHTML='<h2>'+t("Ingia ili kuendelea","Sign in to continue")+'</h2><p class="seller-muted">'+t("Unahitaji kuingia kwenye akaunti yako kabla ya kutuma maombi.","Sign in before submitting an application.")+'</p><a class="seller-submit" href="./index.html">'+t("Ingia ZUNE","Sign in to ZUNE")+'</a>';return;}
  user=current;
  const [app,profile,store]=await Promise.all([
    supabase.from("seller_applications").select("id,store_name,status,admin_note,created_at,seller_type,application_details,product_categories").eq("user_id",user.id).order("created_at",{ascending:false}).limit(1).maybeSingle(),
    supabase.from("profiles").select("role,account_status,removed_at").eq("id",user.id).maybeSingle(),
    supabase.from("stores").select("id,is_active").eq("owner_id",user.id).maybeSingle()
  ]);
  if(app.error)throw app.error;if(profile.error)throw profile.error;if(store.error)throw store.error;
  if(profile.data?.role==="vendor"&&String(profile.data.account_status||"active")==="active"&&!profile.data.removed_at&&store.data?.is_active===true){
    root.innerHTML='<h2>'+t("Akaunti yako ya Seller","Your Seller account")+'</h2><div class="seller-status approved">'+t("Akaunti yako tayari imewezeshwa.","Your Seller account is active.")+'</div><a class="seller-submit" href="https://mrnehemiah.github.io/zuneacts/">'+t("Fungua ZUNE ACTS","Open ZUNE ACTS")+'</a>';return;
  }
  if(app.data&&["pending","submitted","under_review","approved"].includes(String(app.data.status||"").toLowerCase())){showStatus(app.data);return;}
  if(app.data?.application_details){formData=app.data.application_details; sellerType=app.data.seller_type||formData.seller_type||"individual";selectedCategories=new Set(app.data.product_categories||[]);}
  await loadCategories();
  if(sellerType){renderWizard();}else{renderTypeChoice();}
}
init().catch(error=>{console.error("Seller application page:",error);root.innerHTML='<div class="seller-status rejected">'+t("Imeshindikana kupakia fomu. Tafadhali jaribu tena.","Could not load the application form. Please try again.")+'</div>';});
