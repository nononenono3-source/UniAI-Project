// backend/services/emailService.js
const nodemailer = require("nodemailer");

let transporter;

// ------------------------------
// Create transporter once
// ------------------------------
if (process.env.SMTP_HOST) {
  // ✅ Use custom SMTP (SendGrid, Outlook, etc.)
  transporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: Number(process.env.SMTP_PORT || 587),
    secure: process.env.SMTP_SECURE === "true", // true = 465, false = other ports
    auth: {
      user: process.env.SMTP_USER,
      pass: process.env.SMTP_PASS,
    },
  });
} else {
  // ✅ Fallback: Gmail SMTP
  transporter = nodemailer.createTransport({
    service: "gmail",
    auth: {
      user: process.env.EMAIL_USER, // e.g. your Gmail address
      pass: process.env.EMAIL_PASS, // app password (not your real password!)
    },
  });
}

// ------------------------------
// Send email function
// ------------------------------
async function sendMail({ to, subject, html }) {
  try {
    const info = await transporter.sendMail({
      from: process.env.SMTP_FROM || process.env.EMAIL_USER, // Default sender
      to,
      subject,
      html,
    });

    console.log("✅ Email sent:", info.messageId);
    return info;
  } catch (err) {
    console.error("❌ Error sending email:", err);
    throw err;
  }
}

module.exports = { sendMail };
