const mongoose = require('mongoose');

const userSchema = new mongoose.Schema({
  email: {
    type: String,
    unique: true,
    sparse: true, // allows multiple docs with null email (for local accounts)
    lowercase: true,
    trim: true,
  },
  password: { type: String }, // hashed password, only for 'local' provider

  provider: {
    type: String,
    enum: ['local', 'google', 'microsoft'],
    default: 'local',
  },

  providerId: { type: String }, // OAuth provider unique ID, e.g. Google ID

  name: { type: String },

  picture: { type: String },     // New: store user picture URL from provider

  resetPasswordToken: { type: String }, // for password reset flow
  resetPasswordExpires: { type: Date }, // expiration date of reset token

}, { timestamps: true }); // createdAt, updatedAt fields

module.exports = mongoose.model('User', userSchema);
