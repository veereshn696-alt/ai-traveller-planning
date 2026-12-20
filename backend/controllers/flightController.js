const crypto = require("crypto");
const mongoose = require("mongoose");
const Razorpay = require("razorpay");
const FlightBooking = require("../models/FlightBooking");
const Trip = require("../models/Trip");
const {
  getSerpApiConfig,
  searchGoogleFlights,
  getCachedFlightOffer,
  buildGoogleFlightsFallbackUrl,
} = require("../services/serpApiFlightService");

const inMemoryFlightBookings = [];

const isPlaceholder = (value) => {
  if (!value || typeof value !== "string") return true;
  const trimmed = value.trim();
  return (
    !trimmed ||
    trimmed.startsWith("your_") ||
    trimmed.includes("<") ||
    trimmed.includes("placeholder")
  );
};

const getRazorpayConfig = () => {
  const keyId = process.env.RAZORPAY_KEY_ID?.trim();
  const keySecret = process.env.RAZORPAY_KEY_SECRET?.trim();
  const configured = !isPlaceholder(keyId) && !isPlaceholder(keySecret);
  return {
    configured,
    keyId: configured ? keyId : null,
    keySecret: configured ? keySecret : null,
  };
};

const isDbConnected = () => mongoose.connection.readyState === 1;

const generateFlightRef = () => {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  const rand = crypto.randomBytes(3).toString("hex").toUpperCase();
  return `FLT-${y}${m}${d}-${rand}`;
};

const findFlightBookingById = async (id) => {
  if (isDbConnected() && mongoose.Types.ObjectId.isValid(id)) {
    return await FlightBooking.findById(id);
  }
  return inMemoryFlightBookings.find((b) => String(b._id) === String(id)) || null;
};

const sanitize = (booking) => {
  const obj = typeof booking.toObject === "function" ? booking.toObject() : { ...booking };
  delete obj.razorpaySignature;
  return obj;
};

const isValidDateStr = (str) => /^\d{4}-\d{2}-\d{2}$/.test(String(str || ""));

// GET /api/flights/config — Public check (never exposes secrets)
exports.getFlightConfig = (req, res) => {
  const serp = getSerpApiConfig();
  const razorpay = getRazorpayConfig();
  res.json({
    provider: "serpapi",
    serpApiConfigured: serp.configured,
    serpApiMode: serp.mode,
    razorpayConfigured: razorpay.configured,
    razorpayMode: razorpay.keyId?.startsWith("rzp_live_")
      ? "live"
      : razorpay.keyId
      ? "test"
      : "unconfigured",
  });
};

// POST /api/flights/search — Live Google Flights search via SerpApi (INR)
exports.searchFlights = async (req, res) => {
  try {
    const {
      origin,
      destination,
      departureDate,
      returnDate,
      adults = 1,
      cabinClass = "economy",
    } = req.body || {};

    if (!origin || !destination) {
      return res.status(400).json({ message: "Origin and destination are required." });
    }
    if (!isValidDateStr(departureDate)) {
      return res.status(400).json({ message: "A valid departure date (YYYY-MM-DD) is required." });
    }
    if (returnDate && !isValidDateStr(returnDate)) {
      return res.status(400).json({ message: "Return date must be YYYY-MM-DD." });
    }
    if (returnDate && returnDate < departureDate) {
      return res.status(400).json({ message: "Return date cannot be before departure date." });
    }

    const serp = getSerpApiConfig();
    if (!serp.configured) {
      return res.status(503).json({
        code: "SERPAPI_NOT_CONFIGURED",
        message:
          "SerpApi is not configured yet. Sign up free at serpapi.com, add SERPAPI_API_KEY to backend/.env, and restart the server.",
      });
    }

    const results = await searchGoogleFlights({
      origin,
      destination,
      departureDate,
      returnDate: returnDate || null,
      adults,
      cabinClass,
    });

    res.json({
      provider: "serpapi",
      mode: serp.mode,
      originCode: results.originCode,
      destinationCode: results.destinationCode,
      googleFlightsUrl: results.googleFlightsUrl,
      priceInsights: results.priceInsights,
      offers: results.offers,
    });
  } catch (error) {
    console.error("SerpApi searchFlights error:", error.message);
    res.status(error.statusCode || 500).json({
      code: error.code || "FLIGHT_SEARCH_FAILED",
      message: error.message || "Failed to search flights.",
    });
  }
};

// POST /api/flights/create-order — Create Razorpay order using authoritative cached SerpApi fare
exports.createFlightOrderHandler = async (req, res) => {
  try {
    const razorpayConfig = getRazorpayConfig();
    if (!razorpayConfig.configured) {
      return res.status(503).json({
        code: "RAZORPAY_NOT_CONFIGURED",
        message: "Razorpay keys are missing in backend/.env.",
      });
    }

    const { tripId, offerId, offerFallback, passengers = [] } = req.body || {};
    if (!offerId || typeof offerId !== "string") {
      return res.status(400).json({ message: "Flight offerId is required." });
    }
    if (!Array.isArray(passengers) || passengers.length === 0) {
      return res.status(400).json({ message: "Passenger details are required." });
    }

    let resolvedTripId = null;
    if (tripId && isDbConnected() && mongoose.Types.ObjectId.isValid(tripId)) {
      const trip = await Trip.findById(tripId);
      if (trip) {
        if (String(trip.userId) !== String(req.userId) && req.userRole !== "admin") {
          return res.status(403).json({ message: "Not authorized for this trip." });
        }
        resolvedTripId = trip._id;
      }
    }

    // Prefer authoritative server-cached SerpApi offer
    let liveOffer = getCachedFlightOffer(offerId);
    if (!liveOffer && offerFallback && Number(offerFallback.totalAmountInr) >= 100) {
      const safePrice = Math.round(Number(offerFallback.totalAmountInr));
      if (safePrice > 500000) {
        return res.status(400).json({ message: "Invalid flight fare." });
      }
      liveOffer = {
        offerId,
        airlineName: String(offerFallback.airlineName || "Airline").slice(0, 80),
        airlineCode: String(offerFallback.airlineCode || "").slice(0, 8),
        airlineLogo: offerFallback.airlineLogo || null,
        cabinClass: String(offerFallback.cabinClass || "Economy").slice(0, 40),
        outbound: offerFallback.outbound || {},
        inbound: offerFallback.inbound || null,
        totalAmountInr: safePrice,
        supplierAmount: String(safePrice),
        supplierCurrency: "INR",
        bookingUrl:
          offerFallback.bookingUrl ||
          buildGoogleFlightsFallbackUrl({
            originCode: offerFallback.outbound?.origin || "BLR",
            destCode: offerFallback.outbound?.destination || "DEL",
            departureDate:
              (offerFallback.outbound?.departingAt || "").slice(0, 10) ||
              new Date().toISOString().slice(0, 10),
          }),
      };
    }

    if (!liveOffer) {
      return res.status(404).json({
        message: "Flight fare expired. Please search again to refresh live prices.",
      });
    }

    const validatedPassengers = [];
    for (let i = 0; i < passengers.length; i++) {
      const p = passengers[i] || {};
      const firstName = String(p.firstName || "").trim();
      const lastName = String(p.lastName || "").trim();
      const bornOn = String(p.bornOn || "").trim();
      const email = String(p.email || "").trim();
      const phone = String(p.phone || "").replace(/\s+/g, "");
      const title = ["mr", "ms", "mrs", "miss", "dr"].includes(p.title) ? p.title : "mr";
      const gender = p.gender === "f" ? "f" : "m";

      if (firstName.length < 1 || lastName.length < 1) {
        return res.status(400).json({ message: `Passenger ${i + 1}: first and last name are required.` });
      }
      if (!isValidDateStr(bornOn)) {
        return res.status(400).json({ message: `Passenger ${i + 1}: valid date of birth is required.` });
      }
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        return res.status(400).json({ message: `Passenger ${i + 1}: valid email is required.` });
      }
      if (!/^\+?\d{10,13}$/.test(phone)) {
        return res.status(400).json({ message: `Passenger ${i + 1}: valid 10-digit phone number is required.` });
      }

      validatedPassengers.push({
        duffelPassengerId: null,
        title,
        firstName,
        lastName,
        bornOn,
        gender,
        email,
        phone,
      });
    }

    const bookingRef = generateFlightRef();
    const amountInPaise = Math.round(liveOffer.totalAmountInr * 100);

    const razorpay = new Razorpay({
      key_id: razorpayConfig.keyId,
      key_secret: razorpayConfig.keySecret,
    });

    const rzpOrder = await razorpay.orders.create({
      amount: amountInPaise,
      currency: "INR",
      receipt: bookingRef,
      notes: {
        bookingRef,
        type: "flight",
        provider: "serpapi",
        route: `${liveOffer.outbound.origin || ""}-${liveOffer.outbound.destination || ""}`,
        airline: liveOffer.airlineName.slice(0, 40),
      },
    });

    const payload = {
      bookingRef,
      userId: req.userId,
      tripId: resolvedTripId,
      provider: "serpapi",
      offerId: liveOffer.offerId,
      bookingUrl: liveOffer.bookingUrl || null,
      airlineName: liveOffer.airlineName,
      airlineCode: liveOffer.airlineCode,
      airlineLogo: liveOffer.airlineLogo,
      cabinClass: liveOffer.cabinClass,
      outbound: liveOffer.outbound,
      inbound: liveOffer.inbound,
      passengers: validatedPassengers,
      supplierAmount: liveOffer.supplierAmount,
      supplierCurrency: liveOffer.supplierCurrency || "INR",
      totalAmountInr: liveOffer.totalAmountInr,
      status: "pending",
      paymentStatus: "created",
      razorpayOrderId: rzpOrder.id,
      createdAt: new Date(),
    };

    let savedBooking;
    if (isDbConnected()) {
      savedBooking = await FlightBooking.create(payload);
    } else {
      savedBooking = {
        _id: new mongoose.Types.ObjectId().toString(),
        ...payload,
      };
      inMemoryFlightBookings.unshift(savedBooking);
    }

    res.status(201).json({
      keyId: razorpayConfig.keyId,
      order: {
        id: rzpOrder.id,
        amount: rzpOrder.amount,
        currency: rzpOrder.currency,
        receipt: rzpOrder.receipt,
      },
      booking: sanitize(savedBooking),
    });
  } catch (error) {
    console.error("createFlightOrderHandler error:", error.message);
    res.status(error.statusCode || 500).json({
      code: error.code || "FLIGHT_ORDER_FAILED",
      message: error.message || "Failed to initiate flight booking.",
    });
  }
};

// POST /api/flights/verify — Verify Razorpay signature and lock booking receipt in DB
exports.verifyFlightPayment = async (req, res) => {
  try {
    const razorpayConfig = getRazorpayConfig();
    if (!razorpayConfig.configured) {
      return res.status(503).json({ message: "Razorpay credentials are missing on the server." });
    }

    const {
      bookingId,
      razorpay_order_id,
      razorpay_payment_id,
      razorpay_signature,
    } = req.body || {};

    if (!bookingId || !razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
      return res.status(400).json({ message: "Incomplete payment verification details." });
    }

    const booking = await findFlightBookingById(bookingId);
    if (!booking) {
      return res.status(404).json({ message: "Flight booking record not found." });
    }

    if (String(booking.userId) !== String(req.userId) && req.userRole !== "admin") {
      return res.status(403).json({ message: "Unauthorized." });
    }

    if (booking.razorpayOrderId !== razorpay_order_id) {
      return res.status(400).json({ message: "Payment order ID mismatch." });
    }

    if (booking.status === "confirmed" && booking.razorpayPaymentId === razorpay_payment_id) {
      return res.json({
        verified: true,
        message: "Flight booking already confirmed.",
        booking: sanitize(booking),
      });
    }

    if (booking.status === "confirmed" && booking.razorpayPaymentId !== razorpay_payment_id) {
      return res.status(409).json({ message: "Booking already confirmed with another payment." });
    }

    const expectedSig = crypto
      .createHmac("sha256", razorpayConfig.keySecret)
      .update(`${razorpay_order_id}|${razorpay_payment_id}`)
      .digest("hex");

    const expectedBuf = Buffer.from(expectedSig, "utf8");
    const receivedBuf = Buffer.from(String(razorpay_signature), "utf8");
    const valid =
      expectedBuf.length === receivedBuf.length &&
      crypto.timingSafeEqual(expectedBuf, receivedBuf);

    if (!valid) {
      booking.status = "failed";
      booking.paymentStatus = "failed";
      booking.failureReason = "Invalid Razorpay payment signature.";
      if (typeof booking.save === "function") await booking.save();
      return res.status(400).json({ verified: false, message: "Invalid payment signature." });
    }

    booking.paymentStatus = "paid";
    booking.razorpayPaymentId = razorpay_payment_id;
    booking.razorpaySignature = razorpay_signature;
    booking.failureReason = null;
    booking.paidAt = new Date();
    booking.status = "confirmed";
    booking.supplierStatus = "RECORDED_IN_APP";

    if (typeof booking.save === "function") await booking.save();

    res.json({
      verified: true,
      message: "Razorpay payment verified and flight reservation saved!",
      booking: sanitize(booking),
    });
  } catch (error) {
    console.error("verifyFlightPayment error:", error);
    res.status(500).json({ message: "Failed to verify flight payment." });
  }
};

// POST /api/flights/mark-failed
exports.markFlightFailed = async (req, res) => {
  try {
    const { bookingId, reason } = req.body || {};
    if (!bookingId) return res.status(400).json({ message: "Booking ID is required." });

    const booking = await findFlightBookingById(bookingId);
    if (!booking) return res.status(404).json({ message: "Flight booking not found." });

    if (String(booking.userId) !== String(req.userId) && req.userRole !== "admin") {
      return res.status(403).json({ message: "Unauthorized." });
    }

    if (booking.status === "confirmed" || booking.paymentStatus === "paid") {
      return res.json({ booking: sanitize(booking) });
    }

    booking.status = "failed";
    booking.paymentStatus = "failed";
    booking.failureReason = String(reason || "Checkout closed or payment failed.").slice(0, 300);
    if (typeof booking.save === "function") await booking.save();

    res.json({ booking: sanitize(booking) });
  } catch (error) {
    console.error("markFlightFailed error:", error);
    res.status(500).json({ message: "Failed to update flight booking." });
  }
};

// GET /api/flights/bookings
exports.getUserFlightBookings = async (req, res) => {
  try {
    const { tripId } = req.query;
    if (isDbConnected()) {
      const filter = { userId: req.userId };
      if (tripId && mongoose.Types.ObjectId.isValid(tripId)) {
        filter.tripId = tripId;
      }
      const list = await FlightBooking.find(filter).sort({ createdAt: -1 });
      return res.json(list.map(sanitize));
    }

    const filtered = inMemoryFlightBookings.filter((b) => {
      if (String(b.userId) !== String(req.userId)) return false;
      if (tripId && String(b.tripId) !== String(tripId)) return false;
      return true;
    });
    res.json(filtered.map(sanitize));
  } catch (error) {
    console.error("getUserFlightBookings error:", error);
    res.status(500).json({ message: "Failed to load flight bookings." });
  }
};

// PATCH /api/flights/bookings/:id/cancel
exports.cancelFlightBooking = async (req, res) => {
  try {
    const booking = await findFlightBookingById(req.params.id);
    if (!booking) return res.status(404).json({ message: "Flight booking not found." });

    if (String(booking.userId) !== String(req.userId) && req.userRole !== "admin") {
      return res.status(403).json({ message: "Unauthorized." });
    }

    if (booking.status === "cancelled") {
      return res.json({ message: "Flight booking is already cancelled.", booking: sanitize(booking) });
    }

    const wasPaid = booking.paymentStatus === "paid";
    booking.status = "cancelled";
    booking.cancelledAt = new Date();
    if (wasPaid) {
      booking.paymentStatus = "refund_pending";
      booking.refundRequired = true;
    }

    if (typeof booking.save === "function") await booking.save();

    res.json({
      message: wasPaid
        ? "Flight booking cancelled. Refund is marked as pending review."
        : "Flight booking cancelled.",
      booking: sanitize(booking),
    });
  } catch (error) {
    console.error("cancelFlightBooking error:", error);
    res.status(500).json({ message: "Failed to cancel flight booking." });
  }
};
