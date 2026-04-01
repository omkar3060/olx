import React, { useState } from "react";
import axios from "axios";
import { useDropzone } from "react-dropzone";
import "./Sell.css";
import imageCompression from "browser-image-compression";
import AIListingAgent from "./AIListingAgent"; // ← new

const categories = [
  { name: "Cars", icon: "🚗" },
  { name: "Properties", icon: "🏠" },
  { name: "Mobiles", icon: "📱" },
  { name: "Jobs", icon: "💼" },
  { name: "Bikes", icon: "🚴‍♂️" },
  { name: "Electronics", icon: "💻" },
  { name: "Furniture", icon: "🛋️" },
  { name: "Fashion", icon: "👗" },
  { name: "Books", icon: "📚" },
  { name: "Pets", icon: "🐾" },
];

function Sell() {
  const [formData, setFormData] = useState({
    title: "",
    description: "",
    price: "",
    category: "",
    location: "",
    images: [],
  });

  // 1 = pick category, 2 = fill form, 0 = AI agent pre-step
  const [step, setStep] = useState(1);
  const [aiUsed, setAiUsed] = useState(false);
  const [aiBadge, setAiBadge] = useState(null); // small summary string

  // ── AI agent callback ────────────────────────────────────────────────────
  const handleListingReady = ({ title, description, category, price, tags, condition, imageFiles }) => {
    setFormData({
      title: title ?? "",
      description: description ?? "",
      price: String(price ?? ""),
      category: category ?? "",
      location: "",           // user still fills location
      images: imageFiles ?? [],
    });
    setAiUsed(true);
    setAiBadge(`"${title?.slice(0, 40)}…" · ₹${Number(price).toLocaleString("en-IN")} · ${category}`);
    setStep(2);
  };

  // ── form helpers ─────────────────────────────────────────────────────────
  const handleCategorySelect = (category) => {
    setFormData({ ...formData, category });
    setStep(2);
  };

  const handleDrop = async (acceptedFiles) => {
    for (const file of acceptedFiles) {
      if (formData.images.length >= 5) {
        alert("You can upload a maximum of 5 images.");
        return;
      }
      if (file.size > 3.75 * 1024 * 1024) {
        alert(`${file.name} exceeds the maximum allowed size of 3.75 MB.`);
        return;
      }
      try {
        const compressedFile = await imageCompression(file, {
          maxSizeMB: 1,
          maxWidthOrHeight: 1024,
        });
        setFormData((prev) => ({
          ...prev,
          images: [...prev.images, compressedFile],
        }));
      } catch (error) {
        console.error("Error compressing image:", error);
        alert("Failed to compress image. Please try again.");
      }
    }
  };

  const handleChange = (e) =>
    setFormData({ ...formData, [e.target.name]: e.target.value });

  const handleSubmit = async (e) => {
    e.preventDefault();

    const email = localStorage.getItem("userEmail");
    if (!email) {
      alert("You must be logged in to post an ad.");
      return;
    }

    const adData = new FormData();
    adData.append("title", formData.title);
    adData.append("description", formData.description);
    adData.append("price", formData.price);
    adData.append("category", formData.category);
    adData.append("location", formData.location);
    adData.append("email", email);
    formData.images.forEach((image) => adData.append("images", image));

    try {
      await axios.post("http://localhost:5000/api/ads", adData, {
        headers: { "Content-Type": "multipart/form-data" },
      });
      alert("Ad posted successfully!");
    } catch (error) {
      console.error("Error posting ad:", error);
      alert("Failed to post ad. Please try again.");
    }
  };

  const { getRootProps, getInputProps } = useDropzone({
    onDrop: handleDrop,
    accept: "image/*",
  });

  // ── render ───────────────────────────────────────────────────────────────
  return (
    <div className="sell-container">
      <h2>Post Your Ad</h2>

      {/* ── Step 1: Category picker — now has AI option at top ── */}
      {step === 1 && (
        <div className="category-selection">
          {/* AI Agent banner */}
          <div style={bannerStyles.wrapper}>
            <div style={bannerStyles.left}>
              <div style={bannerStyles.orb}>✨</div>
              <div>
                <div style={bannerStyles.title}>Try the AI Listing Agent</div>
                <div style={bannerStyles.sub}>
                  Upload photos and let AI generate your title, description, category &amp; price automatically.
                </div>
              </div>
            </div>
            <button
              style={bannerStyles.btn}
              onClick={() => setStep(0)}
            >
              Use AI →
            </button>
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: 12, margin: "22px 0 14px" }}>
            <div style={dividerLine} />
            <span style={{ fontSize: 12, color: "#9ca3af", whiteSpace: "nowrap", fontWeight: 600 }}>
              OR CHOOSE A CATEGORY
            </span>
            <div style={dividerLine} />
          </div>

          <h3 style={{ margin: "0 0 14px", fontSize: 15, color: "#374151" }}>Choose a Category</h3>
          <div className="categories-grid">
            {categories.map((cat) => (
              <div
                key={cat.name}
                className="category-card"
                onClick={() => handleCategorySelect(cat.name)}
              >
                <span className="category-icon">{cat.icon}</span>
                <p>{cat.name}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ── Step 0: AI Agent ── */}
      {step === 0 && (
        <div>
          <button
            style={backBtn}
            onClick={() => setStep(1)}
          >
            ← Back
          </button>
          <AIListingAgent onListingReady={handleListingReady} />
        </div>
      )}

      {/* ── Step 2: Ad form ── */}
      {step === 2 && (
        <form onSubmit={handleSubmit} className="ad-details-form">

          {/* AI-filled badge */}
          {aiUsed && aiBadge && (
            <div style={aiBadgeStyles.wrapper}>
              <span style={aiBadgeStyles.icon}>✨</span>
              <span style={aiBadgeStyles.text}>
                AI pre-filled this listing — <em>{aiBadge}</em>
              </span>
              <button
                type="button"
                style={aiBadgeStyles.dismiss}
                onClick={() => setAiUsed(false)}
              >
                ✕
              </button>
            </div>
          )}

          <p className="selected-category">
            Selected Category: <strong>{formData.category}</strong>
          </p>

          {/* Title */}
          <div className="form-group">
            <label htmlFor="title">Ad Title *</label>
            <input
              type="text"
              id="title"
              name="title"
              placeholder="Mention the key features of your item"
              value={formData.title}
              onChange={handleChange}
              required
              style={aiUsed ? aiFilledInput : {}}
            />
            {aiUsed && <span style={aiHint}>✨ AI suggested</span>}
          </div>

          {/* Description */}
          <div className="form-group">
            <label htmlFor="description">Description *</label>
            <textarea
              id="description"
              name="description"
              placeholder="Include condition, features, and reason for selling"
              maxLength="4096"
              value={formData.description}
              onChange={handleChange}
              required
              style={aiUsed ? aiFilledInput : {}}
            />
            <p className="char-counter">{`${formData.description.length} / 4096`}</p>
            {aiUsed && <span style={aiHint}>✨ AI suggested</span>}
          </div>

          {/* Price */}
          <div className="form-group">
            <label htmlFor="price">Price *</label>
            <div className="price-input-wrapper">
              <span className="currency-symbol">₹</span>
              <input
                type="number"
                id="price"
                name="price"
                placeholder="Enter price"
                value={formData.price}
                onChange={handleChange}
                required
                style={aiUsed ? aiFilledInput : {}}
              />
            </div>
            {aiUsed && <span style={aiHint}>✨ AI suggested — feel free to adjust</span>}
          </div>

          {/* Location */}
          <div className="form-group">
            <label htmlFor="location">Location *</label>
            <input
              type="text"
              id="location"
              name="location"
              placeholder="Enter location"
              value={formData.location}
              onChange={handleChange}
              required
            />
          </div>

          {/* Image Upload */}
          <div className="form-group image-upload">
            <label>Upload Images (Max: 5)</label>
            {aiUsed && formData.images.length > 0 && (
              <div style={{ ...aiHint, marginBottom: 8 }}>
                ✨ {formData.images.length} image{formData.images.length > 1 ? "s" : ""} imported from AI agent
              </div>
            )}
            <div {...getRootProps()} className="dropzone">
              <input {...getInputProps()} />
              <p>Drag and drop images here, or click to select files</p>
            </div>
            <div className="image-grid">
              {formData.images.map((file, index) => (
                <div className="image-box" key={index}>
                  <img
                    src={URL.createObjectURL(file)}
                    alt={`Preview ${index}`}
                    className="preview-image"
                  />
                </div>
              ))}
            </div>
          </div>

          <button type="submit" className="submit-btn">
            Post
          </button>
        </form>
      )}
    </div>
  );
}

export default Sell;

// ── inline styles ─────────────────────────────────────────────────────────────

const bannerStyles = {
  wrapper: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    background: "linear-gradient(135deg, #eef2ff 0%, #f5f3ff 100%)",
    border: "1.5px solid #c7d2fe",
    borderRadius: 16,
    padding: "16px 20px",
    gap: 16,
    flexWrap: "wrap",
  },
  left: { display: "flex", alignItems: "center", gap: 14, flex: 1 },
  orb: {
    width: 44,
    height: 44,
    borderRadius: "50%",
    background: "linear-gradient(135deg,#6366f1,#8b5cf6)",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    fontSize: 20,
    flexShrink: 0,
  },
  title: { fontWeight: 700, fontSize: 15, color: "#1e1b4b" },
  sub: { fontSize: 12.5, color: "#6b7280", marginTop: 2 },
  btn: {
    background: "linear-gradient(135deg,#6366f1,#8b5cf6)",
    color: "#fff",
    border: "none",
    borderRadius: 10,
    padding: "10px 22px",
    fontWeight: 700,
    fontSize: 14,
    cursor: "pointer",
    boxShadow: "0 3px 12px rgba(99,102,241,0.3)",
    whiteSpace: "nowrap",
  },
};

const dividerLine = {
  flex: 1,
  height: 1,
  background: "#e5e7eb",
};

const backBtn = {
  background: "transparent",
  border: "none",
  color: "#6366f1",
  fontWeight: 700,
  fontSize: 14,
  cursor: "pointer",
  padding: "0 0 16px",
  fontFamily: "inherit",
};

const aiFilledInput = {
  borderColor: "#a5b4fc",
  background: "#fafaff",
};

const aiHint = {
  fontSize: 11.5,
  color: "#6366f1",
  fontWeight: 600,
  marginTop: 3,
  display: "block",
};

const aiBadgeStyles = {
  wrapper: {
    display: "flex",
    alignItems: "center",
    gap: 10,
    background: "#eef2ff",
    border: "1px solid #c7d2fe",
    borderRadius: 10,
    padding: "10px 14px",
    marginBottom: 18,
  },
  icon: { fontSize: 16 },
  text: { flex: 1, fontSize: 13, color: "#4338ca" },
  dismiss: {
    background: "transparent",
    border: "none",
    color: "#9ca3af",
    cursor: "pointer",
    fontSize: 14,
    fontFamily: "inherit",
  },
};