import { supabase } from "./supabase.js";

const root = document.getElementById("seller-application-root");
const params = new URLSearchParams(location.search);
const language = localStorage.getItem("zune_language") === "en" ? "en" : "sw";
const sw = language === "sw";
const text = (s,e) => sw ? s : e;
const escapeHtml = value => String(value ?? "").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const statuses = {
  pending:["Maombi yako yanasubiri ukaguzi","Your application is awaiting review","pending"],
  submitted:["Maombi yako yametumwa","Your application has been submitted","pending"],
  under_review:["Maombi yako yanakaguliwa","Your application is under review","pending"],
  rejected:["Maombi yamekataliwa","Your application was rejected","rejected"],
  more_info_required:["Taarifa zaidi zinahitajika","More information is required","review"],
  needs_information:["Taarifa zaidi zinahitajika","More information is required","review"],
  more_information:["Taarifa zaidi zinahitajika","More information is required","review"],
  approved:["Maombi yameidhinishwa","Your application is approved","approved"]
};
function renderForm(application=null){
  const previous = application?.status ? String(application.status).toLowerCase() : "";
  const note = application?.admin_note ? '<div class="seller-status '+(statuses[previous]?.[2]||'review')+'"><strong>'+escapeHtml(statuses[previous]?.[0]||"Taarifa kuhusu ombi")+'</strong>'+escapeHtml(application.admin_note)+'</div>' : "";
  root.innerHTML = '<h2>'+text("Taarifa za biashara","Business information")+'</h2><p class="seller-muted">'+text("Sehemu zenye alama * ni lazima. TIN ni ya hiari.","Fields marked * are required. TIN is optional.")+'</p>'+note+
  '<form id="seller-application-form" novalidate><div class="seller-grid">'+
  field("store_name",text("Jina la duka *","Store name *"),"text",application?.store_name,true,120)+
  field("owner_name",text("Jina kamili la mmiliki *","Owner's full name *"),"text",application?.owner_name,true,120)+
  field("phone",text("Namba ya simu *","Phone number *"),"tel",application?.phone,true,30)+
  field("country",text("Nchi *","Country *"),"text",application?.country||"Tanzania",true,80)+
  field("city",text("Jiji *","City *"),"text",application?.city,true,100)+
  field("category",text("Aina ya biashara","Business category"),"text",application?.category,false,100)+
  field("region",text("Mkoa","Region"),"text",application?.region,false,100)+
  field("district",text("Wilaya","District"),"text",application?.district,false,100)+
  '<div class="seller-field full"><label for="seller-address">'+text("Anwani ya biashara","Business address")+'</label><textarea id="seller-address" name="address" maxlength="500">'+escapeHtml(application?.address||"")+'</textarea></div>'+
  field("tin_number",text("Namba ya TIN (si lazima)","TIN number (optional)"),"text",application?.tin_number,false,80)+
  '</div><p class="seller-help">'+text("TIN si sharti. Unaweza kutuma maombi hata kama huna TIN. Taarifa zako zitatumika kwa ukaguzi wa ombi la duka.","TIN is optional. You can apply without a TIN. Your information will be used to review your store application.")+'</p><button class="seller-submit" id="seller-submit" type="submit">'+text("Tuma maombi","Submit application")+'</button><p class="seller-message" id="seller-message" role="status"></p></form>';
  root.querySelector("#seller-application-form").addEventListener("submit",submitApplication);
}
function field(name,label,type,value,required,max){
  return '<div class="seller-field"><label for="seller-'+name+'">'+label+'</label><input id="seller-'+name+'" name="'+name+'" type="'+type+'" maxlength="'+max+'" '+(required?"required":"")+' value="'+escapeHtml(value||"")+'" autocomplete="off"></div>';
}
function showStatus(application){
  const status=String(application.status||"pending").toLowerCase();
  const info=statuses[status]||statuses.pending;
  const canContinue=["rejected","more_info_required","needs_information","more_information"].includes(status);
  root.innerHTML='<h2>'+text("Hali ya ombi lako","Your application status")+'</h2><div class="seller-status '+info[2]+'"><strong>'+text(info[0],info[1])+'</strong>'+escapeHtml(application.admin_note||application.store_name||"")+'</div>'+
    (canContinue?'<p class="seller-muted" style="margin-top:16px">'+text("Sasisha taarifa zinazohitajika kisha tuma ombi jipya kwa ajili ya ukaguzi.","Update the requested information and submit a new application for review.")+'</p><button type="button" class="seller-submit" id="seller-continue">'+text("Endelea na maombi","Continue application")+'</button>':"");
  root.querySelector("#seller-continue")?.addEventListener("click",()=>renderForm(application));
}
async function submitApplication(event){
  event.preventDefault();
  const form=event.currentTarget, button=root.querySelector("#seller-submit"), message=root.querySelector("#seller-message");
  const {data:{user},error:authError}=await supabase.auth.getUser();
  if(authError||!user){message.textContent=text("Ingia kwenye akaunti yako kwanza.","Please sign in first.");return;}
  const values=Object.fromEntries(new FormData(form).entries());
  for(const key of ["store_name","owner_name","phone","country","city"])values[key]=String(values[key]||"").trim();
  if(["store_name","owner_name","phone","country","city"].some(key=>!values[key])){message.textContent=text("Jaza sehemu zote zenye alama *.","Complete all required fields.");return;}
  const payload={user_id:user.id,store_name:values.store_name,business_name:values.store_name,owner_name:values.owner_name,phone:values.phone,country:values.country,city:values.city,email:user.email||null,category:String(values.category||"").trim()||null,region:String(values.region||"").trim()||null,district:String(values.district||"").trim()||null,address:String(values.address||"").trim()||null,tin_number:String(values.tin_number||"").trim()||null,status:"pending"};
  button.disabled=true;button.textContent=text("Inatuma maombi...","Submitting...");
  message.textContent="";
  try{
    const {data,error}=await supabase.from("seller_applications").insert(payload).select("id,store_name,status,admin_note,created_at").single();
    if(error)throw error;
    showStatus(data);
  }catch(error){
    console.error("Seller application submission:",error);
    message.textContent=error.message||text("Imeshindikana kutuma maombi. Jaribu tena.","Could not submit your application. Please try again.");
    button.disabled=false;button.textContent=text("Tuma maombi","Submit application");
  }
}
async function init(){
  const {data:{user},error}=await supabase.auth.getUser();
  if(error)throw error;
  if(!user){root.innerHTML='<h2>'+text("Ingia ili kuendelea","Sign in to continue")+'</h2><p class="seller-muted">'+text("Unahitaji kuingia kwenye akaunti yako kabla ya kutuma maombi.","You need to sign in before submitting an application.")+'</p><a class="seller-submit" style="display:grid;place-items:center;text-decoration:none" href="./index.html">'+text("Ingia ZUNE","Sign in to ZUNE")+'</a>';return;}
  const [application,profile,store]=await Promise.all([
    supabase.from("seller_applications").select("id,store_name,status,admin_note,owner_name,phone,country,city,category,region,district,address,tin_number,created_at").eq("user_id",user.id).order("created_at",{ascending:false}).limit(1).maybeSingle(),
    supabase.from("profiles").select("role,account_status,removed_at").eq("id",user.id).maybeSingle(),
    supabase.from("stores").select("id,is_active").eq("owner_id",user.id).maybeSingle()
  ]);
  if(application.error)throw application.error;
  if(profile.error)throw profile.error;
  if(store.error)throw store.error;
  if(profile.data?.role==="vendor"&&String(profile.data?.account_status||"active")==="active"&&!profile.data?.removed_at&&store.data?.is_active===true){
    root.innerHTML='<h2>'+text("Akaunti yako ya Seller","Your Seller account")+'</h2><div class="seller-status approved">'+text("Akaunti yako tayari imewezeshwa. Fungua Seller Dashboard kusimamia duka lako.","Your Seller account is already active. Open Seller Dashboard to manage your store.")+'</div><a class="seller-submit" style="display:grid;place-items:center;text-decoration:none;margin-top:16px" href="https://mrnehemiah.github.io/zuneacts/">'+text("Fungua Seller Dashboard","Open Seller Dashboard")+'</a>';return;
  }
  if(application.data&&["pending","submitted","under_review","approved"].includes(String(application.data.status||"").toLowerCase())){showStatus(application.data);return;}
  if(application.data){renderForm(application.data);return;}
  renderForm();
}
init().catch(error=>{console.error("Seller application page:",error);root.innerHTML='<div class="seller-status rejected">'+text("Imeshindikana kupakia fomu. Tafadhali jaribu tena.","Could not load the application form. Please try again.")+'</div>';});
