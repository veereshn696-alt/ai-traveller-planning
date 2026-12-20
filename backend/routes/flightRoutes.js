const express = require("express");
const router = express.Router();
const {
  getFlightConfig,
  searchFlights,
  createFlightOrderHandler,
  verifyFlightPayment,
  markFlightFailed,
  getUserFlightBookings,
  cancelFlightBooking,
} = require("../controllers/flightController");
const authMiddleware = require("../middleware/authMiddleware");

router.get("/config", getFlightConfig);

router.use(authMiddleware);

router.post("/search", searchFlights);
router.post("/create-order", createFlightOrderHandler);
router.post("/verify", verifyFlightPayment);
router.post("/mark-failed", markFlightFailed);
router.get("/bookings", getUserFlightBookings);
router.patch("/bookings/:id/cancel", cancelFlightBooking);

module.exports = router;
