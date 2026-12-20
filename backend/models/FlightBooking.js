const mongoose = require("mongoose");

const passengerSchema = new mongoose.Schema(
  {
    duffelPassengerId: { type: String, default: null },
    title: { type: String, enum: ["mr", "ms", "mrs", "miss", "dr"], default: "mr" },
    firstName: { type: String, required: true, trim: true },
    lastName: { type: String, required: true, trim: true },
    bornOn: { type: String, required: true },
    gender: { type: String, enum: ["m", "f"], default: "m" },
    email: { type: String, required: true, trim: true },
    phone: { type: String, required: true, trim: true },
  },
  { _id: false }
);

const flightSliceSchema = new mongoose.Schema(
  {
    origin: String,
    originCity: String,
    destination: String,
    destinationCity: String,
    departingAt: String,
    arrivingAt: String,
    duration: String,
    stops: Number,
    flightNumbers: [String],
    carrierName: String,
  },
  { _id: false }
);

const flightBookingSchema = new mongoose.Schema({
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
  offerId: {
    type: String,
    required: true,
  },
  provider: {
    type: String,
    enum: ["serpapi", "duffel"],
    default: "serpapi",
  },
  bookingUrl: {
    type: String,
    default: null,
  },
  duffelOrderId: {
    type: String,
    default: null,
  },
  bookingReference: {
    type: String,
    default: null,
  },
  airlineName: {
    type: String,
    required: true,
  },
  airlineCode: {
    type: String,
    default: "",
  },
  airlineLogo: {
    type: String,
    default: null,
  },
  cabinClass: {
    type: String,
    default: "Economy",
  },
  outbound: {
    type: flightSliceSchema,
    required: true,
  },
  inbound: {
    type: flightSliceSchema,
    default: null,
  },
  passengers: {
    type: [passengerSchema],
    required: true,
  },
  supplierAmount: {
    type: String,
    required: true,
  },
  supplierCurrency: {
    type: String,
    required: true,
  },
  totalAmountInr: {
    type: Number,
    required: true,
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
  supplierStatus: {
    type: String,
    default: null,
  },
  supplierError: {
    type: String,
    default: null,
  },
  failureReason: {
    type: String,
    default: null,
  },
  refundRequired: {
    type: Boolean,
    default: false,
  },
  refundAmount: {
    type: Number,
    default: 0,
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

module.exports = mongoose.model("FlightBooking", flightBookingSchema);
