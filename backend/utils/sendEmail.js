// backend/utils/sendEmail.js
// Production-ready email utility
const nodemailer = require("nodemailer");

let transporter;

// ------------------------------
// Initialize transporter based on environment
// ------------------------------
if (process.env.EMAIL_USER && process.env.EMAIL_PASS) {
  // Priority: Gmail SMTP (using EMAIL_USER/EMAIL_PASS)
  transporter = nodemailer.createTransport({
    service: "gmail",
    auth: {
      user: process.env.EMAIL_USER,
      pass: process.env.EMAIL_PASS,
    },
  });
  console.log("✅ Email transporter configured with Gmail");
} else if (process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS) {
  // Production: Use configured SMTP (SendGrid, Outlook, etc.)
  transporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: Number(process.env.SMTP_PORT || 587),
    secure: process.env.SMTP_SECURE === "true", // true = 465, false = other ports
    auth: {
      user: process.env.SMTP_USER,
      pass: process.env.SMTP_PASS,
    },
  });
  console.log("✅ Email transporter configured with SMTP");
} else {
  // Development: Console transport for testing without email server
  transporter = nodemailer.createTransport({
    streamTransport: true,
  });
  console.log("⚠️  Email transporter in DEV MODE - logging to console");
}

// ------------------------------
// Send email function
// ------------------------------
async function sendMail({ to, subject, html, text }) {
  try {
    console.log(`📧 Attempting SMTP send to: ${to}`);
    const mailOptions = {
      from: process.env.SMTP_FROM || process.env.EMAIL_USER || "UniAI <noreply@uniai.local>",
      to,
      subject,
      html,
      text,
    };

    const info = await transporter.sendMail(mailOptions);

    // In development mode, log the reset URL to console
    if (transporter.options.streamTransport) {
      console.log("\n" + "=".repeat(60));
      console.log("📧 EMAIL LOG (Development Mode)");
      console.log("=".repeat(60));
      console.log(`To: ${to}`);
      console.log(`Subject: ${subject}`);
      console.log("\nHTML Content:");
      console.log(html);
      console.log("\nText Content:");
      console.log(text || "(none)");
      console.log("=".repeat(60) + "\n");
    } else {
      console.log("✅ Email sent successfully:", info.messageId);
    }

    return info;
  } catch (err) {
    console.error("❌ Error sending email:", err);
    throw err;
  }
}

module.exports = { sendMail };
