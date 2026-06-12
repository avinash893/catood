import React, { useState, useEffect } from "react";
import { BrowserRouter as Router, Routes, Route } from "react-router-dom";
import "./App.css";

// Shared Components
import Header from "./components/Header";
import Footer from "./components/Footer";
import ConsentPopup, { getStoredConsent } from "./components/ConsentPopup";
import FacePermissionCard, { hasFacePermissionResolved } from "./components/FacePermissionCard";

// Pages
import VideoChatPage from "./pages/VideoChatPage";
import Home from "./pages/Home";
import MemePage from "./pages/MemePage";
import GifPage from "./pages/GifPage";
import MerchandisePage from "./pages/MerchandisePage";
import AdminPage from "./pages/AdminPage";

import { newDesignFlag } from "./flags";
import { auth, onAuthStateChanged, getRedirectResult } from "./firebase";

function App() {
  const [theme, setThemeState] = useState({
    light: "#ebdcd0",
    dark: "#8c6239",
    mode: "light",
    font: "fredoka",
  });

  /* ── Face permission flow ── */
  // Show after: user logs in + consent given + face permission not yet resolved
  const [user, setUser] = useState(null);
  const [faceConsentGiven, setFaceConsentGiven] = useState(false);
  const [showFaceCard, setShowFaceCard] = useState(false);

  /* ── Theme ── */
  const setTheme = (lightColor, darkColor, mode = "light", font = "fredoka") => {
    document.documentElement.style.setProperty("--primary-light", lightColor);
    document.documentElement.style.setProperty("--primary-dark", darkColor);
    document.documentElement.setAttribute("data-theme", mode);
    document.documentElement.setAttribute("data-font", font);
    const newTheme = { light: lightColor, dark: darkColor, mode, font };
    setThemeState(newTheme);
    localStorage.setItem("catood_theme", JSON.stringify(newTheme));
  };

  useEffect(() => {
    let savedTheme = JSON.parse(localStorage.getItem("catood_theme"));
    if (savedTheme) {
      // Migrate from old pink theme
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
        localStorage.setItem("catood_theme", JSON.stringify(savedTheme));
      }
      setTheme(savedTheme.light, savedTheme.dark, savedTheme.mode, savedTheme.font);
    } else {
      setTheme(theme.light, theme.dark, theme.mode, theme.font);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /* ── Handle Redirect result (for mobile login callback) ── */
  useEffect(() => {
    getRedirectResult(auth).catch((err) => {
      console.error("Firebase redirect login error: ", err);
    });
  }, []);

  /* ── Auth observer ── */
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (u) => {
      setUser(u || null);
      if (u) {
        const consent = getStoredConsent();
        if (consent) {
          setFaceConsentGiven(consent.face);
        }
      } else {
        setFaceConsentGiven(false);
      }
    });
    return unsub;
  }, []);

  /* ── Trigger face card when user logs in & consent+not yet resolved ── */
  useEffect(() => {
    if (user && faceConsentGiven && !hasFacePermissionResolved()) {
      // Small delay so login animation settles
      const t = setTimeout(() => setShowFaceCard(true), 800);
      return () => clearTimeout(t);
    }
  }, [user, faceConsentGiven]);

  const handleConsentDone = (grantedFace) => {
    setFaceConsentGiven(grantedFace);
    // If user is already logged in and wants face, show the card now
    if (grantedFace && user && !hasFacePermissionResolved()) {
      setTimeout(() => setShowFaceCard(true), 600);
    }
  };

  const isClassic = theme.light === "#ebdcd0" && theme.dark === "#8c6239";

  return (
    <Router>
      <div className="app">
        {/* Consent popup — shown once per browser AFTER LOGIN */}
        {user && <ConsentPopup onAccept={handleConsentDone} isClassic={isClassic} />}

        {/* Face permission card — shown after login if consent given */}
        {showFaceCard && (
          <FacePermissionCard onDone={() => setShowFaceCard(false)} />
        )}

        <Header setTheme={setTheme} />

        <main className="main-content">
          <Routes>
            {user ? (
              <>
                {newDesignFlag ? (
                  <>
                    <Route path="/" element={<Home />} />
                    <Route path="/gifs" element={<GifPage />} />
                    <Route path="/merchandise" element={<MerchandisePage />} />
                  </>
                ) : (
                  <Route path="/" element={<VideoChatPage />} />
                )}
                <Route path="/memes" element={<MemePage />} />
                <Route path="/admin" element={<AdminPage />} />
              </>
            ) : (
              /* If logged out, any route redirects/defaults to Home (Video Chat entry gate) */
              <Route path="*" element={<Home />} />
            )}
          </Routes>
        </main>

        <Footer isClassic={isClassic} />
      </div>
    </Router>
  );
}

export default App;
