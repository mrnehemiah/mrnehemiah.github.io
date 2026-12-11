// ZUNE Marketplace-wide appearance and typography preferences.
import { supabase } from "./supabase.js?v=jsdelivr-sdk-20261128";
import { loadAccountPreferences } from "./account-preferences.js?v=20261212-preferences-v2";
const FONT_STACKS = {
  inter:'"Inter",sans-serif', 'dm-sans':'"DM Sans",sans-serif', poppins:'"Poppins",sans-serif',
  roboto:'"Roboto",sans-serif', montserrat:'"Montserrat",sans-serif', nunito:'"Nunito",sans-serif',
  'nunito-sans':'"Nunito Sans",sans-serif', 'open-sans':'"Open Sans",sans-serif', lato:'"Lato",sans-serif',
  ubuntu:'"Ubuntu",sans-serif', rubik:'"Rubik",sans-serif', raleway:'"Raleway",sans-serif',
  outfit:'"Outfit",sans-serif', 'plus-jakarta-sans':'"Plus Jakarta Sans",sans-serif', manrope:'"Manrope",sans-serif',
  'work-sans':'"Work Sans",sans-serif', 'source-sans-3':'"Source Sans 3",sans-serif', 'fira-sans':'"Fira Sans",sans-serif',
  barlow:'"Barlow",sans-serif', mulish:'"Mulish",sans-serif', karla:'"Karla",sans-serif', quicksand:'"Quicksand",sans-serif',
  lexend:'"Lexend",sans-serif', archivo:'"Archivo",sans-serif', oswald:'"Oswald",sans-serif',
  merriweather:'"Merriweather",serif', 'playfair-display':'"Playfair Display",serif', lora:'"Lora",serif',
  'libre-baskerville':'"Libre Baskerville",serif', 'noto-sans':'"Noto Sans",sans-serif',
  arial:'Arial,sans-serif', system:'system-ui,-apple-system,"Segoe UI",sans-serif'
};
const SCALE = {small:.90,medium:1,large:1.08,xlarge:1.16,maximum:1.24};
const WEIGHT = {normal:"400",medium:"500",bold:"700"};
const SPACING = {tight:"-.02em",normal:"normal",wide:".035em"};
const root = document.documentElement;
function applyZunePreferences(){
  const family=localStorage.getItem("zune_font_family")||"inter";
  const size=localStorage.getItem("zune_font_size")||"medium";
  const weight=localStorage.getItem("zune_font_weight")||"normal";
  const spacing=localStorage.getItem("zune_letter_spacing")||"normal";
  const theme=localStorage.getItem("zune_theme")||"system";
  const dark=theme==="dark"||(theme==="system"&&matchMedia("(prefers-color-scheme: dark)").matches);
  root.style.setProperty("--zune-user-font",FONT_STACKS[family]||FONT_STACKS.inter);
  root.style.setProperty("--zune-font-scale",String(SCALE[size]||1));
  root.style.setProperty("--zune-font-weight",WEIGHT[weight]||"400");
  root.style.setProperty("--zune-letter-spacing",SPACING[spacing]||"normal");
  root.dataset.zuneTheme=dark?"dark":"light";
  root.dataset.theme=dark?"dark":"light";
  root.style.colorScheme=dark?"dark":"light";
}
function ensureFontStyles(){
  if(!document.getElementById("zune-preferences-font-css")){
    const link=document.createElement("link");link.id="zune-preferences-font-css";link.rel="stylesheet";
    link.href="./marketplace-font-preferences.css?v=20261212-preferences-v2";document.head.appendChild(link);
  }
}

async function syncAccountPreferences(){
  try{
    const {data:{user}}=await supabase.auth.getUser();
    if(!user?.id)return;
    const saved=await loadAccountPreferences(supabase,user.id);
    const p=saved?.appearance;
    if(!p||typeof p!=="object")return;
    let languageChanged=false;
    if(["sw","en"].includes(p.language)&&localStorage.getItem("zune_language")!==p.language){
      localStorage.setItem("zune_language",p.language);languageChanged=true;
    }
    if(["system","light","dark"].includes(p.theme))localStorage.setItem("zune_theme",p.theme);
    if(FONT_STACKS[p.fontFamily])localStorage.setItem("zune_font_family",p.fontFamily);
    if(["small","medium","large","xlarge","maximum"].includes(p.fontSize))localStorage.setItem("zune_font_size",p.fontSize);
    if(["normal","medium","bold"].includes(p.fontWeight))localStorage.setItem("zune_font_weight",p.fontWeight);
    if(["tight","normal","wide"].includes(p.letterSpacing))localStorage.setItem("zune_letter_spacing",p.letterSpacing);
    applyZunePreferences();
    if(languageChanged){
      root.lang=p.language;
      if(location.pathname.split("/").pop()!=="account.html")location.reload();
    }
  }catch(error){console.warn("ZUNE preference sync:",error?.message||error);}
}

ensureFontStyles();
applyZunePreferences();
syncAccountPreferences();
window.addEventListener("storage",applyZunePreferences);
window.addEventListener("zune:preferences-changed",applyZunePreferences);
window.matchMedia("(prefers-color-scheme: dark)").addEventListener?.("change",()=>{
  if((localStorage.getItem("zune_theme")||"system")==="system")applyZunePreferences();
});
