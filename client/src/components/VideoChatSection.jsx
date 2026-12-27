import React, { useEffect, useRef, useState, useCallback } from "react";
import io from "socket.io-client";
import axios from "axios";
import { auth, signInWithGoogle } from "../firebase";
import {
  loadVibeProfile,
  averageExpressions,
  getArchetype,
  recordBattle,
  buildBattleTip,
} from "../utils/vibeProfile";
import "./VideoChatSection.css";

const SERVER_URL = import.meta.env.VITE_SERVER_URL || window.location.origin;
const CONNECTION_TIMEOUT = 15000;
const MEDIA_TIMEOUT = 10000;
const MODELS_URL = "/models";

/* ===================================================
   FACE API LOADER — lazy-loaded once
=================================================== */
let faceApiLoaded = false;
let faceApiLoading = false;
let faceApiCallbacks = [];

async function ensureFaceApi() {
  if (faceApiLoaded) return true;
  if (faceApiLoading) {
    return new Promise((res) => faceApiCallbacks.push(res));
  }
  faceApiLoading = true;

  try {
    const faceapi = await import("face-api.js");

    const loadPromise = Promise.all([
      faceapi.nets.tinyFaceDetector.loadFromUri(MODELS_URL),
      faceapi.nets.faceExpressionNet.loadFromUri(MODELS_URL),
    ]);

    const timeoutPromise = new Promise((_, reject) =>
      setTimeout(() => reject(new Error("FaceAPI load timeout")), 5000)
    );

    await Promise.race([loadPromise, timeoutPromise]);

    faceApiLoaded = true;
    faceApiCallbacks.forEach((cb) => cb(true));
    faceApiCallbacks = [];
    return true;
  } catch (err) {
    faceApiLoading = false;
    faceApiCallbacks.forEach((cb) => cb(false));
    faceApiCallbacks = [];
    console.error("face-api load failed or timed out:", err);
    return false;
  }
}

/* ===================================================
   SCORING ALGORITHM — expression → score out of 10
=================================================== */
function computeMockScore(expressions, baseline = null) {
  if (!expressions) {
    return { overall: 5.0, jaw: 5.0, aura: 5.0, eye: 5.0, fallback: true };
  }

  const adj = (k) => Math.max(0, (expressions[k] || 0) - (baseline?.[k] || 0) * 0.25);

  const happy = expressions.happy || 0;
  const surprised = expressions.surprised || 0;
  const neutral = adj("neutral") + (expressions.neutral || 0) * 0.35;
  const angry = expressions.angry || 0;
  const fearful = expressions.fearful || 0;
  const sad = expressions.sad || 0;

  // Deterministic expression-weighted scoring (1.0 - 10.0)
  const clamp = (v) => parseFloat(Math.min(10, Math.max(1, v)).toFixed(1));

  // Jawline / Composure — steady neutral focus
  const jaw = clamp(4.5 + neutral * 4.2 + angry * 2.1 - happy * 0.8 - sad * 1.4);

  // Aura / Presence — confident expression vs hesitant/sad
  const aura = clamp(4.5 + happy * 4.4 + neutral * 2.0 + surprised * 1.8 - fearful * 3.0 - sad * 2.4);

  // Eye Focus — sharp steady gaze
  const eye = clamp(4.5 + neutral * 3.6 + angry * 3.2 - surprised * 1.5 - fearful * 2.8);

  const overall = clamp(jaw * 0.35 + aura * 0.35 + eye * 0.3);

  return { overall, jaw, aura, eye, fallback: false };
}

/* ===================================================
   COUNTDOWN HOOK
=================================================== */
function useCountdown(onFinish) {
  const [count, setCount] = useState(null);
  const timerRef = useRef(null);

  const start = useCallback((from = 3) => {
    setCount(from);
    let current = from;
    timerRef.current = setInterval(() => {
      current -= 1;
      if (current <= 0) {
        clearInterval(timerRef.current);
        setCount(null);
        onFinish();
      } else {
        setCount(current);
      }
    }, 1000);
  }, [onFinish]);

  const stop = useCallback(() => {
    clearInterval(timerRef.current);
    setCount(null);
  }, []);

  useEffect(() => () => clearInterval(timerRef.current), []);

  return { count, start, stop };
}

/* ===================================================
   MAIN COMPONENT
=================================================== */
export default function VideoChatSection() {
  /* ---- Core video chat state ---- */
  const [socket, setSocket] = useState(null);
  const [isActive, setIsActive] = useState(false);
  const [started, setStarted] = useState(false);
  const [status, setStatus] = useState("Click start to begin video chat");
  const [partnerConnected, setPartnerConnected] = useState(false);
  const [error, setError] = useState(null);
  const [localStreamActive, setLocalStreamActive] = useState(false);
  const [remoteStreamActive, setRemoteStreamActive] = useState(false);

  /* ---- Mock Battle state ---- */
  const [myPoints, setMyPoints] = useState(0);
  const [partnerPoints, setPartnerPoints] = useState(0);
  const [mockPhase, setMockPhase] = useState("idle");
  // idle | requesting | incoming | countdown | scanning | result
  const [mockResult, setMockResult] = useState(null);
  // { myScore, partnerScore, winner: "you"|"partner"|"tie" }
  const [modelsReady, setModelsReady] = useState(false);
  const [modelsLoading, setModelsLoading] = useState(false);
  const [isBattleActive, setIsBattleActive] = useState(false);
  const [mockTimeRemaining, setMockTimeRemaining] = useState(null);
  const [vibeProfile, setVibeProfile] = useState(() => loadVibeProfile());
  const [battleTip, setBattleTip] = useState("");

  /* ---- Refs ---- */
  const localVideoRef = useRef();
  const remoteVideoRef = useRef();
  const pcRef = useRef(null);
  const localStreamRef = useRef(null);
  const pendingCandidates = useRef([]);
  const connectionTimeoutRef = useRef(null);
  const socketRef = useRef(null);
  const myScoreRef = useRef(null);
  const partnerScoreRef = useRef(null);
  const faceapiRef = useRef(null);
  const exprSamplesRef = useRef([]);
  const lastAvgExprRef = useRef(null);

  /* ---- Sync socket ref ---- */
  useEffect(() => { socketRef.current = socket; }, [socket]);

  /* ---- Real-time Chat state ---- */
  const [messages, setMessages] = useState([]);
  const [messageInput, setMessageInput] = useState("");
  const chatMessagesRef = useRef(null);

  // Auto-scroll chat to bottom
  useEffect(() => {
    if (chatMessagesRef.current) {
      chatMessagesRef.current.scrollTop = chatMessagesRef.current.scrollHeight;
    }
  }, [messages]);

  /* ---- Body class for mobile full-screen ---- */
  useEffect(() => {
    document.body.classList.add("video-chat-active");
    return () => {
      document.body.classList.remove("video-chat-active");
    };
  }, []);

  /* ---- Load face-api models when partner connects ---- */
  useEffect(() => {
    if (!partnerConnected || modelsReady || modelsLoading) return;
    setModelsLoading(true);
    import("face-api.js").then((faceapi) => {
      faceapiRef.current = faceapi;
      ensureFaceApi().then((ok) => {
        setModelsReady(ok);
        setModelsLoading(false);
      });
    });
  }, [partnerConnected, modelsReady, modelsLoading]);

  const checkAndResolveResult = useCallback(() => {
    if (myScoreRef.current !== null && partnerScoreRef.current !== null) {
      const my = myScoreRef.current;
      const partner = partnerScoreRef.current;
      const winner =
        my.overall > partner.overall ? "you" : partner.overall > my.overall ? "partner" : "tie";

      setMockResult({ myScore: my, partnerScore: partner, winner });
      setMockPhase("result");

      // Update tiny local personalized vibe/battle AI profile
      const updatedProfile = recordBattle(my, lastAvgExprRef.current, winner);
      setVibeProfile(updatedProfile);
      setBattleTip(buildBattleTip(my, winner, updatedProfile));

      if (winner === "you") {
        setMyPoints((p) => p + 1);
        if (auth.currentUser) {
          auth.currentUser.getIdToken().then((token) => {
            axios.post("/points/increment", {}, {
              headers: { Authorization: `Bearer ${token}` },
            }).then((res) => {
              setMyPoints(res.data.points);
            }).catch((err) => {
              console.error("Error saving points to server:", err);
            });
          });
        }
      }
      else if (winner === "partner") setPartnerPoints((p) => p + 1);

      // Reset after 6 seconds
      setTimeout(() => {
        setMockPhase("idle");
        setMockResult(null);
        myScoreRef.current = null;
        partnerScoreRef.current = null;
      }, 6000);
    }
  }, []);

  /* =======================
     SCAN MY FACE & EMIT SCORE
  ========================= */
  const scanAndEmitScore = useCallback(async () => {
    const faceapi = faceapiRef.current;
    const videoEl = localVideoRef.current;
    let avgExpr = averageExpressions(exprSamplesRef.current);

    if (!avgExpr && faceapi && videoEl && modelsReady) {
      try {
        const detection = await faceapi
          .detectSingleFace(videoEl, new faceapi.TinyFaceDetectorOptions())
          .withFaceExpressions();
        avgExpr = detection?.expressions || null;
      } catch (err) {
        console.warn("Face detection failed, using neutral fallback:", err);
      }
    }

    lastAvgExprRef.current = avgExpr;
    const currentProfile = loadVibeProfile();
    const scoreObj = computeMockScore(avgExpr, currentProfile.baseline);
    exprSamplesRef.current = [];

    myScoreRef.current = scoreObj;

    // Emit score to partner
    if (socketRef.current && pcRef.current?.partnerId) {
      socketRef.current.emit("mock-score", {
        partnerId: pcRef.current.partnerId,
        score: myScoreRef.current,
      });
    }

    // Check if both scores are in
    checkAndResolveResult();
  }, [modelsReady, checkAndResolveResult]);

  /* =======================
     COUNTDOWN HANDLERS
  ========================= */
  const onCountdownFinish = useCallback(() => {
    exprSamplesRef.current = [];
    setMockPhase("scanning");
    setMockTimeRemaining(7);
  }, []);

  /* ---- Sample expressions continuously during the 7s battle window ---- */
  useEffect(() => {
    if (mockPhase !== "scanning" || !modelsReady) return;
    let cancelled = false;
    const interval = setInterval(async () => {
      if (cancelled || !faceapiRef.current || !localVideoRef.current) return;
      try {
        const det = await faceapiRef.current
          .detectSingleFace(localVideoRef.current, new faceapiRef.current.TinyFaceDetectorOptions())
          .withFaceExpressions();
        if (det?.expressions) exprSamplesRef.current.push(det.expressions);
      } catch {
        // Ignore single-frame detection errors
      }
    }, 700);
    return () => {
      cancelled = true;
      clearInterval(interval);
    };
  }, [mockPhase, modelsReady]);

  /* ---- Manage 7-second active Mock Battle timer ---- */
  useEffect(() => {
    if (mockPhase !== "scanning" || mockTimeRemaining === null) return;

    if (mockTimeRemaining <= 0) {
      scanAndEmitScore();
      setMockTimeRemaining(null);
      return;
    }

    const t = setTimeout(() => {
      setMockTimeRemaining((prev) => prev - 1);
    }, 1000);

    return () => clearTimeout(t);
  }, [mockPhase, mockTimeRemaining, scanAndEmitScore]);

  const { count, start: startCountdown, stop: stopCountdown } = useCountdown(onCountdownFinish);

  /* =======================
     MOCK ACTIONS
  ========================= */
  const sendMockRequest = () => {
    if (!socketRef.current || !pcRef.current?.partnerId) return;
    socketRef.current.emit("mock-request", { partnerId: pcRef.current.partnerId });
    setMockPhase("requesting");
  };

  const acceptMock = () => {
    if (!socketRef.current || !pcRef.current?.partnerId) return;
    socketRef.current.emit("mock-accept", { partnerId: pcRef.current.partnerId });
    setMockPhase("countdown");
    myScoreRef.current = null;
    partnerScoreRef.current = null;
    startCountdown(3);
  };

  const declineMock = () => {
    if (!socketRef.current || !pcRef.current?.partnerId) return;
    socketRef.current.emit("mock-decline", { partnerId: pcRef.current.partnerId });
    setMockPhase("idle");
  };

  const cancelMockRequest = () => {
    if (!socketRef.current || !pcRef.current?.partnerId) return;
    socketRef.current.emit("mock-decline", { partnerId: pcRef.current.partnerId });
    setMockPhase("idle");
  };

  /* =======================
     WEBRTC HELPERS
  ========================= */
  const setupPeerConnection = () => {
    const pc = new RTCPeerConnection({
      iceServers: [
        { urls: "stun:stun.l.google.com:19302" },
        { urls: "stun:stun1.l.google.com:19302" },
      ],
    });

    pc.ontrack = (event) => {
      if (remoteVideoRef.current) {
        remoteVideoRef.current.srcObject = event.streams[0];
      }
      setPartnerConnected(true);
      setRemoteStreamActive(true);
      clearConnectionTimeout();
    };

    pc.onicecandidate = (event) => {
      if (event.candidate && pc.partnerId && socketRef.current) {
        socketRef.current.emit("signal", {
          partnerId: pc.partnerId,
          signalData: { ice: event.candidate },
        });
      }
    };

    pc.onconnectionstatechange = () => {
      if (pc.connectionState === "disconnected" || pc.connectionState === "failed") {
        setPartnerConnected(false);
        setRemoteStreamActive(false);
      }
    };

    if (localStreamRef.current) {
      localStreamRef.current
        .getTracks()
        .forEach((track) => pc.addTrack(track, localStreamRef.current));
    }

    return pc;
  };

  const cleanupConnection = () => {
    if (pcRef.current) {
      try {
        pcRef.current.onicecandidate = null;
        pcRef.current.ontrack = null;
        pcRef.current.onconnectionstatechange = null;
        pcRef.current.close();
      } catch (_) {}
      pcRef.current = null;
    }
    pendingCandidates.current = [];
    setPartnerConnected(false);
    setRemoteStreamActive(false);
    setMockPhase("idle");
    setMockResult(null);
    stopCountdown();
    myScoreRef.current = null;
    partnerScoreRef.current = null;
    setMessages([]);
    if (remoteVideoRef.current) remoteVideoRef.current.srcObject = null;
  };

  const resetConnection = () => {
    cleanupConnection();
    pcRef.current = setupPeerConnection();
  };

  const clearConnectionTimeout = () => {
    if (connectionTimeoutRef.current) {
      clearTimeout(connectionTimeoutRef.current);
      connectionTimeoutRef.current = null;
    }
  };

  const setConnectionTimeout = () => {
    clearConnectionTimeout();
    connectionTimeoutRef.current = setTimeout(() => {
      if (!partnerConnected) {
        setError("Connection timeout. Finding a new partner...");
        handleNextPartner();
      }
    }, CONNECTION_TIMEOUT);
  };

  /* =======================
     START / END HANDLERS
  ========================= */
  /* ── Fetch local camera stream automatically on mount ── */
  useEffect(() => {
    let active = true;

    navigator.mediaDevices
      .getUserMedia({ video: { width: { max: 640 }, height: { max: 480 } }, audio: true })
      .then((stream) => {
        if (!active) {
          stream.getTracks().forEach((track) => track.stop());
          return;
        }
        localStreamRef.current = stream;
        if (localVideoRef.current) localVideoRef.current.srcObject = stream;
        setLocalStreamActive(true);
      })
      .catch((err) => {
        if (!active) return;
        console.error("Camera access failed on mount:", err);
        if (err.name === "NotAllowedError") {
          setError("Camera/microphone access denied. Please allow permissions.");
        } else if (err.name === "NotFoundError") {
          setError("No camera/microphone found.");
        } else {
          setError("Could not access camera/microphone.");
        }
      });

    return () => {
      active = false;
      if (localStreamRef.current) {
        localStreamRef.current.getTracks().forEach((t) => t.stop());
        localStreamRef.current = null;
      }
    };
  }, []);

  const handleStart = async () => {
    let currentUser = auth.currentUser;
    if (!currentUser) {
      try {
        await signInWithGoogle();
        currentUser = auth.currentUser;
      } catch (err) {
        console.error("Login failed:", err);
        setError("Please log in to start video chat. Error: " + (err.code || "unknown") + " - " + err.message);
        return;
      }
    }

    setError(null);
    setStarted(true);
    setIsActive(true);
    setStatus("Connecting...");

    if (currentUser) {
      try {
        const token = await currentUser.getIdToken();
        const res = await axios.get("/points/get", {
          headers: { Authorization: `Bearer ${token}` },
        });
        setMyPoints(res.data.points);
      } catch (err) {
        console.error("Error loading points from server:", err);
        setMyPoints(0);
      }
    } else {
      setMyPoints(0);
    }
    setPartnerPoints(0);
  };

  const handleEnd = () => {
    setIsActive(false);
    setStarted(false);
    setRemoteStreamActive(false);
    setPartnerConnected(false);
    setStatus("Click Start to begin");
    setError(null);
    cleanupConnection();
    clearConnectionTimeout();
    stopCountdown();
    setMockPhase("idle");
    setMockResult(null);
    setModelsReady(false);
    setModelsLoading(false);

    if (socket) {
      try { socket.disconnect(); } catch (_) {}
      setSocket(null);
    }
  };

  /* =======================
     SOCKET INITIALIZATION
  ========================= */
  useEffect(() => {
    if (!isActive || !started) return;

    const newSocket = io(SERVER_URL, {
      transports: ["websocket"],
      secure: SERVER_URL.startsWith("https://"),
      reconnection: true,
      reconnectionDelay: 1000,
      reconnectionDelayMax: 5000,
      reconnectionAttempts: 5,
    });

    setSocket(newSocket);

    newSocket.on("connect_error", (err) => {
      console.error("Socket error:", err);
      setError("Connection error. Please try again.");
    });

    setStatus("Connecting...");
    newSocket.emit("ready");

    return () => {
      cleanupConnection();
      try { newSocket.disconnect(); } catch (_) {}
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isActive, started]);

  /* =======================
     SIGNALING + MOCK EVENTS
  ========================= */
  useEffect(() => {
    if (!socket) return;

    /* ----- WebRTC signaling ----- */
    socket.on("signal", async ({ partnerId, signalData }) => {
      if (!pcRef.current || pcRef.current.partnerId !== partnerId) return;
      const pc = pcRef.current;

      try {
        if (signalData.points !== undefined) {
          setPartnerPoints(signalData.points);
          return;
        }

        if (signalData.sdp) {
          const sdp = signalData.sdp;
          if (sdp.type === "answer" && pc.signalingState !== "have-local-offer") return;
          if (sdp.type === "offer" && pc.signalingState !== "stable") return;

          await pc.setRemoteDescription(new RTCSessionDescription(sdp));

          while (pendingCandidates.current.length > 0) {
            try {
              await pc.addIceCandidate(new RTCIceCandidate(pendingCandidates.current.shift()));
            } catch (e) { console.warn("ICE candidate error:", e); }
          }

          if (sdp.type === "offer") {
            const answer = await pc.createAnswer();
            await pc.setLocalDescription(answer);
            socket.emit("signal", {
              partnerId,
              signalData: { sdp: pc.localDescription },
            });
          }
        } else if (signalData.ice) {
          if (pc.remoteDescription) {
            try { await pc.addIceCandidate(new RTCIceCandidate(signalData.ice)); }
            catch (e) { console.warn("ICE add failed:", e); }
          } else {
            pendingCandidates.current.push(signalData.ice);
          }
        }
      } catch (err) { console.error("Signal error:", err); }
    });

    socket.on("waiting", () => {
      cleanupConnection();
      setStatus("Waiting for a partner...");
      setConnectionTimeout();
    });

    socket.on("match-found", async ({ partnerId, initiator }) => {
      setStatus("Partner found! Connecting...");
      resetConnection();
      pcRef.current.partnerId = partnerId;
      setConnectionTimeout();

      // Send our cumulative points to the partner
      socket.emit("signal", {
        partnerId,
        signalData: { points: myPoints }
      });

      if (initiator) {
        try {
          const offer = await pcRef.current.createOffer();
          await pcRef.current.setLocalDescription(offer);
          socket.emit("signal", {
            partnerId,
            signalData: { sdp: pcRef.current.localDescription },
          });
        } catch (err) { console.error("Offer creation error:", err); }
      }
    });

    socket.on("partner-disconnect", () => {
      cleanupConnection();
      setStatus("Partner disconnected. Finding a new partner...");
      setConnectionTimeout();
      socket.emit("ready");
    });

    /* ----- CHAT EVENTS ----- */
    socket.on("chat-message", ({ text, sender }) => {
      setMessages((prev) => [...prev, { text, sender, timestamp: new Date() }]);
    });

    /* ----- MOCK BATTLE EVENTS ----- */
    socket.on("mock-request", () => {
      setMockPhase("incoming");
    });

    socket.on("mock-accept", () => {
      // Partner accepted — start countdown on my side too
      myScoreRef.current = null;
      partnerScoreRef.current = null;
      setMockPhase("countdown");
      startCountdown(3);
    });

    socket.on("mock-declined", () => {
      setMockPhase("idle");
    });

    socket.on("mock-partner-score", ({ score }) => {
      partnerScoreRef.current = score;
      checkAndResolveResult();
    });

    return () => {
      socket.off("signal");
      socket.off("waiting");
      socket.off("match-found");
      socket.off("partner-disconnect");
      socket.off("connect_error");
      socket.off("mock-request");
      socket.off("mock-accept");
      socket.off("mock-declined");
      socket.off("mock-partner-score");
      socket.off("chat-message");
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [socket, startCountdown, checkAndResolveResult]);

  const sendMessage = () => {
    if (!messageInput.trim() || !socket || !pcRef.current?.partnerId) return;
    const text = messageInput.trim();
    socket.emit("chat-message", { text });
    setMessages((prev) => [...prev, { text, sender: "me", timestamp: new Date() }]);
    setMessageInput("");
  };

  const handleNextPartner = () => {
    if (!socket) return;
    cleanupConnection();
    setStatus("Looking for a new partner...");
    setConnectionTimeout();
    socket.emit("skip");
  };

  /* =======================
     RENDER HELPERS
  ========================= */
  const renderMockOverlay = () => {
    /* Incoming request */
    if (mockPhase === "incoming") return (
      <div className="mock-overlay" role="dialog" aria-label="Mock battle request">
        <div className="mock-popup incoming-popup">
          <div className="mock-popup-icon">⚔️</div>
          <h3>Mock Battle Challenged!</h3>
          <p>Your partner wants to <strong>mock battle</strong> you.<br />
            The AI will score your expressions out of 10!</p>
          <div className="mock-popup-actions">
            <button className="mock-accept-btn" onClick={acceptMock} id="mock-accept-btn">
              ✅ Accept Battle
            </button>
            <button className="mock-decline-btn" onClick={declineMock} id="mock-decline-btn">
              ❌ Decline
            </button>
          </div>
        </div>
      </div>
    );

    /* Waiting for partner response */
    if (mockPhase === "requesting") return (
      <div className="mock-overlay">
        <div className="mock-popup requesting-popup">
          <div className="mock-spinner" />
          <h3>Challenge Sent!</h3>
          <p>Waiting for your partner to accept...</p>
          <button className="mock-cancel-btn" onClick={cancelMockRequest}>Cancel</button>
        </div>
      </div>
    );

    /* Countdown */
    if (mockPhase === "countdown") return (
      <div className="mock-overlay countdown-overlay">
        <div className="mock-popup countdown-popup">
          <p className="countdown-label">GET READY TO SMILE! 😁</p>
          <div className="countdown-number">{count}</div>
          <p className="countdown-hint">Face the camera — best expression wins!</p>
        </div>
      </div>
    );

    /* Scanning - No overlay, keep video feed clear */
    if (mockPhase === "scanning") return null;

    /* Result */
    if (mockPhase === "result" && mockResult) {
      const { myScore, partnerScore, winner } = mockResult;
      return (
        <div className="mock-overlay result-overlay">
          <div className="mock-popup result-popup">
            <div className="result-banner">
              {winner === "you" && <><div className="result-trophy">🏆</div><h2>YOU WIN!</h2></>}
              {winner === "partner" && <><div className="result-trophy">😤</div><h2>YOU LOSE!</h2></>}
              {winner === "tie" && <><div className="result-trophy">🤝</div><h2>TIE!</h2></>}
            </div>
            <div className="score-cards">
              <div className={`score-card ${winner === "you" ? "winner" : ""}`}>
                <span className="score-label">You</span>
                <span className="score-value">{myScore.overall}</span>
                <span className="score-max">/10</span>
                <div className="score-breakdown">
                  <div className="breakdown-item">🤫 Jawline: <strong>{myScore.jaw}</strong></div>
                  <div className="breakdown-item">✨ Aura: <strong>{myScore.aura}</strong></div>
                  <div className="breakdown-item">👁️ Eye Focus: <strong>{myScore.eye}</strong></div>
                </div>
              </div>
              <div className="score-vs">VS</div>
              <div className={`score-card ${winner === "partner" ? "winner" : ""}`}>
                <span className="score-label">Partner</span>
                <span className="score-value">{partnerScore.overall}</span>
                <span className="score-max">/10</span>
                <div className="score-breakdown">
                  <div className="breakdown-item">🤫 Jawline: <strong>{partnerScore.jaw}</strong></div>
                  <div className="breakdown-item">✨ Aura: <strong>{partnerScore.aura}</strong></div>
                  <div className="breakdown-item">👁️ Eye Focus: <strong>{partnerScore.eye}</strong></div>
                </div>
              </div>
            </div>
            {battleTip && (
              <p className="result-hint" style={{ fontWeight: 600, opacity: 0.95 }}>
                🧠 {battleTip}
              </p>
            )}
            <p className="result-hint">
              {getArchetype(vibeProfile)} • W:{vibeProfile.wins} L:{vibeProfile.losses} • Avg:{vibeProfile.avgOverall || myScore.overall}
            </p>
            <p className="result-hint">Result closes automatically…</p>
          </div>
        </div>
      );
    }

    return null;
  };

  /* =======================
     RENDER
  ========================= */
  return (
    <section className="videochat-section" id="videochat">
      {error && <div className="error-message" role="alert">⚠️ {error}</div>}

      <div className="video-wrapper">
        {/* Score Board */}
        {partnerConnected && (
          <div className="scoreboard" aria-label="Battle scoreboard">
            <div className="score-chip you-chip">
              <span>You</span>
              <strong>{myPoints}</strong>
            </div>
            <div className="score-chip-divider">⚔️</div>
            <div className="score-chip partner-chip">
              <span>Partner</span>
              <strong>{partnerPoints}</strong>
            </div>
          </div>
        )}

        {/* 7s Battle Timer Capsule */}
        {mockPhase === "scanning" && mockTimeRemaining !== null && (
          <div className="battle-timer-capsule">
            <span className="battle-timer-icon">⚡</span>
            <span>HOLD POSE: <strong>{mockTimeRemaining}s</strong></span>
          </div>
        )}

        {/* OmeTV Grid Layout */}
        <div className="ometv-layout">
          
          {/* LEFT COLUMN (Remote Video + Controls) */}
          <div className="ometv-column left-column">
            <div className={`video-box remote-video-box ${remoteStreamActive ? "active" : ""} ${mockPhase === "scanning" ? "battle-active" : ""}`}>
              {/* Camera Bezel HUD */}
              <div className="camera-hud">
                <span className={`camera-led ${remoteStreamActive ? "active" : ""}`} />
                <div className="hud-corners" />
              </div>
              
              {/* Skeleton Box (Always present in background) */}
              <div className="video-skeleton">
                <div className="skeleton-shimmer" />
                {!remoteStreamActive && partnerConnected ? (
                  <div className="mock-spinner" style={{ width: "32px", height: "32px", borderWidth: "3px", margin: "0 auto" }} />
                ) : (
                  <div className="skeleton-avatar">{(() => {
                    const t = JSON.parse(localStorage.getItem("catood_theme"));
                    const isCl = !t || (t.light === "#ebdcd0" && t.dark === "#8c6239");
                    return isCl ? "👤" : "🐱";
                  })()}</div>
                )}
              </div>
              
              {/* Video Feed (Fades in over skeleton once active) */}
              <video ref={remoteVideoRef} autoPlay playsInline className={`video-element ${remoteStreamActive ? "active" : ""}`} />
              
              {remoteStreamActive && (
                <span className="video-label">
                  Partner {partnerPoints > 0 ? `😤 ${partnerPoints}pts` : ""}
                </span>
              )}
            </div>



            {/* OmeTV Button Panel */}
            <div className="ometv-controls">
              {!started ? (
                <button onClick={handleStart} className="ometv-btn start-btn" id="start-matching-btn">
                  Start
                </button>
              ) : (
                <>
                  <button
                    onClick={handleNextPartner}
                    className="ometv-btn next-btn"
                    disabled={!partnerConnected}
                    id="next-partner-btn"
                  >
                    Next
                  </button>
                  <button onClick={handleEnd} className="ometv-btn stop-btn" id="end-chat-btn">
                    Stop
                  </button>
                </>
              )}

              {/* Render Mock Challenge button next to primary buttons */}
              {started && partnerConnected && mockPhase === "idle" && (
                <button
                  onClick={sendMockRequest}
                  className="ometv-btn mock-btn"
                  id="mock-battle-btn"
                  disabled={modelsLoading}
                >
                  {modelsLoading ? "⏳ Loading AI..." : "⚔️ Mock"}
                </button>
              )}

              <button className="ometv-btn info-btn" disabled>
                Country 🇮🇳
              </button>
              <button className="ometv-btn info-btn" disabled>
                I am 👦
              </button>
            </div>
          </div>

          {/* RIGHT COLUMN (Local Video + Chat/Disclaimer) */}
          <div className="ometv-column right-column">
            <div className={`video-box local-video-box ${localStreamActive ? "active" : ""} ${mockPhase === "scanning" ? "battle-active" : ""}`}>
              {/* Camera Bezel HUD */}
              <div className="camera-hud">
                <span className={`camera-led ${localStreamActive ? "active" : ""}`} />
                <div className="hud-corners" />
              </div>
              
              {/* Skeleton Box (Always present in background) */}
              <div className="video-skeleton">
                <div className="skeleton-shimmer" />
                <div className="skeleton-avatar">👤</div>
              </div>
              
              {/* Video Feed (Fades in over skeleton once active) */}
              <video ref={localVideoRef} autoPlay muted playsInline className={`video-element ${localStreamActive ? "active" : ""}`} />
              
              {localStreamActive && (
                <span className="video-label">You {myPoints > 0 ? `🔥 ${myPoints}pts` : ""}</span>
              )}
            </div>

            {/* OmeTV Chat Panel */}
            <div className="ometv-chat-panel">
              {/* Rules disclaimer banner */}
              <div className="ometv-disclaimer">
                <span className="disclaimer-icon">🛡️</span>
                <p>
                  By pressing "Start", you agree to our <span className="rules-link">rules</span>. Rule violators will be banned. Please keep your face visible in the camera frame.
                </p>
              </div>

              {/* Chat messages */}
              <div className="ometv-chat-messages" ref={chatMessagesRef}>
                {messages.length === 0 ? (
                  <div className="chat-empty-state">No messages yet.</div>
                ) : (
                  messages.map((msg, idx) => (
                    <div key={idx} className={`chat-message-wrapper ${msg.sender === "me" ? "sent" : "received"}`}>
                      <div className="chat-message-bubble">
                        <p className="chat-message-text">{msg.text}</p>
                      </div>
                    </div>
                  ))
                )}
              </div>

              {/* Message input */}
              <div className="ometv-chat-input-area">
                <input
                  type="text"
                  placeholder="Write a message..."
                  value={messageInput}
                  onChange={(e) => setMessageInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") sendMessage();
                  }}
                  id="chat-message-input"
                  disabled={!partnerConnected}
                />
              </div>
            </div>
          </div>
        </div>

        {/* Mock Overlay (portal-style, renders on top) */}
        {renderMockOverlay()}
      </div>
    </section>
  );
}
