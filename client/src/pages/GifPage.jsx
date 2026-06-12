import React, { useState, useEffect } from "react";
import "./GifPage.css";

function GifPage() {
  const [gifs, setGifs] = useState([]);

  useEffect(() => {
    // Vite glob with eager:true returns module objects for JS/TS,
    // but for static assets (images) it returns the URL string directly.
    const images = import.meta.glob(
      "../assets/gifs/*.{gif,png,jpg,jpeg,webp}",
      { eager: true, query: "?url", import: "default" }
    );

    const gifArray = Object.entries(images).map(([path, src], index) => ({
      id: index + 1,
      // strip directory + extension for a clean title
      title: path.split("/").pop().replace(/\.[^.]+$/, "").replace(/[-_]/g, " "),
      src: src,
    }));

    setGifs(gifArray);
  }, []);

  const themeObj = JSON.parse(localStorage.getItem("catood_theme"));
  const isClassic = !themeObj || (themeObj.light === "#ebdcd0" && themeObj.dark === "#8c6239");

  return (
    <div className="gif-page">
      <div className="gif-hero">
        <h1>{isClassic ? "Funny Reaction GIFs 🎬" : "Funny Cat GIFs 🐱🎬"}</h1>
        <p>{isClassic ? "The internet's finest viral moments, all in one place!" : "The purrfect place for the internet's finest cat moments!"}</p>
      </div>

      {gifs.length === 0 ? (
        <div className="gif-empty">
          <p>{isClassic ? "😢" : "😿"} No GIFs yet — add some <code>.gif</code> files to <code>src/assets/gifs/</code></p>
        </div>
      ) : (
        <div className="gif-grid">
          {gifs.map((gif) => (
            <div key={gif.id} className="gif-card">
              <img src={gif.src} alt={gif.title} loading="lazy" />
              <p className="gif-title">{gif.title}</p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default GifPage;
