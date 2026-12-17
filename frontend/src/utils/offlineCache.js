const TRIPS_CACHE_KEY = "pravasi_offline_trips_v1";
const TRIP_DETAIL_PREFIX = "pravasi_offline_trip_";

export const saveTripsOffline = (trips) => {
  try {
    if (Array.isArray(trips)) {
      localStorage.setItem(TRIPS_CACHE_KEY, JSON.stringify(trips));
      trips.forEach((t) => {
        if (t && t._id) {
          localStorage.setItem(`${TRIP_DETAIL_PREFIX}${t._id}`, JSON.stringify(t));
        }
      });
    }
  } catch (err) {
    console.warn("Could not cache trips offline:", err);
  }
};

export const getOfflineTrips = () => {
  try {
    const raw = localStorage.getItem(TRIPS_CACHE_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
};

export const saveTripDetailOffline = (trip) => {
  try {
    if (trip && trip._id) {
      localStorage.setItem(`${TRIP_DETAIL_PREFIX}${trip._id}`, JSON.stringify(trip));
      const existing = getOfflineTrips();
      const idx = existing.findIndex((t) => String(t._id) === String(trip._id));
      if (idx !== -1) {
        existing[idx] = trip;
      } else {
        existing.unshift(trip);
      }
      localStorage.setItem(TRIPS_CACHE_KEY, JSON.stringify(existing.slice(0, 30)));
    }
  } catch (err) {
    console.warn("Could not cache trip detail offline:", err);
  }
};

export const getOfflineTripById = (id) => {
  try {
    const raw = localStorage.getItem(`${TRIP_DETAIL_PREFIX}${id}`);
    if (raw) return JSON.parse(raw);
    const list = getOfflineTrips();
    return list.find((t) => String(t._id) === String(id)) || null;
  } catch {
    return null;
  }
};
