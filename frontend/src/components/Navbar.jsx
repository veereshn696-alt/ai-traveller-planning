import { useState, useEffect } from "react";
import { Link, useNavigate, useLocation } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { 
  LogOut, 
  LayoutDashboard, 
  PlusCircle, 
  LogIn, 
  UserPlus, 
  Briefcase, 
  MessageSquare, 
  User, 
  ShieldAlert,
  WifiOff,
  Download,
  Receipt
} from "lucide-react";

const Navbar = () => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [isOffline, setIsOffline] = useState(!navigator.onLine);
  const [installPrompt, setInstallPrompt] = useState(null);

  useEffect(() => {
    const goOnline = () => setIsOffline(false);
    const goOffline = () => setIsOffline(true);
    const onBeforeInstall = (e) => {
      e.preventDefault();
      setInstallPrompt(e);
    };
    const onAppInstalled = () => setInstallPrompt(null);

    window.addEventListener("online", goOnline);
    window.addEventListener("offline", goOffline);
    window.addEventListener("beforeinstallprompt", onBeforeInstall);
    window.addEventListener("appinstalled", onAppInstalled);
    return () => {
      window.removeEventListener("online", goOnline);
      window.removeEventListener("offline", goOffline);
      window.removeEventListener("beforeinstallprompt", onBeforeInstall);
      window.removeEventListener("appinstalled", onAppInstalled);
    };
  }, []);

  const handleInstallApp = async () => {
    if (!installPrompt) return;
    installPrompt.prompt();
    const choice = await installPrompt.userChoice;
    if (choice?.outcome === "accepted") {
      setInstallPrompt(null);
    }
  };

  const handleLogout = () => {
    logout();
    navigate("/");
  };

  const isActive = (path) => location.pathname === path;

  return (
    <nav className="navbar">
      <div className="navbar-container">
        <Link to="/" className="navbar-logo">
          <img src="/karnataka_tourism_logo.png" alt="Pravasi Logo" className="logo-img" />
          <span>Pravasi <span style={{ color: "var(--primary)", fontWeight: "800" }}>AI</span></span>
        </Link>

        {isOffline && (
          <span
            className="badge"
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: "6px",
              background: "rgba(245, 158, 11, 0.14)",
              border: "1px solid rgba(245, 158, 11, 0.35)",
              color: "#fcd34d",
              fontSize: "11px",
              padding: "4px 10px",
              borderRadius: "999px"
            }}
            title="Offline PWA Mode — saved itineraries remain available"
          >
            <WifiOff size={12} />
            <span>Offline Mode</span>
          </span>
        )}

        <div className="navbar-links">
          {installPrompt && (
            <button
              type="button"
              onClick={handleInstallApp}
              className="btn btn-outline btn-sm btn-icon"
              style={{
                borderColor: "rgba(14, 165, 233, 0.45)",
                color: "#38bdf8",
                padding: "6px 12px",
                fontSize: "12px"
              }}
              title="Install Pravasi AI as a Desktop / Mobile App"
            >
              <Download size={14} />
              <span>Install App</span>
            </button>
          )}
          {user ? (
            <>
              <Link
                to="/dashboard"
                className={`nav-link ${isActive("/dashboard") ? "active" : ""}`}
              >
                <LayoutDashboard size={18} />
                <span>Dashboard</span>
              </Link>
              
              <Link
                to="/saved-trips"
                className={`nav-link ${isActive("/saved-trips") ? "active" : ""}`}
              >
                <Briefcase size={18} />
                <span>My Trips</span>
              </Link>

              <Link
                to="/bookings"
                className={`nav-link ${isActive("/bookings") ? "active" : ""}`}
              >
                <Receipt size={18} />
                <span>Bookings</span>
              </Link>
              
              <Link
                to="/create-trip"
                className={`nav-link ${isActive("/create-trip") ? "active" : ""}`}
              >
                <PlusCircle size={18} />
                <span>Plan Trip</span>
              </Link>
              
              <Link
                to="/chat"
                className={`nav-link ${isActive("/chat") ? "active" : ""}`}
              >
                <MessageSquare size={18} />
                <span>Chat</span>
              </Link>
              
              <Link
                to="/profile"
                className={`nav-link ${isActive("/profile") ? "active" : ""}`}
              >
                <User size={18} />
                <span>Profile</span>
              </Link>

              {user.role === "admin" && (
                <Link
                  to="/admin"
                  className={`nav-link admin-nav-link ${isActive("/admin") ? "active" : ""}`}
                  style={{ color: "var(--accent)" }}
                >
                  <ShieldAlert size={18} />
                  <span>Admin</span>
                </Link>
              )}

              <div className="user-profile-menu">
                <span className="welcome-text">Hi, {user.name}</span>
                <button onClick={handleLogout} className="btn btn-outline btn-sm btn-icon">
                  <LogOut size={16} />
                  <span>Logout</span>
                </button>
              </div>
            </>
          ) : (
            <>
              <Link
                to="/login"
                className={`nav-link ${isActive("/login") ? "active" : ""}`}
              >
                <LogIn size={18} />
                <span>Login</span>
              </Link>
              <Link to="/register" className="btn btn-primary btn-sm btn-icon">
                <UserPlus size={16} />
                <span>Sign Up</span>
              </Link>
            </>
          )}
        </div>
      </div>
    </nav>
  );
};

export default Navbar;
