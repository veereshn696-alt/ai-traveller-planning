import { useState, useEffect, useMemo } from "react";
import API from "../utils/api";
import {
  Plane,
  Search,
  Calendar,
  Users,
  AlertCircle,
  Loader,
  CreditCard,
  ArrowRight,
  Clock,
  ExternalLink,
  Sparkles,
} from "lucide-react";

const formatDateInput = (date) => {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
};

const formatTime = (iso) => {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso.slice(11, 16) || iso;
  return d.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", hour12: false });
};

const formatShortDate = (iso) => {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleDateString("en-IN", { day: "numeric", month: "short" });
};

const LiveFlightSearch = ({ trip, onSelectFlight }) => {
  const defaultDepart = useMemo(() => {
    const d = new Date();
    d.setDate(d.getDate() + 7);
    return formatDateInput(d);
  }, []);

  const [origin, setOrigin] = useState(trip?.startLocation || "Bengaluru");
  const [destination, setDestination] = useState(trip?.destination || "Goa");
  const [departureDate, setDepartureDate] = useState(defaultDepart);
  const [returnDate, setReturnDate] = useState("");
  const [adults, setAdults] = useState(1);
  const [cabinClass, setCabinClass] = useState("economy");

  const [config, setConfig] = useState({ loading: true, configured: false });
  const [searching, setSearching] = useState(false);
  const [hasSearched, setHasSearched] = useState(false);
  const [error, setError] = useState("");
  const [offers, setOffers] = useState([]);
  const [routeLabel, setRouteLabel] = useState("");
  const [googleFlightsUrl, setGoogleFlightsUrl] = useState("");
  const [priceInsights, setPriceInsights] = useState(null);

  useEffect(() => {
    let active = true;
    API.get("/flights/config")
      .then((res) => {
        if (active) {
          setConfig({
            loading: false,
            configured: Boolean(res.data?.serpApiConfigured),
          });
        }
      })
      .catch(() => {
        if (active) {
          setConfig({ loading: false, configured: false });
        }
      });
    return () => {
      active = false;
    };
  }, []);

  const handleSearch = async (e) => {
    e.preventDefault();
    setError("");

    if (!config.configured) {
      setError(
        "Add SERPAPI_API_KEY (free key from serpapi.com — works in India) to backend/.env and restart the server."
      );
      return;
    }

    if (!origin.trim() || !destination.trim()) {
      setError("Enter both origin and destination cities or IATA airport codes (e.g., BLR, GOI).");
      return;
    }

    setSearching(true);
    setHasSearched(true);
    try {
      const res = await API.post("/flights/search", {
        origin: origin.trim(),
        destination: destination.trim(),
        departureDate,
        returnDate: returnDate || null,
        adults,
        cabinClass,
      });
      setOffers(Array.isArray(res.data?.offers) ? res.data.offers : []);
      setRouteLabel(`${res.data?.originCode || origin} → ${res.data?.destinationCode || destination}`);
      setGoogleFlightsUrl(res.data?.googleFlightsUrl || "");
      setPriceInsights(res.data?.priceInsights || null);
    } catch (err) {
      setOffers([]);
      setError(err.response?.data?.message || "Could not search live flights right now.");
    } finally {
      setSearching(false);
    }
  };

  return (
    <div className="live-hotels-panel no-print" style={{ marginBottom: "24px" }}>
      <div className="live-hotels-header">
        <div className="live-hotels-title-row">
          <Plane size={18} style={{ color: "var(--primary)" }} />
          <h3>Live Google Flights &amp; Booking</h3>
          {config.configured && (
            <span className="live-status-pill">● Live INR Fares</span>
          )}
        </div>
        <p className="live-hotels-subtitle">
          Powered by SerpApi (Google Flights) — real Indian &amp; global airline fares (IndiGo, Air
          India, Akasa, etc.) in INR. Pay via Razorpay for an in-app receipt or open Google Flights
          to complete official airline ticketing.
        </p>
      </div>

      {!config.loading && !config.configured && (
        <div className="booking-setup-warning">
          <AlertCircle size={17} style={{ flexShrink: 0, marginTop: "2px" }} />
          <div>
            <strong>SerpApi key required for live Google Flights (works in India!)</strong>
            <p>
              Sign up free at{" "}
              <a
                href="https://serpapi.com/"
                target="_blank"
                rel="noopener noreferrer"
                style={{ color: "#fde68a", textDecoration: "underline" }}
              >
                serpapi.com
              </a>{" "}
              (100+ free live searches/month, no company needed), copy your API key, add{" "}
              <code>SERPAPI_API_KEY=your_key_here</code> to <code>backend/.env</code>, and restart
              the backend server.
            </p>
          </div>
        </div>
      )}

      <form className="flight-search-form" onSubmit={handleSearch}>
        <div className="live-search-field">
          <label>From (City / IATA)</label>
          <input
            type="text"
            className="booking-input"
            value={origin}
            onChange={(e) => setOrigin(e.target.value)}
            placeholder="BLR or Bengaluru"
            required
          />
        </div>
        <div className="live-search-field">
          <label>To (City / IATA)</label>
          <input
            type="text"
            className="booking-input"
            value={destination}
            onChange={(e) => setDestination(e.target.value)}
            placeholder="GOI or Goa"
            required
          />
        </div>
        <div className="live-search-field">
          <label>
            <Calendar size={12} /> Depart
          </label>
          <input
            type="date"
            className="booking-input"
            min={formatDateInput(new Date())}
            value={departureDate}
            onChange={(e) => setDepartureDate(e.target.value)}
            required
          />
        </div>
        <div className="live-search-field">
          <label>
            <Calendar size={12} /> Return (optional)
          </label>
          <input
            type="date"
            className="booking-input"
            min={departureDate}
            value={returnDate}
            onChange={(e) => setReturnDate(e.target.value)}
          />
        </div>
        <div className="live-search-field small-field">
          <label>
            <Users size={12} /> Adults
          </label>
          <input
            type="number"
            className="booking-input"
            min={1}
            max={9}
            value={adults}
            onChange={(e) => setAdults(Math.max(1, Math.min(9, Number(e.target.value) || 1)))}
          />
        </div>
        <div className="live-search-field">
          <label>Cabin</label>
          <select
            className="booking-input"
            value={cabinClass}
            onChange={(e) => setCabinClass(e.target.value)}
            style={{ background: "rgba(10, 14, 28, 0.9)" }}
          >
            <option value="economy">Economy</option>
            <option value="premium_economy">Premium Eco</option>
            <option value="business">Business</option>
            <option value="first">First</option>
          </select>
        </div>
        <button
          type="submit"
          className="btn btn-primary btn-sm live-search-btn"
          disabled={searching || config.loading}
        >
          {searching ? <Loader size={15} className="animate-spin" /> : <Search size={15} />}
          <span>{searching ? "Searching..." : "Search Flights"}</span>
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
          <Loader size={24} className="animate-spin" style={{ color: "var(--primary)" }} />
          <span>Fetching live Google Flights fares from {origin} to {destination}...</span>
        </div>
      )}

      {!searching && hasSearched && !error && offers.length === 0 && (
        <div className="live-hotels-empty">
          No flights found for <strong>{routeLabel || `${origin} → ${destination}`}</strong>. Try
          nearest major airports like <code>BLR</code>, <code>GOI</code>, <code>IXE</code>,{" "}
          <code>BOM</code>, or <code>DEL</code>.
        </div>
      )}

      {!searching && offers.length > 0 && (
        <div className="live-hotels-results">
          <div
            className="live-results-count"
            style={{ display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: "8px" }}
          >
            <span>
              Found <strong>{offers.length}</strong> live flights for <strong>{routeLabel}</strong>
              {priceInsights?.lowest_price && (
                <> • Lowest: ₹{Number(priceInsights.lowest_price).toLocaleString("en-IN")}</>
              )}
              {priceInsights?.price_level && <> ({priceInsights.price_level} price)</>}
            </span>
            {googleFlightsUrl && (
              <a
                href={googleFlightsUrl}
                target="_blank"
                rel="noopener noreferrer"
                style={{ color: "var(--primary)", fontSize: "12px", display: "inline-flex", alignItems: "center", gap: "4px" }}
              >
                <span>Open on Google Flights</span>
                <ExternalLink size={12} />
              </a>
            )}
          </div>

          <div className="flight-offers-list">
            {offers.map((offer) => (
              <div key={offer.offerId} className="flight-offer-card animate-scale-in">
                <div className="flight-offer-main">
                  <div className="flight-airline-col">
                    {offer.airlineLogo ? (
                      <img src={offer.airlineLogo} alt={offer.airlineName} className="airline-logo" />
                    ) : (
                      <div className="airline-logo-fallback">
                        <Plane size={16} />
                      </div>
                    )}
                    <div>
                      <strong>{offer.airlineName}</strong>
                      <small>
                        {offer.cabinClass}
                        {offer.isBest && (
                          <span style={{ color: "var(--primary)", marginLeft: "6px" }}>
                            <Sparkles size={10} style={{ verticalAlign: "middle" }} /> Best
                          </span>
                        )}
                      </small>
                    </div>
                  </div>

                  <div className="flight-slices-col">
                    <div className="flight-slice-row">
                      <div className="flight-endpoint">
                        <strong>{formatTime(offer.outbound.departingAt)}</strong>
                        <span>{offer.outbound.origin}</span>
                        <small>{formatShortDate(offer.outbound.departingAt)}</small>
                      </div>
                      <div className="flight-mid">
                        <span className="flight-dur">
                          <Clock size={11} /> {offer.outbound.duration}
                        </span>
                        <div className="flight-line">
                          <span></span>
                          <ArrowRight size={12} />
                        </div>
                        <small>
                          {offer.outbound.stops === 0
                            ? "Non-stop"
                            : `${offer.outbound.stops} stop${offer.outbound.stops > 1 ? "s" : ""}`}
                          {offer.outbound.flightNumbers?.length
                            ? ` • ${offer.outbound.flightNumbers.join(", ")}`
                            : ""}
                        </small>
                      </div>
                      <div className="flight-endpoint" style={{ textAlign: "right" }}>
                        <strong>{formatTime(offer.outbound.arrivingAt)}</strong>
                        <span>{offer.outbound.destination}</span>
                        <small>{formatShortDate(offer.outbound.arrivingAt)}</small>
                      </div>
                    </div>
                    {offer.extensions?.length > 0 && (
                      <div className="flight-policy-tags">
                        {offer.extensions.map((ext, i) => (
                          <span key={i} style={{ color: "var(--text-muted)", fontSize: "11px" }}>
                            • {ext}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                </div>

                <div className="flight-offer-price-col">
                  <div>
                    <strong className="flight-price-val">
                      ₹{Number(offer.totalAmountInr).toLocaleString("en-IN")}
                    </strong>
                    <small>
                      {offer.adults} adult{offer.adults > 1 ? "s" : ""}
                    </small>
                  </div>
                  <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                    <button
                      type="button"
                      className="btn btn-primary btn-sm"
                      onClick={() => onSelectFlight(offer)}
                    >
                      <CreditCard size={13} />
                      <span>Pay (Razorpay)</span>
                    </button>
                    {offer.bookingUrl && (
                      <a
                        href={offer.bookingUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="btn btn-outline btn-sm"
                        style={{ justifyContent: "center", fontSize: "11px", padding: "5px 10px" }}
                      >
                        <ExternalLink size={11} />
                        <span>Official Ticket</span>
                      </a>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

export default LiveFlightSearch;
