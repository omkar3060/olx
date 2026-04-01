// SearchAgentTrigger.jsx
// Drop this anywhere — navbar, landing page hero, etc.
// It renders a search bar that opens the ConversationalSearchAgent modal.

import React, { useState } from "react";
import ConversationalSearchAgent from "./ConversationalSearchAgent";

export default function SearchAgentTrigger() {
  const [open, setOpen] = useState(false);

  return (
    <>
      {/* Trigger bar — looks like a real search input */}
      <div style={s.bar} onClick={() => setOpen(true)}>
        <div style={s.searchIcon}>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
            <circle cx="11" cy="11" r="8" stroke="#6366f1" strokeWidth="2" />
            <path d="M21 21l-4.35-4.35" stroke="#6366f1" strokeWidth="2" strokeLinecap="round" />
          </svg>
        </div>
        <span style={s.placeholder}>Search with AI — try "cheap iPhone in Bangalore"</span>
        <span style={s.aiBadge}>✨ AI</span>
      </div>

      {/* Modal */}
      {open && <ConversationalSearchAgent onClose={() => setOpen(false)} />}
    </>
  );
}

const s = {
  bar: {
    display: "flex",
    alignItems: "center",
    gap: 10,
    background: "#fff",
    border: "2px solid #e0e7ff",
    borderRadius: 14,
    padding: "11px 16px",
    cursor: "text",
    maxWidth: 520,
    width: "100%",
    boxShadow: "0 2px 12px rgba(99,102,241,0.08)",
    transition: "border-color 0.15s, box-shadow 0.15s",
  },
  searchIcon: {
    display: "flex",
    alignItems: "center",
    flexShrink: 0,
  },
  placeholder: {
    flex: 1,
    fontSize: 13.5,
    color: "#94a3b8",
    fontWeight: 400,
    pointerEvents: "none",
    userSelect: "none",
  },
  aiBadge: {
    fontSize: 11,
    fontWeight: 700,
    background: "linear-gradient(135deg,#6366f1,#8b5cf6)",
    color: "#fff",
    borderRadius: 99,
    padding: "3px 10px",
    flexShrink: 0,
    letterSpacing: "0.02em",
  },
};
