import { supabase } from "./supabase.js";
const root=document.getElementById("life-root");
const params=new URLSearchParams(location.search);
const mode=params.get("mode");
const en=localStorage.getItem("zune_language")==="en";
const text=(sw,english)=>en?english:sw;
const esc=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
function renderChoice(){
 document.getElementById("life-title").textContent=text("Usimamizi wa akaunti","Account management");
 document.getElementById("life-subtitle").textContent=text("Chagua hatua unayotaka kuchukua","Choose what you want to do");
 root.innerHTML='<a class="life-card" href="./account-lifecycle.html?mode=temporary"><strong>'+text("Sitisha akaunti kwa muda","Temporarily deactivate account")+'</strong><p>'+text("Akaunti itasimamishwa mara moja baada ya uthibitisho na itabaki hivyo hadi utakapoirejesha mwenyewe.","Your account will be deactivated after confirmation and remain that way until you reactivate it.")+'</p><span>'+text("Endelea →","Continue →")+'</span></a><a class="life-card danger" href="./account-lifecycle.html?mode=permanent"><strong>'+text("Omba kufuta akaunti kabisa","Request permanent account deletion")+'</strong><p>'+text("Tuma ombi la kufutwa kabisa. Baada ya siku 30, mfumo utakagua wajibu wa kifedha na kukamilisha moja kwa moja ikiwa hakuna kizuizi.","Submit a permanent deletion request. After 30 days, the system automatically checks financial obligations and completes it if no blocker remains.")+'</p><span>'+text("Endelea →","Continue →")+'</span></a><p class="life-copy">'+text("Unaweza kurudi kwenye Akaunti bila kufanya mabadiliko.","You can return to Account without making changes.")+'</p>';
}
async function init(){
 const {data:{user},error}=await supabase.auth.getUser();
 if(error)throw error;
 if(!user){location.replace("./index.html");return;}
 if(!["temporary","permanent"].includes(mode)){renderChoice();return;}
 const temporary=mode==="temporary";
 const title=temporary?text("Sitisha akaunti kwa muda","Temporary account deactivation"):text("Ombi la kufuta akaunti kabisa","Permanent account deletion request");
 document.getElementById("life-title").textContent=title;
 document.getElementById("life-subtitle").textContent=text("Ukurasa wa usimamizi wa akaunti yako","Manage your account");
 root.innerHTML='<section class="life-panel"><h2>'+title+'</h2><p class="life-copy">'+(temporary?text("Kuthibitisha hapa kutasimamisha akaunti yako mara moja. Itabaki imesimamishwa hadi utakapoingia tena na kuchagua kurejesha akaunti.","Confirming here deactivates your account immediately. It stays deactivated until you sign in again and choose to reactivate."):text("Kutuma ombi hakufuti akaunti papo hapo. ZUNE itakagua utambulisho na rekodi zinazopaswa kuhifadhiwa kisheria au kwa ajili ya oda na miamala. Usitume ombi hili kama unataka tu kupumzika kwa muda.","Submitting this request does not instantly erase your account. ZUNE must review identity and records that may need to be retained for orders, transactions or legal obligations. Choose temporary deactivation if you only need a break."))+'</p><div class="life-warning">'+(temporary?text("Wasifu wako hautaonekana kama akaunti hai. Bidhaa, oda, wallet na historia ya miamala hazitafutwa.","Your profile will no longer appear active. Products, orders, wallet and transaction history will not be deleted."):text("Historia ya oda na miamala haitafutwa kiholela. Ombi linaweza kuhitaji hatua za ziada za uthibitishaji.","Order and transaction history will not be indiscriminately deleted. Additional verification may be required."))+'</div><form id="life-form"><label class="life-field">'+text("Sababu (si lazima)","Reason (optional)")+'<textarea name="reason" maxlength="1500" placeholder="'+text("Andika sababu yako...","Tell us why...")+'"></textarea></label>'+'<label class="life-field">'+text(temporary?"Andika DEACTIVATE kuthibitisha":"Andika DELETE kuthibitisha",temporary?"Type DEACTIVATE to confirm":"Type DELETE to confirm")+'<input name="confirm" autocomplete="off" required></label>'+'<button class="life-btn '+(temporary?"":"danger")+'" type="submit">'+text(temporary?"Sitisha akaunti":"Tuma ombi",temporary?"Deactivate account":"Submit request")+'</button><p class="life-message" id="life-message" role="status"></p></form><p class="life-copy"><a href="./account-lifecycle.html">'+text("← Rudi kwenye chaguo za akaunti","← Back to account options")+'</a></p></section>';
 document.getElementById("life-form").addEventListener("submit",async e=>{
  e.preventDefault();
  const button=e.currentTarget.querySelector("button"),message=document.getElementById("life-message");
  const formData=new FormData(e.currentTarget);
  const reason=formData.get("reason")||"";
  if(String(formData.get("confirm")||"").trim()!==(temporary?"DEACTIVATE":"DELETE")){
   message.textContent=temporary?text("Andika DEACTIVATE ili kuthibitisha.","Type DEACTIVATE to confirm."):text("Andika DELETE ili kuthibitisha.","Type DELETE to confirm.");
   return;
  }
  button.disabled=true;button.textContent=text("Inatuma...","Sending...");
  try{
   if(temporary){
    const {data,error}=await supabase.rpc("zune_set_my_account_lifecycle",{p_action:"deactivate"});
    if(error)throw error;
    if(data?.ok===false)throw new Error(data.message||text("Ombi limekataliwa.","The request was rejected."));
    const globalSignOut=await supabase.auth.signOut({scope:"global"});
    if(globalSignOut.error)await supabase.auth.signOut({scope:"local"});
    message.style.color="var(--primary)";
    message.textContent=text("Akaunti yako imesimamishwa. Itabaki hivyo hadi utakapoingia tena na kuchagua Reactivate My Account. Taarifa, oda na rekodi za kifedha hazijafutwa.","Your account is deactivated until you sign in again and choose Reactivate My Account. Your profile, orders and financial records have not been deleted.");
    button.textContent=text("Akaunti imesimamishwa","Account deactivated");
    button.disabled=true;
    return;
   }
   const {data:existing,error:existingError}=await supabase.from("account_deletion_requests")
    .select("id").eq("user_id",user.id).eq("deletion_type","permanent")
    .in("status",["pending","blocked","processing"]).limit(1);
   if(existingError)throw existingError;
   if(existing?.length)throw new Error(text("Tayari una ombi la Permanent Delete. Fungua Privacy & Security kulikagua au kulighairi.","You already have a Permanent Delete request. Open Privacy & Security to review or cancel it."));
   const now=new Date(),scheduled=new Date(now.getTime()+30*24*60*60*1000);
   const {error}=await supabase.from("account_deletion_requests").insert({
    user_id:user.id,deletion_type:"permanent",reason:String(reason).trim()||null,
    status:"pending",requested_at:now.toISOString(),scheduled_for:scheduled.toISOString(),blocker_details:[]
   });
   if(error)throw error;
   message.style.color="var(--primary)";
   message.textContent=text("Ombi la Permanent Delete limepokelewa. Siku 30 za kughairi zimeanza. Baada ya hapo mfumo utakagua wajibu wa akaunti kila baada ya dakika 15 na kukamilisha kiotomatiki ikiwa hakuna kizuizi. Rekodi za kifedha zinazotakiwa zitahifadhiwa. <a href="./privacy-security.html#account">Dhibiti au ghairi ombi</a>.","Your Permanent Delete request was received. The 30-day cancellation period has started. Afterwards, the system will check account obligations every 15 minutes and complete automatically if clear. Required financial records will be retained. <a href="./privacy-security.html#account">Manage or cancel your request</a>.");
   button.textContent=text("Ombi limepokelewa","Request received");
  }catch(err){message.style.color="var(--danger)";message.textContent=err.message||text("Imeshindikana kutuma ombi.","Could not submit the request.");button.disabled=false;button.textContent=text("Jaribu tena","Try again");}
 });
}
init().catch(e=>{console.error(e);root.innerHTML='<p class="life-copy">'+esc(e.message||"Unable to load account options.")+'</p>';});