/* Barista Café enhancements. Configure the two values below before accepting real orders. */
const UPI_ID = ""; // Example: cafe@bank — leave blank to keep payment in demo mode.
const WHATSAPP = ""; // Café number with country code, digits only, e.g. 919876543210.

const MENU = [
  {name:"Espresso", category:"Hot", price:120, image:"images/img-801f8ebc.jpg", desc:"Small cup, bold kick", badge:"CLASSIC"},
  {name:"Cappuccino", category:"Hot", price:170, image:"images/img-7fbc5eb8.jpg", desc:"The frothy classic", badge:"POPULAR"},
  {name:"Café latte", category:"Hot", price:190, image:"images/img-29258e9c.jpg", desc:"Light and creamy"},
  {name:"Cold coffee", category:"Cold", price:210, image:"images/img-251a5da4.jpg", desc:"Chilled and rich", badge:"FAVOURITE"},
  {name:"Americano", category:"Hot", price:180, image:"images/img-89c89286.jpg", desc:"Simple and strong"},
  {name:"Dessert plate", category:"Food", price:160, image:"images/img-63bcb1c1.jpg", desc:"For your sweet mood"},
  {name:"Croissant", category:"Food", price:150, image:"images/img-a8013d98.jpg", desc:"Flaky, buttery layers", badge:"BAKED FRESH"},
  {name:"Pasta", category:"Food", price:260, image:"images/img-2dba51f5.jpg", desc:"Warm and filling"},
  {name:"Masala chai", category:"Hot", price:90, image:"images/img-35a5fb08.jpg", desc:"With ginger and cardamom"}
];
const $ = id => document.getElementById(id);
const cart = new Map();
let activeFilter = "All";
let couponApplied = false;
const COUPON_CODE = "COFFEE10";
const money = amount => `₹${amount.toLocaleString("en-IN")}`;
const safe = value => String(value).replace(/[&<>"']/g, char => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;", "'":"&#39;"}[char]));

function reveal() {
  const elements = document.querySelectorAll(".rv:not(.in)");
  if (!("IntersectionObserver" in window)) { elements.forEach(el => el.classList.add("in")); return; }
  const observer = new IntersectionObserver(entries => entries.forEach(entry => {
    if (entry.isIntersecting) { entry.target.classList.add("in"); observer.unobserve(entry.target); }
  }), {threshold:0.08});
  elements.forEach(el => observer.observe(el));
}

function renderFilters() {
  const categories = ["All", "Hot", "Cold", "Food"];
  $("filters").innerHTML = categories.map(category =>
    `<button class="btn ${activeFilter === category ? "sel" : ""}" type="button" data-filter="${category}" aria-pressed="${activeFilter === category}">${category}</button>`
  ).join("");
}
function renderMenu() {
  const query = ($("menuSearch")?.value || "").trim().toLowerCase();
  const visible = MENU.map((item,index) => ({...item,index})).filter(item =>
    (activeFilter === "All" || item.category === activeFilter) &&
    `${item.name} ${item.category} ${item.desc}`.toLowerCase().includes(query)
  );
  $("list").innerHTML = visible.length ? visible.map(item => `
    <article class="item rv">
      <img src="${item.image}" alt="${safe(item.name)}" loading="lazy" onerror="this.style.display='none'">
      <div><div class="item-copy"><b>${safe(item.name)}</b>${item.badge ? `<span class="item-badge">${safe(item.badge)}</span>` : ""}<small>${safe(item.desc)}</small><div class="item-meta"><span class="item-price">${money(item.price)}</span></div></div>
      <button class="btn" type="button" data-add="${item.index}" aria-label="Add ${safe(item.name)} to order">Add +</button></div>
    </article>`).join("") : `<p class="empty-menu">No menu items found. Try another search.</p>`;
  renderFilters(); reveal();
}
function totals() {
  const subtotal = [...cart.entries()].reduce((sum,[index,qty]) => sum + MENU[index].price * qty, 0);
  const discount = couponApplied ? Math.round(subtotal * 0.10) : 0;
  return {subtotal, discount, total:subtotal-discount};
}
function renderCart() {
  const rows = [...cart.entries()];
  const {subtotal,discount,total} = totals();
  const itemCount = rows.reduce((sum,[,qty]) => sum + qty, 0);
  if ($("billCount")) $("billCount").textContent = `${itemCount} ${itemCount === 1 ? "item" : "items"}`;
  $("cart").innerHTML = rows.length ? rows.map(([index,qty]) => `
    <div class="row bill-item"><span class="cart-line-name">${safe(MENU[index].name)}<small>${money(MENU[index].price)} each · ${qty} ${qty === 1 ? "item" : "items"}</small></span>
    <span class="bill-item-actions"><b class="bill-line-total">${money(MENU[index].price * qty)}</b><button class="q" type="button" data-qty="${index}" data-change="-1" aria-label="Remove one ${safe(MENU[index].name)}">−</button><span class="bill-qty">${qty}</span><button class="q" type="button" data-qty="${index}" data-change="1" aria-label="Add one ${safe(MENU[index].name)}">+</button></span></div>`).join("") +
    `<div class="cart-subtotal"><span>Subtotal</span><b>${money(subtotal)}</b></div>` +
    (discount ? `<div class="cart-discount"><span>COFFEE10 discount</span><b>−${money(discount)}</b></div>` : "") +
    `<div class="cart-total"><span>Total</span><b>${money(total)}</b></div>`
    : `<p>Add something delicious from the menu.</p>`;
  $("pay").hidden = subtotal === 0;
  if (subtotal === 0) { couponApplied = false; $("coupon").value = ""; $("couponMsg").textContent = ""; }
  updatePayment();
}
function addItem(index, change=1) {
  if (!MENU[index]) return;
  const next = (cart.get(index) || 0) + change;
  if (next <= 0) cart.delete(index); else cart.set(index,next);
  renderCart();
  if (change > 0) {
    const notice = $("pickAdded");
    if (notice) notice.textContent = `${MENU[index].name} added to your coffee bill ✓`;
    const bill = $("coffeeBill");
    if (bill) {
      bill.classList.remove("bill-highlight");
      void bill.offsetWidth;
      bill.classList.add("bill-highlight");
      bill.scrollIntoView({behavior:"smooth",block:"nearest"});
    }
  }
}
function updatePayment() {
  const selected = document.querySelector('input[name="pm"]:checked')?.value || "Cash";
  const showQr = totals().total > 0 && selected === "Online";
  $("qrbox").hidden = !showQr;
  if (!showQr) return;
  if (!UPI_ID) {
    $("qr").innerHTML = "";
    $("qrnote").textContent = "Demo only — add the café UPI ID in script.js to create a real payment QR.";
    $("upilink").hidden = true;
    return;
  }
  if (typeof qrcode !== "function") {
    $("qrnote").textContent = "QR library is missing. Please upload qrcode.js to the repository.";
    return;
  }
  const link = `upi://pay?pa=${encodeURIComponent(UPI_ID)}&pn=Barista%20Cafe&am=${totals().total}&cu=INR`;
  const qr = qrcode(0,"M"); qr.addData(link); qr.make();
  $("qr").innerHTML = qr.createSvgTag({cellSize:4,margin:16,scalable:true});
  $("qrnote").textContent = `Scan to pay ${money(totals().total)}`;
  $("upilink").href = link; $("upilink").hidden = false;
}
function applyCoupon() {
  const value = ($("coupon").value || "").trim().toUpperCase();
  const message = $("couponMsg");
  if (!cart.size) { couponApplied = false; message.className="bad"; message.textContent="Add an item before applying an offer."; return; }
  if (value !== COUPON_CODE) { couponApplied = false; message.className="bad"; message.textContent="That code is not valid. Try COFFEE10."; renderCart(); return; }
  if (totals().subtotal < 299) { couponApplied = false; message.className="bad"; message.textContent="COFFEE10 is valid on orders of ₹299 or more."; renderCart(); return; }
  couponApplied = true; message.className="good"; message.textContent="Offer applied — 10% off your order!"; renderCart();
}
function phoneNumber(raw) {
  let number = String(raw || "").replace(/\D/g, "").replace(/^0+/, "");
  if (number.length === 10) number = "91" + number;
  return number;
}
function openWhatsApp(number,message) {
  const phone = phoneNumber(number);
  if (phone.length < 11) { alert("Please add a valid WhatsApp number including country code."); return; }
  window.open(`https://wa.me/${phone}?text=${encodeURIComponent(message)}`,"_blank","noopener,noreferrer");
}
function orderMessage() {
  if (!cart.size) { $("msg").textContent="Please add an item first."; return null; }
  const name = $("cname").value.trim();
  if (!name) { $("msg").textContent="Please enter the customer’s name."; $("cname").focus(); return null; }
  const {subtotal,discount,total} = totals();
  return ["*BARISTA CAFÉ, SURAT*",`Name: ${name}`,`Date: ${new Date().toLocaleString("en-IN")}`,"",...[...cart.entries()].map(([i,q])=>`${MENU[i].name} x ${q} = ${money(MENU[i].price*q)}`),"",`Subtotal: ${money(subtotal)}`,`Discount: ${money(discount)}`,`*Total: ${money(total)}*`,`Payment: ${document.querySelector('input[name="pm"]:checked')?.value || "Cash"}`,"Thank you! Visit again ☕"].join("\n");
}
function sendOrderToCafe() {
  if (!WHATSAPP) { $("msg").textContent="Set the café WhatsApp number in script.js before sending orders."; return; }
  const message=orderMessage(); if(message) openWhatsApp(WHATSAPP,message);
}
function sendBillToCustomer() {
  const message=orderMessage(); if(!message) return;
  const phone=$("cphone").value;
  if(!phone.trim()){ $("msg").textContent="Enter the customer’s WhatsApp number."; $("cphone").focus(); return; }
  openWhatsApp(phone,message);
}
function resetOrder() {
  cart.clear(); couponApplied=false; $("cname").value=""; $("cphone").value=""; $("coupon").value="";
  $("couponMsg").textContent=""; $("msg").textContent="";
  const cash=document.querySelector('input[name="pm"][value="Cash"]'); if(cash) cash.checked=true;
  renderCart();
}
function setupBooking() {
  const dateInput=$("d");
  if(dateInput){ const now=new Date(); now.setMinutes(now.getMinutes()-now.getTimezoneOffset()); dateInput.min=now.toISOString().slice(0,16); }
  $("book").addEventListener("submit",event=>{
    event.preventDefault();
    const name=$("n").value.trim(), when=new Date($("d").value), guests=$("p").value, request=$("request").value.trim(), phone=$("phone").value;
    if(!Number.isFinite(when.getTime())) { $("d").reportValidity(); return; }
    const formatted=when.toLocaleString("en-IN",{dateStyle:"medium",timeStyle:"short"});
    const message=["*TABLE BOOKING REQUEST — BARISTA CAFÉ*",`Name: ${name}`,`Date & time: ${formatted}`,`Guests: ${guests}`,`Phone: ${phone}`,request?`Special request: ${request}`:"","Please reply to confirm this booking."].filter(Boolean).join("\n");
    if(!WHATSAPP){ alert("Set the café WhatsApp number in script.js to receive booking requests."); return; }
    openWhatsApp(WHATSAPP,message);
    const start=when.toISOString().replace(/[-:]|\.\d+/g,"");
    const end=new Date(when.getTime()+60*60*1000).toISOString().replace(/[-:]|\.\d+/g,"");
    $("remind").href=`https://calendar.google.com/calendar/render?action=TEMPLATE&text=${encodeURIComponent("Barista Café table request")}&dates=${start}/${end}&details=${encodeURIComponent(guests+" guests. Await café confirmation.")}`;
    $("done").hidden=false;
  });
  $("phone").addEventListener("input",()=>$("phone").setCustomValidity(""));
}
function setupGallery() {
  const lightbox=$("lightbox"), image=$("lightboxImage");
  document.querySelectorAll("#gallery figure img").forEach(img=>{
    img.tabIndex=0; img.addEventListener("click",()=>{image.src=img.src;image.alt=img.alt;lightbox.hidden=false;$("lightboxClose").focus();});
    img.addEventListener("keydown",event=>{if(event.key==="Enter"||event.key===" "){event.preventDefault();img.click();}});
  });
  const close=()=>{lightbox.hidden=true;image.src="";};
  $("lightboxClose").addEventListener("click",close);
  lightbox.addEventListener("click",event=>{if(event.target===lightbox)close();});
  document.addEventListener("keydown",event=>{if(event.key==="Escape")close();});
}
function setupNavigation() {
  const nav=document.querySelector("nav"), button=document.createElement("button");
  button.id="navbtn";button.type="button";button.textContent="☰";button.setAttribute("aria-label","Open menu");button.setAttribute("aria-expanded","false");
  nav.querySelector("b").after(button);
  button.addEventListener("click",()=>{const open=!nav.classList.contains("open");nav.classList.toggle("open",open);button.textContent=open?"×":"☰";button.setAttribute("aria-expanded",String(open));button.setAttribute("aria-label",open?"Close menu":"Open menu");});
  nav.addEventListener("click",event=>{if(event.target.closest("a")){nav.classList.remove("open");button.textContent="☰";button.setAttribute("aria-expanded","false");button.setAttribute("aria-label","Open menu");}});
}
function setupScrollProgress() {
  const update=()=>{const root=document.documentElement, max=root.scrollHeight-root.clientHeight;$("bar").style.width=(max>0?window.scrollY/max*100:0)+"%";};
  window.addEventListener("scroll",update,{passive:true});window.addEventListener("resize",update);update();
}

$("filters").addEventListener("click",event=>{const button=event.target.closest("[data-filter]");if(button){activeFilter=button.dataset.filter;renderMenu();}});
$("list").addEventListener("click",event=>{const button=event.target.closest("[data-add]");if(button)addItem(Number(button.dataset.add),1);});
document.querySelector("#bestsellers")?.addEventListener("click",event=>{const button=event.target.closest("[data-add]");if(button)addItem(Number(button.dataset.add),1);});
$("menuSearch").addEventListener("input",renderMenu);
$("cart").addEventListener("click",event=>{const button=event.target.closest("[data-qty]");if(button)addItem(Number(button.dataset.qty),Number(button.dataset.change));});
$("applyCoupon").addEventListener("click",applyCoupon);
$("coupon").addEventListener("keydown",event=>{if(event.key==="Enter"){event.preventDefault();applyCoupon();}});
$("pay").addEventListener("change",updatePayment);
$("billbtn").addEventListener("click",sendBillToCustomer);
$("order").addEventListener("click",sendOrderToCafe);
$("clear").addEventListener("click",resetOrder);
document.querySelectorAll(".offer-use").forEach(button=>button.addEventListener("click",()=>{$("coupon").value=button.dataset.code;document.querySelector("#menu").scrollIntoView({behavior:"smooth"});setTimeout(applyCoupon,350);}));
$("year").textContent=new Date().getFullYear();
renderMenu();renderCart();setupBooking();setupGallery();setupNavigation();setupScrollProgress();reveal();
