const express = require("express");
const path = require("path");
const fs = require("fs");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");

const app = express();
const PORT = process.env.PORT || 5000;
const JWT_SECRET = process.env.JWT_SECRET || "dev_secret_change_this_before_deployment";
const DB_PATH = path.join(__dirname, "data", "db.json");

app.use(express.json());
app.use(express.static(path.join(__dirname, "public")));

function readDB() {
  if (!fs.existsSync(DB_PATH)) {
    fs.mkdirSync(path.dirname(DB_PATH), { recursive: true });
    fs.writeFileSync(DB_PATH, JSON.stringify({ users: [], equipment: [], bookings: [] }, null, 2));
  }
  return JSON.parse(fs.readFileSync(DB_PATH, "utf8"));
}
function writeDB(db) {
  fs.writeFileSync(DB_PATH, JSON.stringify(db, null, 2));
}
function id(prefix) {
  return prefix + "_" + Date.now().toString(36) + "_" + Math.random().toString(36).slice(2, 7);
}
function safeUser(user) {
  const { password, ...safe } = user;
  return safe;
}
function auth(req, res, next) {
  const token = (req.headers.authorization || "").replace(/^Bearer\s+/i, "");
  if (!token) return res.status(401).json({ message: "Please sign in to continue." });
  try {
    req.user = jwt.verify(token, JWT_SECRET);
    next();
  } catch {
    return res.status(401).json({ message: "Your session expired. Please sign in again." });
  }
}
function adminOnly(req, res, next) {
  if (req.user.role !== "admin") return res.status(403).json({ message: "Admin access required." });
  next();
}

// Seed demo accounts and equipment on first run.
(function seed() {
  const db = readDB();
  if (db.users.length) return;
  const owner = { id: "usr_owner", name: "Aarav Mehta", email: "owner@rentmate.demo", password: bcrypt.hashSync("Owner@123", 10), role: "user", createdAt: new Date().toISOString() };
  const renter = { id: "usr_renter", name: "Priya Sharma", email: "renter@rentmate.demo", password: bcrypt.hashSync("Renter@123", 10), role: "user", createdAt: new Date().toISOString() };
  const admin = { id: "usr_admin", name: "Platform Admin", email: "admin@rentmate.demo", password: bcrypt.hashSync("Admin@123", 10), role: "admin", createdAt: new Date().toISOString() };
  db.users.push(owner, renter, admin);
  const samples = [
    ["Canon EOS 90D Camera", "Camera & Photography", "Canon", "₹1,200", "Bengaluru", "Professional DSLR camera with 18-135mm lens. Great for events, portraits and content creation.", "📷", owner.id],
    ["Bosch Professional Drill", "Tools & Equipment", "Bosch", "₹350", "Bengaluru", "Cordless drill kit with two batteries and a full bit set.", "🛠️", owner.id],
    ["DJI Mini 3 Pro Drone", "Electronics", "DJI", "₹1,800", "Mysuru", "Compact 4K drone with stabilised camera and spare batteries.", "🚁", owner.id],
    ["Epson Projector", "Electronics", "Epson", "₹700", "Bengaluru", "Full HD projector for presentations, classes and movie nights.", "📽️", owner.id],
    ["Mountain Bicycle", "Sports & Outdoors", "Trek", "₹250", "Tumakuru", "Lightweight 21-speed bicycle suitable for city rides and trails.", "🚲", owner.id],
    ["Portable PA Speaker", "Events & Audio", "JBL", "₹500", "Bengaluru", "Bluetooth PA speaker with microphone input for small events.", "🔊", owner.id]
  ];
  samples.forEach((s, i) => db.equipment.push({
    id: "eq_demo_" + (i + 1), title: s[0], category: s[1], brand: s[2], pricePerDay: Number(s[3].replace(/[^\d]/g, "")),
    location: s[4], description: s[5], icon: s[6], ownerId: s[7], ownerName: owner.name,
    available: true, status: "active", createdAt: new Date().toISOString()
  }));
  writeDB(db);
})();

// Auth
app.post("/api/auth/register", async (req, res) => {
  const { name, email, password } = req.body || {};
  if (!name || !email || !password || password.length < 6) return res.status(400).json({ message: "Enter your name, valid email and a password of at least 6 characters." });
  const db = readDB();
  if (db.users.some(u => u.email.toLowerCase() === email.toLowerCase())) return res.status(409).json({ message: "An account with this email already exists." });
  const user = { id: id("usr"), name: name.trim(), email: email.toLowerCase().trim(), password: await bcrypt.hash(password, 10), role: "user", createdAt: new Date().toISOString() };
  db.users.push(user); writeDB(db);
  const token = jwt.sign({ id: user.id, name: user.name, email: user.email, role: user.role }, JWT_SECRET, { expiresIn: "7d" });
  res.status(201).json({ token, user: safeUser(user) });
});
app.post("/api/auth/login", async (req, res) => {
  const { email, password } = req.body || {};
  const db = readDB();
  const user = db.users.find(u => u.email.toLowerCase() === String(email || "").toLowerCase());
  if (!user || !(await bcrypt.compare(password || "", user.password))) return res.status(401).json({ message: "Incorrect email or password." });
  const token = jwt.sign({ id: user.id, name: user.name, email: user.email, role: user.role }, JWT_SECRET, { expiresIn: "7d" });
  res.json({ token, user: safeUser(user) });
});
app.get("/api/auth/me", auth, (req, res) => {
  const user = readDB().users.find(u => u.id === req.user.id);
  if (!user) return res.status(404).json({ message: "Account not found." });
  res.json({ user: safeUser(user) });
});

// Equipment
app.get("/api/equipment", (req, res) => {
  const db = readDB();
  const { q = "", category = "All", location = "" } = req.query;
  let items = db.equipment.filter(e => e.status === "active" && e.available);
  if (category !== "All") items = items.filter(e => e.category === category);
  if (location) items = items.filter(e => e.location.toLowerCase().includes(String(location).toLowerCase()));
  if (q) items = items.filter(e => [e.title, e.brand, e.description, e.category].join(" ").toLowerCase().includes(String(q).toLowerCase()));
  res.json({ equipment: items.sort((a, b) => b.createdAt.localeCompare(a.createdAt)) });
});
app.post("/api/equipment", auth, (req, res) => {
  const { title, category, brand, pricePerDay, location, description, icon = "🧰" } = req.body || {};
  if (!title || !category || !pricePerDay || !location || !description) return res.status(400).json({ message: "Please complete all required listing fields." });
  if (Number(pricePerDay) <= 0) return res.status(400).json({ message: "Daily price must be greater than zero." });
  const db = readDB();
  const item = { id: id("eq"), title: title.trim(), category, brand: brand || "Other", pricePerDay: Number(pricePerDay), location: location.trim(), description: description.trim(), icon, ownerId: req.user.id, ownerName: req.user.name, available: true, status: "active", createdAt: new Date().toISOString() };
  db.equipment.push(item); writeDB(db);
  res.status(201).json({ equipment: item });
});
app.get("/api/equipment/mine", auth, (req, res) => {
  const db = readDB();
  res.json({ equipment: db.equipment.filter(e => e.ownerId === req.user.id) });
});
app.delete("/api/equipment/:id", auth, (req, res) => {
  const db = readDB();
  const item = db.equipment.find(e => e.id === req.params.id);
  if (!item) return res.status(404).json({ message: "Listing not found." });
  if (item.ownerId !== req.user.id && req.user.role !== "admin") return res.status(403).json({ message: "You can only remove your own listing." });
  item.status = "removed"; writeDB(db);
  res.json({ message: "Listing removed." });
});

// Booking workflow
app.post("/api/bookings", auth, (req, res) => {
  const { equipmentId, startDate, endDate, note = "" } = req.body || {};
  const db = readDB();
  const item = db.equipment.find(e => e.id === equipmentId && e.status === "active" && e.available);
  if (!item) return res.status(404).json({ message: "This equipment is no longer available." });
  if (item.ownerId === req.user.id) return res.status(400).json({ message: "You cannot rent your own equipment." });
  const start = new Date(startDate), end = new Date(endDate);
  if (!startDate || !endDate || Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || end < start) return res.status(400).json({ message: "Choose valid rental dates." });
  const days = Math.ceil((end - start) / 86400000) + 1;
  const conflict = db.bookings.some(b => b.equipmentId === equipmentId && ["pending", "approved"].includes(b.status) && new Date(startDate) <= new Date(b.endDate) && new Date(endDate) >= new Date(b.startDate));
  if (conflict) return res.status(409).json({ message: "Those dates overlap another active request." });
  const booking = { id: id("book"), equipmentId, equipmentTitle: item.title, renterId: req.user.id, renterName: req.user.name, ownerId: item.ownerId, ownerName: item.ownerName, startDate, endDate, days, total: days * item.pricePerDay, note, status: "pending", createdAt: new Date().toISOString() };
  db.bookings.push(booking); writeDB(db);
  res.status(201).json({ booking });
});
app.get("/api/bookings", auth, (req, res) => {
  const db = readDB();
  const bookings = db.bookings.filter(b => b.renterId === req.user.id || b.ownerId === req.user.id).sort((a,b) => b.createdAt.localeCompare(a.createdAt));
  res.json({ bookings });
});
app.patch("/api/bookings/:id", auth, (req, res) => {
  const { status } = req.body || {};
  if (!["approved", "rejected", "completed"].includes(status)) return res.status(400).json({ message: "Invalid booking status." });
  const db = readDB();
  const booking = db.bookings.find(b => b.id === req.params.id);
  if (!booking) return res.status(404).json({ message: "Booking not found." });
  if (booking.ownerId !== req.user.id && req.user.role !== "admin") return res.status(403).json({ message: "Only the equipment owner can update this request." });
  if (booking.status !== "pending" && status !== "completed") return res.status(400).json({ message: "This request has already been processed." });
  booking.status = status;
  writeDB(db);
  res.json({ booking });
});

// Admin dashboard
app.get("/api/admin/overview", auth, adminOnly, (req, res) => {
  const db = readDB();
  res.json({
    stats: {
      users: db.users.length,
      listings: db.equipment.filter(e => e.status === "active").length,
      bookings: db.bookings.length,
      pending: db.bookings.filter(b => b.status === "pending").length,
      approvedValue: db.bookings.filter(b => b.status === "approved" || b.status === "completed").reduce((sum, b) => sum + b.total, 0)
    },
    users: db.users.map(safeUser).sort((a,b) => b.createdAt.localeCompare(a.createdAt)),
    equipment: db.equipment.slice().sort((a,b) => b.createdAt.localeCompare(a.createdAt)),
    bookings: db.bookings.slice().sort((a,b) => b.createdAt.localeCompare(a.createdAt))
  });
});
app.patch("/api/admin/equipment/:id", auth, adminOnly, (req, res) => {
  const db = readDB();
  const item = db.equipment.find(e => e.id === req.params.id);
  if (!item) return res.status(404).json({ message: "Listing not found." });
  item.status = req.body.status === "suspended" ? "suspended" : "active";
  writeDB(db); res.json({ equipment: item });
});

app.get("/api/health", (req, res) => res.json({ status: "ok", app: "RentMate API" }));
app.get("*", (req, res) => res.sendFile(path.join(__dirname, "public", "index.html")));

app.listen(PORT, () => console.log(`RentMate is running at http://localhost:${PORT}`));
