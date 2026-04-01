import React, { useState, useRef, useEffect, useCallback } from "react";
import { useNavigate } from "react-router-dom";

// ── constants ─────────────────────────────────────────────────────────────────

const SUGGESTIONS = [
  "gaming laptop under ₹60,000 in Bangalore",
  "second hand iPhone 13 below 30k",
  "budget sofa set in Mumbai",
  "Honda bike between 40000 and 90000",
  "2BHK flat in Pune",
  "DSLR camera good condition",
];

const CATEGORIES = [
  "Cars", "Properties", "Mobiles", "Jobs",
  "Bikes", "Electronics", "Furniture", "Fashion", "Books", "Pets",
];

// ── helpers ───────────────────────────────────────────────────────────────────

const formatPrice = (n) =>
  n != null ? `₹${Number(n).toLocaleString("en-IN")}` : null;

const timeAgo = (dateStr) => {
  const diff = Date.now() - new Date(dateStr).getTime();
  const d = Math.floor(diff / 86400000);
  if (d === 0) return "Today";
  if (d === 1) return "Yesterday";
  if (d < 30) return `${d}d ago`;
  if (d < 365) return `${Math.floor(d / 30)}mo ago`;
  return `${Math.floor(d / 365)}y ago`;
};

// ── sub-components ────────────────────────────────────────────────────────────

const Spinner = () => (
  <span style={s.spinner} />
);

const FilterPill = ({ label, onRemove }) => (
  <span style={s.filterPill}>
    {label}
    <button style={s.filterPillX} onClick={onRemove}>×</button>
  </span>
);

const AdCard = ({ ad, onClick }) => (
  <div style={s.card} onClick={() => onClick(ad._id)}>
    <div style={s.cardThumb}>
      {ad.thumbnailUri ? (
        <img src={ad.thumbnailUri} alt={ad.title} style={s.cardThumbImg} />
      ) : (
        <div style={s.cardThumbEmpty}>
          <svg width="28" height="28" viewBox="0 0 24 24" fill="none">
            <path d="M4 16L8.586 11.414C9.367 10.633 10.633 10.633 11.414 11.414L16 16M14 14L15.586 12.414C16.367 11.633 17.633 11.633 18.414 12.414L20 14M14 8H14.01M6 20H18C19.105 20 20 19.105 20 18V6C20 4.895 19.105 4 18 4H6C4.895 4 4 4.895 4 6V18C4 19.105 4.895 20 6 20Z"
              stroke="#9ca3af" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </div>
      )}
      {ad.category && <span style={s.cardBadge}>{ad.category}</span>}
    </div>
    <div style={s.cardBody}>
      <div style={s.cardTitle}>{ad.title}</div>
      {ad.price != null && (
        <div style={s.cardPrice}>{formatPrice(ad.price)}</div>
      )}
      <div style={s.cardMeta}>
        {ad.location && (
          <span style={s.cardMetaItem}>
            <svg width="11" height="11" viewBox="0 0 24 24" fill="none" style={{ marginRight: 3 }}>
              <path d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7zm0 9.5c-1.38 0-2.5-1.12-2.5-2.5s1.12-2.5 2.5-2.5 2.5 1.12 2.5 2.5-1.12 2.5-2.5 2.5z"
                fill="#9ca3af" />
            </svg>
            {ad.location}
          </span>
        )}
        {ad.date && (
          <span style={s.cardMetaItem}>{timeAgo(ad.date)}</span>
        )}
      </div>
    </div>
  </div>
);

const EmptyState = ({ query }) => (
  <div style={s.empty}>
    <div style={s.emptyIcon}>
      <svg width="48" height="48" viewBox="0 0 24 24" fill="none">
        <circle cx="11" cy="11" r="8" stroke="#d1d5db" strokeWidth="1.5" />
        <path d="M21 21l-4.35-4.35" stroke="#d1d5db" strokeWidth="1.5" strokeLinecap="round" />
        <path d="M8 11h6M11 8v6" stroke="#d1d5db" strokeWidth="1.5" strokeLinecap="round" />
      </svg>
    </div>
    <div style={s.emptyTitle}>No results found</div>
    <div style={s.emptySub}>
      Try rephrasing your search, e.g. "used {query?.split(" ")[0] || "laptop"} under ₹20,000"
    </div>
  </div>
);

// ── main component ────────────────────────────────────────────────────────────

export default function ConversationalSearchAgent({ onClose }) {
  const navigate = useNavigate();

  // chat messages: { role: "user"|"agent", text, filters?, results?, count?, fallback? }
  const [messages, setMessages] = useState([
    {
      role: "agent",
      text: "Hi! Describe what you're looking for and I'll find it for you. Try something like \"gaming laptop under ₹50k in Bangalore\" or \"budget sofa set Mumbai\".",
    },
  ]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [activeFilters, setActiveFilters] = useState({});
  const [showSuggestions, setShowSuggestions] = useState(true);
  const [categoryFilter, setCategoryFilter] = useState(null);

  const bottomRef = useRef(null);
  const inputRef = useRef(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, loading]);

  const removeFilter = useCallback((key) => {
    setActiveFilters((prev) => {
      const next = { ...prev };
      delete next[key];
      return next;
    });
  }, []);

  const handleSend = useCallback(async (queryOverride) => {
    const query = (queryOverride ?? input).trim();
    if (!query || loading) return;

    setInput("");
    setShowSuggestions(false);
    setMessages((prev) => [...prev, { role: "user", text: query }]);
    setLoading(true);

    try {
      const response = await fetch("http://localhost:5000/api/search-agent", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ query }),
      });
      const data = await response.json();

      // Update active filter pills from parsed filters
      const humanFilters = {};
      if (data.filters?.category) humanFilters["Category"] = data.filters.category;
      if (data.filters?.location?.$regex) humanFilters["Location"] = data.filters.location.$regex;
      if (data.filters?.price) {
        const p = data.filters.price;
        if (p.$lte && p.$gte) humanFilters["Price"] = `₹${p.$gte.toLocaleString()}–₹${p.$lte.toLocaleString()}`;
        else if (p.$lte) humanFilters["Price"] = `Under ₹${p.$lte.toLocaleString()}`;
        else if (p.$gte) humanFilters["Price"] = `From ₹${p.$gte.toLocaleString()}`;
      }
      setActiveFilters(humanFilters);

      const agentText =
        data.count === 0
          ? `I searched for "${query}" but couldn't find any matching listings. Try a broader search or different keywords.`
          : `Found ${data.count} listing${data.count !== 1 ? "s" : ""} for "${query}".${data.fallback ? " (using keyword fallback)" : ""}`;

      setMessages((prev) => [
        ...prev,
        {
          role: "agent",
          text: agentText,
          filters: data.filters,
          results: data.results,
          count: data.count,
          fallback: data.fallback,
        },
      ]);
    } catch (err) {
      console.error("[SearchAgent]", err);
      setMessages((prev) => [
        ...prev,
        {
          role: "agent",
          text: "Something went wrong. Please check your connection and try again.",
        },
      ]);
    } finally {
      setLoading(false);
    }
  }, [input, loading]);

  const handleKeyDown = (e) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const handleCategoryClick = (cat) => {
    setCategoryFilter(cat === categoryFilter ? null : cat);
    handleSend(`${cat} listings`);
  };

  const handleAdClick = (id) => {
    navigate(`/ads/id/${id}`);
    onClose?.();
  };

  // ── render ──────────────────────────────────────────────────────────────────
  return (
    <div style={s.overlay}>
      <div style={s.panel}>

        {/* Header */}
        <div style={s.header}>
          <div style={s.headerLeft}>
            <div style={s.aiOrb}>
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
                <circle cx="11" cy="11" r="8" stroke="#fff" strokeWidth="1.8" />
                <path d="M21 21l-4.35-4.35" stroke="#fff" strokeWidth="1.8" strokeLinecap="round" />
              </svg>
            </div>
            <div>
              <div style={s.headerTitle}>Smart Search</div>
              <div style={s.headerSub}>AI-powered · understands natural language</div>
            </div>
          </div>
          {onClose && (
            <button style={s.closeBtn} onClick={onClose}>
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
                <path d="M18 6L6 18M6 6l12 12" stroke="#6b7280" strokeWidth="2" strokeLinecap="round" />
              </svg>
            </button>
          )}
        </div>

        {/* Active filter pills */}
        {Object.keys(activeFilters).length > 0 && (
          <div style={s.filterBar}>
            <span style={s.filterBarLabel}>Filters:</span>
            {Object.entries(activeFilters).map(([k, v]) => (
              <FilterPill key={k} label={`${k}: ${v}`} onRemove={() => removeFilter(k)} />
            ))}
            <button style={s.clearAll} onClick={() => setActiveFilters({})}>Clear all</button>
          </div>
        )}

        {/* Messages */}
        <div style={s.messages}>

          {/* Category quick picks — shown only at start */}
          {showSuggestions && (
            <div style={s.quickPickWrapper}>
              <div style={s.quickPickLabel}>Browse by category</div>
              <div style={s.catGrid}>
                {CATEGORIES.map((c) => (
                  <button
                    key={c}
                    style={{
                      ...s.catBtn,
                      ...(categoryFilter === c ? s.catBtnActive : {}),
                    }}
                    onClick={() => handleCategoryClick(c)}
                  >
                    {c}
                  </button>
                ))}
              </div>
              <div style={s.quickPickLabel} >Try asking…</div>
              <div style={s.suggestionsRow}>
                {SUGGESTIONS.map((sg) => (
                  <button
                    key={sg}
                    style={s.suggestionChip}
                    onClick={() => handleSend(sg)}
                  >
                    {sg}
                  </button>
                ))}
              </div>
            </div>
          )}

          {messages.map((msg, i) => (
            <div key={i} style={msg.role === "user" ? s.userBubbleRow : s.agentBubbleRow}>
              {msg.role === "agent" && (
                <div style={s.agentAvatar}>
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="none">
                    <circle cx="11" cy="11" r="8" stroke="#fff" strokeWidth="2" />
                    <path d="M21 21l-4.35-4.35" stroke="#fff" strokeWidth="2" strokeLinecap="round" />
                  </svg>
                </div>
              )}
              <div>
                <div style={msg.role === "user" ? s.userBubble : s.agentBubble}>
                  {msg.text}
                  {msg.fallback && (
                    <span style={s.fallbackBadge}>keyword fallback</span>
                  )}
                </div>

                {/* Results grid */}
                {msg.results && msg.results.length > 0 && (
                  <div style={s.resultsGrid}>
                    {msg.results.slice(0, 6).map((ad) => (
                      <AdCard key={ad._id} ad={ad} onClick={handleAdClick} />
                    ))}
                  </div>
                )}
                {msg.results && msg.results.length === 0 && (
                  <EmptyState query={messages[i - 1]?.text} />
                )}
                {msg.results && msg.results.length > 6 && (
                  <div style={s.seeMore}>
                    +{msg.results.length - 6} more results — refine your search to narrow down
                  </div>
                )}
              </div>
            </div>
          ))}

          {/* Typing indicator */}
          {loading && (
            <div style={s.agentBubbleRow}>
              <div style={s.agentAvatar}>
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none">
                  <circle cx="11" cy="11" r="8" stroke="#fff" strokeWidth="2" />
                  <path d="M21 21l-4.35-4.35" stroke="#fff" strokeWidth="2" strokeLinecap="round" />
                </svg>
              </div>
              <div style={{ ...s.agentBubble, ...s.typingBubble }}>
                <span style={s.dot} /><span style={{ ...s.dot, animationDelay: "0.2s" }} /><span style={{ ...s.dot, animationDelay: "0.4s" }} />
              </div>
            </div>
          )}

          <div ref={bottomRef} />
        </div>

        {/* Input bar */}
        <div style={s.inputBar}>
          <input
            ref={inputRef}
            style={s.input}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Describe what you're looking for…"
            disabled={loading}
          />
          <button
            style={{
              ...s.sendBtn,
              ...((!input.trim() || loading) ? s.sendBtnDisabled : {}),
            }}
            onClick={() => handleSend()}
            disabled={!input.trim() || loading}
          >
            {loading ? <Spinner /> : (
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
                <path d="M22 2L11 13M22 2L15 22L11 13L2 9L22 2Z"
                  stroke="#fff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            )}
          </button>
        </div>

        <div style={s.footer}>
          Powered by LLM intent parsing · results from live listings
        </div>
      </div>

      <style>{`
        @keyframes spin { to { transform: rotate(360deg); } }
        @keyframes blink {
          0%, 80%, 100% { opacity: 0.2; transform: scale(0.8); }
          40% { opacity: 1; transform: scale(1); }
        }
        @keyframes slideUp {
          from { opacity: 0; transform: translateY(24px); }
          to   { opacity: 1; transform: translateY(0); }
        }
      `}</style>
    </div>
  );
}

// ── styles ────────────────────────────────────────────────────────────────────

const s = {
  overlay: {
    position: "fixed",
    inset: 0,
    background: "rgba(15,18,30,0.55)",
    backdropFilter: "blur(4px)",
    zIndex: 1300,
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    padding: "16px",
  },

  panel: {
    width: "100%",
    maxWidth: 680,
    maxHeight: "90vh",
    background: "#fff",
    borderRadius: 20,
    display: "flex",
    flexDirection: "column",
    overflow: "hidden",
    boxShadow: "0 24px 80px rgba(0,0,0,0.22)",
    animation: "slideUp 0.25s ease",
  },

  // Header
  header: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    padding: "16px 20px",
    borderBottom: "1px solid #f1f5f9",
    background: "linear-gradient(135deg, #f8faff 0%, #f3f0ff 100%)",
    flexShrink: 0,
  },
  headerLeft: { display: "flex", alignItems: "center", gap: 12 },
  aiOrb: {
    width: 38,
    height: 38,
    borderRadius: "50%",
    background: "linear-gradient(135deg, #3b82f6, #6366f1)",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
    boxShadow: "0 4px 12px rgba(99,102,241,0.35)",
  },
  headerTitle: { fontWeight: 700, fontSize: 15, color: "#1e293b", letterSpacing: "-0.01em" },
  headerSub: { fontSize: 11.5, color: "#64748b", marginTop: 1 },
  closeBtn: {
    background: "transparent",
    border: "none",
    cursor: "pointer",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    padding: 6,
    borderRadius: 8,
  },

  // Filter bar
  filterBar: {
    display: "flex",
    alignItems: "center",
    gap: 8,
    padding: "8px 16px",
    borderBottom: "1px solid #f1f5f9",
    flexWrap: "wrap",
    flexShrink: 0,
    background: "#fafbff",
  },
  filterBarLabel: { fontSize: 11.5, color: "#94a3b8", fontWeight: 600 },
  filterPill: {
    display: "inline-flex",
    alignItems: "center",
    gap: 6,
    background: "#eef2ff",
    color: "#4338ca",
    border: "1px solid #c7d2fe",
    borderRadius: 99,
    padding: "3px 10px",
    fontSize: 12,
    fontWeight: 600,
  },
  filterPillX: {
    background: "transparent",
    border: "none",
    cursor: "pointer",
    color: "#818cf8",
    fontSize: 15,
    lineHeight: 1,
    padding: 0,
    marginLeft: 2,
  },
  clearAll: {
    background: "transparent",
    border: "none",
    color: "#94a3b8",
    fontSize: 11.5,
    cursor: "pointer",
    fontWeight: 600,
    marginLeft: 4,
  },

  // Message area
  messages: {
    flex: 1,
    overflowY: "auto",
    padding: "16px 16px 8px",
    display: "flex",
    flexDirection: "column",
    gap: 12,
  },

  // Quick picks
  quickPickWrapper: {
    background: "#f8faff",
    border: "1px solid #e0e7ff",
    borderRadius: 14,
    padding: "14px 16px",
    marginBottom: 4,
  },
  quickPickLabel: {
    fontSize: 11,
    fontWeight: 700,
    textTransform: "uppercase",
    letterSpacing: "0.08em",
    color: "#94a3b8",
    marginBottom: 10,
  },
  catGrid: {
    display: "flex",
    flexWrap: "wrap",
    gap: 7,
    marginBottom: 14,
  },
  catBtn: {
    background: "#fff",
    border: "1.5px solid #e2e8f0",
    borderRadius: 8,
    padding: "5px 13px",
    fontSize: 12.5,
    fontWeight: 600,
    color: "#475569",
    cursor: "pointer",
    transition: "all 0.15s",
  },
  catBtnActive: {
    background: "#eef2ff",
    borderColor: "#a5b4fc",
    color: "#4338ca",
  },
  suggestionsRow: {
    display: "flex",
    flexWrap: "wrap",
    gap: 7,
  },
  suggestionChip: {
    background: "#fff",
    border: "1.5px solid #e2e8f0",
    borderRadius: 99,
    padding: "5px 14px",
    fontSize: 12,
    color: "#475569",
    cursor: "pointer",
    fontFamily: "inherit",
    fontWeight: 500,
    transition: "all 0.15s",
  },

  // Bubbles
  userBubbleRow: {
    display: "flex",
    justifyContent: "flex-end",
  },
  agentBubbleRow: {
    display: "flex",
    alignItems: "flex-start",
    gap: 8,
  },
  agentAvatar: {
    width: 28,
    height: 28,
    borderRadius: "50%",
    background: "linear-gradient(135deg,#3b82f6,#6366f1)",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
    marginTop: 2,
  },
  userBubble: {
    background: "linear-gradient(135deg,#3b82f6,#6366f1)",
    color: "#fff",
    borderRadius: "18px 18px 4px 18px",
    padding: "10px 14px",
    fontSize: 13.5,
    maxWidth: 420,
    lineHeight: 1.55,
    fontWeight: 500,
  },
  agentBubble: {
    background: "#f1f5f9",
    color: "#1e293b",
    borderRadius: "4px 18px 18px 18px",
    padding: "10px 14px",
    fontSize: 13.5,
    maxWidth: 500,
    lineHeight: 1.55,
    fontWeight: 400,
  },

  // Typing dots
  typingBubble: {
    display: "flex",
    alignItems: "center",
    gap: 5,
    padding: "12px 16px",
    minWidth: 60,
  },
  dot: {
    display: "inline-block",
    width: 7,
    height: 7,
    borderRadius: "50%",
    background: "#94a3b8",
    animation: "blink 1.2s infinite ease-in-out",
    animationDelay: "0s",
  },

  fallbackBadge: {
    display: "inline-block",
    background: "#fef3c7",
    color: "#92400e",
    fontSize: 10.5,
    fontWeight: 700,
    borderRadius: 99,
    padding: "1px 8px",
    marginLeft: 8,
    verticalAlign: "middle",
  },

  // Results
  resultsGrid: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fill, minmax(180px, 1fr))",
    gap: 10,
    marginTop: 10,
    maxWidth: 560,
  },
  card: {
    background: "#fff",
    border: "1.5px solid #e2e8f0",
    borderRadius: 12,
    overflow: "hidden",
    cursor: "pointer",
    transition: "box-shadow 0.15s, border-color 0.15s",
  },
  cardThumb: {
    height: 120,
    background: "#f8fafc",
    position: "relative",
    overflow: "hidden",
  },
  cardThumbImg: {
    width: "100%",
    height: "100%",
    objectFit: "cover",
  },
  cardThumbEmpty: {
    width: "100%",
    height: "100%",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
  },
  cardBadge: {
    position: "absolute",
    top: 6,
    left: 6,
    background: "rgba(255,255,255,0.92)",
    color: "#4338ca",
    fontSize: 10,
    fontWeight: 700,
    borderRadius: 6,
    padding: "2px 7px",
    backdropFilter: "blur(4px)",
  },
  cardBody: {
    padding: "9px 10px 10px",
  },
  cardTitle: {
    fontSize: 12.5,
    fontWeight: 600,
    color: "#1e293b",
    lineHeight: 1.4,
    overflow: "hidden",
    display: "-webkit-box",
    WebkitLineClamp: 2,
    WebkitBoxOrient: "vertical",
    marginBottom: 4,
  },
  cardPrice: {
    fontSize: 13.5,
    fontWeight: 800,
    color: "#16a34a",
    letterSpacing: "-0.02em",
    marginBottom: 4,
  },
  cardMeta: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
  },
  cardMetaItem: {
    fontSize: 10.5,
    color: "#94a3b8",
    display: "flex",
    alignItems: "center",
  },

  empty: {
    textAlign: "center",
    padding: "20px 16px",
    marginTop: 8,
  },
  emptyIcon: { marginBottom: 10 },
  emptyTitle: { fontWeight: 700, fontSize: 14, color: "#374151", marginBottom: 6 },
  emptySub: { fontSize: 12.5, color: "#9ca3af", lineHeight: 1.5 },

  seeMore: {
    fontSize: 12,
    color: "#64748b",
    marginTop: 8,
    fontStyle: "italic",
  },

  // Input
  inputBar: {
    display: "flex",
    gap: 10,
    padding: "12px 16px",
    borderTop: "1px solid #f1f5f9",
    background: "#fff",
    flexShrink: 0,
  },
  input: {
    flex: 1,
    border: "1.5px solid #e2e8f0",
    borderRadius: 12,
    padding: "10px 14px",
    fontSize: 13.5,
    fontFamily: "inherit",
    outline: "none",
    color: "#1e293b",
    background: "#f8fafc",
    transition: "border-color 0.15s",
  },
  sendBtn: {
    width: 42,
    height: 42,
    borderRadius: 12,
    background: "linear-gradient(135deg,#3b82f6,#6366f1)",
    border: "none",
    cursor: "pointer",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
    boxShadow: "0 3px 10px rgba(99,102,241,0.3)",
    transition: "opacity 0.15s",
  },
  sendBtnDisabled: {
    opacity: 0.45,
    cursor: "not-allowed",
  },

  spinner: {
    width: 16,
    height: 16,
    border: "2.5px solid rgba(255,255,255,0.3)",
    borderTop: "2.5px solid #fff",
    borderRadius: "50%",
    animation: "spin 0.7s linear infinite",
    display: "inline-block",
  },

  footer: {
    textAlign: "center",
    fontSize: 10.5,
    color: "#cbd5e1",
    padding: "6px 0 10px",
    letterSpacing: "0.04em",
    flexShrink: 0,
  },
};
