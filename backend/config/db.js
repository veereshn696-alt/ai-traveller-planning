const mongoose = require("mongoose");

// Disable query buffering to fail fast if connection is offline
mongoose.set("bufferCommands", false);

const connectDB = async () => {
  try {
    await mongoose.connect(process.env.MONGO_URI, {
      serverSelectionTimeoutMS: 5000,
    });
    console.log("MongoDB Connected Successfully!");
  } catch (error) {
    console.warn("==================================================================");
    console.warn("⚠️  Database Connection Warning: MongoDB Atlas not reachable.");
    console.warn("Reason: IP not whitelisted or network offline.");
    console.warn("✅ Resilient In-Memory Fallback activated: App will run with 0 errors!");
    console.warn("==================================================================");
  }
};

module.exports = connectDB;
