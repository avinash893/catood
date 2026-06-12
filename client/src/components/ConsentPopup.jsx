import React, { useState, useEffect } from "react";
import "./ConsentPopup.css";

const CONSENT_KEY = "catood_consent_v1";

/**
 * Shows once per browser until the user accepts.
 * Stores acceptance in localStorage.
 * onAccept(hasFaceConsent: boolean) is called when user clicks.
 */
export default function ConsentPopup({ onAccept, isClassic }) {
  const [visible, setVisible] = useState(false);
  const [faceConsent, setFaceConsent] = useState(true);
  const [animOut, setAnimOut] = useState(false);

  useEffect(() => {
    const saved = localStorage.getItem(CONSENT_KEY);
    if (!saved) setVisible(true);
  }, []);

  const handleAccept = () => {
    const consent = { general: true, face: faceConsent, date: new Date().toISOString() };
    localStorage.setItem(CONSENT_KEY, JSON.stringify(consent));
    setAnimOut(true);
    setTimeout(() => {
      setVisible(false);
      onAccept?.(faceConsent);
    }, 400);
  };

  const handleDeclineAll = () => {
    const consent = { general: true, face: false, date: new Date().toISOString() };
    localStorage.setItem(CONSENT_KEY, JSON.stringify(consent));
    setAnimOut(true);
    setTimeout(() => {
      setVisible(false);
      onAccept?.(false);
    }, 400);
  };

  if (!visible) return null;

  return (
    <div className={`consent-overlay ${animOut ? "fade-out" : "fade-in"}`} role="dialog" aria-modal="true" aria-label="Privacy consent">
      <div className="consent-card">
        {/* Header */}
        <div className="consent-header">
          <span className="consent-logo">{isClassic ? "Aura" : "🐾 Catood"}</span>
          <h2>We value your privacy</h2>
          <p className="consent-subtitle">
            Before you dive in, here&apos;s what we use and why.
          </p>
        </div>

        {/* Sections */}
        <div className="consent-sections">
          {/* Essential */}
          <div className="consent-section">
            <div className="consent-section-top">
              <div className="consent-section-icon">🔒</div>
              <div>
                <h3>Essential Cookies</h3>
                <p>Needed to keep you logged in and remember your theme preferences.</p>
              </div>
              <span className="consent-badge always-on">Always On</span>
            </div>
          </div>

          {/* Face Data */}
          <div className={`consent-section face-section ${faceConsent ? "enabled" : ""}`}>
            <div className="consent-section-top">
              <div className="consent-section-icon">🤖</div>
              <div>
                <h3>Face Detection (Mock Battle)</h3>
                <p>
                  When you do a <strong>Mock Battle</strong>, the camera detects your facial
                  expression to compute a fun score out of 10.
                </p>
                <ul className="consent-points">
                  <li>✅ Runs <strong>100% locally</strong> in your browser</li>
                  <li>✅ <strong>No images or data</strong> are sent to any server</li>
                  <li>✅ <strong>No data is stored</strong> — computation happens in real-time</li>
                  <li>✅ You can <strong>skip</strong> Mock Battles at any time</li>
                </ul>
              </div>
              <label className="consent-toggle" aria-label="Toggle face detection consent">
                <input
                  type="checkbox"
                  checked={faceConsent}
                  onChange={(e) => setFaceConsent(e.target.checked)}
                />
                <span className="toggle-track">
                  <span className="toggle-thumb" />
                </span>
              </label>
            </div>
          </div>
        </div>

        {/* Actions */}
        <div className="consent-actions">
          <button
            className="consent-btn-primary"
            onClick={handleAccept}
            id="consent-accept-btn"
          >
            {faceConsent ? (isClassic ? "Accept All & Continue" : "Accept All & Continue 🐱") : "Accept Essential & Continue"}
          </button>
          <button
            className="consent-btn-secondary"
            onClick={handleDeclineAll}
            id="consent-decline-btn"
          >
            Essential only
          </button>
        </div>

        <p className="consent-footer-note">
          You can update these preferences anytime. We never sell your data.
        </p>
      </div>
    </div>
  );
}

/** Helper: read stored consent */
export function getStoredConsent() {
  try {
    return JSON.parse(localStorage.getItem(CONSENT_KEY)) || null;
  } catch {
    return null;
  }
}
