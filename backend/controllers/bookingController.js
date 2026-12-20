const crypto = require("crypto");
const mongoose = require("mongoose");
const Razorpay = require("razorpay");
const Booking = require("../models/Booking");
const Trip = require("../models/Trip");
const Itinerary = require("../models/Itinerary");
const {
  getLiteApiConfig,
  searchLiveHotels,
  prebookOffer,
  bookPrebookedOffer,
  cancelSupplierBooking,
} = require("../services/liteApiService");

const inMemoryBookings = [];

const ROOM_TYPE_MULTIPLIERS = {
  "Standard Room": 1.0,
  "Deluxe Room": 1.25,
  "Family Suite": 1.5,
  "Executive Suite": 1.85,
};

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

const parsePrice = (value) => {
  if (typeof value === "number" && Number.isFinite(value)) {
    return Math.round(value);
  }
  if (!value || typeof value !== "string") return 0;
  const cleaned = value.replace(/,/g, "");
  const matches = [...cleaned.matchAll(/\d+/g)].map((m) => parseInt(m[0], 10));
  if (matches.length === 0) return 0;
  return Math.max(...matches);
};

const parseUtcDate = (dateStr) => {
  if (!dateStr || typeof dateStr !== "string") return null;
  const match = dateStr.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!match) return null;
  const year = parseInt(match[1], 10);
  const month = parseInt(match[2], 10) - 1;
  const day = parseInt(match[3], 10);
  const d = new Date(Date.UTC(year, month, day));
  if (
    d.getUTCFullYear() !== year ||
    d.getUTCMonth() !== month ||
    d.getUTCDate() !== day
  ) {
    return null;
  }
  return d;
};

const validateDatesAndGuests = ({ checkInDate, checkOutDate, rooms, guests, guestDetails }) => {
  const checkIn = parseUtcDate(checkInDate);
  const checkOut = parseUtcDate(checkOutDate);
  if (!checkIn || !checkOut) {
    return { error: "Valid check-in and check-out dates are required." };
  }

  const todayUtc = new Date();
  todayUtc.setUTCHours(0, 0, 0, 0);
  if (checkIn < todayUtc) {
    return { error: "Check-in date cannot be in the past." };
  }

  const nights = Math.round((checkOut.getTime() - checkIn.getTime()) / (1000 * 60 * 60 * 24));
  if (nights < 1 || nights > 60) {
    return { error: "Stay duration must be between 1 and 60 nights." };
  }

  const parsedRooms = Number(rooms);
  const parsedGuests = Number(guests);
  if (!Number.isInteger(parsedRooms) || parsedRooms < 1 || parsedRooms > 10) {
    return { error: "Number of rooms must be between 1 and 10." };
  }
  if (!Number.isInteger(parsedGuests) || parsedGuests < 1 || parsedGuests > 30) {
    return { error: "Number of guests must be between 1 and 30." };
  }

  const fullName = guestDetails?.fullName?.trim();
  const email = guestDetails?.email?.trim();
  const phone = guestDetails?.phone?.replace(/\s+/g, "");
  const specialRequests = (guestDetails?.specialRequests || "").trim().slice(0, 400);

  if (!fullName || fullName.length < 2) {
    return { error: "Guest full name is required." };
  }
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return { error: "A valid guest email address is required." };
  }
  if (!phone || !/^\+?\d{10,13}$/.test(phone)) {
    return { error: "A valid 10-digit phone number is required." };
  }

  return {
    checkIn,
    checkOut,
    nights,
    parsedRooms,
    parsedGuests,
    cleanGuestDetails: { fullName, email, phone, specialRequests },
  };
};

const generateBookingRef = () => {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  const rand = crypto.randomBytes(3).toString("hex").toUpperCase();
  return `PRV-${y}${m}${d}-${rand}`;
};

const isDbConnected = () => mongoose.connection.readyState === 1;

const findBookingById = async (bookingId) => {
  if (isDbConnected() && mongoose.Types.ObjectId.isValid(bookingId)) {
    return await Booking.findById(bookingId);
  }
  return inMemoryBookings.find((b) => String(b._id) === String(bookingId)) || null;
};

const sanitizeBooking = (booking) => {
  const obj = typeof booking.toObject === "function" ? booking.toObject() : { ...booking };
  delete obj.razorpaySignature;
  return obj;
};

// GET /api/bookings/config — Public check whether Razorpay & LiteAPI are configured (never exposes secrets)
exports.getPaymentConfig = (req, res) => {
  const razorpay = getRazorpayConfig();
  const liteApi = getLiteApiConfig();
  res.json({
    configured: razorpay.configured,
    keyId: razorpay.keyId,
    currency: "INR",
    mode: razorpay.keyId?.startsWith("rzp_live_")
      ? "live"
      : razorpay.keyId
      ? "test"
      : "unconfigured",
    liteApiConfigured: liteApi.configured,
    liteApiMode: liteApi.mode,
  });
};

// POST /api/bookings/search-hotels — Live real-time hotel & room rate search via LiteAPI v3.0
exports.searchHotels = async (req, res) => {
  try {
    const {
      destination,
      countryCode,
      checkInDate,
      checkOutDate,
      rooms = 1,
      guests = 2,
    } = req.body || {};

    if (!destination || typeof destination !== "string" || !destination.trim()) {
      return res.status(400).json({ message: "Destination city is required." });
    }

    const checkIn = parseUtcDate(checkInDate);
    const checkOut = parseUtcDate(checkOutDate);
    if (!checkIn || !checkOut || checkOut <= checkIn) {
      return res.status(400).json({ message: "Valid check-in and check-out dates are required." });
    }

    const todayUtc = new Date();
    todayUtc.setUTCHours(0, 0, 0, 0);
    if (checkIn < todayUtc) {
      return res.status(400).json({ message: "Check-in date cannot be in the past." });
    }

    const liteApi = getLiteApiConfig();
    if (!liteApi.configured) {
      return res.status(503).json({
        code: "LITEAPI_NOT_CONFIGURED",
        message:
          "LiteAPI is not configured yet. Add LITEAPI_API_KEY (free sandbox key from dashboard.liteapi.travel) to backend/.env and restart the server.",
      });
    }

    const result = await searchLiveHotels({
      destination: destination.trim(),
      countryCode,
      checkInDate,
      checkOutDate,
      rooms: Math.max(1, Math.min(8, Number(rooms) || 1)),
      guests: Math.max(1, Math.min(24, Number(guests) || 2)),
      currency: "INR",
    });

    res.json({
      mode: liteApi.mode,
      cityName: result.cityName,
      countryCode: result.countryCode,
      hotels: result.hotels,
    });
  } catch (error) {
    console.error("LiteAPI searchHotels error:", error.message);
    res.status(error.statusCode || 500).json({
      code: error.code || "LITEAPI_SEARCH_FAILED",
      message: error.message || "Failed to search live hotels.",
    });
  }
};

// POST /api/bookings/create-liteapi-order — Prebook real room on LiteAPI, then create Razorpay order for exact verified price
exports.createLiteApiOrder = async (req, res) => {
  try {
    const razorpayConfig = getRazorpayConfig();
    if (!razorpayConfig.configured) {
      return res.status(503).json({
        code: "RAZORPAY_NOT_CONFIGURED",
        message:
          "Razorpay is not configured yet. Please add RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET to backend/.env.",
      });
    }

    const liteApiConfig = getLiteApiConfig();
    if (!liteApiConfig.configured) {
      return res.status(503).json({
        code: "LITEAPI_NOT_CONFIGURED",
        message:
          "LiteAPI is not configured yet. Please add LITEAPI_API_KEY to backend/.env.",
      });
    }

    const {
      tripId,
      offerId,
      hotelId,
      hotelName,
      hotelDescription,
      hotelRating,
      destination,
      checkInDate,
      checkOutDate,
      rooms = 1,
      guests = 2,
      guestDetails = {},
    } = req.body || {};

    if (!offerId || typeof offerId !== "string") {
      return res.status(400).json({ message: "Live room offerId is required." });
    }
    if (!hotelName || !destination) {
      return res.status(400).json({ message: "Hotel name and destination are required." });
    }

    const validation = validateDatesAndGuests({
      checkInDate,
      checkOutDate,
      rooms,
      guests,
      guestDetails,
    });
    if (validation.error) {
      return res.status(400).json({ message: validation.error });
    }

    const { checkIn, checkOut, nights, parsedRooms, parsedGuests, cleanGuestDetails } = validation;

    // Optional trip ownership check
    let resolvedTripId = null;
    if (tripId && isDbConnected() && mongoose.Types.ObjectId.isValid(tripId)) {
      const trip = await Trip.findById(tripId);
      if (trip) {
        if (String(trip.userId) !== String(req.userId) && req.userRole !== "admin") {
          return res.status(403).json({ message: "You do not have permission to book for this trip." });
        }
        resolvedTripId = trip._id;
      }
    }

    // Step 1: Prebook on LiteAPI to lock live availability and get authoritative total price
    const prebook = await prebookOffer(offerId);

    const totalAmount = Math.round(prebook.totalAmount);
    const amountInPaise = Math.round(totalAmount * 100);
    const pricePerNight = Math.round(totalAmount / (nights * parsedRooms));

    // Step 2: Create Razorpay order for the exact prebooked amount
    const bookingRef = generateBookingRef();
    const razorpay = new Razorpay({
      key_id: razorpayConfig.keyId,
      key_secret: razorpayConfig.keySecret,
    });

    const order = await razorpay.orders.create({
      amount: amountInPaise,
      currency: "INR",
      receipt: bookingRef,
      notes: {
        bookingRef,
        bookingSource: "liteapi",
        prebookId: String(prebook.prebookId).slice(0, 60),
        hotelName: String(hotelName).trim().slice(0, 60),
      },
    });

    const bookingPayload = {
      bookingRef,
      userId: req.userId,
      tripId: resolvedTripId,
      bookingSource: "liteapi",
      hotelId: prebook.hotelId || hotelId || null,
      offerId: prebook.offerId || offerId,
      prebookId: prebook.prebookId,
      supplierName: prebook.supplier,
      boardType: prebook.boardName,
      cancellationPolicy: prebook.cancellationPolicy,
      supplierStatus: "PREBOOKED",
      hotelName: hotelName.trim(),
      hotelDescription: (hotelDescription || "").trim(),
      hotelRating: String(hotelRating || "4.3"),
      destination: destination.trim(),
      checkInDate: checkIn,
      checkOutDate: checkOut,
      nights,
      rooms: parsedRooms,
      guests: parsedGuests,
      roomType: prebook.roomName || "Live Room",
      guestDetails: cleanGuestDetails,
      basePricePerNight: pricePerNight,
      pricePerNight,
      gstRate: 0,
      roomSubtotal: totalAmount,
      taxes: 0,
      totalAmount,
      currency: prebook.currency || "INR",
      status: "pending",
      paymentStatus: "created",
      razorpayOrderId: order.id,
      createdAt: new Date(),
    };

    let savedBooking;
    if (isDbConnected()) {
      savedBooking = await Booking.create(bookingPayload);
    } else {
      savedBooking = {
        _id: new mongoose.Types.ObjectId().toString(),
        ...bookingPayload,
      };
      inMemoryBookings.unshift(savedBooking);
    }

    res.status(201).json({
      keyId: razorpayConfig.keyId,
      order: {
        id: order.id,
        amount: order.amount,
        currency: order.currency,
        receipt: order.receipt,
      },
      prebook: {
        prebookId: prebook.prebookId,
        totalAmount: prebook.totalAmount,
        currency: prebook.currency,
        roomName: prebook.roomName,
        boardName: prebook.boardName,
        cancellationPolicy: prebook.cancellationPolicy,
        refundable: prebook.refundable,
      },
      booking: sanitizeBooking(savedBooking),
    });
  } catch (error) {
    console.error("createLiteApiOrder error:", error.message);
    res.status(error.statusCode || 500).json({
      code: error.code || error.liteApiCode || "PREBOOK_FAILED",
      message: error.message || "Failed to lock live hotel room rate.",
    });
  }
};

// POST /api/bookings/create-order — Standard booking for AI-recommended stays (saved in MongoDB after Razorpay payment)
exports.createBookingOrder = async (req, res) => {
  try {
    const { configured, keyId, keySecret } = getRazorpayConfig();
    if (!configured) {
      return res.status(503).json({
        code: "RAZORPAY_NOT_CONFIGURED",
        message:
          "Razorpay is not configured yet. Please add RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET to backend/.env and restart the server.",
      });
    }

    const {
      tripId,
      hotelName,
      hotelDescription,
      hotelRating,
      destination,
      checkInDate,
      checkOutDate,
      rooms = 1,
      guests = 1,
      roomType = "Standard Room",
      guestDetails = {},
      estimatedPrice,
    } = req.body || {};

    if (!hotelName || typeof hotelName !== "string" || !hotelName.trim()) {
      return res.status(400).json({ message: "Hotel name is required." });
    }
    if (!destination || typeof destination !== "string" || !destination.trim()) {
      return res.status(400).json({ message: "Destination is required." });
    }

    const validation = validateDatesAndGuests({
      checkInDate,
      checkOutDate,
      rooms,
      guests,
      guestDetails,
    });
    if (validation.error) {
      return res.status(400).json({ message: validation.error });
    }
    const { checkIn, checkOut, nights, parsedRooms, parsedGuests, cleanGuestDetails } = validation;

    const multiplier = ROOM_TYPE_MULTIPLIERS[roomType];
    if (!multiplier) {
      return res.status(400).json({ message: "Invalid room type selected." });
    }

    // Authoritative price lookup: prefer the stored Itinerary recommendation when tripId exists
    let resolvedTripId = null;
    let basePricePerNight = 0;
    let resolvedDescription = (hotelDescription || "").trim();
    let resolvedRating = String(hotelRating || "4.5");

    if (tripId && isDbConnected() && mongoose.Types.ObjectId.isValid(tripId)) {
      const trip = await Trip.findById(tripId);
      if (trip) {
        if (String(trip.userId) !== String(req.userId) && req.userRole !== "admin") {
          return res.status(403).json({ message: "You do not have permission to book for this trip." });
        }
        resolvedTripId = trip._id;
        const itinerary = await Itinerary.findOne({ tripId: trip._id });
        const hotels = itinerary?.content?.hotelRecommendations || [];
        const matchedHotel = hotels.find(
          (h) => h.name && h.name.trim().toLowerCase() === hotelName.trim().toLowerCase()
        );
        if (matchedHotel) {
          basePricePerNight = parsePrice(matchedHotel.estimatedPrice);
          resolvedDescription = matchedHotel.description || resolvedDescription;
          resolvedRating = String(matchedHotel.rating || resolvedRating);
        }
      }
    }

    if (basePricePerNight <= 0) {
      basePricePerNight = parsePrice(estimatedPrice);
    }

    if (basePricePerNight < 100 || basePricePerNight > 500000) {
      return res.status(400).json({
        message: "Unable to determine a valid nightly rate for this hotel.",
      });
    }

    // Server-side authoritative pricing (Indian hotel GST slabs)
    const pricePerNight = Math.round(basePricePerNight * multiplier);
    const gstRate = pricePerNight > 7500 ? 0.18 : 0.12;
    const roomSubtotal = pricePerNight * nights * parsedRooms;
    const taxes = Math.round(roomSubtotal * gstRate);
    const totalAmount = roomSubtotal + taxes;
    const amountInPaise = Math.round(totalAmount * 100);

    const bookingRef = generateBookingRef();
    const razorpay = new Razorpay({ key_id: keyId, key_secret: keySecret });

    const order = await razorpay.orders.create({
      amount: amountInPaise,
      currency: "INR",
      receipt: bookingRef,
      notes: {
        bookingRef,
        bookingSource: "manual",
        hotelName: hotelName.trim().slice(0, 60),
        destination: destination.trim().slice(0, 60),
        userId: String(req.userId),
      },
    });

    const bookingPayload = {
      bookingRef,
      userId: req.userId,
      tripId: resolvedTripId,
      bookingSource: "manual",
      hotelName: hotelName.trim(),
      hotelDescription: resolvedDescription,
      hotelRating: resolvedRating,
      destination: destination.trim(),
      checkInDate: checkIn,
      checkOutDate: checkOut,
      nights,
      rooms: parsedRooms,
      guests: parsedGuests,
      roomType,
      guestDetails: cleanGuestDetails,
      basePricePerNight,
      pricePerNight,
      gstRate,
      roomSubtotal,
      taxes,
      totalAmount,
      currency: "INR",
      status: "pending",
      paymentStatus: "created",
      razorpayOrderId: order.id,
      createdAt: new Date(),
    };

    let savedBooking;
    if (isDbConnected()) {
      savedBooking = await Booking.create(bookingPayload);
    } else {
      savedBooking = {
        _id: new mongoose.Types.ObjectId().toString(),
        ...bookingPayload,
      };
      inMemoryBookings.unshift(savedBooking);
    }

    res.status(201).json({
      keyId,
      order: {
        id: order.id,
        amount: order.amount,
        currency: order.currency,
        receipt: order.receipt,
      },
      booking: sanitizeBooking(savedBooking),
    });
  } catch (error) {
    console.error("Razorpay createBookingOrder error:", error);
    const description =
      error?.error?.description || error?.message || "Failed to initiate hotel booking payment.";
    res.status(500).json({ message: description });
  }
};

// POST /api/bookings/verify — Verify Razorpay HMAC-SHA256 signature & confirm real LiteAPI room reservation
exports.verifyBookingPayment = async (req, res) => {
  try {
    const { configured, keySecret } = getRazorpayConfig();
    if (!configured) {
      return res.status(503).json({
        code: "RAZORPAY_NOT_CONFIGURED",
        message: "Razorpay credentials are missing on the server.",
      });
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

    const booking = await findBookingById(bookingId);
    if (!booking) {
      return res.status(404).json({ message: "Booking record not found." });
    }

    if (String(booking.userId) !== String(req.userId) && req.userRole !== "admin") {
      return res.status(403).json({ message: "You are not authorized to verify this booking." });
    }

    if (booking.razorpayOrderId !== razorpay_order_id) {
      return res.status(400).json({ message: "Payment order ID mismatch." });
    }

    // Idempotent handling if already confirmed with same payment ID
    if (booking.status === "confirmed" && booking.razorpayPaymentId === razorpay_payment_id) {
      return res.json({
        verified: true,
        message: "Booking is already confirmed.",
        booking: sanitizeBooking(booking),
      });
    }

    if (booking.status === "confirmed" && booking.razorpayPaymentId !== razorpay_payment_id) {
      return res.status(409).json({ message: "Booking has already been confirmed with another payment." });
    }

    const expectedSignature = crypto
      .createHmac("sha256", keySecret)
      .update(`${razorpay_order_id}|${razorpay_payment_id}`)
      .digest("hex");

    const expectedBuf = Buffer.from(expectedSignature, "utf8");
    const receivedBuf = Buffer.from(String(razorpay_signature), "utf8");
    const isValid =
      expectedBuf.length === receivedBuf.length &&
      crypto.timingSafeEqual(expectedBuf, receivedBuf);

    if (!isValid) {
      booking.status = "failed";
      booking.paymentStatus = "failed";
      booking.failureReason = "Invalid Razorpay payment signature.";
      if (typeof booking.save === "function") {
        await booking.save();
      }
      return res.status(400).json({
        verified: false,
        message: "Payment verification failed: invalid signature.",
      });
    }

    // Mark payment verified
    booking.paymentStatus = "paid";
    booking.razorpayPaymentId = razorpay_payment_id;
    booking.razorpaySignature = razorpay_signature;
    booking.failureReason = null;
    booking.paidAt = new Date();

    // If this is a live LiteAPI booking, confirm the actual room reservation with the supplier now!
    if (booking.bookingSource === "liteapi" && booking.prebookId) {
      try {
        const supplierBooking = await bookPrebookedOffer({
          prebookId: booking.prebookId,
          guestDetails: booking.guestDetails,
          rooms: booking.rooms,
        });

        booking.liteApiBookingId = supplierBooking.bookingId;
        booking.hotelConfirmationCode = supplierBooking.hotelConfirmationCode;
        booking.supplierName = supplierBooking.supplierName || booking.supplierName;
        booking.supplierStatus = supplierBooking.status || "CONFIRMED";
        booking.supplierError = null;
        booking.refundRequired = false;
        booking.status = "confirmed";

        if (typeof booking.save === "function") {
          await booking.save();
        }

        return res.json({
          verified: true,
          message: "Payment verified and live hotel room reserved!",
          booking: sanitizeBooking(booking),
        });
      } catch (supplierErr) {
        console.error("LiteAPI book error AFTER payment succeeded:", supplierErr.message);
        booking.status = "action_required";
        booking.supplierStatus = "FAILED";
        booking.supplierError = supplierErr.message || "Supplier failed to confirm room.";
        booking.refundRequired = true;

        if (typeof booking.save === "function") {
          await booking.save();
        }

        return res.status(502).json({
          verified: true,
          supplierConfirmed: false,
          code: "SUPPLIER_BOOKING_FAILED",
          message:
            "Payment was received, but the hotel supplier could not confirm the room (it may have sold out). Your booking is flagged for immediate refund/support.",
          booking: sanitizeBooking(booking),
        });
      }
    }

    booking.status = "confirmed";
    if (typeof booking.save === "function") {
      await booking.save();
    }

    res.json({
      verified: true,
      message: "Payment verified and booking saved successfully!",
      booking: sanitizeBooking(booking),
    });
  } catch (error) {
    console.error("Razorpay verifyBookingPayment error:", error);
    res.status(500).json({ message: "Failed to verify payment. Please contact support." });
  }
};

// POST /api/bookings/mark-failed — Record payment failure from Razorpay Checkout
exports.markBookingFailed = async (req, res) => {
  try {
    const { bookingId, reason } = req.body || {};
    if (!bookingId) {
      return res.status(400).json({ message: "Booking ID is required." });
    }

    const booking = await findBookingById(bookingId);
    if (!booking) {
      return res.status(404).json({ message: "Booking not found." });
    }

    if (String(booking.userId) !== String(req.userId) && req.userRole !== "admin") {
      return res.status(403).json({ message: "Unauthorized." });
    }

    if (booking.status === "confirmed" || booking.paymentStatus === "paid") {
      return res.json({ booking: sanitizeBooking(booking) });
    }

    booking.status = "failed";
    booking.paymentStatus = "failed";
    booking.failureReason = String(reason || "Payment was cancelled or failed.").slice(0, 300);

    if (typeof booking.save === "function") {
      await booking.save();
    }

    res.json({ booking: sanitizeBooking(booking) });
  } catch (error) {
    console.error("markBookingFailed error:", error);
    res.status(500).json({ message: "Failed to update booking status." });
  }
};

// GET /api/bookings — List authenticated user's bookings (optional ?tripId=... filter)
exports.getUserBookings = async (req, res) => {
  try {
    const { tripId } = req.query;

    if (isDbConnected()) {
      const filter = { userId: req.userId };
      if (tripId && mongoose.Types.ObjectId.isValid(tripId)) {
        filter.tripId = tripId;
      }
      const bookings = await Booking.find(filter).sort({ createdAt: -1 });
      return res.json(bookings.map(sanitizeBooking));
    }

    const filtered = inMemoryBookings.filter((b) => {
      if (String(b.userId) !== String(req.userId)) return false;
      if (tripId && String(b.tripId) !== String(tripId)) return false;
      return true;
    });
    res.json(filtered.map(sanitizeBooking));
  } catch (error) {
    console.error("getUserBookings error:", error);
    res.status(500).json({ message: "Failed to load hotel bookings." });
  }
};

// GET /api/bookings/:id — Fetch a single booking (owner or admin)
exports.getBookingById = async (req, res) => {
  try {
    const booking = await findBookingById(req.params.id);
    if (!booking) {
      return res.status(404).json({ message: "Booking not found." });
    }

    if (String(booking.userId) !== String(req.userId) && req.userRole !== "admin") {
      return res.status(403).json({ message: "You do not have permission to view this booking." });
    }

    res.json(sanitizeBooking(booking));
  } catch (error) {
    console.error("getBookingById error:", error);
    res.status(500).json({ message: "Failed to fetch booking details." });
  }
};

// PATCH /api/bookings/:id/cancel — Cancel booking (also cancels with LiteAPI when liteApiBookingId exists)
exports.cancelBooking = async (req, res) => {
  try {
    const booking = await findBookingById(req.params.id);
    if (!booking) {
      return res.status(404).json({ message: "Booking not found." });
    }

    if (String(booking.userId) !== String(req.userId) && req.userRole !== "admin") {
      return res.status(403).json({ message: "You do not have permission to cancel this booking." });
    }

    if (booking.status === "cancelled") {
      return res.json({
        message: "Booking is already cancelled.",
        booking: sanitizeBooking(booking),
      });
    }

    // Cancel real supplier reservation first if this was booked via LiteAPI
    if (booking.bookingSource === "liteapi" && booking.liteApiBookingId) {
      try {
        const cancelResult = await cancelSupplierBooking(booking.liteApiBookingId);
        booking.supplierStatus = cancelResult.status;
        booking.cancellationFee = cancelResult.cancellationFee;
        booking.refundAmount = cancelResult.refundAmount;
      } catch (cancelErr) {
        console.error("LiteAPI cancelBooking error:", cancelErr.message);
        return res.status(cancelErr.statusCode || 502).json({
          message:
            cancelErr.message || "Could not cancel the reservation with the hotel supplier.",
        });
      }
    }

    const wasPaid = booking.paymentStatus === "paid";
    booking.status = "cancelled";
    booking.cancelledAt = new Date();
    if (wasPaid) {
      booking.paymentStatus = "refund_pending";
      booking.refundRequired = true;
    }

    if (typeof booking.save === "function") {
      await booking.save();
    }

    res.json({
      message: wasPaid
        ? "Booking cancelled with supplier. Refund is marked as pending review."
        : "Booking cancelled successfully.",
      booking: sanitizeBooking(booking),
    });
  } catch (error) {
    console.error("cancelBooking error:", error);
    res.status(500).json({ message: "Failed to cancel booking." });
  }
};
