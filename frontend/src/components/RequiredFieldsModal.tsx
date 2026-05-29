import React from "react";

interface RequiredFieldsModalProps {
  open: boolean;
  onClose: () => void;
  message?: string;
  title?: string;
}

export default function RequiredFieldsModal({ open, onClose, message, title }: RequiredFieldsModalProps) {
  if (!open) return null;
  return (
    <div
      onClick={onClose}
      style={{
        position: "fixed", inset: 0, zIndex: 9000,
        background: "rgba(0,0,0,0.65)",
        backdropFilter: "blur(6px)",
        WebkitBackdropFilter: "blur(6px)",
        display: "flex", alignItems: "center", justifyContent: "center",
        animation: "fadeIn 0.2s ease",
      }}
    >
      <div
        onClick={e => e.stopPropagation()}
        style={{
          background: "#0f1720",
          border: "1px solid rgba(239,68,68,0.4)",
          borderRadius: 20,
          padding: "36px 40px",
          maxWidth: 420, width: "90%",
          boxShadow: "0 24px 80px rgba(0,0,0,0.7), 0 0 0 1px rgba(239,68,68,0.15)",
          animation: "modalPop 0.28s cubic-bezier(0.34,1.56,0.64,1) both",
          textAlign: "center",
        }}
      >
        <div style={{ fontSize: 48, marginBottom: 16 }}>⚠️</div>
        <div style={{ fontFamily: "var(--font-display)", fontSize: 20, fontWeight: 800, color: "#e6edf3", marginBottom: 10 }}>
          {title || "Required Fields Missing"}
        </div>
        <div style={{ fontSize: 14, color: "#8b949e", lineHeight: 1.6, marginBottom: 28 }}>
          {message || "Please fill all required fields before submitting."}
        </div>
        <button
          onClick={onClose}
          style={{
            padding: "11px 36px", borderRadius: 99, border: "none",
            background: "linear-gradient(135deg,#3ddc84,#00d4c8)",
            color: "#080c10", fontWeight: 700, fontSize: 15,
            cursor: "pointer", fontFamily: "var(--font-body)",
            transition: "all 0.2s",
          }}
          onMouseEnter={e => (e.currentTarget.style.transform = "translateY(-2px)")}
          onMouseLeave={e => (e.currentTarget.style.transform = "translateY(0)")}
        >
          OK
        </button>
      </div>
      <style>{`
        @keyframes modalPop {
          from { opacity:0; transform:scale(0.88) translateY(12px); }
          to   { opacity:1; transform:scale(1)    translateY(0); }
        }
      `}</style>
    </div>
  );
}
