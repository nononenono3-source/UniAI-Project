const mongoose = require('mongoose');

const connectMongo = async () => {
  const uri = process.env.MONGO_URI;
  if (!uri) {
    console.error('❌ MONGO_URI is not set. Add it to your .env file.');
    return;
  }

  const options = {
    dbName: "uniAI", // Change to your DB name if needed
    useNewUrlParser: true,
    useUnifiedTopology: true,
    ssl: true,
    tls: true,
    tlsAllowInvalidCertificates: true, // Temporary: bypass invalid certificates; remove for production
  };

  try {
    await mongoose.connect(uri, options);
    console.log('✅ MongoDB connected');
  } catch (err) {
    console.error('❌ MongoDB connection error:', err.message || err);
  }
};

module.exports = connectMongo;
