'use strict';
// Load .env if present
try { require('dotenv').config(); } catch (_) {}

const path = require('path');
const fs = require('fs');
const http = require('http');
const express = require('express');
const session = require('express-session');
const multer = require('multer');
const bcrypt = require('bcryptjs');
const Datastore = require('nedb-promises');
const dayjs = require('dayjs');

const app = express();
const server = http.createServer(app);
const io = require('socket.io')(server, { cors: { origin: '*' } });

// Basic config
const PORT = process.env.PORT || 3000;
const DB_FILE = path.join(__dirname, 'data.db');
const UPLOAD_DIR = path.join(__dirname, 'uploads');
if (!fs.existsSync(UPLOAD_DIR)) fs.mkdirSync(UPLOAD_DIR);

// Trust proxy (for secure cookies behind reverse proxies)
app.set('trust proxy', 1);

// Sessions
app.use(session({
  secret: process.env.SESSION_SECRET || 'solar-secret',
  resave: false,
  saveUninitialized: false,
  cookie: { maxAge: 1000 * 60 * 60 * 8, sameSite: 'lax', secure: process.env.NODE_ENV === 'production' }
}));

// Static files
app.use(express.static(__dirname));
app.use('/uploads', express.static(UPLOAD_DIR));
app.use(express.json());

// DB setup (NeDB - file-based, zero-build)
const admins = Datastore.create({ filename: path.join(__dirname, 'admins.db'), autoload: true });
const surveys = Datastore.create({ filename: path.join(__dirname, 'surveys.db'), autoload: true });

// Seed default admin if not exists (never use weak defaults)
const defaultUser = 'admin';
const defaultPass = process.env.ADMIN_DEFAULT_PASSWORD || 'PrefuelE@2k25';
admins.findOne({ username: defaultUser }).then(async (row) => {
  if (!row) {
    const hash = bcrypt.hashSync(defaultPass, 10);
    await admins.insert({ username: defaultUser, password_hash: hash });
    console.log('Seeded default admin user. Remember to change the password in production.');
  }
});

// Multer for uploads
const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, UPLOAD_DIR),
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname);
    const base = path.basename(file.originalname, ext).replace(/[^a-z0-9-_]+/gi, '_');
    cb(null, `${Date.now()}_${base}${ext}`);
  }
});
const upload = multer({ storage });

function requireAuth(req, res, next) {
  if (req.session && req.session.userId) return next();
  res.status(401).json({ error: 'Unauthorized' });
}

// API routes
app.post('/api/surveys', upload.single('addressPhoto'), async (req, res) => {
  const { name, mobile, address, installed, installedKw, monthlyBill, interested, latitude, longitude } = req.body;
  const photoPath = req.file ? `/uploads/${req.file.filename}` : null;

  if (!name || !address || !installed || !monthlyBill || !interested) {
    return res.status(400).json({ error: 'Missing fields' });
  }
  // If mobile provided, enforce 10 digits
  if (mobile && !/^[0-9]{10}$/.test(String(mobile))) {
    return res.status(400).json({ error: 'Invalid mobile number' });
  }
  const createdAt = dayjs().toISOString();
  const doc = await surveys.insert({
    created_at: createdAt,
    name,
    mobile,
    address,
    installed,
    // store electricity connection kW if provided (independent of installed)
    installed_kw: installedKw !== undefined && installedKw !== '' ? Number(installedKw) : null,
    monthly_bill: Number(monthlyBill),
    interested,
    photo_path: photoPath,
    latitude: latitude !== undefined && latitude !== '' ? Number(latitude) : null,
    longitude: longitude !== undefined && longitude !== '' ? Number(longitude) : null
  });
  const saved = doc;

  // Notify dashboard in real-time
  io.emit('survey:new', saved);

  res.json({ id: saved._id });
});

app.post('/api/admin/login', express.urlencoded({ extended: true }), async (req, res) => {
  const { username, password } = req.body;
  const admin = await admins.findOne({ username });
  if (!admin) return res.status(401).json({ error: 'Invalid credentials' });
  const ok = bcrypt.compareSync(password, admin.password_hash);
  if (!ok) return res.status(401).json({ error: 'Invalid credentials' });
  req.session.userId = admin._id;
  res.json({ ok: true });
});

app.post('/api/admin/logout', (req, res) => {
  req.session.destroy(() => res.json({ ok: true }));
});

app.get('/api/admin/surveys', requireAuth, async (req, res) => {
  const { date, from, to, name } = req.query;
  const query = {};
  let rangeStart, rangeEnd;
  if (date) {
    rangeStart = dayjs(date).startOf('day').toISOString();
    rangeEnd = dayjs(date).endOf('day').toISOString();
  } else {
    if (from) rangeStart = dayjs(from).startOf('day').toISOString();
    if (to) rangeEnd = dayjs(to).endOf('day').toISOString();
  }
  if (rangeStart || rangeEnd) {
    query.created_at = {};
    if (rangeStart) query.created_at.$gte = rangeStart;
    if (rangeEnd) query.created_at.$lte = rangeEnd;
  }
  if (name) {
    query.name = new RegExp(String(name), 'i');
  }
  const items = await surveys.find(query).sort({ created_at: -1 });
  res.json({ items });
});

app.get('/api/admin/stats/today', requireAuth, async (req, res) => {
  const start = dayjs().startOf('day').toISOString();
  const end = dayjs().endOf('day').toISOString();
  const count = await surveys.count({ created_at: { $gte: start, $lte: end } });
  res.json({ count });
});

// Expose config for frontend (e.g., Google Maps API key and base URLs)
app.get('/config.js', (req, res) => {
  const mapsKey = process.env.GOOGLE_MAPS_API_KEY || '';
  const apiBaseUrl = process.env.API_BASE_URL || '';
  const socketUrl = process.env.SOCKET_URL || '';
  res.type('application/javascript').send(`window.APP_CONFIG = { mapsKey: ${JSON.stringify(mapsKey)}, apiBaseUrl: ${JSON.stringify(apiBaseUrl)}, socketUrl: ${JSON.stringify(socketUrl)} };`);
});

// Admin pages
app.get('/admin', (req, res) => {
  res.sendFile(path.join(__dirname, 'admin.html'));
});
app.get('/dashboard', (req, res) => {
  res.sendFile(path.join(__dirname, 'dashboard.html'));
});

io.on('connection', () => {
  // connected
});

server.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});


