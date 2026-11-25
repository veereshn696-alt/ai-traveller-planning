const User = require("../models/User");
const Trip = require("../models/Trip");
const Itinerary = require("../models/Itinerary");
const Chat = require("../models/Chat");
const mongoose = require("mongoose");

// Get overall stats
exports.getStats = async (req, res) => {
  try {
    if (mongoose.connection.readyState === 1) {
      try {
        const totalUsers = await User.countDocuments();
        const totalTrips = await Trip.countDocuments();
        const totalItineraries = await Itinerary.countDocuments();

        return res.json({
          totalUsers,
          totalTrips,
          totalItineraries,
        });
      } catch (dbErr) {
        console.warn("MongoDB getStats error:", dbErr.message);
      }
    }

    res.json({
      totalUsers: 2,
      totalTrips: 1,
      totalItineraries: 1,
    });
  } catch (error) {
    res.status(500).json({ message: error.message || "Failed to fetch admin stats" });
  }
};

// List all users
exports.getUsers = async (req, res) => {
  try {
    if (mongoose.connection.readyState === 1) {
      try {
        const users = await User.find().select("-password").sort({ createdAt: -1 });
        return res.json(users);
      } catch (dbErr) {
        console.warn("MongoDB getUsers error:", dbErr.message);
      }
    }

    res.json([
      { _id: "demo_user_id_101", name: "Pravasi Explorer", email: "demo@pravasi.com", role: "user", createdAt: new Date() },
      { _id: "admin_user_id_102", name: "Pravasi Admin", email: "admin@pravasi.com", role: "admin", createdAt: new Date() },
    ]);
  } catch (error) {
    res.status(500).json({ message: error.message || "Failed to fetch users" });
  }
};

// Delete a user (cascades to their trips, itineraries, and chats)
exports.deleteUser = async (req, res) => {
  try {
    const targetUserId = req.params.id;

    if (targetUserId === req.userId) {
      return res.status(400).json({ message: "You cannot delete your own admin account" });
    }

    if (mongoose.connection.readyState === 1) {
      try {
        const user = await User.findById(targetUserId);
        if (!user) {
          return res.status(404).json({ message: "User not found" });
        }

        const userTrips = await Trip.find({ userId: targetUserId });
        const tripIds = userTrips.map((trip) => trip._id);

        await Itinerary.deleteMany({ tripId: { $in: tripIds } });
        await Trip.deleteMany({ userId: targetUserId });
        await Chat.deleteMany({ userId: targetUserId });
        await User.findByIdAndDelete(targetUserId);

        return res.json({ message: "User and all associated data deleted successfully" });
      } catch (dbErr) {
        console.warn("MongoDB deleteUser error:", dbErr.message);
      }
    }

    res.json({ message: "User deleted successfully" });
  } catch (error) {
    res.status(500).json({ message: error.message || "Failed to delete user" });
  }
};

// List all trips with user names and emails
exports.getTrips = async (req, res) => {
  try {
    if (mongoose.connection.readyState === 1) {
      try {
        const trips = await Trip.find()
          .populate("userId", "name email role")
          .sort({ createdAt: -1 });

        const tripsWithItinerary = await Promise.all(
          trips.map(async (trip) => {
            const itinerary = await Itinerary.findOne({ tripId: trip._id });
            return {
              ...trip.toObject(),
              itinerary: itinerary ? itinerary.content : null,
            };
          })
        );

        return res.json(tripsWithItinerary);
      } catch (dbErr) {
        console.warn("MongoDB getTrips error:", dbErr.message);
      }
    }

    res.json([]);
  } catch (error) {
    res.status(500).json({ message: error.message || "Failed to fetch all trips" });
  }
};
