// backend/auth/tokens.js
require('dotenv').config();
const jwt = require('jsonwebtoken');
const crypto = require('crypto');
const bcrypt = require('bcrypt'); // use bcryptjs if bcrypt fails on Windows
const User = require('../models/User'); // adjust path if needed

/* -----------------------------
   TOKEN CREATION
-------------------------------- */
const createAccessToken = (userId) => {
  return jwt.sign(
    { _id: userId },
    process.env.JWT_SECRET,
    { expiresIn: '15m' } // short-lived
  );
};

const createRefreshToken = () => {
  // Generate random token then sign with JWT
  const randomToken = crypto.randomBytes(32).toString('hex');
  return jwt.sign(
    { token: randomToken },
    process.env.JWT_REFRESH_SECRET,
    { expiresIn: '30d' } // long-lived
  );
};

/* -----------------------------
   SAVE & ROTATE REFRESH TOKEN
   - Stores hashed refresh token in DB
   - Rotates when a new one is issued
-------------------------------- */
const saveRefreshToken = async (userId, refreshToken) => {
  const hashed = await bcrypt.hash(refreshToken, 10);
  await User.findByIdAndUpdate(userId, {
    refreshToken: hashed
  });
};

const verifyRefreshToken = async (userId, token) => {
  try {
    const user = await User.findById(userId);
    if (!user || !user.refreshToken) return false;

    const decoded = jwt.verify(token, process.env.JWT_REFRESH_SECRET);

    // Verify hashed token in DB matches
    const isMatch = await bcrypt.compare(token, user.refreshToken);
    return isMatch ? decoded : false;
  } catch (err) {
    return false;
  }
};

/* -----------------------------
   ROTATION HANDLER
   - Validates old refresh token
   - Issues new access + refresh
   - Replaces stored refresh in DB
-------------------------------- */
const rotateTokens = async (userId, oldRefreshToken) => {
  const valid = await verifyRefreshToken(userId, oldRefreshToken);
  if (!valid) throw new Error('Invalid refresh token');

  const accessToken = createAccessToken(userId);
  const refreshToken = createRefreshToken();
  await saveRefreshToken(userId, refreshToken);

  return { accessToken, refreshToken };
};

/* -----------------------------
   VERIFY ACCESS TOKEN (middleware)
-------------------------------- */
const verifyAccessToken = (req, res, next) => {
  const auth = req.headers['authorization'];
  if (!auth) return res.status(401).json({ message: 'Missing token' });

  const token = auth.split(' ')[1];
  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    req.user = decoded;
    next();
  } catch (err) {
    return res.status(401).json({ message: 'Invalid or expired token' });
  }
};

module.exports = {
  createAccessToken,
  createRefreshToken,
  saveRefreshToken,
  verifyRefreshToken,
  rotateTokens,
  verifyAccessToken
};
