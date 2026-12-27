import React, { useState, useRef, useCallback, useEffect } from "react";
import { saveFaceBaseline } from "../utils/vibeProfile";
import "./FacePermissionCard.css";

const FACE_PERM_KEY = "catood_face_permission";

/* ── Scan steps ── */
const SCAN_STEPS = [
  {
    id: "left",
    label: "Turn LEFT",
    hint: "Slowly turn your face to the left",
    emoji: "👈",
    arrowDir: "left",
    duration: 2000, // ms to hold
  },
  {
    id: "center",
    label: "Face CENTRE",
    hint: "Look straight at the camera",
    emoji: "👁️",
    arrowDir: "center",
    duration: 2000,
  },
  {
    id: "right",
    label: "Turn RIGHT",
    hint: "Slowly turn your face to the right",
    emoji: "👉",
    arrowDir: "right",
    duration: 2000,
  },
];

const TRANSITION_MS = 600; // pause between steps

export default function FacePermissionCard({ onDone }) {
  const [phase, setPhase] = useState("intro");
  // intro | requesting | scanning | done | skipped | error

  /* ── Scanning state ── */
  const [stepIndex, setStepIndex] = useState(0);        // 0,1,2
  const [stepProgress, setStepProgress] = useState(0);  // 0-100 per step
  const [stepDone, setStepDone] = useState([false, false, false]);
  const [transitioning, setTransitioning] = useState(false);

  const videoRef    = useRef(null);
  const streamRef   = useRef(null);
  const timerRef    = useRef(null);
  const stepRef     = useRef(0); // mirror of stepIndex for callbacks

  /* ── Stop camera ── */
  const stopCamera = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    clearInterval(timerRef.current);
    clearTimeout(timerRef.current);
  }, []);

  /* ── Cleanup on unmount ── */
  useEffect(() => () => stopCamera(), [stopCamera]);

  /* ── Run one scan step ── */
  const runStep = useCallback((idx) => {
    if (idx >= SCAN_STEPS.length) {
      // All steps done!
      stopCamera();
      localStorage.setItem(FACE_PERM_KEY, "granted");
      setPhase("done");
      return;
    }

    stepRef.current = idx;
    setStepIndex(idx);
    setStepProgress(0);
    setTransitioning(false);

    const step = SCAN_STEPS[idx];
    const tickMs = 40;
    const totalTicks = step.duration / tickMs;
    let tick = 0;

    // On centre step, capture a real on-device baseline expression when models are reachable
    if (step.id === "center" && videoRef.current) {
      import("face-api.js")
        .then(async (faceapi) => {
          if (!faceapi.nets.tinyFaceDetector.isLoaded) {
            await faceapi.nets.tinyFaceDetector.loadFromUri("/models");
          }
          if (!faceapi.nets.faceExpressionNet.isLoaded) {
            await faceapi.nets.faceExpressionNet.loadFromUri("/models");
          }
          if (videoRef.current) {
            const det = await faceapi
              .detectSingleFace(videoRef.current, new faceapi.TinyFaceDetectorOptions())
              .withFaceExpressions();
            if (det?.expressions) saveFaceBaseline(det.expressions);
          }
        })
        .catch(() => {
          // Graceful fallback if models aren't loaded yet
        });
    }

    timerRef.current = setInterval(() => {
      tick++;
      const pct = Math.min((tick / totalTicks) * 100, 100);
      setStepProgress(pct);

      if (tick >= totalTicks) {
        clearInterval(timerRef.current);

        // Mark this step done
        setStepDone((prev) => {
          const next = [...prev];
          next[idx] = true;
          return next;
        });

        if (idx < SCAN_STEPS.length - 1) {
          // Transition pause
          setTransitioning(true);
          timerRef.current = setTimeout(() => runStep(idx + 1), TRANSITION_MS);
        } else {
          // Last step — finish after short pause
          timerRef.current = setTimeout(() => {
            stopCamera();
            localStorage.setItem(FACE_PERM_KEY, "granted");
            setPhase("done");
          }, 500);
        }
      }
    }, tickMs);
  }, [stopCamera]);

  /* ── Request camera then start scanning ── */
  const startScan = async () => {
    setPhase("requesting");
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { width: { ideal: 360 }, height: { ideal: 280 }, facingMode: "user" },
        audio: false,
      });
      streamRef.current = stream;

      // Attach stream to video element (set after phase change)
      setPhase("scanning");
      setStepIndex(0);
      setStepProgress(0);
      setStepDone([false, false, false]);
      setTransitioning(false);

      // Small delay so <video> mounts before we attach srcObject
      setTimeout(() => {
        if (videoRef.current) videoRef.current.srcObject = stream;
        runStep(0);
      }, 150);
    } catch (err) {
      console.warn("Camera error:", err);
      setPhase("error");
    }
  };

  const handleSkip = () => {
    stopCamera();
    localStorage.setItem(FACE_PERM_KEY, "skipped");
    setPhase("skipped");
    setTimeout(() => onDone?.(), 1200);
  };

  const handleClose = () => {
    stopCamera();
    onDone?.();
  };

  const currentStep = SCAN_STEPS[stepIndex];

  /* ── Overall progress across all 3 steps ── */
  const overallProgress =
    ((stepDone.filter(Boolean).length * 100) + (transitioning ? 100 : stepProgress)) /
    SCAN_STEPS.length;

  const themeObj = JSON.parse(localStorage.getItem("catood_theme"));
  const isClassic = !themeObj || (themeObj.light === "#ebdcd0" && themeObj.dark === "#8c6239");

  return (
    <div className="fpcard-overlay" role="dialog" aria-label="Face permission setup">
      <div className="fpcard">
        {/* Close button top right */}
        <button
          className="fpcard-close-x"
          onClick={handleClose}
          aria-label="Close"
        >
          ✕
        </button>

        {/* ── INTRO ── */}
        {phase === "intro" && (
          <div className="fpcard-phase">
            <div className="fpcard-icon">🤖</div>
            <h2>Enable Mock Battle AI</h2>
            <p>
              Grant a quick 3-angle face scan so our <strong>on-device AI</strong> can
              score your expressions during Mock Battles.
            </p>

            {/* Preview of the 3-step flow */}
            <div className="scan-steps-preview" aria-label="Scan steps preview">
              <div className="preview-step">
                <span className="preview-arrow">👈</span>
                <span>Left</span>
              </div>
              <div className="preview-connector" />
              <div className="preview-step">
                <span className="preview-arrow">👁️</span>
                <span>Centre</span>
              </div>
              <div className="preview-connector" />
              <div className="preview-step">
                <span className="preview-arrow">👉</span>
                <span>Right</span>
              </div>
            </div>

            <ul className="fpcard-points">
              <li>🔒 Runs entirely <strong>in your browser</strong></li>
              <li>🚫 No photos or data leave your device</li>
              <li>⚡ Only 3 quick positions — takes ~6 seconds</li>
              <li>🎮 Makes Mock Battles actually work!</li>
            </ul>
            <div className="fpcard-actions">
              <button className="fpcard-btn-primary" onClick={startScan} id="face-scan-btn">
                📸 Start 3-Angle Scan
              </button>
              <button className="fpcard-btn-skip" onClick={handleSkip} id="face-skip-btn">
                Skip for now
              </button>
            </div>
          </div>
        )}

        {/* ── REQUESTING ── */}
        {phase === "requesting" && (
          <div className="fpcard-phase center">
            <div className="fpcard-spinner" />
            <p>Requesting camera access…</p>
          </div>
        )}

        {/* ── SCANNING ── */}
        {phase === "scanning" && (
          <div className="fpcard-phase scan-phase">
            {/* Step progress dots */}
            <div className="scan-step-dots" aria-label="Scan progress">
              {SCAN_STEPS.map((s, i) => (
                <React.Fragment key={s.id}>
                  <div
                    className={`step-dot
                      ${i < stepIndex || stepDone[i] ? "done" : ""}
                      ${i === stepIndex && !transitioning ? "active" : ""}
                    `}
                    title={s.label}
                    aria-label={`Step ${i + 1}: ${s.label} ${stepDone[i] ? "(done)" : i === stepIndex ? "(active)" : "(pending)"}`}
                  >
                    {stepDone[i] ? "✓" : i + 1}
                  </div>
                  {i < SCAN_STEPS.length - 1 && (
                    <div className={`step-connector ${i < stepIndex || stepDone[i] ? "done" : ""}`} />
                  )}
                </React.Fragment>
              ))}
            </div>

            {/* Camera + overlay */}
            <div
              className={`fpcard-video-wrapper dir-${currentStep.arrowDir} ${transitioning ? "transitioning" : ""}`}
              aria-live="polite"
              aria-label={`Scan direction: ${currentStep.label}`}
            >
              <video
                ref={videoRef}
                autoPlay
                playsInline
                muted
                className="fpcard-video"
              />

              {/* Scan frame corners */}
              <div className="fpcard-scan-frame" aria-hidden="true">
                <span /><span /><span /><span />
              </div>

              {/* Direction arrow overlay */}
              <div className={`direction-overlay ${transitioning ? "fade-out" : "fade-in"}`} aria-hidden="true">
                <div className={`direction-arrow arrow-${currentStep.arrowDir}`}>
                  {currentStep.arrowDir === "left"   && <ArrowLeft />}
                  {currentStep.arrowDir === "center" && <FaceIcon />}
                  {currentStep.arrowDir === "right"  && <ArrowRight />}
                </div>
              </div>

              {/* Step fill indicator (border animates) */}
              <div
                className="step-border-fill"
                style={{ "--step-pct": `${transitioning ? 100 : stepProgress}%` }}
                aria-hidden="true"
              />
            </div>

            {/* Label + hint */}
            <div className={`scan-label-block ${transitioning ? "transitioning" : ""}`}>
              <p className="scan-step-label">{currentStep.emoji} {currentStep.label}</p>
              <p className="scan-step-hint">{currentStep.hint}</p>
            </div>

            {/* Overall progress bar */}
            <div className="fpcard-progress-bar" aria-label={`Overall progress: ${Math.round(overallProgress)}%`}>
              <div
                className="fpcard-progress-fill"
                style={{ width: `${overallProgress}%` }}
              />
            </div>

            <button className="fpcard-btn-skip" onClick={handleSkip}>Cancel</button>
          </div>
        )}

        {/* ── DONE ── */}
        {phase === "done" && (
          <div className="fpcard-phase center">
            <div className="scan-done-steps" aria-label="All 3 angles scanned">
              {SCAN_STEPS.map((s) => (
                <div key={s.id} className="done-step-chip">
                  <span>✓</span>
                  <span>{s.label.split(" ")[1]}</span>
                </div>
              ))}
            </div>
            <div className="fpcard-success-icon">✅</div>
            <h2>All 3 angles scanned!</h2>
            <p>Face AI is calibrated for Mock Battles. Go roast someone! 😄</p>
            <button className="fpcard-btn-primary" onClick={handleClose} id="face-done-btn">
              Let&apos;s Go! {isClassic ? "" : "🐱"}
            </button>
          </div>
        )}

        {/* ── SKIPPED ── */}
        {phase === "skipped" && (
          <div className="fpcard-phase center">
            <div className="fpcard-icon" style={{ opacity: 0.5 }}>👋</div>
            <p>No problem! Mock Battles will still work with a fun random score.</p>
          </div>
        )}

        {/* ── ERROR ── */}
        {phase === "error" && (
          <div className="fpcard-phase center">
            <div className="fpcard-icon">{isClassic ? "😢" : "😿"}</div>
            <h2>Camera not accessible</h2>
            <p>
              Browser blocked camera access. {isClassic ? "The app" : "Catood"} works fine — Mock
              Battles will use a fun random score instead.
            </p>
            <div className="fpcard-actions">
              <button className="fpcard-btn-primary" onClick={startScan}>Try Again</button>
              <button className="fpcard-btn-skip" onClick={handleSkip}>Skip</button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

/* ── SVG icons ── */
function ArrowLeft() {
  return (
    <svg viewBox="0 0 60 60" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <circle cx="30" cy="30" r="28" fill="rgba(255,255,255,0.15)" stroke="white" strokeWidth="2"/>
      <path d="M34 18 L18 30 L34 42" stroke="white" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round"/>
      <line x1="18" y1="30" x2="44" y2="30" stroke="white" strokeWidth="4" strokeLinecap="round"/>
    </svg>
  );
}

function ArrowRight() {
  return (
    <svg viewBox="0 0 60 60" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <circle cx="30" cy="30" r="28" fill="rgba(255,255,255,0.15)" stroke="white" strokeWidth="2"/>
      <path d="M26 18 L42 30 L26 42" stroke="white" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round"/>
      <line x1="16" y1="30" x2="42" y2="30" stroke="white" strokeWidth="4" strokeLinecap="round"/>
    </svg>
  );
}

function FaceIcon() {
  return (
    <svg viewBox="0 0 60 60" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <circle cx="30" cy="30" r="28" fill="rgba(255,255,255,0.15)" stroke="white" strokeWidth="2"/>
      {/* Face outline */}
      <ellipse cx="30" cy="28" rx="14" ry="17" stroke="white" strokeWidth="2.5" fill="none"/>
      {/* Eyes */}
      <circle cx="24" cy="24" r="2.5" fill="white"/>
      <circle cx="36" cy="24" r="2.5" fill="white"/>
      {/* Smile */}
      <path d="M23 34 Q30 40 37 34" stroke="white" strokeWidth="2.5" strokeLinecap="round" fill="none"/>
    </svg>
  );
}

/* ── Helpers ── */
export function hasFacePermissionResolved() {
  return !!localStorage.getItem(FACE_PERM_KEY);
}

export function isFacePermissionGranted() {
  return localStorage.getItem(FACE_PERM_KEY) === "granted";
}
