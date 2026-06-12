import React, { useEffect, useState } from "react";
import axios from "axios";
import "./MemePage.css";
import { auth } from "../firebase";

const API_BASE = import.meta.env.VITE_SERVER_URL || window.location.origin;

function DegradedImage({ originalSrc, degradedSrc, alt, isDegraded, className }) {
  return (
    <img
      src={isDegraded ? degradedSrc : originalSrc}
      alt={alt}
      className={`${className} ${isDegraded ? "pixelated-degraded" : ""}`}
    />
  );
}

function MemePage() {
  const [memes, setMemes] = useState([]);
  const [showUploadPopup, setShowUploadPopup] = useState(false);

  const [caption, setCaption] = useState("");
  const [tags, setTags] = useState("");
  const [file, setFile] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [loadingMemes, setLoadingMemes] = useState(true);

  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [searchQuery, setSearchQuery] = useState("");
  const [tempSearchQuery, setTempSearchQuery] = useState("");

  const [userPoints, setUserPoints] = useState(0);
  const [unlockedMemes, setUnlockedMemes] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem("catood_unlocked_memes")) || [];
    } catch {
      return [];
    }
  });

  const user = JSON.parse(localStorage.getItem("catood_user"));

  const fetchUserPoints = async () => {
    if (!user) return;
    try {
      const token = await auth.currentUser.getIdToken();
      const res = await axios.get(`${API_BASE}/points/get`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      setUserPoints(res.data.points);
    } catch (err) {
      console.error("Error fetching user points:", err);
    }
  };

  useEffect(() => {
    fetchUserPoints();
  }, [user]);

  useEffect(() => {
    localStorage.setItem("catood_unlocked_memes", JSON.stringify(unlockedMemes));
  }, [unlockedMemes]);

  /* ======================
     FETCH MEMES
  ====================== */
  const fetchMemes = async (page = 1, search = "") => {
    try {
      setLoadingMemes(true);
      const res = await axios.get(`${API_BASE}/memes/list`, {
        params: {
          page,
          limit: 10,
          search
        }
      });
      setMemes(res.data.memes || []);
      setCurrentPage(res.data.currentPage || 1);
      setTotalPages(res.data.totalPages || 1);
    } catch (err) {
      console.error("Error fetching memes:", err);
      alert("Failed to load memes");
    } finally {
      setLoadingMemes(false);
    }
  };

  useEffect(() => {
    fetchMemes(currentPage, searchQuery);
  }, [currentPage, searchQuery]);

  /* ======================
     UPLOAD MEME
  ====================== */
  const handleUpload = async () => {
    if (!file) {
      alert("Please choose an image");
      return;
    }

    if (!caption.trim()) {
      alert("Please enter a caption");
      return;
    }

    setUploading(true);

    try {
      if (!auth.currentUser) {
        alert("Please sign in first");
        return;
      }

      const token = await auth.currentUser.getIdToken();

      const formData = new FormData();
      formData.append("meme", file);
      formData.append("caption", caption);
      formData.append("tags", tags); // comma separated

      await axios.post(`${API_BASE}/memes/upload`, formData, {
        headers: {
          Authorization: `Bearer ${token}`,
          // Content-Type is auto-set by FormData
        },
      });

      setShowUploadPopup(false);
      setCaption("");
      setTags("");
      setFile(null);
      alert("Meme uploaded successfully!");

      fetchMemes(1, ""); // go to page 1, clear search to show new upload
    } catch (err) {
      console.error("Upload error:", err);
      alert(err.response?.data?.message || "Upload failed");
    } finally {
      setUploading(false);
    }
  };

  /* ======================
     VOTE MEME
  ====================== */
  const voteMeme = async (memeId, voteType) => {
    if (!user) {
      alert("Please sign in to vote");
      return;
    }

    try {
      const token = await auth.currentUser.getIdToken();

      await axios.post(
        `${API_BASE}/memes/vote`,
        {
          memeId,
          type: voteType,
        },
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        },
      );

      fetchMemes(currentPage, searchQuery); // Refresh memes to show updated votes
    } catch (err) {
      console.error("Vote error:", err);
      alert("Vote failed");
    }
  };

  /* ======================
     DELETE MEME (OWNER ONLY)
  ====================== */
  const deleteMeme = async (id) => {
    if (!window.confirm("Delete this meme?")) return;

    try {
      const token = await auth.currentUser.getIdToken();

      await axios.delete(`${API_BASE}/memes/delete/${id}`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      fetchMemes(currentPage, searchQuery);
      alert("Meme deleted");
    } catch (err) {
      console.error("Delete error:", err);
      alert("Delete failed");
    }
  };

  /* ======================
     DOWNLOAD MEME
  ====================== */
  const downloadMeme = (memeUrl, caption) => {
    const link = document.createElement("a");
    link.href = `${API_BASE}${memeUrl}`;
    link.download = `${caption.replace(/\s+/g, "_")}.jpg`;
    link.click();
  };

  const handleDownloadAttempt = async (meme) => {
    if (!user) {
      alert("Please log in to unlock and download memes.");
      return;
    }

    const isUnlocked = unlockedMemes.includes(meme._id);

    if (isUnlocked) {
      downloadMeme(meme.url, meme.caption);
      return;
    }

    const confirmUnlock = window.confirm(
      `Unlock original quality and download this meme for 2 points?\nYour current balance: ${userPoints} points.`
    );

    if (!confirmUnlock) return;

    if (userPoints < 2) {
      alert("Insufficient points! Participate in Video Chat Mock Battles to earn more points.");
      return;
    }

    try {
      const token = await auth.currentUser.getIdToken();
      const res = await axios.post(
        `${API_BASE}/points/deduct`,
        { amount: 2 },
        { headers: { Authorization: `Bearer ${token}` } }
      );

      setUserPoints(res.data.points);
      setUnlockedMemes((prev) => [...prev, meme._id]);
      downloadMeme(meme.url, meme.caption);
    } catch (err) {
      console.error("Unlock error:", err);
      alert(err.response?.data?.error || "Failed to unlock meme.");
    }
  };

  const themeObj = JSON.parse(localStorage.getItem("catood_theme"));
  const isClassic = !themeObj || (themeObj.light === "#ebdcd0" && themeObj.dark === "#8c6239");

  return (
    <div className="meme-page">
      <h2>
        {isClassic ? "Trending Memes — Upload & Explore" : "Cat Memes 😹 — Upload & Explore"}
        {user && <span className="user-points-badge">💰 {userPoints} Points</span>}
      </h2>

      {/* Search Bar */}
      <div className="search-bar-container">
        <input
          type="text"
          placeholder="Search by caption, tag, or Meme ID (e.g. M123456)..."
          value={tempSearchQuery}
          onChange={(e) => setTempSearchQuery(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              setSearchQuery(tempSearchQuery);
              setCurrentPage(1);
            }
          }}
        />
        <button onClick={() => {
          setSearchQuery(tempSearchQuery);
          setCurrentPage(1);
        }} className="search-btn">
          🔍 Search
        </button>
        {searchQuery && (
          <button onClick={() => {
            setTempSearchQuery("");
            setSearchQuery("");
            setCurrentPage(1);
          }} className="clear-btn">
            Clear
          </button>
        )}
      </div>

      {loadingMemes && <p className="loading">Loading memes...</p>}

      <div className="meme-grid">
        {/* --- Upload Card (Always First) --- */}
        {user && !searchQuery && currentPage === 1 && (
          <div
            className="meme-card upload-card"
            onClick={() => setShowUploadPopup(true)}
          >
            <div className="upload-icon">＋</div>
            <p>Upload Meme</p>
          </div>
        )}

        {/* --- Public Memes --- */}
        {memes.map((meme) => (
          <div key={meme._id} className="meme-card">
            {meme.memeId && (
              <span className="meme-id-badge">{meme.memeId}</span>
            )}
            <div className="meme-card-img-wrapper">
              <DegradedImage
                originalSrc={`${API_BASE}${meme.url}`}
                degradedSrc={`${API_BASE}${meme.degradedUrl || meme.url}`}
                alt="meme"
                isDegraded={!unlockedMemes.includes(meme._id)}
              />
            </div>
            <p className="caption">{meme.caption}</p>

            {/* TAGS */}
            {meme.tags && meme.tags.length > 0 && (
              <div className="tags">
                {meme.tags.map((t, i) => (
                  <span key={i}>#{t}</span>
                ))}
              </div>
            )}

            {/* VOTES */}
            <div className="votes">
              <span className="vote-count">{meme.votes || 0} 👍</span>
            </div>

            {/* ACTION BUTTONS */}
            <div className="meme-actions">
              <button
                className="vote-up-btn"
                onClick={() => voteMeme(meme._id, "upvote")}
                disabled={!user}
                title="Upvote"
              >
                👍
              </button>
              <button
                className="vote-down-btn"
                onClick={() => voteMeme(meme._id, "downvote")}
                disabled={!user}
                title="Downvote"
              >
                👎
              </button>
              <button
                className="download-btn"
                onClick={() => handleDownloadAttempt(meme)}
                title={unlockedMemes.includes(meme._id) ? "Download original quality" : "Unlock & Download (2 points)"}
              >
                ⬇️ {unlockedMemes.includes(meme._id) ? "" : "🔑"}
              </button>

              {/* DELETE (OWNER ONLY) */}
              {user?.uid === meme.ownerId && (
                <button
                  className="delete-btn"
                  onClick={() => deleteMeme(meme._id)}
                  title="Delete"
                >
                  🗑️
                </button>
              )}
            </div>
          </div>
        ))}
      </div>

      {/* Pagination Controls */}
      {totalPages > 1 && (
        <div className="pagination-controls">
          <button
            disabled={currentPage === 1}
            onClick={() => setCurrentPage((p) => Math.max(p - 1, 1))}
            className="page-btn"
          >
            ◀ Previous
          </button>
          <span className="page-info">
            Page <strong>{currentPage}</strong> of {totalPages}
          </span>
          <button
            disabled={currentPage === totalPages}
            onClick={() => setCurrentPage((p) => Math.min(p + 1, totalPages))}
            className="page-btn"
          >
            Next ▶
          </button>
        </div>
      )}

      {/* --- Upload Popup --- */}
      {showUploadPopup && (
        <div className="upload-popup">
          <div className="popup-content">
            <h3>{isClassic ? "Upload Meme" : "Upload Meme 😺"}</h3>

            <input
              type="file"
              accept="image/*"
              onChange={(e) => setFile(e.target.files[0])}
            />
            {file && <p className="file-name">📷 {file.name}</p>}

            <input
              type="text"
              placeholder="Enter caption..."
              value={caption}
              onChange={(e) => setCaption(e.target.value)}
            />

            <input
              type="text"
              placeholder="Tags (cat, funny, dark) - comma separated"
              value={tags}
              onChange={(e) => setTags(e.target.value)}
            />

            <button
              className="upload-btn"
              onClick={handleUpload}
              disabled={uploading}
            >
              {uploading ? "Uploading..." : "Upload"}
            </button>

            <button
              className="cancel-btn"
              onClick={() => setShowUploadPopup(false)}
            >
              Cancel
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export default MemePage;
