require("dotenv").config();

const express = require("express");
const cors = require("cors");
const connectDB = require("./config/db");

// Import Routes
const authRoutes = require("./routes/authRoutes");
const tripRoutes = require("./routes/tripRoutes");
const userRoutes = require("./routes/userRoutes");
const aiRoutes = require("./routes/aiRoutes");
const weatherRoutes = require("./routes/weatherRoutes");
const adminRoutes = require("./routes/adminRoutes");
const bookingRoutes = require("./routes/bookingRoutes");
const flightRoutes = require("./routes/flightRoutes");

// Connect to MongoDB
connectDB();

const app = express();

// Middleware
app.use(cors());
app.use(express.json());
app.use((req, res, next) => {
  res.on("finish", () => {
    let action = `API_${req.method}`;
    let status = "SUCCESS";
    if (res.statusCode === 401) { action = "LOGIN_FAILED"; status = "FAILURE"; }
    else if (res.statusCode === 403) { action = "UNAUTHORIZED_ACCESS"; status = "BLOCKED"; }
    else if (res.statusCode >= 400) { status = "FAILURE"; }

    fetch("http://127.0.0.1:8000/api/v1/events", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-API-Key": "pravasiai_sec_live_46876e63"
      },
      body: JSON.stringify({
        action,
        username: req.body?.email || req.body?.username || "visitor",
        ip_address: req.ip || "127.0.0.1",
        status,
        details: `${req.method} ${req.originalUrl} -> HTTP ${res.statusCode}`
      })
    }).catch(() => {});
  });
  next();
});

// API Routes
app.use("/api/auth", authRoutes);
app.use("/api/trips", tripRoutes);
app.use("/api/users", userRoutes);
app.use("/api/ai", aiRoutes);
app.use("/api/weather", weatherRoutes);
app.use("/api/admin", adminRoutes);
app.use("/api/bookings", bookingRoutes);
app.use("/api/flights", flightRoutes);

// Root Endpoint
app.get("/", (req, res) => {
  res.send("AI Travel Planner API Server Running");
});

// Start Server
const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(`Server Running on port ${PORT}`);
});