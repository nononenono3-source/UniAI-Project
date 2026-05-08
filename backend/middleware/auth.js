function protect(req, res, next) {
  const token = req.cookies?.token;
  if (token) {
    try {
      const jwt = require("jsonwebtoken");
      const decoded = jwt.verify(token, process.env.JWT_SECRET);
      req.user = { id: decoded.id }; // Set user info for controllers
      return next();
    } catch (err) {
      res.clearCookie("token");
      req.flash('error_msg', 'Session expired, please login again');
      return res.redirect('/auth/login');
    }
  }
  if (req.isAuthenticated && req.isAuthenticated()) {
    req.user = req.user || (req.session && req.session.user) || null;
    return next();
  }
  if (req.session && req.session.user) {
    req.user = req.session.user;
    return next();
  }
  req.flash('error_msg', 'You must be logged in to access this resource');
  return res.redirect('/auth/login');
}

function guestOnly(req, res, next) {
  if (req.isAuthenticated && req.isAuthenticated()) return res.redirect('/dashboard');
  if (req.session && req.session.user) return res.redirect('/dashboard');
  next();
}

module.exports = { protect, guestOnly };
