import { useState, useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import API from "../utils/api";
import {
  Receipt,
  Calendar,
  MapPin,
  BedDouble,
  Users,
  CheckCircle2,
  Clock,
  XCircle,
  AlertCircle,
  Printer,
  Loader,
  Compass,
  CreditCard,
  Plane,
} from "lucide-react";

const STATUS_META = {
  confirmed: { label: "Confirmed", icon: CheckCircle2, className: "status-confirmed" },
  pending: { label: "Pending Payment", icon: Clock, className: "status-pending" },
  failed: { label: "Payment Failed", icon: AlertCircle, className: "status-failed" },
  cancelled: { label: "Cancelled", icon: XCircle, className: "status-cancelled" },
  action_required: { label: "Action Required", icon: AlertCircle, className: "status-pending" },
};

const formatDate = (value) => {
  if (!value) return "—";
  return new Date(value).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
};

const formatDateTime = (value) => {
  if (!value) return "—";
  return new Date(value).toLocaleString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
};

const MyBookings = () => {
  const { user } = useAuth();
  const navigate = useNavigate();

  const [activeTab, setActiveTab] = useState("hotels");
  const [bookings, setBookings] = useState([]);
  const [flightBookings, setFlightBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [cancellingId, setCancellingId] = useState(null);

  useEffect(() => {
    if (!user) {
      navigate("/login");
    }
  }, [user, navigate]);

  const fetchAllBookings = async () => {
    try {
      setError("");
      const [hotelRes, flightRes] = await Promise.all([
        API.get("/bookings"),
        API.get("/flights/bookings"),
      ]);
      setBookings(Array.isArray(hotelRes.data) ? hotelRes.data : []);
      setFlightBookings(Array.isArray(flightRes.data) ? flightRes.data : []);
    } catch (err) {
      setError(err.response?.data?.message || "Failed to load your bookings.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (user) {
      fetchAllBookings();
    }
  }, [user]);

  const handleCancelHotel = async (booking) => {
    const promptMsg =
      booking.paymentStatus === "paid"
        ? `Cancel hotel booking ${booking.bookingRef}? The paid amount (₹${booking.totalAmount.toLocaleString("en-IN")}) will be marked as refund pending.`
        : `Cancel hotel booking ${booking.bookingRef}?`;

    if (!window.confirm(promptMsg)) return;

    setCancellingId(booking._id);
    setError("");
    setSuccess("");
    try {
      const res = await API.patch(`/bookings/${booking._id}/cancel`);
      setBookings((prev) =>
        prev.map((item) => (item._id === booking._id ? res.data.booking : item))
      );
      setSuccess(res.data.message || "Booking cancelled.");
    } catch (err) {
      setError(err.response?.data?.message || "Could not cancel hotel booking.");
    } finally {
      setCancellingId(null);
    }
  };

  const handleCancelFlight = async (flight) => {
    const promptMsg =
      flight.paymentStatus === "paid"
        ? `Cancel flight ${flight.bookingRef} (${flight.bookingReference || ""})? Refund will be marked pending.`
        : `Cancel flight ${flight.bookingRef}?`;

    if (!window.confirm(promptMsg)) return;

    setCancellingId(flight._id);
    setError("");
    setSuccess("");
    try {
      const res = await API.patch(`/flights/bookings/${flight._id}/cancel`);
      setFlightBookings((prev) =>
        prev.map((item) => (item._id === flight._id ? res.data.booking : item))
      );
      setSuccess(res.data.message || "Flight booking cancelled.");
    } catch (err) {
      setError(err.response?.data?.message || "Could not cancel flight booking.");
    } finally {
      setCancellingId(null);
    }
  };

  const totalCount = bookings.length + flightBookings.length;
  const confirmedCount =
    bookings.filter((b) => b.status === "confirmed").length +
    flightBookings.filter((f) => f.status === "confirmed").length;
  const totalSpent =
    bookings
      .filter((b) => b.paymentStatus === "paid")
      .reduce((sum, b) => sum + (Number(b.totalAmount) || 0), 0) +
    flightBookings
      .filter((f) => f.paymentStatus === "paid")
      .reduce((sum, f) => sum + (Number(f.totalAmountInr) || 0), 0);

  return (
    <div className="dashboard-container">
      <div className="glow-orb orb-1"></div>
      <div className="glow-orb orb-2"></div>

      <header className="dashboard-header animate-slide-up">
        <div className="header-info">
          <h1>My Bookings</h1>
          <p>Track Razorpay-verified hotel reservations, flight tickets, confirmation codes, and PNRs.</p>
        </div>
        <Link to="/saved-trips" className="btn btn-primary btn-icon no-print">
          <Compass size={18} />
          <span>Browse Trips to Book</span>
        </Link>
      </header>

      {error && (
        <div className="dashboard-error-box animate-scale-in" style={{ marginBottom: "20px" }}>
          <AlertCircle size={18} />
          <span>{error}</span>
        </div>
      )}

      {success && (
        <div
          className="auth-error-box animate-scale-in"
          style={{
            background: "rgba(16, 185, 129, 0.1)",
            border: "1px solid rgba(16, 185, 129, 0.25)",
            color: "#a7f3d0",
            marginBottom: "20px",
          }}
        >
          <CheckCircle2 size={18} style={{ color: "var(--success)" }} />
          <span>{success}</span>
        </div>
      )}

      <section
        className="stats-cards-grid no-print"
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
          gap: "20px",
          marginBottom: "28px",
        }}
      >
        <div className="feature-card" style={{ padding: "22px", display: "flex", gap: "14px", alignItems: "center" }}>
          <div className="feature-icon-wrapper" style={{ margin: 0, width: "46px", height: "46px" }}>
            <Receipt size={20} className="feature-icon" />
          </div>
          <div>
            <span style={{ fontSize: "12px", color: "var(--text-secondary)" }}>Total Bookings</span>
            <h3 style={{ fontSize: "26px", fontWeight: "800" }}>{totalCount}</h3>
          </div>
        </div>

        <div className="feature-card" style={{ padding: "22px", display: "flex", gap: "14px", alignItems: "center" }}>
          <div
            className="feature-icon-wrapper"
            style={{ margin: 0, width: "46px", height: "46px", background: "rgba(16, 185, 129, 0.12)" }}
          >
            <CheckCircle2 size={20} style={{ color: "var(--success)" }} />
          </div>
          <div>
            <span style={{ fontSize: "12px", color: "var(--text-secondary)" }}>Confirmed</span>
            <h3 style={{ fontSize: "26px", fontWeight: "800" }}>{confirmedCount}</h3>
          </div>
        </div>

        <div className="feature-card" style={{ padding: "22px", display: "flex", gap: "14px", alignItems: "center" }}>
          <div
            className="feature-icon-wrapper"
            style={{ margin: 0, width: "46px", height: "46px", background: "rgba(224, 169, 39, 0.12)" }}
          >
            <CreditCard size={20} style={{ color: "var(--primary)" }} />
          </div>
          <div>
            <span style={{ fontSize: "12px", color: "var(--text-secondary)" }}>Total Paid</span>
            <h3 style={{ fontSize: "26px", fontWeight: "800" }}>
              ₹{totalSpent.toLocaleString("en-IN")}
            </h3>
          </div>
        </div>
      </section>

      <div className="tabs-container no-print" style={{ marginBottom: "22px" }}>
        <button
          className={`tab-link ${activeTab === "hotels" ? "active" : ""}`}
          onClick={() => setActiveTab("hotels")}
        >
          🏨 Hotels ({bookings.length})
        </button>
        <button
          className={`tab-link ${activeTab === "flights" ? "active" : ""}`}
          onClick={() => setActiveTab("flights")}
        >
          ✈️ Flights ({flightBookings.length})
        </button>
      </div>

      {loading ? (
        <div className="trip-details-loading-container" style={{ minHeight: "260px" }}>
          <Loader className="spinner-icon animate-spin" size={44} />
          <p>Loading your reservations...</p>
        </div>
      ) : activeTab === "hotels" ? (
        bookings.length === 0 ? (
          <div className="empty-state animate-scale-in">
            <div className="empty-state-icon">
              <BedDouble size={54} />
            </div>
            <h3>No Hotel Bookings Yet</h3>
            <p>
              Open any trip itinerary, go to the <strong>Stays &amp; Hotels</strong> tab, and book a
              room with LiteAPI + Razorpay.
            </p>
            <Link to="/saved-trips" className="btn btn-primary btn-icon">
              <Compass size={18} />
              <span>Open My Trips</span>
            </Link>
          </div>
        ) : (
          <div className="bookings-list-grid">
            {bookings.map((booking) => {
              const meta = STATUS_META[booking.status] || STATUS_META.pending;
              const StatusIcon = meta.icon;
              return (
                <div key={booking._id} className="booking-history-card animate-scale-in">
                  <div className="booking-history-top">
                    <div>
                      <div className="booking-ref-line">
                        <span className="booking-ref-pill">{booking.bookingRef}</span>
                        <span className={`booking-status-pill ${meta.className}`}>
                          <StatusIcon size={13} />
                          <span>{meta.label}</span>
                        </span>
                        {booking.bookingSource === "liteapi" && (
                          <span className="live-status-pill">LIVE HOTEL</span>
                        )}
                        {booking.paymentStatus === "refund_pending" && (
                          <span className="booking-status-pill status-pending">Refund Pending</span>
                        )}
                      </div>
                      <h3>{booking.hotelName}</h3>
                      <p className="booking-dest-line">
                        <MapPin size={13} /> {booking.destination}
                      </p>
                    </div>
                    <div className="booking-amount-box">
                      <span className="amount-label">
                        {booking.paymentStatus === "paid" ? "Paid Amount" : "Order Amount"}
                      </span>
                      <strong>₹{Number(booking.totalAmount || 0).toLocaleString("en-IN")}</strong>
                      {booking.gstRate > 0 && (
                        <small>incl. {Math.round(booking.gstRate * 100)}% GST</small>
                      )}
                    </div>
                  </div>

                  <div className="booking-history-meta">
                    <span>
                      <Calendar size={14} /> {formatDate(booking.checkInDate)} →{" "}
                      {formatDate(booking.checkOutDate)} ({booking.nights}N)
                    </span>
                    <span>
                      <BedDouble size={14} /> {booking.roomType} × {booking.rooms}
                    </span>
                    <span>
                      <Users size={14} /> {booking.guests} guest{booking.guests > 1 ? "s" : ""} •{" "}
                      {booking.guestDetails?.fullName}
                    </span>
                  </div>

                  <div className="booking-payment-ids">
                    {booking.hotelConfirmationCode && (
                      <span>
                        Confirmation Code: <code>{booking.hotelConfirmationCode}</code>
                      </span>
                    )}
                    {booking.liteApiBookingId && (
                      <span>
                        Supplier Booking ID: <code>{booking.liteApiBookingId}</code>
                      </span>
                    )}
                    <span>
                      Order ID: <code>{booking.razorpayOrderId}</code>
                    </span>
                    {booking.razorpayPaymentId && (
                      <span>
                        Payment ID: <code>{booking.razorpayPaymentId}</code>
                      </span>
                    )}
                    {booking.supplierError && booking.status === "action_required" && (
                      <span className="booking-fail-note">{booking.supplierError}</span>
                    )}
                    {booking.failureReason && booking.status === "failed" && (
                      <span className="booking-fail-note">{booking.failureReason}</span>
                    )}
                    {booking.status === "cancelled" && booking.cancellationFee > 0 && (
                      <span className="booking-fail-note">
                        Cancellation fee: ₹{Number(booking.cancellationFee).toLocaleString("en-IN")}
                      </span>
                    )}
                  </div>

                  <div className="booking-history-footer no-print">
                    <div style={{ display: "flex", gap: "10px", flexWrap: "wrap" }}>
                      {booking.tripId && (
                        <Link
                          to={`/trip/${booking.tripId}`}
                          className="btn btn-outline btn-sm btn-icon"
                        >
                          <Compass size={14} />
                          <span>View Trip</span>
                        </Link>
                      )}
                      {booking.status === "confirmed" && (
                        <button
                          type="button"
                          className="btn btn-outline btn-sm btn-icon"
                          onClick={() => window.print()}
                        >
                          <Printer size={14} />
                          <span>Print</span>
                        </button>
                      )}
                    </div>

                    {(booking.status === "confirmed" || booking.status === "pending") && (
                      <button
                        type="button"
                        className="btn btn-delete btn-sm"
                        disabled={cancellingId === booking._id}
                        onClick={() => handleCancelHotel(booking)}
                      >
                        {cancellingId === booking._id ? "Cancelling..." : "Cancel Booking"}
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )
      ) : flightBookings.length === 0 ? (
        <div className="empty-state animate-scale-in">
          <div className="empty-state-icon">
            <Plane size={54} />
          </div>
          <h3>No Flight Bookings Yet</h3>
          <p>
            Open any trip itinerary, go to the <strong>Transport Guide</strong> tab, and search
            live Google Flights fares with SerpApi + Razorpay.
          </p>
          <Link to="/saved-trips" className="btn btn-primary btn-icon">
            <Compass size={18} />
            <span>Open My Trips</span>
          </Link>
        </div>
      ) : (
        <div className="bookings-list-grid">
          {flightBookings.map((flight) => {
            const meta = STATUS_META[flight.status] || STATUS_META.pending;
            const StatusIcon = meta.icon;
            return (
              <div key={flight._id} className="booking-history-card animate-scale-in">
                <div className="booking-history-top">
                  <div>
                    <div className="booking-ref-line">
                      <span className="booking-ref-pill">{flight.bookingRef}</span>
                      <span className={`booking-status-pill ${meta.className}`}>
                        <StatusIcon size={13} />
                        <span>{meta.label}</span>
                      </span>
                      <span className="live-status-pill">LIVE FARES</span>
                      {flight.paymentStatus === "refund_pending" && (
                        <span className="booking-status-pill status-pending">Refund Pending</span>
                      )}
                    </div>
                    <h3>
                      {flight.outbound?.origin} → {flight.outbound?.destination}
                      {flight.inbound ? " (Round Trip)" : ""}
                    </h3>
                    <p className="booking-dest-line">
                      <Plane size={13} /> {flight.airlineName} • {flight.cabinClass}
                    </p>
                  </div>
                  <div className="booking-amount-box">
                    <span className="amount-label">
                      {flight.paymentStatus === "paid" ? "Paid Amount" : "Order Amount"}
                    </span>
                    <strong>₹{Number(flight.totalAmountInr || 0).toLocaleString("en-IN")}</strong>
                    {flight.supplierCurrency && flight.supplierCurrency !== "INR" && (
                      <small>
                        ({flight.supplierCurrency} {flight.supplierAmount})
                      </small>
                    )}
                  </div>
                </div>

                <div className="booking-history-meta">
                  <span>
                    <Calendar size={14} /> Depart: {formatDateTime(flight.outbound?.departingAt)}
                  </span>
                  {flight.inbound && (
                    <span>
                      <Calendar size={14} /> Return: {formatDateTime(flight.inbound?.departingAt)}
                    </span>
                  )}
                  <span>
                    <Users size={14} />{" "}
                    {flight.passengers?.map((p) => `${p.firstName} ${p.lastName}`).join(", ")}
                  </span>
                </div>

                <div className="booking-payment-ids">
                  {flight.bookingReference && (
                    <span>
                      Airline PNR: <code>{flight.bookingReference}</code>
                    </span>
                  )}
                  {flight.duffelOrderId && (
                    <span>
                      Duffel Order ID: <code>{flight.duffelOrderId}</code>
                    </span>
                  )}
                  <span>
                    Payment ID: <code>{flight.razorpayPaymentId || "—"}</code>
                  </span>
                  {flight.supplierError && flight.status === "action_required" && (
                    <span className="booking-fail-note">{flight.supplierError}</span>
                  )}
                  {flight.failureReason && flight.status === "failed" && (
                    <span className="booking-fail-note">{flight.failureReason}</span>
                  )}
                </div>

                <div className="booking-history-footer no-print">
                  <div style={{ display: "flex", gap: "10px", flexWrap: "wrap" }}>
                    {flight.tripId && (
                      <Link
                        to={`/trip/${flight.tripId}`}
                        className="btn btn-outline btn-sm btn-icon"
                      >
                        <Compass size={14} />
                        <span>View Trip</span>
                      </Link>
                    )}
                    {flight.bookingUrl && (
                      <a
                        href={flight.bookingUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="btn btn-outline btn-sm btn-icon"
                      >
                        <Plane size={14} />
                        <span>Official Ticket Link</span>
                      </a>
                    )}
                    {flight.status === "confirmed" && (
                      <button
                        type="button"
                        className="btn btn-outline btn-sm btn-icon"
                        onClick={() => window.print()}
                      >
                        <Printer size={14} />
                        <span>Print E-Ticket</span>
                      </button>
                    )}
                  </div>

                  {(flight.status === "confirmed" || flight.status === "pending") && (
                    <button
                      type="button"
                      className="btn btn-delete btn-sm"
                      disabled={cancellingId === flight._id}
                      onClick={() => handleCancelFlight(flight)}
                    >
                      {cancellingId === flight._id ? "Cancelling..." : "Cancel Flight"}
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default MyBookings;
