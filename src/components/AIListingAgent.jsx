import React, { useState, useCallback } from "react";
import { useDropzone } from "react-dropzone";
import imageCompression from "browser-image-compression";

// ── helpers ──────────────────────────────────────────────────────────────────

const fileToBase64 = (file) =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result.split(",")[1]);
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });

const CATEGORIES = [
  "Cars", "Properties", "Mobiles", "Jobs",
  "Bikes", "Electronics", "Furniture", "Fashion", "Books", "Pets",
];

// ── component ─────────────────────────────────────────────────────────────────

export default function AIListingAgent({ onListingReady }) {
  const [images, setImages] = useState([]);          // { file, preview, base64 }
  const [generating, setGenerating] = useState(false);
  const [progress, setProgress] = useState("");
  const [result, setResult] = useState(null);        // { title, description, category, price, tags }
  const [error, setError] = useState("");
  const [editMode, setEditMode] = useState(false);
  const [edited, setEdited] = useState(null);

  // ── drop zone ──────────────────────────────────────────────────────────────
  const onDrop = useCallback(async (accepted) => {
    if (images.length + accepted.length > 5) {
      setError("Maximum 5 images allowed.");
      return;
    }
    setError("");

    const newImages = await Promise.all(
      accepted.slice(0, 5 - images.length).map(async (file) => {
        const compressed = await imageCompression(file, {
          maxSizeMB: 1,
          maxWidthOrHeight: 1024,
        });
        const base64 = await fileToBase64(compressed);
        return {
          file: compressed,
          preview: URL.createObjectURL(compressed),
          base64,
          contentType: compressed.type,
        };
      })
    );

    setImages((prev) => [...prev, ...newImages]);
    setResult(null);
  }, [images]);

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: { "image/*": [] },
    maxFiles: 5,
  });

  const removeImage = (idx) => {
    setImages((prev) => prev.filter((_, i) => i !== idx));
    setResult(null);
  };

  // ── AI generation ──────────────────────────────────────────────────────────
  const generate = async () => {
    if (images.length === 0) {
      setError("Upload at least one image to analyse.");
      return;
    }
    setError("");
    setGenerating(true);
    setResult(null);

    const steps = [
      "Scanning your images with vision AI…",
      "Identifying product features and condition…",
      "Researching competitive pricing…",
      "Crafting title & description…",
      "Finalising category and tags…",
    ];
    let s = 0;
    const ticker = setInterval(() => {
      setProgress(steps[Math.min(s++, steps.length - 1)]);
    }, 1200);

    try {
      // Build content array: one image block per uploaded photo
      const imageBlocks = images.map((img) => ({
        type: "image",
        source: {
          type: "base64",
          media_type: img.contentType,
          data: img.base64,
        },
      }));

      const systemPrompt = `You are an expert marketplace listing assistant for an OLX-style classifieds platform in India.
Analyse the provided product image(s) and return ONLY a valid JSON object — no preamble, no markdown fences.

JSON shape:
{
  "title": "string (max 80 chars, punchy, SEO-friendly)",
  "description": "string (150-300 chars, highlight key features, condition, why to buy)",
  "category": "one of: Cars | Properties | Mobiles | Jobs | Bikes | Electronics | Furniture | Fashion | Books | Pets",
  "price": number (realistic INR price for Indian secondhand market),
  "priceRationale": "string (1 sentence explaining the price estimate)",
  "tags": ["string", "string", "string"] (3-5 relevant search tags),
  "condition": "New | Like New | Good | Fair | Poor"
}`;

      const response = await fetch("http://localhost:5000/api/claude", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          model: "openrouter/free",
          max_tokens: 1000,
          system: systemPrompt,
          messages: [
            {
              role: "user",
              content: [
                ...imageBlocks,
                {
                  type: "text",
                  text: "Analyse the product in these images and return the JSON listing data.",
                },
              ],
            },
          ],
        }),
      });

      const data = await response.json();
      const raw = data.choices?.[0]?.message?.content ?? "";

      // Strip any accidental markdown fences
      const clean = raw.replace(/```json|```/g, "").trim();
      const parsed = JSON.parse(clean);

      clearInterval(ticker);
      setProgress("");
      setResult(parsed);
      setEdited({ ...parsed });
    } catch (err) {
      clearInterval(ticker);
      setProgress("");
      setError("AI analysis failed. Please try again or fill the form manually.");
      console.error(err);
    } finally {
      setGenerating(false);
    }
  };

  // ── use listing ────────────────────────────────────────────────────────────
  const useListing = () => {
    if (!onListingReady) return;
    onListingReady({
      ...(editMode ? edited : result),
      imageFiles: images.map((i) => i.file),
    });
  };

  const handleEdit = (field, val) =>
    setEdited((prev) => ({ ...prev, [field]: val }));

  const active = editMode ? edited : result;

  // ── render ─────────────────────────────────────────────────────────────────
  return (
    <div style={styles.wrapper}>
      {/* ── Header ── */}
      <div style={styles.header}>
        <div style={styles.headerLeft}>
          <div style={styles.aiOrb}>
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none">
              <path d="M12 2L13.8 8.2L20 10L13.8 11.8L12 18L10.2 11.8L4 10L10.2 8.2L12 2Z"
                fill="#fff" opacity="0.9" />
              <path d="M19 15L19.9 17.6L22.5 18.5L19.9 19.4L19 22L18.1 19.4L15.5 18.5L18.1 17.6L19 15Z"
                fill="#fff" opacity="0.6" />
            </svg>
          </div>
          <div>
            <div style={styles.headerTitle}>AI Listing Agent</div>
            <div style={styles.headerSub}>Upload photos → get a complete listing in seconds</div>
          </div>
        </div>
        <div style={styles.badge}>BETA</div>
      </div>

      {/* ── Dropzone ── */}
      <div
        {...getRootProps()}
        style={{
          ...styles.dropzone,
          ...(isDragActive ? styles.dropzoneActive : {}),
        }}
      >
        <input {...getInputProps()} />
        <div style={styles.dropIcon}>
          <svg width="40" height="40" viewBox="0 0 24 24" fill="none">
            <path d="M4 16L8.586 11.414C9.367 10.633 10.633 10.633 11.414 11.414L16 16M14 14L15.586 12.414C16.367 11.633 17.633 11.633 18.414 12.414L20 14M14 8H14.01M6 20H18C19.105 20 20 19.105 20 18V6C20 4.895 19.105 4 18 4H6C4.895 4 4 4.895 4 6V18C4 19.105 4.895 20 6 20Z"
              stroke="#6366f1" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </div>
        {isDragActive
          ? <p style={styles.dropText}>Drop images here…</p>
          : <p style={styles.dropText}>Drag & drop product photos, or <span style={styles.dropLink}>browse</span></p>
        }
        <p style={styles.dropHint}>JPG, PNG, GIF — up to 5 images, 3.75 MB each</p>
      </div>

      {/* ── Thumbnails ── */}
      {images.length > 0 && (
        <div style={styles.thumbRow}>
          {images.map((img, i) => (
            <div key={i} style={styles.thumb}>
              <img src={img.preview} alt="" style={styles.thumbImg} />
              <button style={styles.thumbRemove} onClick={() => removeImage(i)}>×</button>
            </div>
          ))}
          {images.length < 5 && (
            <div {...getRootProps()} style={styles.thumbAdd}>
              <input {...getInputProps()} />
              <span style={{ fontSize: 24, color: "#6366f1" }}>+</span>
            </div>
          )}
        </div>
      )}

      {/* ── Error ── */}
      {error && <div style={styles.errorBox}>{error}</div>}

      {/* ── Generate Button ── */}
      {!result && (
        <button
          style={{
            ...styles.genBtn,
            ...(generating || images.length === 0 ? styles.genBtnDisabled : {}),
          }}
          onClick={generate}
          disabled={generating || images.length === 0}
        >
          {generating ? (
            <span style={styles.genBtnInner}>
              <span style={styles.spinner} />
              {progress || "Analysing…"}
            </span>
          ) : (
            <span style={styles.genBtnInner}>
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" style={{ marginRight: 8 }}>
                <path d="M12 2L13.8 8.2L20 10L13.8 11.8L12 18L10.2 11.8L4 10L10.2 8.2L12 2Z"
                  fill="currentColor" />
              </svg>
              Generate Listing with AI
            </span>
          )}
        </button>
      )}

      {/* ── Result Card ── */}
      {result && active && (
        <div style={styles.resultCard}>
          <div style={styles.resultHeader}>
            <span style={styles.resultHeaderText}>✨ AI Generated Listing</span>
            <button
              style={styles.editToggle}
              onClick={() => setEditMode((e) => !e)}
            >
              {editMode ? "✓ Done editing" : "✏ Edit"}
            </button>
          </div>

          <div style={styles.grid2}>
            {/* Title */}
            <div style={{ ...styles.field, gridColumn: "1 / -1" }}>
              <label style={styles.label}>Title</label>
              {editMode ? (
                <input
                  style={styles.input}
                  value={edited.title}
                  onChange={(e) => handleEdit("title", e.target.value)}
                />
              ) : (
                <div style={styles.fieldValue}>{active.title}</div>
              )}
            </div>

            {/* Category */}
            <div style={styles.field}>
              <label style={styles.label}>Category</label>
              {editMode ? (
                <select
                  style={styles.input}
                  value={edited.category}
                  onChange={(e) => handleEdit("category", e.target.value)}
                >
                  {CATEGORIES.map((c) => (
                    <option key={c}>{c}</option>
                  ))}
                </select>
              ) : (
                <div style={styles.pill}>{active.category}</div>
              )}
            </div>

            {/* Condition */}
            <div style={styles.field}>
              <label style={styles.label}>Condition</label>
              {editMode ? (
                <select
                  style={styles.input}
                  value={edited.condition}
                  onChange={(e) => handleEdit("condition", e.target.value)}
                >
                  {["New", "Like New", "Good", "Fair", "Poor"].map((c) => (
                    <option key={c}>{c}</option>
                  ))}
                </select>
              ) : (
                <div style={{ ...styles.pill, background: conditionColor(active.condition) }}>
                  {active.condition}
                </div>
              )}
            </div>

            {/* Price */}
            <div style={styles.field}>
              <label style={styles.label}>Suggested Price (₹)</label>
              {editMode ? (
                <input
                  style={styles.input}
                  type="number"
                  value={edited.price}
                  onChange={(e) => handleEdit("price", Number(e.target.value))}
                />
              ) : (
                <div style={styles.priceValue}>₹ {active.price?.toLocaleString("en-IN")}</div>
              )}
              <div style={styles.rationale}>💡 {active.priceRationale}</div>
            </div>

            {/* Tags */}
            <div style={styles.field}>
              <label style={styles.label}>Search Tags</label>
              <div style={styles.tagRow}>
                {active.tags?.map((t, i) => (
                  <span key={i} style={styles.tag}>{t}</span>
                ))}
              </div>
            </div>

            {/* Description */}
            <div style={{ ...styles.field, gridColumn: "1 / -1" }}>
              <label style={styles.label}>Description</label>
              {editMode ? (
                <textarea
                  style={{ ...styles.input, minHeight: 90, resize: "vertical" }}
                  value={edited.description}
                  onChange={(e) => handleEdit("description", e.target.value)}
                />
              ) : (
                <div style={styles.descValue}>{active.description}</div>
              )}
            </div>
          </div>

          {/* Actions */}
          <div style={styles.actionRow}>
            <button
              style={styles.regenerateBtn}
              onClick={() => { setResult(null); setEdited(null); setEditMode(false); }}
            >
              ↺ Regenerate
            </button>
            <button style={styles.useBtn} onClick={useListing}>
              Use This Listing →
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

// ── utils ──────────────────────────────────────────────────────────────────────

function conditionColor(c) {
  const map = {
    "New": "#d1fae5",
    "Like New": "#a7f3d0",
    "Good": "#fef9c3",
    "Fair": "#fed7aa",
    "Poor": "#fee2e2",
  };
  return map[c] ?? "#f3f4f6";
}

// ── styles ─────────────────────────────────────────────────────────────────────

const styles = {
  wrapper: {
    background: "linear-gradient(135deg, #f0f0ff 0%, #fafafa 60%, #fff7ed 100%)",
    border: "1.5px solid #e0e0f8",
    borderRadius: 20,
    padding: "28px 28px 24px",
    marginBottom: 32,
    fontFamily: "'DM Sans', 'Segoe UI', sans-serif",
    boxShadow: "0 4px 32px rgba(99,102,241,0.08)",
  },
  header: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 20,
  },
  headerLeft: { display: "flex", alignItems: "center", gap: 12 },
  aiOrb: {
    width: 44,
    height: 44,
    borderRadius: "50%",
    background: "linear-gradient(135deg, #6366f1, #8b5cf6)",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    boxShadow: "0 4px 14px rgba(99,102,241,0.4)",
    flexShrink: 0,
  },
  headerTitle: {
    fontWeight: 700,
    fontSize: 17,
    color: "#1e1b4b",
    letterSpacing: "-0.01em",
  },
  headerSub: { fontSize: 12.5, color: "#6b7280", marginTop: 1 },
  badge: {
    fontSize: 10,
    fontWeight: 700,
    letterSpacing: "0.12em",
    background: "linear-gradient(135deg,#6366f1,#8b5cf6)",
    color: "#fff",
    padding: "3px 10px",
    borderRadius: 99,
  },

  dropzone: {
    border: "2px dashed #c7d2fe",
    borderRadius: 14,
    padding: "28px 20px",
    textAlign: "center",
    cursor: "pointer",
    background: "#fafaff",
    transition: "all 0.2s",
  },
  dropzoneActive: {
    borderColor: "#6366f1",
    background: "#eef2ff",
  },
  dropIcon: { marginBottom: 10 },
  dropText: {
    margin: 0,
    fontSize: 14.5,
    color: "#374151",
    fontWeight: 500,
  },
  dropLink: { color: "#6366f1", fontWeight: 600 },
  dropHint: { margin: "6px 0 0", fontSize: 12, color: "#9ca3af" },

  thumbRow: {
    display: "flex",
    gap: 10,
    marginTop: 16,
    flexWrap: "wrap",
  },
  thumb: {
    position: "relative",
    width: 76,
    height: 76,
    borderRadius: 10,
    overflow: "hidden",
    border: "2px solid #e0e7ff",
  },
  thumbImg: { width: "100%", height: "100%", objectFit: "cover" },
  thumbRemove: {
    position: "absolute",
    top: 2,
    right: 4,
    background: "rgba(0,0,0,0.55)",
    color: "#fff",
    border: "none",
    borderRadius: "50%",
    width: 20,
    height: 20,
    fontSize: 13,
    cursor: "pointer",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    lineHeight: 1,
  },
  thumbAdd: {
    width: 76,
    height: 76,
    borderRadius: 10,
    border: "2px dashed #c7d2fe",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    cursor: "pointer",
    background: "#fafaff",
  },

  errorBox: {
    marginTop: 12,
    padding: "10px 14px",
    background: "#fef2f2",
    border: "1px solid #fecaca",
    borderRadius: 10,
    color: "#b91c1c",
    fontSize: 13,
  },

  genBtn: {
    marginTop: 20,
    width: "100%",
    padding: "14px 20px",
    background: "linear-gradient(135deg, #6366f1, #8b5cf6)",
    color: "#fff",
    border: "none",
    borderRadius: 12,
    fontSize: 15,
    fontWeight: 700,
    cursor: "pointer",
    transition: "opacity 0.2s, transform 0.15s",
    boxShadow: "0 4px 16px rgba(99,102,241,0.35)",
  },
  genBtnDisabled: { opacity: 0.5, cursor: "not-allowed" },
  genBtnInner: { display: "flex", alignItems: "center", justifyContent: "center" },

  spinner: {
    width: 16,
    height: 16,
    border: "2.5px solid rgba(255,255,255,0.3)",
    borderTop: "2.5px solid #fff",
    borderRadius: "50%",
    animation: "spin 0.8s linear infinite",
    marginRight: 10,
    display: "inline-block",
  },

  resultCard: {
    marginTop: 20,
    background: "#fff",
    border: "1.5px solid #e0e7ff",
    borderRadius: 16,
    overflow: "hidden",
    boxShadow: "0 2px 16px rgba(99,102,241,0.07)",
  },
  resultHeader: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    padding: "12px 18px",
    background: "linear-gradient(135deg,#eef2ff,#f5f3ff)",
    borderBottom: "1px solid #e0e7ff",
  },
  resultHeaderText: {
    fontWeight: 700,
    fontSize: 14,
    color: "#4338ca",
    letterSpacing: "-0.01em",
  },
  editToggle: {
    background: "transparent",
    border: "1px solid #a5b4fc",
    color: "#4f46e5",
    borderRadius: 8,
    padding: "4px 12px",
    fontSize: 12.5,
    fontWeight: 600,
    cursor: "pointer",
  },

  grid2: {
    display: "grid",
    gridTemplateColumns: "1fr 1fr",
    gap: "14px 20px",
    padding: "18px 18px 4px",
  },
  field: { display: "flex", flexDirection: "column", gap: 5 },
  label: {
    fontSize: 11,
    fontWeight: 700,
    textTransform: "uppercase",
    letterSpacing: "0.06em",
    color: "#6b7280",
  },
  fieldValue: {
    fontSize: 14.5,
    fontWeight: 600,
    color: "#111827",
    lineHeight: 1.4,
  },
  descValue: {
    fontSize: 13.5,
    color: "#374151",
    lineHeight: 1.65,
    background: "#f9fafb",
    padding: "10px 12px",
    borderRadius: 8,
  },
  priceValue: {
    fontSize: 22,
    fontWeight: 800,
    color: "#16a34a",
    letterSpacing: "-0.02em",
  },
  rationale: {
    fontSize: 11.5,
    color: "#6b7280",
    fontStyle: "italic",
    marginTop: 2,
    lineHeight: 1.5,
  },
  pill: {
    display: "inline-block",
    background: "#eef2ff",
    color: "#4338ca",
    borderRadius: 99,
    padding: "3px 12px",
    fontSize: 12.5,
    fontWeight: 600,
    width: "fit-content",
  },
  tagRow: { display: "flex", gap: 6, flexWrap: "wrap" },
  tag: {
    background: "#f3f4f6",
    color: "#374151",
    borderRadius: 99,
    padding: "2px 10px",
    fontSize: 12,
    fontWeight: 500,
  },
  input: {
    width: "100%",
    padding: "8px 10px",
    border: "1.5px solid #e0e7ff",
    borderRadius: 8,
    fontSize: 13.5,
    fontFamily: "inherit",
    outline: "none",
    boxSizing: "border-box",
    color: "#111827",
    background: "#fafaff",
  },

  actionRow: {
    display: "flex",
    gap: 12,
    padding: "14px 18px 18px",
  },
  regenerateBtn: {
    flex: 1,
    padding: "11px",
    background: "#f5f3ff",
    border: "1.5px solid #c7d2fe",
    borderRadius: 10,
    color: "#4f46e5",
    fontWeight: 700,
    fontSize: 13.5,
    cursor: "pointer",
    fontFamily: "inherit",
  },
  useBtn: {
    flex: 2,
    padding: "11px",
    background: "linear-gradient(135deg,#6366f1,#8b5cf6)",
    border: "none",
    borderRadius: 10,
    color: "#fff",
    fontWeight: 700,
    fontSize: 13.5,
    cursor: "pointer",
    fontFamily: "inherit",
    boxShadow: "0 3px 12px rgba(99,102,241,0.3)",
  },
};

// inject spinner keyframe once
if (typeof document !== "undefined") {
  const id = "ai-agent-keyframes";
  if (!document.getElementById(id)) {
    const s = document.createElement("style");
    s.id = id;
    s.textContent = `@keyframes spin { to { transform: rotate(360deg); } }`;
    document.head.appendChild(s);
  }
}