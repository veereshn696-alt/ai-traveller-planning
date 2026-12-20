const mongoose = require("mongoose");

const bookingSchema = new mongoose.Schema({
  bookingRef: {
    type: String,
    required: true,
    unique: true,
    index: true,
  },
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "User",
    required: true,
    index: true,
  },
  tripId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "Trip",
    default: null,
  },
  hotelName: {
    type: String,
    required: true,
    trim: true,
  },
  hotelDescription: {
    type: String,
    default: "",
  },
  hotelRating: {
    type: String,
    default: "4.5",
  },
  destination: {
    type: String,
    required: true,
    trim: true,
  },
  checkInDate: {
    type: Date,
    required: true,
  },
  checkOutDate: {
    type: Date,
    required: true,
  },
  nights: {
    type: Number,
    required: true,
    min: 1,
  },
  rooms: {
    type: Number,
    required: true,
    min: 1,
    default: 1,
  },
  guests: {
    type: Number,
    required: true,
    min: 1,
    default: 1,
  },
  roomType: {
    type: String,
    default: "Standard Room",
    trim: true,
  },
  bookingSource: {
    type: String,
    enum: ["manual", "liteapi"],
    default: "manual",
  },
  hotelId: {
    type: String,
    default: null,
  },
  offerId: {
    type: String,
    default: null,
  },
  prebookId: {
    type: String,
    default: null,
  },
  liteApiBookingId: {
    type: String,
    default: null,
  },
  hotelConfirmationCode: {
    type: String,
    default: null,
  },
  supplierName: {
    type: String,
    default: null,
  },
  boardType: {
    type: String,
    default: null,
  },
  cancellationPolicy: {
    type: String,
    default: null,
  },
  supplierStatus: {
    type: String,
    default: null,
  },
  supplierError: {
    type: String,
    default: null,
  },
  refundRequired: {
    type: Boolean,
    default: false,
  },
  cancellationFee: {
    type: Number,
    default: 0,
  },
  refundAmount: {
    type: Number,
    default: 0,
  },
  guestDetails: {
    fullName: { type: String, required: true, trim: true },
    email: { type: String, required: true, trim: true },
    phone: { type: String, required: true, trim: true },
    specialRequests: { type: String, default: "", trim: true },
  },
  basePricePerNight: {
    type: Number,
    required: true,
  },
  pricePerNight: {
    type: Number,
    required: true,
  },
  gstRate: {
    type: Number,
    required: true,
    default: 0.12,
  },
  roomSubtotal: {
    type: Number,
    required: true,
  },
  taxes: {
    type: Number,
    required: true,
  },
  totalAmount: {
    type: Number,
    required: true,
  },
  currency: {
    type: String,
    default: "INR",
  },
  status: {
    type: String,
    enum: ["pending", "confirmed", "failed", "cancelled", "action_required"],
    default: "pending",
  },
  paymentStatus: {
    type: String,
    enum: ["created", "paid", "failed", "refund_pending", "refunded"],
    default: "created",
  },
  razorpayOrderId: {
    type: String,
    required: true,
    index: true,
  },
  razorpayPaymentId: {
    type: String,
    default: null,
  },
  razorpaySignature: {
    type: String,
    default: null,
  },
  failureReason: {
    type: String,
    default: null,
  },
  paidAt: {
    type: Date,
    default: null,
  },
  cancelledAt: {
    type: Date,
    default: null,
  },
  createdAt: {
    type: Date,
    default: Date.now,
  },
});

module.exports = mongoose.model("Booking", bookingSchema);
