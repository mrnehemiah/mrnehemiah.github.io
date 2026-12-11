const form=document.getElementById("zc-search"),input=document.getElementById("zc-query"),grid=document.getElementById("zc-grid"),empty=document.getElementById("zc-empty"),total=document.getElementById("zc-total");
const tiles=[...grid.querySelectorAll("[data-category]")];
function filterCategories(value){const q=String(value||"").trim().toLocaleLowerCase();let shown=0;tiles.forEach(tile=>{const match=!q||tile.dataset.category.toLocaleLowerCase().includes(q)||tile.textContent.toLocaleLowerCase().includes(q);tile.hidden=!match;if(match)shown++;});total.textContent=shown+" categories";empty.hidden=shown!==0;}
input.addEventListener("input",()=>filterCategories(input.value));
form.addEventListener("submit",event=>{event.preventDefault();filterCategories(input.value);if(input.value.trim()){const url=new URL("./search.html",location.href);url.searchParams.set("q",input.value.trim());location.href=url.href;}});
document.querySelectorAll(".zc-feature[data-category]").forEach(card=>card.addEventListener("click",event=>{event.preventDefault();const url=new URL("./search.html",location.href);url.searchParams.set("q",card.dataset.category);location.href=url.href;}));
tiles.forEach(tile=>tile.addEventListener("click",event=>{if(tile.getAttribute("href")?.startsWith("#"))event.preventDefault();}));
window.dispatchEvent(new CustomEvent("zune:navigation-active",{detail:{page:"categories"}}));