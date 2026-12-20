const express = require("express");
const router = express.Router();
const {
  getPaymentConfig,
  searchHotels,
  createLiteApiOrder,
  createBookingOrder,
  verifyBookingPayment,
  markBookingFailed,
  getUserBookings,
  getBookingById,
  cancelBooking,
} = require("../controllers/bookingController");
const authMiddleware = require("../middleware/authMiddleware");

// Public endpoint so frontend can detect if Razorpay & LiteAPI keys are configured
router.get("/config", getPaymentConfig);

// Authenticated booking, live hotel search & payment routes
router.use(authMiddleware);

router.post("/search-hotels", searchHotels);
router.post("/create-liteapi-order", createLiteApiOrder);
router.post("/create-order", createBookingOrder);
router.post("/verify", verifyBookingPayment);
router.post("/mark-failed", markBookingFailed);
router.get("/", getUserBookings);
router.get("/:id", getBookingById);
router.patch("/:id/cancel", cancelBooking);

module.exports = router;
