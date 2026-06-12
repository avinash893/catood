import React, { useState, useEffect, useRef } from "react";
import { Link, useLocation } from "react-router-dom";
import "./Header.css";
import axios from "axios";
import {
  auth,
  signInWithGoogle,
  signOutFromGoogle,
  onAuthStateChanged,
} from "../firebase";

const API_BASE = import.meta.env.VITE_SERVER_URL || window.location.origin;

const ADMIN_UIDS = (import.meta.env.VITE_ADMIN_UIDS || "")
  .split(",")
  .map((s) => s.trim())
  .filter(Boolean);

const NAV_LINKS = [
  { label: "Video Chat", path: "/" },
  { label: "Memes", path: "/memes" },
  { label: "GIFs", path: "/gifs" },
  { label: "Shop 🛍️", path: "/merchandise" },
];

function Header({ setTheme }) {
  const [showSettings, setShowSettings] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [user, setUser] = useState(null);
  const [currentTheme, setCurrentTheme] = useState({
    light: "#ebdcd0",
    dark: "#8c6239",
    mode: "light",
    font: "fredoka",
  });

  const settingsRef = useRef(null);
  const location = useLocation();

  const colors = [
    { name: "Classic", light: "#ebdcd0", dark: "#8c6239", id: "classic" },
    { name: "Ocean", light: "#9ecbff", dark: "#6f9bff", id: "light-blue" },
    { name: "Lavender", light: "#d29eff", dark: "#a26fff", id: "purple" },
    { name: "Mint", light: "#9effb2", dark: "#6fff89", id: "apple-green" },
    { name: "Sunset", light: "#ffb39e", dark: "#ff8c6f", id: "sunset" },
  ];

  // Close settings panel when clicking outside
  useEffect(() => {
    const handleClickOutside = (e) => {
      if (settingsRef.current && !settingsRef.current.contains(e.target)) {
        setShowSettings(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // Close mobile menu when navigating
  useEffect(() => {
    setMobileMenuOpen(false);
  }, [location]);

  // Lock body scroll when mobile menu is open
  useEffect(() => {
    document.body.style.overflow = mobileMenuOpen ? "hidden" : "";
    return () => { document.body.style.overflow = ""; };
  }, [mobileMenuOpen]);

  // Firebase auth listener
  useEffect(() => {
    let savedTheme = JSON.parse(localStorage.getItem("catood_theme"));
    if (savedTheme) {
      if (
        savedTheme.light === "#ff9ec2" ||
        savedTheme.dark === "#ff6fb1" ||
        savedTheme.id === "pink" ||
        savedTheme.themeName === "pink"
      ) {
        savedTheme = {
          light: "#ebdcd0",
          dark: "#8c6239",
          mode: savedTheme.mode || "light",
          font: savedTheme.font || "fredoka",
        };
      }
      setCurrentTheme(savedTheme);
    }

    const unsubscribe = onAuthStateChanged(auth, async (currentUser) => {
      if (currentUser) {
        const userInfo = {
          uid: currentUser.uid,
          name: currentUser.displayName,
          email: currentUser.email,
          photo: currentUser.photoURL,
        };
        localStorage.setItem("catood_user", JSON.stringify(userInfo));
        setUser(userInfo);
        await fetchAndApplyTheme(currentUser);
      } else {
        localStorage.removeItem("catood_user");
        setUser(null);
      }
    });

    return () => unsubscribe();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const fetchAndApplyTheme = async (currentUser) => {
    try {
      const token = await currentUser.getIdToken();
      const res = await axios.get(`${API_BASE}/theme/get`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const { primaryLight, primaryDark, mode, font } = res.data;
      const updatedMode = mode || "light";
      const updatedFont = font || "fredoka";
      // Perform migration check on server-fetched values too
      let targetLight = primaryLight;
      let targetDark = primaryDark;
      if (primaryLight === "#ff9ec2" || primaryDark === "#ff6fb1") {
        targetLight = "#ebdcd0";
        targetDark = "#8c6239";
      }
      setTheme(targetLight, targetDark, updatedMode, updatedFont);
      setCurrentTheme({ light: targetLight, dark: targetDark, mode: updatedMode, font: updatedFont });
    } catch (err) {
      console.error("Error fetching theme:", err);
      let savedTheme = JSON.parse(localStorage.getItem("catood_theme"));
      if (savedTheme) {
        if (
          savedTheme.light === "#ff9ec2" ||
          savedTheme.dark === "#ff6fb1" ||
          savedTheme.id === "pink" ||
          savedTheme.themeName === "pink"
        ) {
          savedTheme = {
            light: "#ebdcd0",
            dark: "#8c6239",
            mode: savedTheme.mode || "light",
            font: savedTheme.font || "fredoka",
          };
        }
        setTheme(savedTheme.light, savedTheme.dark, savedTheme.mode, savedTheme.font);
      }
    }
  };

  const saveThemeToBackend = async (theme) => {
    if (!user) return;
    try {
      const token = await auth.currentUser.getIdToken();
      await axios.post(
        `${API_BASE}/theme/save`,
        {
          primaryLight: theme.light,
          primaryDark: theme.dark,
          mode: theme.mode,
          font: theme.font,
          themeName: theme.id || "custom",
        },
        { headers: { Authorization: `Bearer ${token}` } },
      );
    } catch (err) {
      console.error("Error saving theme:", err);
    }
  };

  const updateTheme = (updates) => {
    const newTheme = { ...currentTheme, ...updates };
    setCurrentTheme(newTheme);
    setTheme(newTheme.light, newTheme.dark, newTheme.mode, newTheme.font);
    if (user) saveThemeToBackend(newTheme);
  };

  const handleLogin = async () => {
    try {
      await signInWithGoogle();
    } catch (err) {
      console.error(err);
      alert("Google login failed: " + (err.code || "unknown") + " - " + err.message);
    }
  };

  const handleLogout = async () => {
    try {
      await signOutFromGoogle();
    } catch (err) {
      console.error(err);
    }
  };

  const isClassic = currentTheme.light === "#ebdcd0" && currentTheme.dark === "#8c6239";

  return (
    <>
      <header className="header glass">
        {/* Logo */}
        <Link to="/" className="header__logo" id="header-logo-link">
          <h1>{isClassic ? "Aura 👑" : "Catood 🐾"}</h1>
        </Link>

        {/* Desktop Navigation */}
        {user && (
          <nav className="header__nav" aria-label="Main navigation">
            <ul>
              {NAV_LINKS.map((link) => (
                <li key={link.path}>
                  <Link
                    to={link.path}
                    className={`nav-link ${location.pathname === link.path ? "active" : ""}`}
                  >
                    {link.label}
                  </Link>
                </li>
              ))}
              {/* Admin link — shown when user is admin */}
              {ADMIN_UIDS.length > 0 && ADMIN_UIDS.includes(user.uid) && (
                <li>
                  <Link
                    to="/admin"
                    className={`nav-link admin-nav-link ${location.pathname === "/admin" ? "active" : ""}`}
                  >
                    🛠️ Admin
                  </Link>
                </li>
              )}
            </ul>
          </nav>
        )}

        {/* Right Section */}
        <div className="header__right">
          {/* Settings Toggle */}
          <div className="settings-wrapper" ref={settingsRef}>
            <button
              className={`settings-toggle ${showSettings ? "active" : ""}`}
              onClick={() => setShowSettings(!showSettings)}
              title="Customize UI"
              id="settings-toggle-btn"
              aria-label="Open settings"
            >
              🎨
            </button>

            {/* Settings Panel */}
            {showSettings && (
              <div className="settings-panel" role="dialog" aria-label="Theme settings">
                <div className="settings-group">
                  <label>Themes</label>
                  <div className="color-presets">
                    {colors.map((color, index) => (
                      <button
                        key={index}
                        className={`color-btn ${currentTheme.light === color.light ? "active" : ""}`}
                        style={{ background: `linear-gradient(135deg, ${color.light}, ${color.dark})` }}
                        onClick={() => updateTheme({ light: color.light, dark: color.dark, id: color.id })}
                        title={color.name}
                        aria-label={`Set ${color.name} theme`}
                      />
                    ))}
                  </div>
                </div>

                <div className="settings-group">
                  <label>Display Mode</label>
                  <div className="toggle-group">
                    <button
                      className={currentTheme.mode === "light" ? "active" : ""}
                      onClick={() => updateTheme({ mode: "light" })}
                    >
                      ☀️ Light
                    </button>
                    <button
                      className={currentTheme.mode === "dark" ? "active" : ""}
                      onClick={() => updateTheme({ mode: "dark" })}
                    >
                      🌙 Dark
                    </button>
                  </div>
                </div>

                <div className="settings-group">
                  <label>Typography</label>
                  <div className="toggle-group">
                    <button
                      className={currentTheme.font === "fredoka" ? "active" : ""}
                      onClick={() => updateTheme({ font: "fredoka" })}
                    >
                      Modern
                    </button>
                    <button
                      className={currentTheme.font === "comic" ? "active" : ""}
                      onClick={() => updateTheme({ font: "comic" })}
                    >
                      Comic
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Auth Section */}
          <div className="header__auth">
            {!user ? (
              <button
                className="login-btn hover-effect"
                onClick={handleLogin}
                id="login-btn"
              >
                Login
              </button>
            ) : (
              <div className="user-box">
                <img
                  src={user.photo}
                  alt={user.name || "User avatar"}
                  className="user-avatar hover-effect"
                />
                <button
                  className="logout-btn hover-effect"
                  onClick={handleLogout}
                  id="logout-btn"
                >
                  Logout
                </button>
              </div>
            )}
          </div>

          {/* Hamburger Button (mobile only) */}
          {user && (
            <button
              className={`hamburger ${mobileMenuOpen ? "open" : ""}`}
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              aria-label={mobileMenuOpen ? "Close menu" : "Open menu"}
              aria-expanded={mobileMenuOpen}
              id="hamburger-btn"
            >
              <span />
              <span />
              <span />
            </button>
          )}
        </div>
      </header>

      {/* Mobile Nav Overlay */}
      {user && mobileMenuOpen && (
        <div
          className="mobile-nav-overlay"
          onClick={() => setMobileMenuOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Mobile Nav Drawer */}
      {user && (
        <nav
          className={`mobile-nav ${mobileMenuOpen ? "open" : ""}`}
          aria-label="Mobile navigation"
        >
          <div className="mobile-nav-header">
            <span>{isClassic ? "Aura 👑" : "Catood 🐾"}</span>
            <button
              className="mobile-nav-close"
              onClick={() => setMobileMenuOpen(false)}
              aria-label="Close menu"
            >
              ✕
            </button>
          </div>
          <ul>
            {NAV_LINKS.map((link) => (
              <li key={link.path}>
                <Link
                  to={link.path}
                  className={`mobile-nav-link ${location.pathname === link.path ? "active" : ""}`}
                >
                  {link.label}
                </Link>
              </li>
            ))}
            {/* Admin link in mobile nav */}
            {ADMIN_UIDS.length > 0 && ADMIN_UIDS.includes(user.uid) && (
              <li>
                <Link
                  to="/admin"
                  className={`mobile-nav-link admin-mobile-link ${location.pathname === "/admin" ? "active" : ""}`}
                >
                  🛠️ Admin Panel
                </Link>
              </li>
            )}
          </ul>

          {/* Auth in mobile drawer */}
          <div className="mobile-auth">
            <div className="mobile-user">
              <img src={user.photo} alt="avatar" />
              <span>{user.name}</span>
              <button className="logout-btn" onClick={handleLogout}>Logout</button>
            </div>
          </div>
        </nav>
      )}
    </>
  );
}

export default Header;
