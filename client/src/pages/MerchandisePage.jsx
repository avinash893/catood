import React, { useState, useEffect } from "react";
import "./MerchandisePage.css";

const API_BASE = import.meta.env.VITE_SERVER_URL || window.location.origin;

const categories = ["All", "Apparel", "Kitchen", "Home Decor", "Electronics", "Toys & Accessories"];

export default function MerchandisePage() {
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeCategory, setActiveCategory] = useState("All");
  const [error, setError] = useState(null);
  const [seedingDone, setSeedingDone] = useState(false);

  useEffect(() => {
    fetchProducts();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const fetchProducts = async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await fetch(`${API_BASE}/merchandise/list`);
      if (!res.ok) throw new Error(`Server error: ${res.status}`);
      const data = await res.json();

      if (data.length === 0 && !seedingDone) {
        // Auto-seed if empty
        await fetch(`${API_BASE}/merchandise/seed`, { method: "POST" });
        setSeedingDone(true);
        const refetch = await fetch(`${API_BASE}/merchandise/list`);
        const seeded = await refetch.json();
        setProducts(seeded);
      } else {
        setProducts(data);
      }
    } catch (err) {
      console.error("Error fetching merch:", err);
      setError("Could not load products. Please make sure the server is running.");
    } finally {
      setLoading(false);
    }
  };

  const filteredProducts =
    activeCategory === "All"
      ? products
      : products.filter((p) => p.category === activeCategory);

  const renderStars = (rating = 4.5) => {
    const full = Math.floor(rating);
    const half = rating % 1 >= 0.5 ? 1 : 0;
    const empty = 5 - full - half;
    return (
      <>
        {"★".repeat(full)}
        {half ? "½" : ""}
        {"☆".repeat(empty)}
      </>
    );
  };

  const themeObj = JSON.parse(localStorage.getItem("catood_theme"));
  const isClassic = !themeObj || (themeObj.light === "#ebdcd0" && themeObj.dark === "#8c6239");

  return (
    <div className="merchandise-page">
      {/* Hero Banner */}
      <div className="merch-hero">
        <div className="merch-hero-content">
          <span className="merch-hero-badge">Amazon Affiliate Shop</span>
          <h1>{isClassic ? "Aura Market 🛍️" : "Catood Market 🛍️"}</h1>
          <p>{isClassic ? "Hand-picked premium goodies from Amazon — style and quality for everyone!" : "Hand-picked cat-themed goodies from Amazon — purr-fect for every cat lover!"}</p>
        </div>
        <div className="merch-hero-cats" aria-hidden="true">{isClassic ? "✨ 👑 💎" : "🐱 🐾 🐈"}</div>
      </div>

      {/* Category Tabs */}
      <div className="category-tabs-wrapper">
        <div className="category-tabs" role="tablist" aria-label="Product categories">
          {categories.map((cat) => (
            <button
              key={cat}
              role="tab"
              aria-selected={activeCategory === cat}
              className={`tab ${activeCategory === cat ? "active" : ""}`}
              onClick={() => setActiveCategory(cat)}
              id={`tab-${cat.toLowerCase().replace(/\s+/g, "-")}`}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      {/* Affiliate Disclosure */}
      <div className="merch-disclosure">
        <span>ℹ️</span>
        <p>
          As an Amazon Associate, {isClassic ? "Aura" : "Catood"} earns from qualifying purchases. Prices may vary.
        </p>
      </div>

      {/* Content Area */}
      {loading ? (
        <div className="loading-block">
          <div className="loading-spinner" />
          <span>{isClassic ? "Fetching goodies..." : "Fetching cat goodies..."}</span>
        </div>
      ) : error ? (
        <div className="merch-error">
          <p>{error}</p>
          <button className="retry-btn" onClick={fetchProducts}>Try Again</button>
        </div>
      ) : filteredProducts.length === 0 ? (
        <div className="empty-state">
          <span>😿</span>
          <p>No products found in this category.</p>
        </div>
      ) : (
        <div className="product-grid">
          {filteredProducts.map((p) => (
            <article key={p._id} className="product-card box">
              {/* Badge */}
              <div className="product-badge">{p.category}</div>

              {/* Image */}
              <div className="product-img">
                <img
                  src={p.image}
                  alt={p.name}
                  loading="lazy"
                  onError={(e) => {
                    e.target.src = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='400' height='250'%3E%3Crect fill='%23f0f0f0' width='400' height='250'/%3E%3Ctext x='50%25' y='50%25' dominant-baseline='middle' text-anchor='middle' font-family='sans-serif' font-size='48'%3E🐱%3C/text%3E%3C/svg%3E";
                  }}
                />
              </div>

              {/* Details */}
              <div className="product-details">
                <h3 className="product-name">{p.name}</h3>

                {/* Rating */}
                <div className="product-rating" title={`${p.rating || 4.5} out of 5 stars`}>
                  <span className="stars">{renderStars(p.rating)}</span>
                  <span className="rating-value">({p.rating || 4.5})</span>
                </div>

                <p className="product-desc">{p.description}</p>

                <div className="product-bottom">
                  <span className="product-price">{p.price}</span>
                  <a
                    href={p.affiliateLink}
                    target="_blank"
                    rel="noopener noreferrer sponsored"
                    className="amazon-btn"
                    id={`buy-${p._id}`}
                  >
                    <span className="amazon-icon">🛒</span>
                    View on Amazon
                  </a>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
