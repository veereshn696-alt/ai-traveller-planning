import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import confetti from "canvas-confetti";
import API from "../utils/api";
import { loadRazorpayScript } from "../utils/loadRazorpay";
import {
  X,
  Plane,
  ShieldCheck,
  CreditCard,
  AlertCircle,
  CheckCircle2,
  Loader,
  Printer,
  Receipt,
  ExternalLink,
} from "lucide-react";

const formatDateTime = (iso) => {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
};

const splitName = (name) => {
  const parts = String(name || "").trim().split(/\s+/).filter(Boolean);
  return {
    firstName: parts[0] || "",
    lastName: parts.slice(1).join(" ") || "",
  };
};

const FlightBookingModal = ({ offer, trip, user, onClose, onFlightConfirmed }) => {
  const passengerCount = Math.max(1, offer?.passengers?.length || offer?.adults || 1);

  const [passengers, setPassengers] = useState(() => {
    const { firstName, lastName } = splitName(user?.name);
    return Array.from({ length: passengerCount }, (_, idx) => ({
      title: "mr",
      firstName: idx === 0 ? firstName : "",
      lastName: idx === 0 ? lastName : "",
      bornOn: "1998-01-15",
      gender: "m",
      email: idx === 0 ? user?.email || "" : "",
      phone: "",
    }));
  });

  const [submitting, setSubmitting] = useState(false);
  const [statusMessage, setStatusMessage] = useState("");
  const [error, setError] = useState("");
  const [confirmedBooking, setConfirmedBooking] = useState(null);

  useEffect(() => {
    const handleKey = (e) => {
      if (e.key === "Escape" && !submitting) onClose();
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [onClose, submitting]);

  const updatePassenger = (idx, field, value) => {
    setPassengers((prev) => prev.map((p, i) => (i === idx ? { ...p, [field]: value } : p)));
  };

  const handlePayment = async (e) => {
    e.preventDefault();
    setError("");
    setStatusMessage("");

    for (let i = 0; i < passengers.length; i++) {
      const p = passengers[i];
      if (!p.firstName.trim() || !p.lastName.trim()) {
        setError(`Passenger ${i + 1}: enter first and last name as on government ID.`);
        return;
      }
      if (!p.bornOn) {
        setError(`Passenger ${i + 1}: date of birth is required.`);
        return;
      }
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(p.email.trim())) {
        setError(`Passenger ${i + 1}: enter a valid email address.`);
        return;
      }
      if (!/^\+?\d{10,13}$/.test(p.phone.replace(/\s+/g, ""))) {
        setError(`Passenger ${i + 1}: enter a valid 10-digit mobile number.`);
        return;
      }
    }

    setSubmitting(true);
    setStatusMessage("Loading Razorpay Checkout...");

    const loaded = await loadRazorpayScript();
    if (!loaded || !window.Razorpay) {
      setSubmitting(false);
      setStatusMessage("");
      setError("Could not load Razorpay Checkout. Check your internet connection.");
      return;
    }

    let createdBookingId = null;

    try {
      setStatusMessage("Creating secure Razorpay order...");
      const orderRes = await API.post("/flights/create-order", {
        tripId: trip?._id || null,
        offerId: offer.offerId,
        offerFallback: {
          airlineName: offer.airlineName,
          airlineCode: offer.airlineCode,
          airlineLogo: offer.airlineLogo,
          cabinClass: offer.cabinClass,
          outbound: offer.outbound,
          inbound: offer.inbound,
          totalAmountInr: offer.totalAmountInr,
          bookingUrl: offer.bookingUrl,
        },
        passengers,
      });

      const { keyId, order, booking } = orderRes.data;
      createdBookingId = booking._id;
      setStatusMessage("Waiting for Razorpay payment...");

      const rzp = new window.Razorpay({
        key: keyId,
        amount: order.amount,
        currency: order.currency,
        name: "Pravasi AI",
        description: `${offer.airlineName} • ${offer.outbound.origin} → ${offer.outbound.destination}`,
        image: "/karnataka_tourism_logo.png",
        order_id: order.id,
        prefill: {
          name: `${passengers[0].firstName} ${passengers[0].lastName}`.trim(),
          email: passengers[0].email.trim(),
          contact: passengers[0].phone.replace(/\s+/g, ""),
        },
        notes: {
          bookingRef: booking.bookingRef,
          route: `${offer.outbound.origin}-${offer.outbound.destination}`,
        },
        theme: { color: "#e0a927" },
        modal: {
          ondismiss: () => {
            setSubmitting(false);
            setStatusMessage("");
            setError("Payment window closed before completion.");
            API.post("/flights/mark-failed", {
              bookingId: createdBookingId,
              reason: "Checkout closed by user.",
            }).catch(() => {});
          },
        },
        handler: async (paymentResponse) => {
          try {
            setStatusMessage("Verifying payment signature...");
            const verifyRes = await API.post("/flights/verify", {
              bookingId: createdBookingId,
              razorpay_order_id: paymentResponse.razorpay_order_id,
              razorpay_payment_id: paymentResponse.razorpay_payment_id,
              razorpay_signature: paymentResponse.razorpay_signature,
            });
            setConfirmedBooking(verifyRes.data.booking);
            setSubmitting(false);
            setStatusMessage("");
            if (onFlightConfirmed) onFlightConfirmed(verifyRes.data.booking);
            confetti({ particleCount: 95, spread: 70, origin: { y: 0.6 } });
          } catch (verifyErr) {
            setSubmitting(false);
            setStatusMessage("");
            setError(verifyErr.response?.data?.message || "Flight payment verification failed.");
          }
        },
      });

      rzp.on("payment.failed", (failureResp) => {
        const reason = failureResp?.error?.description || "Payment failed at bank/UPI provider.";
        setSubmitting(false);
        setStatusMessage("");
        setError(`Payment failed: ${reason}`);
        API.post("/flights/mark-failed", { bookingId: createdBookingId, reason }).catch(() => {});
      });

      rzp.open();
    } catch (err) {
      setSubmitting(false);
      setStatusMessage("");
      setError(err.response?.data?.message || "Could not create flight booking order.");
    }
  };

  return (
    <div
      className={`booking-modal-overlay ${confirmedBooking ? "printable-receipt-overlay" : "no-print"}`}
      onClick={() => !submitting && onClose()}
      role="dialog"
      aria-modal="true"
    >
      <div className="booking-modal-card animate-scale-in" onClick={(e) => e.stopPropagation()}>
        <button
          type="button"
          className="booking-modal-close"
          onClick={onClose}
          disabled={submitting}
          aria-label="Close flight modal"
        >
          <X size={18} />
        </button>

        {confirmedBooking ? (
          <div className="booking-receipt-view">
            <div className="booking-success-badge">
              <CheckCircle2 size={38} />
            </div>
            <h2>Flight Payment Verified!</h2>
            <p className="booking-subtitle">
              <strong>{confirmedBooking.airlineName}</strong> • {confirmedBooking.outbound?.origin} →{" "}
              {confirmedBooking.outbound?.destination}
            </p>
            <div className="booking-receipt-box">
              <div className="receipt-row highlight">
                <span>Booking Reference</span>
                <strong>{confirmedBooking.bookingRef}</strong>
              </div>
              <div className="receipt-row">
                <span>Razorpay Payment ID</span>
                <strong className="mono-text">{confirmedBooking.razorpayPaymentId}</strong>
              </div>
              <div className="receipt-row">
                <span>Departure</span>
                <span>{formatDateTime(confirmedBooking.outbound?.departingAt)}</span>
              </div>
              <div className="receipt-row">
                <span>Passengers</span>
                <span>
                  {confirmedBooking.passengers
                    ?.map((p) => `${p.firstName} ${p.lastName}`)
                    .join(", ")}
                </span>
              </div>
              <div className="receipt-row total">
                <span>Total Paid</span>
                <strong>₹{confirmedBooking.totalAmountInr?.toLocaleString("en-IN")}</strong>
              </div>
            </div>
            <p style={{ fontSize: "12px", color: "var(--text-muted)", maxWidth: "480px" }}>
              Fares are pulled live from Google Flights via SerpApi. For an official airline PNR
              boarding pass, complete ticketing on Google Flights / the airline website.
            </p>
            <div className="booking-receipt-actions">
              {confirmedBooking.bookingUrl && (
                <a
                  href={confirmedBooking.bookingUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn btn-outline btn-sm btn-icon"
                >
                  <ExternalLink size={14} />
                  <span>Open Google Flights</span>
                </a>
              )}
              <button
                type="button"
                className="btn btn-outline btn-sm btn-icon"
                onClick={() => window.print()}
              >
                <Printer size={15} />
                <span>Print Receipt</span>
              </button>
              <Link to="/bookings" className="btn btn-primary btn-sm btn-icon" onClick={onClose}>
                <Receipt size={15} />
                <span>View My Bookings</span>
              </Link>
            </div>
          </div>
        ) : (
          <>
            <div className="booking-modal-header">
              <div className="booking-hotel-chip">
                <span>
                  <Plane size={13} style={{ verticalAlign: "middle", marginRight: "4px" }} />
                  Live Google Flights Fare (SerpApi)
                </span>
              </div>
              <h2>
                {offer.outbound.origin} → {offer.outbound.destination}
              </h2>
              <div className="booking-hotel-meta">
                <span>{offer.airlineName}</span>
                <span>{offer.cabinClass}</span>
                <span>Depart: {formatDateTime(offer.outbound.departingAt)}</span>
              </div>
            </div>

            {error && (
              <div className="auth-error-box" style={{ marginBottom: "16px" }}>
                <AlertCircle size={17} className="error-icon" />
                <span>{error}</span>
              </div>
            )}

            <form className="booking-form" onSubmit={handlePayment}>
              {passengers.map((p, idx) => (
                <div key={idx} className="flight-pax-block">
                  <div className="booking-section-divider" style={{ marginTop: 0 }}>
                    Passenger {idx + 1} (Adult) — Match Govt ID
                  </div>
                  <div className="booking-grid-2">
                    <div className="form-group">
                      <label>Title &amp; Gender</label>
                      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "8px" }}>
                        <select
                          className="booking-input"
                          value={p.title}
                          onChange={(e) => updatePassenger(idx, "title", e.target.value)}
                          style={{ background: "rgba(10, 14, 28, 0.9)" }}
                        >
                          <option value="mr">Mr</option>
                          <option value="ms">Ms</option>
                          <option value="mrs">Mrs</option>
                          <option value="miss">Miss</option>
                          <option value="dr">Dr</option>
                        </select>
                        <select
                          className="booking-input"
                          value={p.gender}
                          onChange={(e) => updatePassenger(idx, "gender", e.target.value)}
                          style={{ background: "rgba(10, 14, 28, 0.9)" }}
                        >
                          <option value="m">Male</option>
                          <option value="f">Female</option>
                        </select>
                      </div>
                    </div>
                    <div className="form-group">
                      <label>Date of Birth</label>
                      <input
                        type="date"
                        className="booking-input"
                        value={p.bornOn}
                        onChange={(e) => updatePassenger(idx, "bornOn", e.target.value)}
                        required
                      />
                    </div>
                  </div>
                  <div className="booking-grid-2">
                    <div className="form-group">
                      <label>First Name</label>
                      <input
                        type="text"
                        className="booking-input"
                        value={p.firstName}
                        onChange={(e) => updatePassenger(idx, "firstName", e.target.value)}
                        required
                      />
                    </div>
                    <div className="form-group">
                      <label>Last Name</label>
                      <input
                        type="text"
                        className="booking-input"
                        value={p.lastName}
                        onChange={(e) => updatePassenger(idx, "lastName", e.target.value)}
                        required
                      />
                    </div>
                  </div>
                  <div className="booking-grid-2">
                    <div className="form-group">
                      <label>Email</label>
                      <input
                        type="email"
                        className="booking-input"
                        value={p.email}
                        onChange={(e) => updatePassenger(idx, "email", e.target.value)}
                        required
                      />
                    </div>
                    <div className="form-group">
                      <label>Mobile Number</label>
                      <input
                        type="tel"
                        className="booking-input"
                        placeholder="9876543210"
                        value={p.phone}
                        onChange={(e) => updatePassenger(idx, "phone", e.target.value)}
                        required
                      />
                    </div>
                  </div>
                </div>
              ))}

              <div className="booking-price-summary">
                <div className="receipt-row">
                  <span>
                    Live Airfare ({passengerCount} adult{passengerCount > 1 ? "s" : ""})
                  </span>
                  <span>₹{offer.totalAmountInr.toLocaleString("en-IN")}</span>
                </div>
                <div className="receipt-row total">
                  <span>Total Payable</span>
                  <strong>₹{offer.totalAmountInr.toLocaleString("en-IN")}</strong>
                </div>
              </div>

              <button
                type="submit"
                className="btn btn-primary btn-block booking-pay-btn"
                disabled={submitting}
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
                      Pay ₹{offer.totalAmountInr.toLocaleString("en-IN")} with Razorpay
                    </span>
                  </>
                )}
              </button>

              <p className="booking-security-note">
                <ShieldCheck size={14} />
                <span>
                  Verified via Razorpay HMAC-SHA256 • Official airline PNR issued via airline / Google Flights
                </span>
              </p>
            </form>
          </>
        )}
      </div>
    </div>
  );
};

export default FlightBookingModal;
