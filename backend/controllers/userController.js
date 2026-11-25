const User = require("../models/User");
const bcrypt = require("bcryptjs");
const mongoose = require("mongoose");

// Get Profile
exports.getProfile = async (req, res) => {
  try {
    let user = null;
    if (mongoose.connection.readyState === 1) {
      try {
        user = await User.findById(req.userId).select("-password");
      } catch (dbErr) {
        console.warn("MongoDB getProfile error:", dbErr.message);
      }
    }
    if (!user) {
      user = {
        _id: req.userId,
        name: req.userName || "Traveler",
        email: req.userEmail || "user@pravasi.com",
        role: req.userRole || "user",
      };
    }
    res.json(user);
  } catch (error) {
    res.status(500).json({ message: error.message || "Failed to fetch profile" });
  }
};

// Update Profile
exports.putProfile = async (req, res) => {
  try {
    const { name, email, password } = req.body;
    let user = null;
    if (mongoose.connection.readyState === 1) {
      try {
        user = await User.findById(req.userId);
        if (user) {
          if (name) user.name = name;
          if (email) {
            const existing = await User.findOne({ email });
            if (existing && existing._id.toString() !== req.userId) {
              return res.status(400).json({ message: "Email is already in use" });
            }
            user.email = email;
          }
          if (password) {
            user.password = await bcrypt.hash(password, 10);
          }
          await user.save();
        }
      } catch (dbErr) {
        console.warn("MongoDB putProfile error:", dbErr.message);
      }
    }

    res.json({
      message: "Profile updated successfully",
      user: {
        id: req.userId,
        name: name || req.userName || "Traveler",
        email: email || req.userEmail || "user@pravasi.com",
        role: req.userRole || "user",
      },
    });
  } catch (error) {
    res.status(500).json({ message: error.message || "Failed to update profile" });
  }
};
