const express = require("express");
const passport = require("passport");
const bcrypt = require("bcrypt");
const jwt = require("jsonwebtoken");
const crypto = require("crypto");
const User = require("../models/User");
const { sendMail } = require("../utils/sendEmail");

const router = express.Router();

/* -----------------------------
   TOKEN GENERATION (JWT)
-------------------------------- */
const generateTokens = (user) => {
  const accessToken = jwt.sign(
    { _id: user._id, email: user.email },
    process.env.JWT_SECRET,
    { expiresIn: "15m" }
  );
  const refreshToken = jwt.sign(
    { _id: user._id },
    process.env.JWT_REFRESH_SECRET,
    { expiresIn: "7d" }
  );
  return { accessToken, refreshToken };
};

/* Helper to build base URL */
function baseUrl(req) {
  // Use dynamic protocol + host to support cross-device access
  // This ensures if user accesses via 192.168.x.x, email link points to 192.168.x.x
  return `${req.protocol}://${req.get("host")}`;
}

/* -----------------------------
   RENDER LOGIN + SIGNUP PAGES
-------------------------------- */
router.get("/login", (req, res) => res.render("login"));
router.get("/signup", (req, res) => res.render("signup"));
router.get("/forgot-password", (req, res) => res.render("forgotPassword"));

/* -----------------------------
   SIGNUP
-------------------------------- */
router.post("/signup", async (req, res) => {
  const { email, password, name } = req.body;
  try {
    const existingUser = await User.findOne({ email });
    if (existingUser) {
      req.flash("error_msg", "User already exists. Please log in.");
      return res.redirect("/auth/signup");
    }

    const hashedPassword = await bcrypt.hash(password, 10);
    const newUser = await User.create({
      email,
      password: hashedPassword,
      name: name || "Unnamed User",
      provider: "local",
    });

    // Generate JWT token
    const token = jwt.sign({ id: newUser._id }, process.env.JWT_SECRET, { expiresIn: '7d' });

    // Set cookie with token
    res.cookie("token", token, { httpOnly: true, maxAge: 7*24*60*60*1000, sameSite: "lax" });

    req.session.user = newUser;
    req.flash("success_msg", "Signup successful! Welcome 🎉");
    res.redirect("/dashboard");
  } catch (err) {
    console.error("Signup error:", err);
    req.flash("error_msg", "Error signing up.");
    res.redirect("/auth/signup");
  }
});

/* -----------------------------
   LOGIN (LOCAL)
-------------------------------- */
router.post("/login", async (req, res) => {
  const { email, password } = req.body;
  try {
    const user = await User.findOne({ email });
    if (!user) {
      req.flash("error_msg", "No account found. Please create one.");
      return res.redirect("/auth/login");
    }

    if (user.provider !== "local") {
      req.flash("error_msg", `Please log in with ${user.provider}.`);
      return res.redirect("/auth/login");
    }

    const isMatch = await bcrypt.compare(password || "", user.password || "");
    if (!isMatch) {
      req.flash("error_msg", "⚡ Wrong password, please try again!");
      return res.redirect("/auth/login");
    }

    // Generate JWT token
    const token = jwt.sign({ id: user._id }, process.env.JWT_SECRET, { expiresIn: '7d' });

    // Set token as HTTP-only cookie
    res.cookie("token", token, { httpOnly: true, maxAge: 7*24*60*60*1000, sameSite: "lax" });

    req.session.user = user;
    req.flash("success_msg", "Welcome back 👋");
    res.redirect("/dashboard");
  } catch (err) {
    console.error("Login error:", err);
    req.flash("error_msg", "Error logging in.");
    res.redirect("/auth/login");
  }
});

/* -----------------------------
   LOGOUT
-------------------------------- */
router.get("/logout", (req, res) => {
  res.clearCookie("token");
  req.session.destroy(err => {
    if (err) console.error("Session destroy error:", err);
    res.redirect("/auth/login");
  });
});

/* -----------------------------
   FORGOT PASSWORD
-------------------------------- */
router.post("/forgot-password", async (req, res) => {
  const { email } = req.body;
  try {
    const user = await User.findOne({ email });
    if (!user) {
      req.flash("success_msg", "If that email exists, a reset link has been sent.");
      return res.redirect("/auth/forgot-password");
    }

    const rawToken = crypto.randomBytes(32).toString("hex");
    const hashedToken = crypto.createHash("sha256").update(rawToken).digest("hex");

    user.resetPasswordToken = hashedToken;
    user.resetPasswordExpires = Date.now() + 60*60*1000; // 1 hour
    await user.save();

    const resetLink = `${baseUrl(req)}/auth/reset/${rawToken}`;

    await sendMail({
      to: user.email,
      subject: "🔮 UniAI Password Reset",
      html: `
        <h3>Reset your UniAI password</h3>
        <p>Click the button below to reset your password. This link expires in 1 hour.</p>
        <a href="${resetLink}" style="padding:10px 14px;background:#00e5ff;color:#000;border-radius:8px;text-decoration:none;font-weight:700">Reset Password</a>
        <p>If the button doesn't work, copy this link:</p>
        <p>${resetLink}</p>
      `,
    });

    req.flash("success_msg", "Password reset link sent! Check your email.");
    res.redirect("/auth/forgot-password");
  } catch (err) {
    console.error("Forgot password error:", err);
    req.flash("error_msg", "Could not send reset email.");
    res.redirect("/auth/forgot-password");
  }
});

/* -----------------------------
   RESET PASSWORD
-------------------------------- */
router.get("/reset/:token", async (req, res) => {
  try {
    const hashedToken = crypto.createHash("sha256").update(req.params.token).digest("hex");
    const user = await User.findOne({
      resetPasswordToken: hashedToken,
      resetPasswordExpires: { $gt: Date.now() },
    });

    if (!user) {
      req.flash("error_msg", "Reset link invalid or expired.");
      return res.redirect("/auth/forgot-password");
    }

    res.render("reset-password", { token: req.params.token });
  } catch (err) {
    console.error("Reset GET error:", err);
    req.flash("error_msg", "Something went wrong.");
    res.redirect("/auth/forgot-password");
  }
});

// GET /demo - Demo/Guest login
router.get("/demo", async (req, res) => {
  try {
    // Check if demo user exists, if not create it
    let demoUser = await User.findOne({ email: "demo@uniai.local" });
    if (!demoUser) {
      const bcrypt = require("bcrypt");
      const hashedPassword = await bcrypt.hash("demo123", 10);
      demoUser = new User({
        email: "demo@uniai.local",
        password: hashedPassword,
        name: "Demo User",
        provider: "local",
        providerId: "demo-user",
      });
      await demoUser.save();
      console.log("✅ Demo user created");
    }

    // Set session manually to ensure req.user is available
    req.session.user = {
      _id: demoUser._id,
      email: demoUser.email,
      name: demoUser.name,
    };
    req.session.save((err) => {
      if (err) {
        console.error("Session save error:", err);
        return res.redirect("/login");
      }
      console.log("✅ Demo session established");
      return res.redirect("/dashboard");
    });
  } catch (err) {
    console.error("Demo route error:", err);
    res.redirect("/login");
  }
});

router.post("/reset/:token", async (req, res) => {
  const { password, confirmPassword } = req.body;
  try {
    if (!password || password !== confirmPassword) {
      req.flash("error_msg", "Passwords do not match.");
      return res.redirect(`/auth/reset/${req.params.token}`);
    }

    const hashedToken = crypto.createHash("sha256").update(req.params.token).digest("hex");
    const user = await User.findOne({
      resetPasswordToken: hashedToken,
      resetPasswordExpires: { $gt: Date.now() },
    });

    if (!user) {
      req.flash("error_msg", "Reset link invalid or expired.");
      return res.redirect("/auth/forgot-password");
    }

    user.password = await bcrypt.hash(password, 10);
    user.resetPasswordToken = undefined;
    user.resetPasswordExpires = undefined;
    await user.save();

    req.flash("success_msg", "Password reset successful! You can now log in.");
    res.redirect("/auth/login");
  } catch (err) {
    console.error("Reset POST error:", err);
    req.flash("error_msg", "Error resetting password.");
    res.redirect(`/auth/reset/${req.params.token}`);
  }
});

/* -----------------------------
   REFRESH TOKEN (optional, your existing code)
-------------------------------- */
router.post("/refresh", async (req, res) => {
  const { refreshToken } = req.body;
  if (!refreshToken) return res.status(401).json({ message: "Refresh token required" });
  try {
    const decoded = jwt.verify(refreshToken, process.env.JWT_REFRESH_SECRET);
    const user = await User.findById(decoded._id);
    if (!user) return res.status(401).json({ message: "Invalid refresh token" });
    const tokens = generateTokens(user);
    res.json(tokens);
  } catch (err) {
    console.error("Refresh error:", err);
    res.status(401).json({ message: "Invalid or expired refresh token" });
  }
});

/* -----------------------------
   OAUTH: Google + Microsoft
-------------------------------- */

router.get("/google", passport.authenticate("google", { scope: ["profile", "email"] }));
router.get(
  "/google/callback",
  passport.authenticate("google", { failureRedirect: "/auth/login" }),
  (req, res) => {
    req.session.user = req.user;
    req.flash("success_msg", "Google login successful 🎉");
    res.redirect("/dashboard");
  }
);

router.get("/microsoft", passport.authenticate("microsoft"));
router.get(
  "/microsoft/callback",
  passport.authenticate("microsoft", { failureRedirect: "/auth/login" }),
  (req, res) => {
    req.session.user = req.user;
    req.flash("success_msg", "Microsoft login successful 🎉");
    res.redirect("/dashboard");
  }
);

module.exports = router;
