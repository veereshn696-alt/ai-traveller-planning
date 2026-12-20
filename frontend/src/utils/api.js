import axios from "axios";

const isLocalhostPage =
  typeof window !== "undefined" &&
  (window.location.hostname === "localhost" || window.location.hostname === "127.0.0.1");
const envApiUrl = import.meta.env.VITE_API_URL;
const resolvedBaseUrl =
  !isLocalhostPage &&
  (!envApiUrl || envApiUrl.includes("localhost") || envApiUrl.includes("127.0.0.1"))
    ? "https://ai-traveller-planning.onrender.com/api"
    : envApiUrl || "http://localhost:5000/api";

const API = axios.create({
  baseURL: resolvedBaseUrl,
  headers: {
    "Content-Type": "application/json",
  },
});

// Interceptor to inject the JWT token automatically
API.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem("token");
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

// Interceptor to handle session expiration cleanly
API.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response && error.response.status === 401) {
      console.warn("Session expired or token invalid. Clearing credentials.");
      localStorage.removeItem("token");
      localStorage.removeItem("user");
    }
    return Promise.reject(error);
  }
);

export default API;
