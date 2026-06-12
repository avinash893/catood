import React, { useState, useEffect, useCallback } from "react";
import { auth } from "../firebase";
import "./AdminPage.css";

const API_BASE = import.meta.env.VITE_SERVER_URL || window.location.origin;

// ── List of admin UIDs (set VITE_ADMIN_UIDS=uid1,uid2 in .env) ──
const ADMIN_UIDS = (import.meta.env.VITE_ADMIN_UIDS || "")
  .split(",")
  .map((s) => s.trim())
  .filter(Boolean);

const CATEGORIES = ["Apparel", "Kitchen", "Home Decor", "Electronics", "Toys & Accessories", "General"];

const EMPTY_FORM = {
  name: "", image: "", price: "", affiliateLink: "",
  category: "General", description: "", rating: "4.5",
};

/* ==========================================
   ADMIN PAGE
=========================================== */
export default function AdminPage() {
  const [user, setUser] = useState(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [authChecked, setAuthChecked] = useState(false);

  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);
  const [successMsg, setSuccessMsg] = useState(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [modalMode, setModalMode] = useState("add"); // "add" | "edit"
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [formErrors, setFormErrors] = useState({});

  const [deleteConfirm, setDeleteConfirm] = useState(null); // product id to delete
  const [searchQ, setSearchQ] = useState("");
  const [filterCat, setFilterCat] = useState("All");

  /* ── Auth check ── */
  useEffect(() => {
    const unsub = auth.onAuthStateChanged((u) => {
      if (u) {
        setUser(u);
        const allowed = ADMIN_UIDS.length > 0 && ADMIN_UIDS.includes(u.uid);
        setIsAdmin(allowed);
      } else {
        setUser(null);
        setIsAdmin(false);
      }
      setAuthChecked(true);
    });
    return unsub;
  }, []);

  /* ── Fetch products ── */
  const fetchProducts = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`${API_BASE}/merchandise/list`);
      const data = await res.json();
      setProducts(data);
    } catch (e) {
      setError("Could not load products. Is the server running?");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (isAdmin) fetchProducts();
  }, [isAdmin, fetchProducts]);

  /* ── Get token ── */
  const getToken = async () => {
    if (!auth.currentUser) throw new Error("Not authenticated");
    return auth.currentUser.getIdToken();
  };

  /* ── Show success message ── */
  const showSuccess = (msg) => {
    setSuccessMsg(msg);
    setTimeout(() => setSuccessMsg(null), 3500);
  };

  /* ── Form validation ── */
  const validate = () => {
    const errs = {};
    if (!form.name.trim())         errs.name = "Name is required";
    if (!form.price.trim())        errs.price = "Price is required";
    if (!form.affiliateLink.trim()) errs.affiliateLink = "Affiliate link is required";
    if (form.affiliateLink && !form.affiliateLink.startsWith("http")) {
      errs.affiliateLink = "Must be a valid URL starting with http";
    }
    const r = parseFloat(form.rating);
    if (isNaN(r) || r < 0 || r > 5) errs.rating = "Rating must be 0–5";
    setFormErrors(errs);
    return Object.keys(errs).length === 0;
  };

  /* ── Open add modal ── */
  const openAdd = () => {
    setForm(EMPTY_FORM);
    setFormErrors({});
    setModalMode("add");
    setEditingId(null);
    setModalOpen(true);
  };

  /* ── Open edit modal ── */
  const openEdit = (p) => {
    setForm({
      name: p.name || "",
      image: p.image || "",
      price: p.price || "",
      affiliateLink: p.affiliateLink || "",
      category: p.category || "General",
      description: p.description || "",
      rating: String(p.rating || 4.5),
    });
    setFormErrors({});
    setModalMode("edit");
    setEditingId(p._id);
    setModalOpen(true);
  };

  /* ── Save (add or edit) ── */
  const handleSave = async () => {
    if (!validate()) return;
    setSaving(true);
    try {
      const token = await getToken();
      const body = { ...form, rating: parseFloat(form.rating) };
      const url = modalMode === "add"
        ? `${API_BASE}/merchandise/add`
        : `${API_BASE}/merchandise/update/${editingId}`;
      const method = modalMode === "add" ? "POST" : "PUT";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify(body),
      });

      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.message || "Save failed");
      }

      setModalOpen(false);
      fetchProducts();
      showSuccess(modalMode === "add" ? "✅ Product added!" : "✅ Product updated!");
    } catch (e) {
      setError(e.message);
    } finally {
      setSaving(false);
    }
  };

  /* ── Delete ── */
  const handleDelete = async (id) => {
    setSaving(true);
    try {
      const token = await getToken();
      const res = await fetch(`${API_BASE}/merchandise/delete/${id}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) throw new Error("Delete failed");
      setDeleteConfirm(null);
      fetchProducts();
      showSuccess("🗑️ Product deleted.");
    } catch (e) {
      setError(e.message);
    } finally {
      setSaving(false);
    }
  };

  /* ── Seed ── */
  const handleSeed = async () => {
    setSaving(true);
    try {
      const token = await getToken();
      const res = await fetch(`${API_BASE}/merchandise/seed`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      fetchProducts();
      showSuccess(`✅ ${data.message}`);
    } catch (e) {
      setError("Seed failed");
    } finally {
      setSaving(false);
    }
  };

  /* ── Filtered products ── */
  const filtered = products.filter((p) => {
    const matchCat = filterCat === "All" || p.category === filterCat;
    const matchQ = !searchQ || p.name.toLowerCase().includes(searchQ.toLowerCase());
    return matchCat && matchQ;
  });

  /* ==========================================
     RENDER — loading auth
  =========================================== */
  if (!authChecked) {
    return (
      <div className="admin-loading">
        <div className="loading-spinner" />
        <p>Checking authentication…</p>
      </div>
    );
  }

  /* ── Not logged in ── */
  if (!user) {
    return (
      <div className="admin-gate">
        <div className="admin-gate-card">
          <div className="admin-gate-icon">🔐</div>
          <h2>Admin Access</h2>
          <p>Please log in via the header to access the admin panel.</p>
        </div>
      </div>
    );
  }

  /* ── Not admin ── */
  if (!isAdmin) {
    return (
      <div className="admin-gate">
        <div className="admin-gate-card">
          <div className="admin-gate-icon">🚫</div>
          <h2>Access Denied</h2>
          <p>
            Your account (<code>{user.email}</code>) is not authorised as an admin.
            <br />Add your UID to <code>VITE_ADMIN_UIDS</code> in <code>.env.development</code>.
          </p>
          <code className="uid-display">Your UID: {user.uid}</code>
        </div>
      </div>
    );
  }

  /* ==========================================
     MAIN ADMIN UI
  =========================================== */
  return (
    <div className="admin-page">
      {/* ── Header bar ── */}
      <div className="admin-topbar">
        <div className="admin-topbar-left">
          <h1>🛠️ Shop Admin</h1>
          <span className="admin-user-chip">
            <img src={user.photoURL} alt="" />
            {user.displayName || user.email}
          </span>
        </div>
        <div className="admin-topbar-right">
          <button className="admin-btn-secondary" onClick={handleSeed} disabled={saving} id="seed-btn">
            🌱 Seed Default
          </button>
          <button className="admin-btn-primary" onClick={openAdd} id="add-product-btn">
            ＋ Add Product
          </button>
        </div>
      </div>

      {/* ── Toast messages ── */}
      {successMsg && <div className="admin-toast success" role="status">{successMsg}</div>}
      {error && (
        <div className="admin-toast error" role="alert">
          ⚠️ {error}
          <button onClick={() => setError(null)} aria-label="Dismiss">✕</button>
        </div>
      )}

      {/* ── Stats bar ── */}
      <div className="admin-stats">
        {["All", ...CATEGORIES].map((cat) => {
          const count = cat === "All" ? products.length : products.filter((p) => p.category === cat).length;
          return (
            <button
              key={cat}
              className={`admin-stat-chip ${filterCat === cat ? "active" : ""}`}
              onClick={() => setFilterCat(cat)}
            >
              {cat} <strong>{count}</strong>
            </button>
          );
        })}
      </div>

      {/* ── Search bar ── */}
      <div className="admin-search-row">
        <div className="admin-search-box">
          <span>🔍</span>
          <input
            type="text"
            placeholder="Search products…"
            value={searchQ}
            onChange={(e) => setSearchQ(e.target.value)}
            id="admin-search"
            aria-label="Search products"
          />
          {searchQ && <button onClick={() => setSearchQ("")} aria-label="Clear search">✕</button>}
        </div>
        <span className="admin-count">{filtered.length} product{filtered.length !== 1 ? "s" : ""}</span>
      </div>

      {/* ── Product Table ── */}
      {loading ? (
        <div className="admin-loading"><div className="loading-spinner" /><p>Loading…</p></div>
      ) : filtered.length === 0 ? (
        <div className="admin-empty">
          <p>No products found. {products.length === 0 ? "Click 🌱 Seed Default to populate." : "Try a different filter."}</p>
        </div>
      ) : (
        <div className="admin-table-wrapper">
          <table className="admin-table" role="table" aria-label="Products table">
            <thead>
              <tr>
                <th>Product</th>
                <th>Category</th>
                <th>Price</th>
                <th>Rating</th>
                <th>Affiliate Link</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((p) => (
                <tr key={p._id}>
                  <td className="product-cell">
                    <img
                      src={p.image || ""}
                      alt={p.name}
                      className="product-thumb"
                      onError={(e) => { e.target.style.display = "none"; }}
                    />
                    <div>
                      <strong>{p.name}</strong>
                      <span className="product-desc-preview">{p.description?.slice(0, 60)}…</span>
                    </div>
                  </td>
                  <td><span className="cat-badge">{p.category}</span></td>
                  <td className="price-cell">{p.price}</td>
                  <td className="rating-cell">⭐ {p.rating}</td>
                  <td className="link-cell">
                    <a href={p.affiliateLink} target="_blank" rel="noopener noreferrer" title={p.affiliateLink}>
                      {p.affiliateLink.length > 40 ? p.affiliateLink.slice(0, 40) + "…" : p.affiliateLink}
                    </a>
                  </td>
                  <td className="actions-cell">
                    <button className="edit-btn" onClick={() => openEdit(p)} title="Edit" aria-label={`Edit ${p.name}`}>
                      ✏️
                    </button>
                    <button
                      className="delete-btn-icon"
                      onClick={() => setDeleteConfirm(p._id)}
                      title="Delete"
                      aria-label={`Delete ${p.name}`}
                    >
                      🗑️
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* ── ADD / EDIT MODAL ── */}
      {modalOpen && (
        <div className="modal-overlay" onClick={(e) => e.target === e.currentTarget && setModalOpen(false)}>
          <div className="modal-card" role="dialog" aria-label={modalMode === "add" ? "Add product" : "Edit product"}>
            <div className="modal-header">
              <h2>{modalMode === "add" ? "＋ Add Product" : "✏️ Edit Product"}</h2>
              <button className="modal-close" onClick={() => setModalOpen(false)} aria-label="Close">✕</button>
            </div>

            <div className="modal-body">
              <div className="form-row">
                <FormField label="Product Name *" error={formErrors.name}>
                  <input
                    type="text"
                    placeholder="Cat Ear Headphones"
                    value={form.name}
                    onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                    id="form-name"
                  />
                </FormField>
                <FormField label="Category">
                  <select
                    value={form.category}
                    onChange={(e) => setForm((f) => ({ ...f, category: e.target.value }))}
                    id="form-category"
                  >
                    {CATEGORIES.map((c) => <option key={c}>{c}</option>)}
                  </select>
                </FormField>
              </div>

              <div className="form-row">
                <FormField label="Price *" error={formErrors.price}>
                  <input
                    type="text"
                    placeholder="₹999"
                    value={form.price}
                    onChange={(e) => setForm((f) => ({ ...f, price: e.target.value }))}
                    id="form-price"
                  />
                </FormField>
                <FormField label="Rating (0–5)" error={formErrors.rating}>
                  <input
                    type="number"
                    step="0.1"
                    min="0"
                    max="5"
                    value={form.rating}
                    onChange={(e) => setForm((f) => ({ ...f, rating: e.target.value }))}
                    id="form-rating"
                  />
                </FormField>
              </div>

              <FormField label="Amazon Affiliate Link *" error={formErrors.affiliateLink}>
                <input
                  type="url"
                  placeholder="https://www.amazon.in/dp/XXXX?tag=catood-21"
                  value={form.affiliateLink}
                  onChange={(e) => setForm((f) => ({ ...f, affiliateLink: e.target.value }))}
                  id="form-affiliate"
                />
              </FormField>

              <FormField label="Image URL">
                <input
                  type="url"
                  placeholder="https://images-na.ssl-images-amazon.com/images/…"
                  value={form.image}
                  onChange={(e) => setForm((f) => ({ ...f, image: e.target.value }))}
                  id="form-image"
                />
              </FormField>

              {form.image && (
                <div className="image-preview">
                  <img
                    src={form.image}
                    alt="Preview"
                    onError={(e) => { e.target.src = ""; e.target.style.display = "none"; }}
                  />
                </div>
              )}

              <FormField label="Description">
                <textarea
                  placeholder="Short product description…"
                  value={form.description}
                  rows={3}
                  onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
                  id="form-description"
                />
              </FormField>
            </div>

            <div className="modal-footer">
              <button className="admin-btn-secondary" onClick={() => setModalOpen(false)}>Cancel</button>
              <button className="admin-btn-primary" onClick={handleSave} disabled={saving} id="save-product-btn">
                {saving ? "Saving…" : modalMode === "add" ? "Add Product" : "Save Changes"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── DELETE CONFIRM MODAL ── */}
      {deleteConfirm && (
        <div className="modal-overlay" onClick={(e) => e.target === e.currentTarget && setDeleteConfirm(null)}>
          <div className="modal-card delete-confirm-card" role="alertdialog">
            <div className="delete-icon">🗑️</div>
            <h3>Delete this product?</h3>
            <p>This action cannot be undone.</p>
            <div className="modal-footer">
              <button className="admin-btn-secondary" onClick={() => setDeleteConfirm(null)}>Cancel</button>
              <button
                className="admin-btn-danger"
                onClick={() => handleDelete(deleteConfirm)}
                disabled={saving}
                id="confirm-delete-btn"
              >
                {saving ? "Deleting…" : "Yes, Delete"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

/* ── Reusable form field wrapper ── */
function FormField({ label, error, children }) {
  return (
    <div className={`form-field ${error ? "has-error" : ""}`}>
      <label>{label}</label>
      {children}
      {error && <span className="field-error">{error}</span>}
    </div>
  );
}
