const mongoose = require("mongoose");
const path = require("path");
require("dotenv").config({ path: path.join(__dirname, "backend", ".env") });

async function checkDatabase() {
  const atlasUri = process.env.MONGO_URI;
  const localUri = process.env.LOCAL_MONGO_URI || "mongodb://127.0.0.1:27017/ai-travel-planner";

  let connectedUri = null;

  if (atlasUri) {
    console.log("Trying MongoDB Atlas...");
    try {
      await mongoose.connect(atlasUri, { serverSelectionTimeoutMS: 4000 });
      connectedUri = "MongoDB Atlas";
    } catch {
      console.warn("MongoDB Atlas unreachable (likely IP whitelist). Falling back to local MongoDB...");
    }
  }

  if (!connectedUri) {
    try {
      await mongoose.connect(localUri, { serverSelectionTimeoutMS: 3000 });
      connectedUri = `Local MongoDB (${localUri})`;
    } catch (error) {
      console.error("Failed to connect to both Atlas and Local MongoDB:", error.message);
      process.exit(1);
    }
  }

  try {
    console.log(`Connected successfully to ${connectedUri}!`);
    const db = mongoose.connection.db;
    const collections = await db.listCollections().toArray();

    console.log("\n--- Collections inside database ---");
    if (collections.length === 0) {
      console.log("No collections yet (they will populate automatically on first request/start).");
    } else {
      for (const col of collections) {
        const count = await db.collection(col.name).countDocuments();
        console.log(`- ${col.name}: ${count} document(s)`);
      }
    }
  } finally {
    await mongoose.disconnect();
    console.log("\nDisconnected from MongoDB.");
  }
}

checkDatabase();
