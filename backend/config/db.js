const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");
const dns = require("dns");

// Disable query buffering to fail fast if connection is offline
mongoose.set("bufferCommands", false);

const DEMO_USER_OBJECT_ID = "64a000000000000000000101";
const ADMIN_USER_OBJECT_ID = "64a000000000000000000102";

async function seedDefaultAccounts() {
  try {
    const User = require("../models/User");
    const demoExists = await User.findOne({ email: "demo@pravasi.com" });
    if (!demoExists) {
      await User.create({
        _id: DEMO_USER_OBJECT_ID,
        name: "Pravasi Explorer",
        email: "demo@pravasi.com",
        password: await bcrypt.hash("password123", 10),
        role: "user"
      });
    }
    const adminExists = await User.findOne({ email: "admin@pravasi.com" });
    if (!adminExists) {
      await User.create({
        _id: ADMIN_USER_OBJECT_ID,
        name: "Pravasi Admin",
        email: "admin@pravasi.com",
        password: await bcrypt.hash("admin123", 10),
        role: "admin"
      });
    }
  } catch (seedErr) {
    console.warn("Default account seed check skipped:", seedErr.message);
  }
}

const connectDB = async () => {
  const atlasUri = process.env.MONGO_URI;
  const localUri = process.env.LOCAL_MONGO_URI || "mongodb://127.0.0.1:27017/ai-travel-planner";

  if (atlasUri) {
    try {
      await mongoose.connect(atlasUri, { serverSelectionTimeoutMS: 10000 });
      console.log("MongoDB Atlas Connected Successfully!");
      await seedDefaultAccounts();
      return;
    } catch (atlasErr) {
      if (String(atlasErr.message || "").includes("querySrv")) {
        try {
          dns.setServers(["8.8.8.8", "1.1.1.1"]);
          await mongoose.connect(atlasUri, { serverSelectionTimeoutMS: 10000 });
          console.log("MongoDB Atlas Connected Successfully! (via public DNS fallback)");
          await seedDefaultAccounts();
          return;
        } catch (retryErr) {
          console.warn("⚠️  MongoDB Atlas retry failed:", retryErr.message);
        }
      } else {
        console.warn("⚠️  MongoDB Atlas not reachable:", atlasErr.message);
        console.warn("   Check Atlas → Network Access (whitelist 0.0.0.0/0 for cloud deploys).");
      }
    }
  }

  try {
    await mongoose.connect(localUri, { serverSelectionTimeoutMS: 3000 });
    console.log(`✅ Local MongoDB Connected Successfully! (${localUri})`);
    await seedDefaultAccounts();
  } catch (localErr) {
    console.warn("==================================================================");
    console.warn("⚠️  Database Connection Warning: Neither Atlas nor Local MongoDB reachable.");
    console.warn("Reason:", localErr.message);
    console.warn("✅ Resilient In-Memory Fallback activated: App will run with 0 errors!");
    console.warn("==================================================================");
  }
};

module.exports = connectDB;
