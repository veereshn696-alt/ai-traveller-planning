const express = require("express");
const router = express.Router();
const { generateTrip, getUserTrips, getTripById, deleteTrip, getTransportOptions, editTripWithAI } = require("../controllers/tripController");
const authMiddleware = require("../middleware/authMiddleware");

// Public route: Calculate transport duration and costs
router.post("/transport-options", getTransportOptions);

// User trip management routes (with resilient auth)
router.use(authMiddleware);

router.post("/", generateTrip);
router.get("/", getUserTrips);
router.get("/:id", getTripById);
router.post("/:id/ai-edit", editTripWithAI);
router.delete("/:id", deleteTrip);

module.exports = router;
