// backend/controllers/authController.js
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const crypto = require("crypto");
const User = require("../models/User");
const { sendMail } = require("../utils/sendEmail");

// Helper to generate JWT token
const generateToken = (user) => {
  return jwt.sign({ id: user._id }, process.env.JWT_SECRET, { expiresIn: "7d" });
};

// Register new user
exports.register = async (req, res) => {
  try {
    const { name, email, password } = req.body;
    let user = await User.findOne({ email });
    if (user) {
      req.flash("error_msg", "Email already registered");
      return res.redirect("/auth/signup");
    }
    const hashedPassword = await bcrypt.hash(password, 10);
    user = new User({ name, email, password: hashedPassword });
    await user.save();
    req.flash("success_msg", "User registered successfully. Please log in.");
    res.redirect("/auth/login");
  } catch (err) {
    console.error("Register error:", err);
    req.flash("error_msg", "Server error during registration");
    res.redirect("/auth/signup");
  }
};

// Login user
exports.login = async (req, res) => {
  try {
    const { email, password } = req.body;
    const user = await User.findOne({ email });
    if (!user) {
      req.flash("error_msg", "Invalid email or password");
      return res.redirect("/auth/login");
    }
    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      req.flash("error_msg", "Invalid email or password");
      return res.redirect("/auth/login");
    }

    const token = generateToken(user);

    // Set token as HTTP-only cookie
    res.cookie("token", token, {
      httpOnly: true,
      maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days
      sameSite: "lax",
      // secure: true, // enable in production with HTTPS
    });

    req.session.user = user; // optional if you want session
    req.flash("success_msg", "Welcome back!");
    res.redirect("/dashboard");
  } catch (err) {
    console.error("Login error:", err);
    req.flash("error_msg", "Server error during login");
    res.redirect("/auth/login");
  }
};

exports.logout = (req, res) => {
  res.clearCookie("token");
  req.session.destroy((err) => {
    res.redirect("/auth/login");
  });
};

// Forgot password - send reset link
exports.forgotPassword = async (req, res) => {
  try {
    const { email } = req.body;

    const user = await User.findOne({ email });
    if (!user) {
      req.flash("error_msg", "No account found with that email");
      return res.redirect("/forgot-password");
    }

    // Generate reset token with SHA-256 hashing
    const rawToken = crypto.randomBytes(32).toString("hex");
    const hashedToken = crypto.createHash("sha256").update(rawToken).digest("hex");
    user.resetPasswordToken = hashedToken;
    user.resetPasswordExpires = Date.now() + 3600000; // 1 hour
    await user.save();

    // Send email
    const resetUrl = `${req.protocol}://${req.get("host")}/auth/reset/${rawToken}`;
    await sendMail({
      to: user.email,
      subject: "🔮 UniAI Password Reset",
      html: `
        <h3>Reset your UniAI password</h3>
        <p>Click the button below to reset your password. This link expires in 1 hour.</p>
        <a href="${resetUrl}" style="padding:10px 14px;background:#00e5ff;color:#000;border-radius:8px;text-decoration:none;font-weight:700">Reset Password</a>
        <p>If the button doesn't work, copy this link:</p>
        <p>${resetUrl}</p>
      `,
    });

    req.flash("success_msg", "Password reset link has been sent to your email.");
    res.redirect("/forgot-password");
  } catch (err) {
    console.error("Forgot password error:", err);
    req.flash("error_msg", "Something went wrong, try again later.");
    res.redirect("/forgot-password");
  }
};

// Reset password - form submit
exports.resetPassword = async (req, res) => {
  try {
    const { password, confirmPassword } = req.body;
    const { token } = req.params;

    // Hash the token to compare with stored hash
    const hashedToken = crypto.createHash("sha256").update(token).digest("hex");

    const user = await User.findOne({
      resetPasswordToken: hashedToken,
      resetPasswordExpires: { $gt: Date.now() },
    });

    if (!user) {
      req.flash("error_msg", "Password reset link is invalid or has expired.");
      return res.redirect("/forgot-password");
    }

    if (password !== confirmPassword) {
      req.flash("error_msg", "Passwords do not match.");
      return res.redirect(`/auth/reset/${token}`);
    }

    user.password = await bcrypt.hash(password, 10);
    user.resetPasswordToken = undefined;
    user.resetPasswordExpires = undefined;
    await user.save();

    req.flash("success_msg", "Password has been reset. You can now log in.");
    res.redirect("/login");
  } catch (err) {
    console.error("Reset password error:", err);
    req.flash("error_msg", "Something went wrong.");
    res.redirect("/forgot-password");
  }
};
