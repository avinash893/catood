import React, { useState, useEffect } from "react";
import axios from "axios";
import "./MemeSection.css";
import { useNavigate } from "react-router-dom";

const API_BASE = import.meta.env.VITE_SERVER_URL || window.location.origin;

export default function MemeSection() {
  const [memes, setMemes] = useState([]);
  const [loadingMemes, setLoadingMemes] = useState(true);
  const navigate = useNavigate();

  const themeObj = JSON.parse(localStorage.getItem("catood_theme"));
  const isClassic = !themeObj || (themeObj.light === "#ebdcd0" && themeObj.dark === "#8c6239");

  useEffect(() => {
    fetchTrendingMemes();
  }, []);

  const fetchTrendingMemes = async () => {
    try {
      setLoadingMemes(true);
      const res = await axios.get(`${API_BASE}/memes/list`);
      // res.data is now paginated object { memes, currentPage, totalPages, ... }
      const memesArray = res.data.memes || [];
      const trending = [...memesArray]
        .sort((a, b) => (b.votes || 0) - (a.votes || 0))
        .slice(0, 6);
      setMemes(trending);
    } catch (err) {
      console.error("Error fetching memes:", err);
    } finally {
      setLoadingMemes(false);
    }
  };

  const downloadMeme = (memeUrl, caption) => {
    // Redirect to main gallery for points unlocking and high-quality download
    navigate("/memes");
  };

  const goToMemeGallery = () => {
    navigate("/memes");
  };

  return (
    <section className="meme-section" id="meme">
      <h2>🔥 {isClassic ? "Trending Memes" : "Trending Cat Memes"}</h2>
      {loadingMemes ? (
        <p className="loading">Loading memes...</p>
      ) : memes.length === 0 ? (
        <p className="no-memes">No memes yet. Be the first to upload! 🎉</p>
      ) : (
        <div className="meme-cards">
          {memes.map((meme) => (
            <div key={meme._id} className="meme-card">
              <div className="meme-image-wrapper">
                <img
                  src={`${API_BASE}${meme.url}`}
                  alt={meme.caption}
                  loading="lazy"
                />
                <div className="meme-overlay">
                  <button
                    className="download-btn-small"
                    onClick={() => downloadMeme(meme.url, meme.caption)}
                    title="Download"
                  >
                    ⬇️
                  </button>
                </div>
              </div>
              <div className="meme-info">
                <h3>{meme.caption}</h3>
                <div className="meme-stats">
                  <span className="votes">👍 {meme.votes || 0}</span>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
      <div className="view-all-btn-container">
        <button className="view-all-btn" onClick={goToMemeGallery}>
          View All Memes & Upload →
        </button>
      </div>
    </section>
  );
}
