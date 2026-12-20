import { useState, useEffect, useMemo } from "react";
import API from "../utils/api";
import {
  Search,
  Calendar,
  BedDouble,
  Users,
  MapPin,
  Star,
  AlertCircle,
  Loader,
  CheckCircle2,
  ShieldCheck,
  CreditCard,
  Globe,
} from "lucide-react";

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

const LiveHotelSearch = ({ trip, onSelectLiveOffer }) => {
  const tomorrow = useMemo(() => {
    const d = new Date();
    d.setDate(d.getDate() + 1);
    return formatDateInput(d);
  }, []);

  const defaultCheckOut = useMemo(() => {
    const stayNights = Math.max(1, Math.min(Number(trip?.days) || 2, 14));
    return addDays(tomorrow, stayNights);
  }, [tomorrow, trip?.days]);

  const [city, setCity] = useState(trip?.destination || "");
  const [checkInDate, setCheckInDate] = useState(tomorrow);
  const [checkOutDate, setCheckOutDate] = useState(defaultCheckOut);
  const [rooms, setRooms] = useState(1);
  const [guests, setGuests] = useState(2);

  const [config, setConfig] = useState({ loading: true, configured: false, mode: "unconfigured" });
  const [searching, setSearching] = useState(false);
  const [hasSearched, setHasSearched] = useState(false);
  const [error, setError] = useState("");
  const [hotels, setHotels] = useState([]);
  const [resolvedCity, setResolvedCity] = useState("");

  useEffect(() => {
    let active = true;
    API.get("/bookings/config")
      .then((res) => {
        if (active) {
          setConfig({
            loading: false,
            configured: Boolean(res.data?.liteApiConfigured),
            mode: res.data?.liteApiMode || "unconfigured",
          });
        }
      })
      .catch(() => {
        if (active) {
          setConfig({ loading: false, configured: false, mode: "unconfigured" });
        }
      });
    return () => {
      active = false;
    };
  }, []);

  const handleCheckInChange = (val) => {
    setCheckInDate(val);
    if (val && checkOutDate <= val) {
      setCheckOutDate(addDays(val, 1));
    }
  };

  const handleSearch = async (e) => {
    e.preventDefault();
    setError("");

    if (!config.configured) {
      setError(
        "Add LITEAPI_API_KEY (free sandbox key from dashboard.liteapi.travel) to backend/.env and restart the server."
      );
      return;
    }

    if (!city.trim()) {
      setError("Enter a destination city to search live hotels.");
      return;
    }

    if (checkOutDate <= checkInDate) {
      setError("Check-out date must be after check-in date.");
      return;
    }

    setSearching(true);
    setHasSearched(true);
    try {
      const res = await API.post("/bookings/search-hotels", {
        destination: city.trim(),
        checkInDate,
        checkOutDate,
        rooms,
        guests,
      });
      setHotels(Array.isArray(res.data?.hotels) ? res.data.hotels : []);
      setResolvedCity(res.data?.cityName || city.trim());
    } catch (err) {
      setHotels([]);
      setError(err.response?.data?.message || "Could not fetch live hotel rates. Try again.");
    } finally {
      setSearching(false);
    }
  };

  return (
    <div className="live-hotels-panel no-print">
      <div className="live-hotels-header">
        <div>
          <div className="live-hotels-title-row">
            <Globe size={17} style={{ color: "var(--primary)" }} />
            <h3>Live Real-Time Hotels &amp; Room Availability</h3>
            {config.mode === "sandbox" && (
              <span className="booking-mode-pill">LiteAPI Sandbox</span>
            )}
            {config.mode === "live" && (
              <span className="live-status-pill">● Live Inventory</span>
            )}
          </div>
          <p className="live-hotels-subtitle">
            Powered by LiteAPI v3.0 — fetches live rates, locks availability with Prebook, accepts
            Razorpay payment, and issues a real hotel confirmation code.
          </p>
        </div>
      </div>

      {!config.loading && !config.configured && (
        <div className="booking-setup-warning">
          <AlertCircle size={17} style={{ flexShrink: 0, marginTop: "2px" }} />
          <div>
            <strong>LiteAPI key required for live hotel inventory</strong>
            <p>
              Sign up free at{" "}
              <a
                href="https://dashboard.liteapi.travel/"
                target="_blank"
                rel="noopener noreferrer"
                style={{ color: "#fde68a", textDecoration: "underline" }}
              >
                dashboard.liteapi.travel
              </a>{" "}
              to get an instant sandbox key (<code>sand_...</code>), paste{" "}
              <code>LITEAPI_API_KEY=sand_...</code> into <code>backend/.env</code>, and restart the
              backend server.
            </p>
          </div>
        </div>
      )}

      <form className="live-search-form" onSubmit={handleSearch}>
        <div className="live-search-field city-field">
          <label>
            <MapPin size={12} /> City
          </label>
          <input
            type="text"
            className="booking-input"
            value={city}
            onChange={(e) => setCity(e.target.value)}
            placeholder="e.g., Goa, Mysuru, Bengaluru"
            required
          />
        </div>
        <div className="live-search-field">
          <label>
            <Calendar size={12} /> Check-in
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
        <div className="live-search-field">
          <label>
            <Calendar size={12} /> Check-out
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
        <div className="live-search-field small-field">
          <label>
            <BedDouble size={12} /> Rooms
          </label>
          <input
            type="number"
            className="booking-input"
            min={1}
            max={8}
            value={rooms}
            onChange={(e) => setRooms(Math.max(1, Math.min(8, Number(e.target.value) || 1)))}
          />
        </div>
        <div className="live-search-field small-field">
          <label>
            <Users size={12} /> Guests
          </label>
          <input
            type="number"
            className="booking-input"
            min={1}
            max={24}
            value={guests}
            onChange={(e) => setGuests(Math.max(1, Math.min(24, Number(e.target.value) || 1)))}
          />
        </div>
        <button
          type="submit"
          className="btn btn-primary btn-sm live-search-btn"
          disabled={searching || config.loading}
        >
          {searching ? <Loader size={15} className="animate-spin" /> : <Search size={15} />}
          <span>{searching ? "Searching..." : "Search Live Rooms"}</span>
        </button>
      </form>

      {error && (
        <div className="auth-error-box" style={{ marginTop: "14px" }}>
          <AlertCircle size={16} className="error-icon" />
          <span>{error}</span>
        </div>
      )}

      {searching && (
        <div className="live-hotels-loading">
          <Loader size={26} className="animate-spin" style={{ color: "var(--primary)" }} />
          <span>Checking live room availability in {city}...</span>
        </div>
      )}

      {!searching && hasSearched && !error && hotels.length === 0 && (
        <div className="live-hotels-empty">
          No available rooms found for <strong>{resolvedCity || city}</strong> on those dates. Try
          different dates or a major nearby city (e.g., Bengaluru, Goa, Mumbai, Paris).
        </div>
      )}

      {!searching && hotels.length > 0 && (
        <div className="live-hotels-results">
          <div className="live-results-count">
            Showing <strong>{hotels.length}</strong> live properties in{" "}
            <strong>{resolvedCity}</strong> ({checkInDate} → {checkOutDate})
          </div>
          <div className="live-hotels-grid">
            {hotels.map((hotel) => (
              <div key={hotel.hotelId} className="live-hotel-card animate-scale-in">
                <div className="live-hotel-media">
                  {hotel.photo ? (
                    <img
                      src={hotel.photo}
                      alt={hotel.name}
                      onError={(e) => {
                        e.currentTarget.style.display = "none";
                      }}
                    />
                  ) : (
                    <div className="live-hotel-placeholder">🏨</div>
                  )}
                  <span className="hotel-rating-tag">
                    <Star size={11} style={{ marginRight: "3px" }} /> {hotel.rating}
                  </span>
                </div>

                <div className="live-hotel-content">
                  <h4>{hotel.name}</h4>
                  <p className="live-hotel-address">
                    <MapPin size={12} /> {hotel.address}
                  </p>
                  <p className="live-hotel-desc">{hotel.description}</p>

                  <div className="live-offers-list">
                    {hotel.offers.map((offer) => (
                      <div key={offer.offerId} className="live-offer-row">
                        <div className="live-offer-info">
                          <strong>{offer.roomName}</strong>
                          <div className="live-offer-tags">
                            <span>{offer.boardName}</span>
                            <span className={offer.refundable ? "offer-rfn" : "offer-nfn"}>
                              {offer.refundable ? (
                                <>
                                  <CheckCircle2 size={10} /> {offer.cancellationPolicy}
                                </>
                              ) : (
                                "Non-refundable"
                              )}
                            </span>
                          </div>
                        </div>
                        <div className="live-offer-cta">
                          <div className="live-offer-price">
                            <strong>₹{Number(offer.totalAmount).toLocaleString("en-IN")}</strong>
                            <small>total stay</small>
                          </div>
                          <button
                            type="button"
                            className="btn btn-primary btn-sm"
                            onClick={() =>
                              onSelectLiveOffer({
                                hotel,
                                offer,
                                checkInDate,
                                checkOutDate,
                                rooms,
                                guests,
                              })
                            }
                          >
                            <CreditCard size={13} />
                            <span>Prebook &amp; Pay</span>
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            ))}
          </div>
          <div className="live-hotels-footnote">
            <ShieldCheck size={13} />
            <span>
              Final total is verified again during LiteAPI Prebook right before Razorpay checkout.
            </span>
          </div>
        </div>
      )}
    </div>
  );
};

export default LiveHotelSearch;
