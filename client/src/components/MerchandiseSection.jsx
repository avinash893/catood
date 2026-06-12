import React, { useState, useEffect } from "react";
import axios from "axios";
import "./MerchandiseSection.css";

const API_BASE = import.meta.env.VITE_SERVER_URL || window.location.origin;

export default function MerchandiseSection() {
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchProducts = async () => {
      try {
        const res = await axios.get(`${API_BASE}/merchandise/list`);
        if (res.data.length === 0) {
          // Attempt to seed if empty
          await axios.post(`${API_BASE}/merchandise/seed`);
          const reFetch = await axios.get(`${API_BASE}/merchandise/list`);
          setProducts(reFetch.data.slice(0, 3)); // Show top 3 on home
        } else {
          setProducts(res.data.slice(0, 3));
        }
      } catch (err) {
        console.error("Error fetching merch:", err);
      } finally {
        setLoading(false);
      }
    };

    fetchProducts();
  }, []);

  const themeObj = JSON.parse(localStorage.getItem("catood_theme"));
  const isClassic = !themeObj || (themeObj.light === "#ebdcd0" && themeObj.dark === "#8c6239");

  return (
    <section className="merchandise-section" id="merchandise">
      <h2>🛍️ {isClassic ? "Featured Merch" : "Featured Catood Merch"}</h2>

      {loading ? (
        <p className="loading">Loading products...</p>
      ) : (
        <div className="merchandise-cards">
          {products.map((p) => (
            <div key={p._id} className="merch-card box">
              <div className="merch-img-wrapper">
                <img src={p.image} alt={p.name} />
              </div>
              <div className="merch-info">
                <h3>{p.name}</h3>
                <p className="price">{p.price}</p>
                <a
                  href={p.affiliateLink}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="buy-btn"
                >
                  Buy on Amazon 🛒
                </a>
              </div>
            </div>
          ))}
        </div>
      )}
      
      <div className="view-all-btn-container">
        <a href="/merchandise" className="view-all-btn">
          View All Merchandise →
        </a>
      </div>
    </section>
  );
}
