import { useState, useEffect, useMemo } from "react";
import { Link } from "react-router-dom";
import confetti from "canvas-confetti";
import API from "../utils/api";
import { loadRazorpayScript } from "../utils/loadRazorpay";
import {
  X,
  Calendar,
  Users,
  BedDouble,
  ShieldCheck,
  CreditCard,
  AlertCircle,
  CheckCircle2,
  Loader,
  Printer,
  Star,
  MapPin,
  Receipt,
  Globe,
} from "lucide-react";

const ROOM_OPTIONS = [
  { label: "Standard Room", multiplier: 1.0, perks: "Queen bed • Wi-Fi • Breakfast" },
  { label: "Deluxe Room", multiplier: 1.25, perks: "King bed • City/Valley view • Breakfast" },
  { label: "Family Suite", multiplier: 1.5, perks: "2 Queen beds • Lounge area • Breakfast" },
  { label: "Executive Suite", multiplier: 1.85, perks: "Luxury suite • Private balcony • All meals" },
];

const parsePrice = (priceStr) => {
  if (typeof priceStr === "number" && Number.isFinite(priceStr)) return Math.round(priceStr);
  if (!priceStr) return 0;
  const cleaned = String(priceStr).replace(/,/g, "");
  const matches = [...cleaned.matchAll(/\d+/g)].map((m) => parseInt(m[0], 10));
  if (matches.length === 0) return 0;
  return Math.max(...matches);
};

const formatDateInput = (date) => {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
};

const addDays = (dateStr, daysToAdd) => {
  const base = new Date(`${dateStr}T00:00:00`);
  base.setDate(base.getDate() + daysToAdd);
  return formatDateInput(base);
};

const formatDisplayDate = (value) => {
  if (!value) return "—";
  return new Date(value).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
};

const HotelBookingModal = ({
  hotel,
  liveSelection = null,
  trip,
  user,
  onClose,
  onBookingConfirmed,
}) => {
  const isLive = Boolean(liveSelection?.offer?.offerId);

  const tomorrow = useMemo(() => {
    const d = new Date();
    d.setDate(d.getDate() + 1);
    return formatDateInput(d);
  }, []);

  const defaultCheckOut = useMemo(() => {
    const stayNights = Math.max(1, Math.min(Number(trip?.days) || 2, 14));
    return addDays(tomorrow, stayNights);
  }, [tomorrow, trip?.days]);

  const [checkInDate, setCheckInDate] = useState(liveSelection?.checkInDate || tomorrow);
  const [checkOutDate, setCheckOutDate] = useState(liveSelection?.checkOutDate || defaultCheckOut);
  const [roomType, setRoomType] = useState(liveSelection?.offer?.roomName || "Standard Room");
  const [rooms, setRooms] = useState(liveSelection?.rooms || 1);
  const [guests, setGuests] = useState(liveSelection?.guests || 2);
  const [fullName, setFullName] = useState(user?.name || "");
  const [email, setEmail] = useState(user?.email || "");
  const [phone, setPhone] = useState("");
  const [specialRequests, setSpecialRequests] = useState("");

  const [gatewayConfig, setGatewayConfig] = useState({
    loading: true,
    configured: true,
    mode: null,
    liteApiMode: null,
  });
  const [submitting, setSubmitting] = useState(false);
  const [statusMessage, setStatusMessage] = useState("");
  const [error, setError] = useState("");
  const [supplierWarning, setSupplierWarning] = useState(null);
  const [confirmedBooking, setConfirmedBooking] = useState(null);

  useEffect(() => {
    let active = true;
    API.get("/bookings/config")
      .then((res) => {
        if (active) {
          setGatewayConfig({
            loading: false,
            configured: Boolean(res.data?.configured),
            mode: res.data?.mode || null,
            liteApiMode: res.data?.liteApiMode || null,
          });
        }
      })
      .catch(() => {
        if (active) {
          setGatewayConfig({
            loading: false,
            configured: false,
            mode: "unconfigured",
            liteApiMode: "unconfigured",
          });
        }
      });

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === "Escape" && !submitting) {
        onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onClose, submitting]);

  const basePricePerNight = parsePrice(hotel?.estimatedPrice);
  const selectedRoomOption =
    ROOM_OPTIONS.find((opt) => opt.label === roomType) || ROOM_OPTIONS[0];

  const pricing = useMemo(() => {
    const start = new Date(`${checkInDate}T00:00:00`);
    const end = new Date(`${checkOutDate}T00:00:00`);
    const diffDays = Math.round((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24));
    const nights = Number.isFinite(diffDays) && diffDays > 0 ? diffDays : 0;

    if (isLive) {
      const liveTotal = Number(liveSelection.offer.totalAmount) || 0;
      return {
        nights,
        pricePerNight: nights > 0 ? Math.round(liveTotal / (nights * rooms)) : liveTotal,
        gstRate: 0,
        roomSubtotal: liveTotal,
        taxes: 0,
        totalAmount: liveTotal,
      };
    }

    const pricePerNight = Math.round(basePricePerNight * selectedRoomOption.multiplier);
    const gstRate = pricePerNight > 7500 ? 0.18 : 0.12;
    const roomSubtotal = pricePerNight * nights * rooms;
    const taxes = Math.round(roomSubtotal * gstRate);
    const totalAmount = roomSubtotal + taxes;

    return {
      nights,
      pricePerNight,
      gstRate,
      roomSubtotal,
      taxes,
      totalAmount,
    };
  }, [basePricePerNight, checkInDate, checkOutDate, isLive, liveSelection, rooms, selectedRoomOption.multiplier]);

  const handleCheckInChange = (val) => {
    setCheckInDate(val);
    if (val && checkOutDate <= val) {
      setCheckOutDate(addDays(val, 1));
    }
  };

  const handlePayment = async (e) => {
    e.preventDefault();
    setError("");
    setSupplierWarning(null);
    setStatusMessage("");

    if (!gatewayConfig.configured) {
      setError(
        "Razorpay keys are not configured on the backend yet. Add RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET in backend/.env and restart the server."
      );
      return;
    }

    if (pricing.nights < 1) {
      setError("Check-out date must be after check-in date.");
      return;
    }
    if (!fullName.trim() || fullName.trim().length < 2) {
      setError("Please enter the primary guest's full name.");
      return;
    }
    if (!email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError("Please enter a valid email address for the booking receipt.");
      return;
    }
    const cleanPhone = phone.replace(/\s+/g, "");
    if (!/^\+?\d{10,13}$/.test(cleanPhone)) {
      setError("Please enter a valid 10-digit mobile number.");
      return;
    }

    setSubmitting(true);
    setStatusMessage("Loading Razorpay Checkout...");

    const scriptLoaded = await loadRazorpayScript();
    if (!scriptLoaded || !window.Razorpay) {
      setSubmitting(false);
      setStatusMessage("");
      setError("Could not load Razorpay Checkout. Check your internet connection and try again.");
      return;
    }

    let createdBookingId = null;

    try {
      setStatusMessage(
        isLive
          ? "Locking live room availability (LiteAPI Prebook)..."
          : "Creating secure payment order..."
      );

      const endpoint = isLive ? "/bookings/create-liteapi-order" : "/bookings/create-order";
      const payload = isLive
        ? {
            tripId: trip?._id || null,
            offerId: liveSelection.offer.offerId,
            hotelId: liveSelection.hotel.hotelId,
            hotelName: liveSelection.hotel.name,
            hotelDescription: liveSelection.hotel.description || "",
            hotelRating: liveSelection.hotel.rating || "4.3",
            destination: liveSelection.hotel.city || trip?.destination || "India",
            checkInDate,
            checkOutDate,
            rooms,
            guests,
            guestDetails: {
              fullName: fullName.trim(),
              email: email.trim(),
              phone: cleanPhone,
              specialRequests: specialRequests.trim(),
            },
          }
        : {
            tripId: trip?._id || null,
            hotelName: hotel.name,
            hotelDescription: hotel.description || "",
            hotelRating: hotel.rating || "4.5",
            destination: trip?.destination || "Karnataka",
            checkInDate,
            checkOutDate,
            rooms,
            guests,
            roomType,
            estimatedPrice: hotel.estimatedPrice,
            guestDetails: {
              fullName: fullName.trim(),
              email: email.trim(),
              phone: cleanPhone,
              specialRequests: specialRequests.trim(),
            },
          };

      const orderRes = await API.post(endpoint, payload);
      const { keyId, order, booking } = orderRes.data;
      createdBookingId = booking._id;

      setStatusMessage("Waiting for payment confirmation...");

      const rzpOptions = {
        key: keyId,
        amount: order.amount,
        currency: order.currency,
        name: "Pravasi AI",
        description: `${booking.hotelName} • ${pricing.nights} night${pricing.nights > 1 ? "s" : ""}`,
        image: "/karnataka_tourism_logo.png",
        order_id: order.id,
        prefill: {
          name: fullName.trim(),
          email: email.trim(),
          contact: cleanPhone,
        },
        notes: {
          bookingRef: booking.bookingRef,
          hotelName: booking.hotelName,
          bookingSource: isLive ? "liteapi" : "manual",
        },
        theme: {
          color: "#e0a927",
        },
        modal: {
          ondismiss: () => {
            setSubmitting(false);
            setStatusMessage("");
            setError("Payment window closed before completion. No charge was confirmed.");
            API.post("/bookings/mark-failed", {
              bookingId: createdBookingId,
              reason: "Checkout closed by user.",
            }).catch(() => {});
          },
        },
        handler: async (paymentResponse) => {
          try {
            setStatusMessage(
              isLive
                ? "Verifying payment & confirming real room reservation..."
                : "Verifying payment signature..."
            );
            const verifyRes = await API.post("/bookings/verify", {
              bookingId: createdBookingId,
              razorpay_order_id: paymentResponse.razorpay_order_id,
              razorpay_payment_id: paymentResponse.razorpay_payment_id,
              razorpay_signature: paymentResponse.razorpay_signature,
            });

            const confirmed = verifyRes.data.booking;
            setConfirmedBooking(confirmed);
            setStatusMessage("");
            setSubmitting(false);
            if (onBookingConfirmed) {
              onBookingConfirmed(confirmed);
            }
            confetti({
              particleCount: 95,
              spread: 70,
              origin: { y: 0.6 },
            });
          } catch (verifyErr) {
            setSubmitting(false);
            setStatusMessage("");
            const errData = verifyErr.response?.data;
            if (errData?.code === "SUPPLIER_BOOKING_FAILED" && errData?.booking) {
              setSupplierWarning({
                message: errData.message,
                booking: errData.booking,
              });
              if (onBookingConfirmed) {
                onBookingConfirmed(errData.booking);
              }
            } else {
              setError(
                errData?.message ||
                  "Payment verification failed. Please save your payment ID and contact support."
              );
            }
          }
        },
      };

      const razorpayInstance = new window.Razorpay(rzpOptions);
      razorpayInstance.on("payment.failed", (failureResp) => {
        const reason =
          failureResp?.error?.description ||
          failureResp?.error?.reason ||
          "Payment failed at bank/UPI provider.";
        setSubmitting(false);
        setStatusMessage("");
        setError(`Payment failed: ${reason}`);
        API.post("/bookings/mark-failed", {
          bookingId: createdBookingId,
          reason,
        }).catch(() => {});
      });

      razorpayInstance.open();
    } catch (err) {
      setSubmitting(false);
      setStatusMessage("");
      setError(
        err.response?.data?.message ||
          "Unable to initiate booking payment right now. Please try again."
      );
    }
  };

  return (
    <div
      className={`booking-modal-overlay ${confirmedBooking ? "printable-receipt-overlay" : "no-print"}`}
      onClick={() => !submitting && onClose()}
      role="dialog"
      aria-modal="true"
      aria-label={`Book ${hotel?.name || liveSelection?.hotel?.name}`}
    >
      <div
        className="booking-modal-card animate-scale-in"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          className="booking-modal-close"
          onClick={onClose}
          disabled={submitting}
          aria-label="Close booking modal"
        >
          <X size={18} />
        </button>

        {supplierWarning ? (
          <div className="booking-receipt-view">
            <div
              className="booking-success-badge"
              style={{
                background: "rgba(245, 158, 11, 0.14)",
                borderColor: "rgba(245, 158, 11, 0.4)",
                color: "#fcd34d",
              }}
            >
              <AlertCircle size={36} />
            </div>
            <h2>Payment Received — Action Required</h2>
            <p className="booking-subtitle">{supplierWarning.message}</p>
            <div className="booking-receipt-box">
              <div className="receipt-row highlight">
                <span>Booking Reference</span>
                <strong>{supplierWarning.booking.bookingRef}</strong>
              </div>
              <div className="receipt-row">
                <span>Razorpay Payment ID</span>
                <strong className="mono-text">{supplierWarning.booking.razorpayPaymentId}</strong>
              </div>
              <div className="receipt-row">
                <span>Supplier Status</span>
                <span style={{ color: "#fca5a5" }}>
                  {supplierWarning.booking.supplierError || "Could not confirm room"}
                </span>
              </div>
            </div>
            <Link to="/bookings" className="btn btn-primary btn-sm btn-icon" onClick={onClose}>
              <Receipt size={15} />
              <span>View in My Bookings</span>
            </Link>
          </div>
        ) : confirmedBooking ? (
          <div className="booking-receipt-view">
            <div className="booking-success-badge">
              <CheckCircle2 size={38} />
            </div>
            <h2>
              {confirmedBooking.bookingSource === "liteapi"
                ? "Live Hotel Room Reserved!"
                : "Booking Confirmed!"}
            </h2>
            <p className="booking-subtitle">
              Your stay at <strong>{confirmedBooking.hotelName}</strong> is paid and confirmed.
            </p>

            <div className="booking-receipt-box">
              <div className="receipt-row highlight">
                <span>Booking Reference</span>
                <strong>{confirmedBooking.bookingRef}</strong>
              </div>
              {confirmedBooking.hotelConfirmationCode && (
                <div className="receipt-row highlight">
                  <span>Hotel Confirmation Code</span>
                  <strong className="mono-text">{confirmedBooking.hotelConfirmationCode}</strong>
                </div>
              )}
              {confirmedBooking.liteApiBookingId && (
                <div className="receipt-row">
                  <span>Supplier Booking ID</span>
                  <strong className="mono-text">{confirmedBooking.liteApiBookingId}</strong>
                </div>
              )}
              <div className="receipt-row">
                <span>Razorpay Payment ID</span>
                <strong className="mono-text">{confirmedBooking.razorpayPaymentId}</strong>
              </div>
              <div className="receipt-row">
                <span>Destination</span>
                <span>{confirmedBooking.destination}</span>
              </div>
              <div className="receipt-row">
                <span>Room Type</span>
                <span>
                  {confirmedBooking.roomType} × {confirmedBooking.rooms}
                </span>
              </div>
              <div className="receipt-row">
                <span>Stay Dates</span>
                <span>
                  {formatDisplayDate(confirmedBooking.checkInDate)} →{" "}
                  {formatDisplayDate(confirmedBooking.checkOutDate)} ({confirmedBooking.nights}N)
                </span>
              </div>
              <div className="receipt-row">
                <span>Guest</span>
                <span>
                  {confirmedBooking.guestDetails?.fullName} ({confirmedBooking.guests} guest
                  {confirmedBooking.guests > 1 ? "s" : ""})
                </span>
              </div>
              <div className="receipt-row total">
                <span>Total Paid</span>
                <strong>₹{confirmedBooking.totalAmount?.toLocaleString("en-IN")}</strong>
              </div>
            </div>

            <div className="booking-receipt-actions">
              <button
                type="button"
                className="btn btn-outline btn-sm btn-icon"
                onClick={() => window.print()}
              >
                <Printer size={15} />
                <span>Print Receipt</span>
              </button>
              <Link
                to="/bookings"
                className="btn btn-primary btn-sm btn-icon"
                onClick={onClose}
              >
                <Receipt size={15} />
                <span>View My Bookings</span>
              </Link>
            </div>
          </div>
        ) : (
          <>
            <div className="booking-modal-header">
              <div className="booking-hotel-chip">
                {isLive ? (
                  <span>
                    <Globe size={13} style={{ verticalAlign: "middle", marginRight: "4px" }} />
                    Live Supplier Booking (LiteAPI)
                  </span>
                ) : (
                  <span>🏨 Secure Room Booking</span>
                )}
                {gatewayConfig.mode === "test" && (
                  <span className="booking-mode-pill">Razorpay Test Mode</span>
                )}
                {isLive && gatewayConfig.liteApiMode === "sandbox" && (
                  <span className="booking-mode-pill">LiteAPI Sandbox</span>
                )}
              </div>
              <h2>{isLive ? liveSelection.hotel.name : hotel?.name}</h2>
              <div className="booking-hotel-meta">
                <span>
                  <MapPin size={13} />{" "}
                  {isLive ? liveSelection.hotel.address : trip?.destination || "Karnataka"}
                </span>
                <span>
                  <Star size={13} style={{ color: "var(--primary)" }} />{" "}
                  {isLive ? liveSelection.hotel.rating : hotel?.rating || "4.5"}
                </span>
                {isLive ? (
                  <span>{liveSelection.offer.boardName}</span>
                ) : (
                  <span>Base: ₹{basePricePerNight.toLocaleString("en-IN")}/night</span>
                )}
              </div>
            </div>

            {!gatewayConfig.loading && !gatewayConfig.configured && (
              <div className="booking-setup-warning">
                <AlertCircle size={17} style={{ flexShrink: 0, marginTop: "2px" }} />
                <div>
                  <strong>Razorpay setup required</strong>
                  <p>
                    Add <code>RAZORPAY_KEY_ID</code> and <code>RAZORPAY_KEY_SECRET</code> to{" "}
                    <code>backend/.env</code> and restart the backend server.
                  </p>
                </div>
              </div>
            )}

            {error && (
              <div className="auth-error-box" style={{ marginBottom: "16px" }}>
                <AlertCircle size={17} className="error-icon" />
                <span>{error}</span>
              </div>
            )}

            <form className="booking-form" onSubmit={handlePayment}>
              {isLive ? (
                <div className="live-locked-offer-box">
                  <div className="receipt-row">
                    <span>Selected Room</span>
                    <strong>{liveSelection.offer.roomName}</strong>
                  </div>
                  <div className="receipt-row">
                    <span>Stay</span>
                    <span>
                      {formatDisplayDate(checkInDate)} → {formatDisplayDate(checkOutDate)} (
                      {pricing.nights}N • {rooms} room{rooms > 1 ? "s" : ""} • {guests} guest
                      {guests > 1 ? "s" : ""})
                    </span>
                  </div>
                  <div className="receipt-row">
                    <span>Policy</span>
                    <span>{liveSelection.offer.cancellationPolicy}</span>
                  </div>
                </div>
              ) : (
                <>
                  <div className="booking-grid-2">
                    <div className="form-group">
                      <label>
                        <Calendar size={13} /> Check-in Date
                      </label>
                      <input
                        type="date"
                        className="booking-input"
                        min={formatDateInput(new Date())}
                        value={checkInDate}
                        onChange={(e) => handleCheckInChange(e.target.value)}
                        required
                      />
                    </div>
                    <div className="form-group">
                      <label>
                        <Calendar size={13} /> Check-out Date
                      </label>
                      <input
                        type="date"
                        className="booking-input"
                        min={addDays(checkInDate, 1)}
                        value={checkOutDate}
                        onChange={(e) => setCheckOutDate(e.target.value)}
                        required
                      />
                    </div>
                  </div>

                  <div className="form-group">
                    <label>
                      <BedDouble size={13} /> Select Room Category
                    </label>
                    <div className="room-type-grid">
                      {ROOM_OPTIONS.map((opt) => {
                        const nightly = Math.round(basePricePerNight * opt.multiplier);
                        const active = roomType === opt.label;
                        return (
                          <button
                            type="button"
                            key={opt.label}
                            className={`room-type-option ${active ? "active" : ""}`}
                            onClick={() => setRoomType(opt.label)}
                          >
                            <div className="room-type-top">
                              <span>{opt.label}</span>
                              <strong>₹{nightly.toLocaleString("en-IN")}</strong>
                            </div>
                            <small>{opt.perks}</small>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="booking-grid-2">
                    <div className="form-group">
                      <label>
                        <BedDouble size={13} /> Rooms
                      </label>
                      <input
                        type="number"
                        className="booking-input"
                        min={1}
                        max={10}
                        value={rooms}
                        onChange={(e) =>
                          setRooms(Math.max(1, Math.min(10, Number(e.target.value) || 1)))
                        }
                        required
                      />
                    </div>
                    <div className="form-group">
                      <label>
                        <Users size={13} /> Guests
                      </label>
                      <input
                        type="number"
                        className="booking-input"
                        min={1}
                        max={30}
                        value={guests}
                        onChange={(e) =>
                          setGuests(Math.max(1, Math.min(30, Number(e.target.value) || 1)))
                        }
                        required
                      />
                    </div>
                  </div>
                </>
              )}

              <div className="booking-section-divider">Primary Guest Details</div>

              <div className="booking-grid-2">
                <div className="form-group">
                  <label>Full Name</label>
                  <input
                    type="text"
                    className="booking-input"
                    placeholder="e.g., Rohan Kulkarni"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    required
                  />
                </div>
                <div className="form-group">
                  <label>Mobile Number</label>
                  <input
                    type="tel"
                    className="booking-input"
                    placeholder="e.g., 9876543210"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    required
                  />
                </div>
              </div>

              <div className="booking-grid-2">
                <div className="form-group">
                  <label>Email for Receipt</label>
                  <input
                    type="email"
                    className="booking-input"
                    placeholder="you@example.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                  />
                </div>
                <div className="form-group">
                  <label>Special Requests (optional)</label>
                  <input
                    type="text"
                    className="booking-input"
                    placeholder="Early check-in, extra pillow..."
                    value={specialRequests}
                    onChange={(e) => setSpecialRequests(e.target.value)}
                    maxLength={250}
                  />
                </div>
              </div>

              <div className="booking-price-summary">
                {isLive ? (
                  <>
                    <div className="receipt-row">
                      <span>Supplier Room Total (incl. taxes &amp; fees)</span>
                      <span>₹{pricing.roomSubtotal.toLocaleString("en-IN")}</span>
                    </div>
                    <div className="receipt-row total">
                      <span>Total Payable</span>
                      <strong>₹{pricing.totalAmount.toLocaleString("en-IN")}</strong>
                    </div>
                  </>
                ) : (
                  <>
                    <div className="receipt-row">
                      <span>
                        ₹{pricing.pricePerNight.toLocaleString("en-IN")} × {pricing.nights} night
                        {pricing.nights !== 1 ? "s" : ""} × {rooms} room{rooms !== 1 ? "s" : ""}
                      </span>
                      <span>₹{pricing.roomSubtotal.toLocaleString("en-IN")}</span>
                    </div>
                    <div className="receipt-row">
                      <span>GST ({Math.round(pricing.gstRate * 100)}%)</span>
                      <span>₹{pricing.taxes.toLocaleString("en-IN")}</span>
                    </div>
                    <div className="receipt-row total">
                      <span>Total Payable</span>
                      <strong>₹{pricing.totalAmount.toLocaleString("en-IN")}</strong>
                    </div>
                  </>
                )}
              </div>

              <button
                type="submit"
                className="btn btn-primary btn-block booking-pay-btn"
                disabled={submitting || pricing.nights < 1 || gatewayConfig.loading}
              >
                {submitting ? (
                  <>
                    <Loader size={17} className="animate-spin" />
                    <span>{statusMessage || "Processing..."}</span>
                  </>
                ) : (
                  <>
                    <CreditCard size={17} />
                    <span>
                      {isLive
                        ? `Prebook & Pay ₹${pricing.totalAmount.toLocaleString("en-IN")}`
                        : `Pay ₹${pricing.totalAmount.toLocaleString("en-IN")} with Razorpay`}
                    </span>
                  </>
                )}
              </button>

              <p className="booking-security-note">
                <ShieldCheck size={14} />
                <span>
                  {isLive
                    ? "Verified via Razorpay HMAC-SHA256 • Real room confirmed instantly via LiteAPI"
                    : "UPI, Cards, Netbanking & Wallets • Verified via Razorpay HMAC-SHA256"}
                </span>
              </p>
            </form>
          </>
        )}
      </div>
    </div>
  );
};

export default HotelBookingModal;
