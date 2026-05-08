const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '.env') });

const express = require('express');
const bodyParser = require('body-parser');
const cookieParser = require('cookie-parser');
const session = require('express-session');
const MongoStore = require('connect-mongo');
const flash = require('connect-flash');
const passport = require('passport');

const connectMongo = require('./database/mongoConfig');
require('./config/passport'); 

const authRoutes = require('./routes/authRoutes');
const ollamaRoutes = require('./routes/ollamaRoutes');
const aiRoutes = require('./routes/aiRoutes');
const chatRoutes = require('./routes/chatRoutes');

const app = express();
const PORT = process.env.PORT || 3000;

// Connect to MongoDB
connectMongo()
  .then(() => console.log("✅ MongoDB Connected"))
  .catch(err => console.error("❌ MongoDB Error:", err));

// Middlewares
app.use(bodyParser.urlencoded({ extended: true }));
app.use(bodyParser.json({ limit: '10mb' }));  // increased limit if needed
app.use(cookieParser());

app.use(session({
  secret: process.env.SESSION_SECRET || 'supersecret',
  resave: false,
  saveUninitialized: false,
  store: MongoStore.create({
    mongoUrl: process.env.MONGO_URI,
    collectionName: 'sessions',
  }),
  cookie: {
    maxAge: 7*24*60*60*1000,
    httpOnly: true,
    sameSite: 'lax',
  }
}));

app.use(passport.initialize());
app.use(passport.session());
app.use(flash());

// Flash message variables for views
app.use((req, res, next) => {
  res.locals.error_msg = req.flash('error_msg');
  res.locals.success_msg = req.flash('success_msg');
  next();
});

// View engine setup
app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));

// Static files: adjust paths if needed
app.use('/css', express.static(path.join(__dirname, '../frontend/css')));
app.use('/js', express.static(path.join(__dirname, '../frontend/js')));
app.use('/images', express.static(path.join(__dirname, '../frontend/images')));
app.use(express.static(path.join(__dirname, '../frontend/public')));

// Routes
app.use('/auth', authRoutes);
app.use('/api/ollama', ollamaRoutes);
app.use('/api/ai', aiRoutes);
app.use('/api', chatRoutes);

// Demo user shortcut
app.get('/auth/demo', (req, res) => {
  req.session.user = { name: 'Demo User', email: 'demo@uniai.local', demo: true };
  res.redirect('/dashboard');
});

// Home and auth pages
app.get('/', (req, res) => res.sendFile(path.join(__dirname, '../frontend/index.html')));
app.get('/login', (req, res) => res.render('login'));
app.get('/signup', (req, res) => res.render('signup'));
app.get('/forgot-password', (req, res) => res.render('forgotPassword'));

// Authentication check middleware
function isLoggedIn(req, res, next) {
  if (req.isAuthenticated && req.isAuthenticated()) return next();
  if (req.session && req.session.user) return next();
  req.flash('error_msg', 'Please log in first');
  res.redirect('/login');
}

// Dashboard protected route
app.get('/dashboard', isLoggedIn, (req, res) => {
  res.render('dashboard', { user: req.user || req.session.user });
});

// Logout route with demo redirect for UX consistency
app.get('/logout', (req, res) => {
  req.logout(() => {
    // This callback ensures logout finishes; adjust if using passport v0.6+
    req.session.destroy(() => {
      res.clearCookie('connect.sid');
      res.clearCookie('token');
      res.redirect('/auth/demo');
    });
  });
});

// Guest route redirects to demo mode
app.get('/guest', (req, res) => res.redirect('/auth/demo'));

// 404 handler - Render views/404.ejs page
app.use((req, res) => res.status(404).render('404', { title: '404 - Not Found' }));

// Global error handler - logs error and sends JSON
app.use((err, req, res, next) => {
  console.error("❌ Server Error:", err.message || err.stack);
  if (res.headersSent) return next(err);
  res.status(500).json({ success: false, error: "Internal server error" });
});

// Start server
app.listen(PORT, () => {
  console.log(`✅ Server running at http://localhost:${PORT}`);
});

module.exports = app;
