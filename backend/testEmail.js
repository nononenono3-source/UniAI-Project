require('dotenv').config();  // Load environment variables from .env file

const nodemailer = require('nodemailer');

// Create transporter using the SMTP settings from the .env file
const transporter = nodemailer.createTransport({
  host: process.env.SMTP_HOST,
  port: process.env.SMTP_PORT,
  auth: {
    user: process.env.SMTP_USER,  // 'apikey'
    pass: process.env.SMTP_PASS  // Your SendGrid API key
  }
});

// Define the email details
const mailOptions = {
  from: process.env.SMTP_FROM,  // Verified sender email
  to: 'recipient@example.com',  // Recipient's email
  subject: 'Test Email from Nodemailer and SendGrid',
  text: 'This is a test email sent from Nodemailer and SendGrid using environment variables!'
};

// Send the email
transporter.sendMail(mailOptions, (error, info) => {
  if (error) {
    console.log('Error sending email:', error);
  } else {
    console.log('Email sent successfully:', info.response);
  }
});
