let token = localStorage.getItem("rentmate_token") || "";
let currentUser = null;
let currentEquipment = [];
let activeDashTab = "overview";

const $ = id => document.getElementById(id);
const money = n => "₹" + Number(n).toLocaleString("en-IN");
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
async function api(url, options={}) {
  const headers = { "Content-Type":"application/json", ...(options.headers||{}) };
  if (token) headers.Authorization = "Bearer " + token;
  const res = await fetch("/api" + url, {...options, headers});
  const data = await res.json().catch(()=>({}));
  if (!res.ok) throw new Error(data.message || "Something went wrong.");
  return data;
}
function toast(message) { const el=$("toast"); el.textContent=message; el.classList.add("show"); setTimeout(()=>el.classList.remove("show"),2800); }
function showPage(page) {
  ["home","how","dashboard"].forEach(p => $(p+"Page").classList.toggle("hidden",p!==page));
  document.querySelectorAll(".nav-link").forEach(a=>a.classList.toggle("active",a.dataset.page===page));
  if(page==="dashboard"){ if(!currentUser){openAuth("login");return;} loadDashboard(); }
  window.scrollTo({top:0,behavior:"smooth"});
}
function closeModal(id){$(id).classList.add("hidden");}
function openAuth(mode) {
  $("authModal").classList.remove("hidden");
  $("authError").textContent="";
  $("authForm").dataset.mode=mode;
  $("authTitle").textContent=mode==="login"?"Good to see you.":"Join the sharing community.";
  $("authSubtitle").textContent=mode==="login"?"Log in to pick up where you left off.":"Create an account and start sharing.";
  $("nameGroup").classList.toggle("hidden",mode==="login");
  $("authSubmit").innerHTML=mode==="login"?'Log in <span>↗</span>':'Create account <span>↗</span>';
  $("authSwitch").innerHTML=mode==="login"?`New to RentMate? <a onclick="openAuth('register')">Create an account</a>`:`Already have an account? <a onclick="openAuth('login')">Log in</a>`;
}
function requireAuth(fn){if(!currentUser){openAuth("login");return;}fn();}
$("authForm").addEventListener("submit",async e=>{
  e.preventDefault(); $("authError").textContent="";
  const mode=e.currentTarget.dataset.mode;
  try{
    const data=await api("/auth/"+(mode==="login"?"login":"register"),{method:"POST",body:JSON.stringify({name:$("authName").value,email:$("authEmail").value,password:$("authPassword").value})});
    token=data.token;currentUser=data.user;localStorage.setItem("rentmate_token",token);closeModal("authModal");updateHeader();toast("Welcome, "+currentUser.name.split(" ")[0]+"!");if(currentUser.role==="admin")showPage("dashboard");
  }catch(err){$("authError").textContent=err.message;}
});
function updateHeader(){
  $("topActions").innerHTML=currentUser?`<span class="user-greeting">Hi, ${esc(currentUser.name.split(" ")[0])}</span><button class="btn btn-light" onclick="showPage('dashboard')">Dashboard</button><button class="btn btn-dark" onclick="logout()">Log out</button>`:`<button class="btn btn-ghost" onclick="openAuth('login')">Log in</button><button class="btn btn-dark" onclick="openAuth('register')">Get started <span>↗</span></button>`;
}
function logout(){token="";currentUser=null;localStorage.removeItem("rentmate_token");updateHeader();showPage("home");toast("You have been logged out.");}
async function init(){
  if(token){try{const d=await api("/auth/me");currentUser=d.user;}catch{token="";localStorage.removeItem("rentmate_token");}}
  updateHeader();loadEquipment();
}
function quickCategory(cat,el){$("categoryFilter").value=cat;document.querySelectorAll(".pill").forEach(p=>p.classList.remove("selected"));el.classList.add("selected");loadEquipment();}
async function loadEquipment(){
  const q=encodeURIComponent($("searchInput").value||"");const category=encodeURIComponent($("categoryFilter").value||"All");const location=encodeURIComponent($("locationInput").value||"");
  try{const d=await api(`/equipment?q=${q}&category=${category}&location=${location}`);currentEquipment=d.equipment;renderEquipment();}
  catch(err){$("equipmentGrid").innerHTML=`<div class="empty-state">${esc(err.message)}</div>`;}
}
function renderEquipment(){
  $("resultCount").textContent=currentEquipment.length+" pieces of gear";
  $("equipmentGrid").innerHTML=currentEquipment.length?currentEquipment.map(e=>`<article class="equipment-card"><div class="equipment-visual"><span class="available-tag">● AVAILABLE</span><span class="big-icon">${esc(e.icon||"🧰")}</span></div><div class="equipment-info"><div class="card-meta"><span>${esc(e.category)}</span><span>⌖ ${esc(e.location)}</span></div><h3>${esc(e.title)}</h3><p>${esc(e.description)}</p><div class="card-bottom"><div><div class="price">${money(e.pricePerDay)} <small>/ day</small></div><div class="owner-line">Listed by ${esc(e.ownerName)}</div></div><button class="btn btn-dark" onclick="requestBooking('${e.id}')">Rent now ↗</button></div></div></article>`).join(""):`<div class="empty-state">No equipment found. Try another search or category.</div>`;
}
function requestBooking(id){
  const e=currentEquipment.find(x=>x.id===id);if(!e)return;
  if(!currentUser){openAuth("login");return;}
  if(e.ownerId===currentUser.id){toast("This is your own listing.");return;}
  $("bookingEquipmentId").value=e.id;$("bookingTitle").textContent=e.title;$("bookingPrice").textContent=money(e.pricePerDay)+" per day · "+e.location;
  $("bookingError").textContent="";$("startDate").value="";$("endDate").value="";$("bookingNote").value="";$("priceEstimate").textContent="Choose dates to calculate your total.";
  const today=new Date().toISOString().slice(0,10);$("startDate").min=today;$("endDate").min=today;$("bookingModal").classList.remove("hidden");
  $("bookingModal").dataset.price=e.pricePerDay;
}
function updateEstimate(){
  const a=new Date($("startDate").value),b=new Date($("endDate").value);
  if($("startDate").value&&$("endDate").value&&!isNaN(a)&&!isNaN(b)&&b>=a){const days=Math.ceil((b-a)/86400000)+1;$("priceEstimate").textContent=`${days} day(s) × ${money($("bookingModal").dataset.price)} = ${money(days*Number($("bookingModal").dataset.price))}`;}
}
$("startDate").addEventListener("change",updateEstimate);$("endDate").addEventListener("change",updateEstimate);
$("bookingForm").addEventListener("submit",async e=>{
  e.preventDefault();$("bookingError").textContent="";
  try{await api("/bookings",{method:"POST",body:JSON.stringify({equipmentId:$("bookingEquipmentId").value,startDate:$("startDate").value,endDate:$("endDate").value,note:$("bookingNote").value})});closeModal("bookingModal");toast("Rental request sent to the owner.");}
  catch(err){$("bookingError").textContent=err.message;}
});
function openListingModal(){requireAuth(()=>$("listingModal").classList.remove("hidden"));}
$("listingForm").addEventListener("submit",async e=>{
  e.preventDefault();$("listingError").textContent="";
  try{await api("/equipment",{method:"POST",body:JSON.stringify({title:$("listTitle").value,category:$("listCategory").value,brand:$("listBrand").value,pricePerDay:$("listPrice").value,location:$("listLocation").value,description:$("listDescription").value})});closeModal("listingModal");e.target.reset();toast("Your equipment is now listed!");loadDashboard();loadEquipment();}
  catch(err){$("listingError").textContent=err.message;}
});
function dashTab(tab,el){activeDashTab=tab;document.querySelectorAll(".tab").forEach(t=>t.classList.remove("active"));el.classList.add("active");renderDashTab();}
async function loadDashboard(){
  $("welcomeTitle").textContent="Welcome back, "+currentUser.name.split(" ")[0]+".";
  $("adminTab").classList.toggle("hidden",currentUser.role!=="admin");
  if(currentUser.role==="admin"){$("adminTab").classList.remove("hidden");activeDashTab="admin";document.querySelectorAll(".tab").forEach(t=>t.classList.remove("active"));$("adminTab").classList.add("active");}
  else{activeDashTab="overview";document.querySelectorAll(".tab").forEach(t=>t.classList.remove("active"));document.querySelector('.tab[onclick*="overview"]').classList.add("active");}
  renderDashTab();
}
async function renderDashTab(){
  const root=$("dashContent");root.innerHTML='<div class="empty-state">Loading your workspace...</div>';
  try{
    if(activeDashTab==="admin"&&currentUser.role==="admin"){const d=await api("/admin/overview");root.innerHTML=renderAdmin(d);return;}
    const [mine,bookings]=await Promise.all([api("/equipment/mine"),api("/bookings")]);
    if(activeDashTab==="overview"){
      const incoming=bookings.bookings.filter(b=>b.ownerId===currentUser.id&&b.status==="pending").length;
      root.innerHTML=`<div class="stats-grid"><div class="stat-card"><span>My listings</span><strong>${mine.equipment.length}</strong></div><div class="stat-card"><span>Total rental activity</span><strong>${bookings.bookings.length}</strong></div><div class="stat-card"><span>Pending requests</span><strong>${incoming}</strong></div><div class="stat-card"><span>Active approved</span><strong>${bookings.bookings.filter(b=>b.status==="approved").length}</strong></div></div><div class="dash-panel"><h3>Recent rental activity</h3>${renderBookingRows(bookings.bookings.slice(0,5))}</div>`;
    }else if(activeDashTab==="listings"){
      root.innerHTML=`<div class="dash-panel"><h3>Your equipment listings <button class="action-btn" style="float:right" onclick="openListingModal()">＋ Add listing</button></h3>${mine.equipment.length?mine.equipment.map(e=>`<div class="listing-row"><div class="listing-main"><div class="mini-icon">${esc(e.icon||"🧰")}</div><div><b>${esc(e.title)}</b><small>${esc(e.location)} · ${money(e.pricePerDay)}/day</small></div></div><div><span class="status ${e.status}">${e.status}</span> <button class="action-btn" onclick="removeListing('${e.id}')">Remove</button></div></div>`).join(""):'<p class="empty-state">You have not listed any equipment yet.</p>'}</div>`;
    }else if(activeDashTab==="bookings"){
      root.innerHTML=`<div class="dash-panel"><h3>Rental requests & bookings</h3>${renderBookingRows(bookings.bookings,true)}</div>`;
    }
  }catch(err){root.innerHTML=`<div class="empty-state">${esc(err.message)}</div>`;}
}
function renderBookingRows(rows,actions=false){
  if(!rows.length)return '<p class="empty-state">No rental activity yet. Explore the marketplace to get started.</p>';
  return rows.map(b=>`<div class="booking-row"><div><b>${esc(b.equipmentTitle)}</b><small>${b.ownerId===currentUser.id?'Renter: '+esc(b.renterName):'Owner: '+esc(b.ownerName)} · ${esc(b.startDate)} to ${esc(b.endDate)} · ${money(b.total)}</small></div><div><span class="status ${b.status}">${b.status}</span>${actions&&b.ownerId===currentUser.id&&b.status==="pending"?` <button class="action-btn" onclick="updateBooking('${b.id}','approved')">Approve</button><button class="action-btn" onclick="updateBooking('${b.id}','rejected')">Decline</button>`:""}${actions&&b.ownerId===currentUser.id&&b.status==="approved"?` <button class="action-btn" onclick="updateBooking('${b.id}','completed')">Complete</button>`:""}</div></div>`).join("");
}
async function updateBooking(id,status){try{await api("/bookings/"+id,{method:"PATCH",body:JSON.stringify({status})});toast("Request "+status+".");renderDashTab();}catch(e){toast(e.message);}}
async function removeListing(id){if(!confirm("Remove this equipment listing?"))return;try{await api("/equipment/"+id,{method:"DELETE"});toast("Listing removed.");renderDashTab();loadEquipment();}catch(e){toast(e.message);}}
function renderAdmin(d){
  return `<div class="stats-grid"><div class="stat-card"><span>Registered users</span><strong>${d.stats.users}</strong></div><div class="stat-card"><span>Active listings</span><strong>${d.stats.listings}</strong></div><div class="stat-card"><span>Total bookings</span><strong>${d.stats.bookings}</strong></div><div class="stat-card"><span>Pending requests</span><strong>${d.stats.pending}</strong></div></div><div class="dash-panel"><h3>Platform activity · Users</h3><table class="data-table"><thead><tr><th>Name</th><th>Email</th><th>Role</th><th>Joined</th></tr></thead><tbody>${d.users.map(u=>`<tr><td>${esc(u.name)}</td><td>${esc(u.email)}</td><td>${esc(u.role)}</td><td>${new Date(u.createdAt).toLocaleDateString()}</td></tr>`).join("")}</tbody></table></div><div class="dash-panel"><h3>Marketplace moderation · Listings</h3><table class="data-table"><thead><tr><th>Equipment</th><th>Owner</th><th>Price/day</th><th>Status</th><th>Action</th></tr></thead><tbody>${d.equipment.map(e=>`<tr><td>${esc(e.title)}</td><td>${esc(e.ownerName)}</td><td>${money(e.pricePerDay)}</td><td><span class="status ${e.status}">${e.status}</span></td><td><button class="action-btn" onclick="moderateListing('${e.id}','${e.status==="suspended"?"active":"suspended"}')">${e.status==="suspended"?"Restore":"Suspend"}</button></td></tr>`).join("")}</tbody></table></div><div class="dash-panel"><h3>Booking overview</h3>${d.bookings.length?d.bookings.slice(0,8).map(b=>`<div class="booking-row"><div><b>${esc(b.equipmentTitle)}</b><small>${esc(b.renterName)} → ${esc(b.ownerName)} · ${money(b.total)}</small></div><span class="status ${b.status}">${b.status}</span></div>`).join(""):'<p>No bookings yet.</p>'}</div>`;
}
async function moderateListing(id,status){try{await api("/admin/equipment/"+id,{method:"PATCH",body:JSON.stringify({status})});toast("Listing "+status+".");renderDashTab();}catch(e){toast(e.message);}}
init();
