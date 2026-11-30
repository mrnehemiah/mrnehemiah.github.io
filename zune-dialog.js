/* ZUNE Premium Global Dialog System */
(function () {
  "use strict";
  if (window.ZUNE_DIALOG) return;
  const css = `
  .zune-dialog-root{position:fixed;inset:0;z-index:2147483000;display:grid;place-items:center;padding:18px;box-sizing:border-box}.zune-dialog-root[hidden]{display:none}
  .zune-dialog-backdrop{position:absolute;inset:0;background:rgba(5,20,15,.62);backdrop-filter:blur(8px);-webkit-backdrop-filter:blur(8px);opacity:0;transition:opacity .2s}
  .zune-dialog-root.is-open .zune-dialog-backdrop{opacity:1}
  .zune-dialog-card{position:relative;width:min(100%,420px);max-height:86vh;overflow:auto;padding:25px 23px 21px;border:1px solid #e1ebe4;border-radius:23px;background:#fff;color:#14251d;box-shadow:0 24px 80px #0004;font-family:Inter,system-ui,-apple-system,"Segoe UI",sans-serif;opacity:0;transform:translateY(12px) scale(.985);transition:opacity .2s,transform .2s}
  .zune-dialog-root.is-open .zune-dialog-card{opacity:1;transform:none}
  .zune-dialog-mark{width:46px;height:46px;display:grid;place-items:center;margin-bottom:16px;border-radius:15px;background:#e8f5ee;color:#087a55;font-size:23px;font-weight:900}
  .zune-dialog-card[data-kind=error] .zune-dialog-mark{background:#fff0ee;color:#c43e35}.zune-dialog-card[data-kind=warning] .zune-dialog-mark{background:#fff6e5;color:#a96809}
  .zune-dialog-title{margin:0;font-size:20px;line-height:1.25;font-weight:850;letter-spacing:-.3px}.zune-dialog-message{margin:9px 0 0;color:#64736b;font-size:14px;line-height:1.65;white-space:pre-wrap;overflow-wrap:anywhere}
  .zune-dialog-field{display:block;width:100%;min-height:50px;box-sizing:border-box;margin-top:17px;padding:13px 14px;border:1px solid #d9e5dd;border-radius:13px;outline:none;background:#fbfdfb;color:#14251d;font:inherit;font-size:16px;font-weight:600;line-height:1.4}
  .zune-dialog-field:focus{border-color:#07865b;box-shadow:0 0 0 3px #087a551f}.zune-dialog-actions{display:flex;gap:10px;margin-top:22px}
  .zune-dialog-btn{min-height:47px;flex:1;border:1px solid transparent;border-radius:13px;padding:0 14px;font-family:inherit;font-size:14px;font-weight:800;line-height:1;cursor:pointer}.zune-dialog-btn:active{transform:scale(.98)}
  .zune-dialog-btn:focus-visible{outline:3px solid #71c8a5;outline-offset:2px}.zune-dialog-btn-primary{background:#087a55;color:#fff;box-shadow:0 7px 16px #087a552e}
  .zune-dialog-btn-danger{background:#c43e35;color:#fff}.zune-dialog-btn-secondary{background:#f2f6f3;border-color:#e1e9e3;color:#34483d}
  @media(max-width:520px){.zune-dialog-root{padding:15px}.zune-dialog-card{width:100%;padding:22px 18px 18px;border-radius:21px}.zune-dialog-title{font-size:19px}.zune-dialog-actions{gap:8px}}
  @media(prefers-color-scheme:dark){.zune-dialog-card{background:#14221c;border-color:#2b4035;color:#f0f7f2}.zune-dialog-message{color:#b5c5bb}.zune-dialog-field{background:#0d1913;border-color:#385143;color:#f0f7f2}.zune-dialog-btn-secondary{background:#24372c;border-color:#3a5042;color:#e3eee7}.zune-dialog-mark{background:#183d2c;color:#65d5a2}.zune-dialog-card[data-kind=error] .zune-dialog-mark{background:#482522;color:#ff9288}}
  @media(prefers-reduced-motion:reduce){.zune-dialog-backdrop,.zune-dialog-card,.zune-dialog-btn{transition:none}}
  `;
  const style=document.createElement("style");style.id="zune-premium-dialog-styles";style.textContent=css;document.head.appendChild(style);
  let root=null, queue=Promise.resolve();
  function ensureRoot(){
    if(root&&root.isConnected)return root;
    root=document.createElement("div");root.className="zune-dialog-root";root.hidden=true;
    root.innerHTML='<div class="zune-dialog-backdrop" data-backdrop></div><section class="zune-dialog-card" role="dialog" aria-modal="true" aria-labelledby="zune-dialog-title" aria-describedby="zune-dialog-message"><div class="zune-dialog-mark" data-mark aria-hidden="true">Ⓩ</div><h2 class="zune-dialog-title" id="zune-dialog-title" data-title></h2><p class="zune-dialog-message" id="zune-dialog-message" data-message></p><div data-field></div><div class="zune-dialog-actions" data-actions></div></section>';
    document.body.appendChild(root);return root;
  }
  function present(c){
    return new Promise(resolve=>{
      const host=ensureRoot(),card=host.querySelector(".zune-dialog-card"),title=host.querySelector("[data-title]"),message=host.querySelector("[data-message]"),mark=host.querySelector("[data-mark]"),fieldHost=host.querySelector("[data-field]"),actions=host.querySelector("[data-actions]");
      const mode=c.mode||"alert",kind=c.kind||"info";let field=null,done=false;const previousFocus=document.activeElement;const previousOverflow=document.body.style.overflow;
      card.dataset.kind=kind;title.textContent=c.title||(mode==="prompt"?"Ingiza taarifa":mode==="confirm"?"Thibitisha kitendo":kind==="error"?"Hitilafu imetokea":kind==="success"?"Imefanikiwa":"Taarifa");
      message.textContent=String(c.message??"");message.hidden=!c.message;mark.textContent=kind==="error"?"!":kind==="success"?"✓":kind==="warning"?"!":"Ⓩ";fieldHost.replaceChildren();actions.replaceChildren();
      if(mode==="prompt"){
        field=c.multiline?document.createElement("textarea"):document.createElement("input");field.className="zune-dialog-field";field.value=c.defaultValue??"";field.placeholder=c.placeholder||"";field.setAttribute("aria-label",c.inputLabel||c.title||"Taarifa");field.autocomplete=c.autocomplete||"off";
        if(field.tagName==="INPUT"){field.type=c.inputType||"text";if(c.inputMode)field.inputMode=c.inputMode;if(c.maxLength)field.maxLength=c.maxLength}else{field.rows=c.rows||3;field.style.resize="vertical"}fieldHost.appendChild(field);
      }
      const finish=value=>{if(done)return;done=true;host.classList.remove("is-open");host.removeEventListener("keydown",keyHandler);host.removeEventListener("click",backdropHandler);document.body.style.overflow=previousOverflow;window.setTimeout(()=>{host.hidden=true;if(previousFocus&&typeof previousFocus.focus==="function")previousFocus.focus({preventScroll:true});resolve(value)},190)};
      const button=(label,cls,value,submit)=>{const b=document.createElement("button");b.type="button";b.className="zune-dialog-btn "+cls;b.textContent=label;b.addEventListener("click",()=>{if(submit&&field&&c.required&&!field.value.trim()){field.focus();return}finish(submit&&field?field.value:value)});actions.appendChild(b);return b};
      if(mode!=="alert")button(c.cancelText||"Ghairi","zune-dialog-btn-secondary",mode==="confirm"?false:null,false);
      const primary=button(c.confirmText||(mode==="alert"?"Sawa":mode==="confirm"?"Endelea":"Tuma"),c.danger?"zune-dialog-btn-danger":"zune-dialog-btn-primary",mode==="confirm",mode==="prompt");
      function keyHandler(e){if(e.key==="Escape"&&mode!=="alert"){e.preventDefault();finish(mode==="confirm"?false:null);return}if(e.key==="Enter"&&mode==="prompt"&&field&&field.tagName==="INPUT"){e.preventDefault();primary.click();return}if(e.key==="Tab"){const focusables=[...card.querySelectorAll("button:not([disabled]),input:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex=\"-1\"])")];if(!focusables.length)return;const first=focusables[0],last=focusables[focusables.length-1];if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus()}else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus()}}}
      function backdropHandler(e){if(e.target.matches("[data-backdrop]")&&mode!=="alert")finish(mode==="confirm"?false:null)}
      host.addEventListener("keydown",keyHandler);host.addEventListener("click",backdropHandler);host.hidden=false;document.body.style.overflow="hidden";
      requestAnimationFrame(()=>{host.classList.add("is-open");if(field){field.focus();if(c.selectAll)field.select()}else primary.focus()});
    });
  }
  function enqueue(c){const p=queue.then(()=>present(c));queue=p.then(()=>undefined,()=>undefined);return p}
  const api={
    alert:(m,o={})=>enqueue({...o,message:String(m??""),mode:"alert"}),
    success:(m,o={})=>enqueue({...o,message:String(m??""),mode:"alert",kind:"success"}),
    error:(m,o={})=>enqueue({...o,message:String(m??""),mode:"alert",kind:"error"}),
    confirm:(m,o={})=>enqueue({...o,message:String(m??""),mode:"confirm"}),
    prompt:(m,o={})=>enqueue({...o,message:String(m??""),mode:"prompt"})
  };
  window.ZUNE_DIALOG=api;
  window.alert=m=>{void api.alert(m,{title:"ZUNE"})};
})();
