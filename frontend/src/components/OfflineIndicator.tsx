// ── Offline Indicator + Sync Status ──────────────────────
// Shows a banner when the user is offline and a sync badge
// showing how many requests are queued. Automatically drains
// the queue when connectivity returns.

import { useState, useEffect } from "react";
import { drainQueue, getQueueLength } from "../utils/syncQueue";

export default function OfflineIndicator() {
  const [online, setOnline] = useState(navigator.onLine);
  const [queued, setQueued] = useState(getQueueLength());
  const [syncing, setSyncing] = useState(false);
  const [justSynced, setJustSynced] = useState(false);

  useEffect(() => {
    const goOnline = async () => {
      setOnline(true);
      const q = getQueueLength();
      if (q > 0) {
        setSyncing(true);
        const result = await drainQueue();
        setSyncing(false);
        setQueued(getQueueLength());
        if (result.sent > 0) {
          setJustSynced(true);
          setTimeout(() => setJustSynced(false), 3000);
        }
      }
    };
    const goOffline = () => { setOnline(false); setQueued(getQueueLength()); };

    window.addEventListener("online",  goOnline);
    window.addEventListener("offline", goOffline);

    // Poll queue length so badge stays current
    const interval = setInterval(() => setQueued(getQueueLength()), 5000);

    return () => {
      window.removeEventListener("online",  goOnline);
      window.removeEventListener("offline", goOffline);
      clearInterval(interval);
    };
  }, []);

  // Nothing to show when online and queue is empty
  if (online && queued === 0 && !justSynced) return null;

  return (
    <div style={{
      position: "fixed", bottom: 70, right: 24, zIndex: 950,
      display: "flex", flexDirection: "column", gap: 8, alignItems: "flex-end",
    }}>
      {/* Offline banner */}
      {!online && (
        <div style={{
          background: "rgba(239,68,68,0.15)", border: "1px solid rgba(239,68,68,0.3)",
          borderRadius: 10, padding: "8px 14px", fontSize: 13, color: "#ef4444",
          display: "flex", alignItems: "center", gap: 8,
          animation: "fadeSlideUp 0.3s ease",
        }}>
          <span>📵</span> You're offline — changes will sync when you reconnect
        </div>
      )}

      {/* Sync success */}
      {justSynced && (
        <div style={{
          background: "rgba(61,220,132,0.15)", border: "1px solid rgba(61,220,132,0.3)",
          borderRadius: 10, padding: "8px 14px", fontSize: 13, color: "var(--accent)",
          display: "flex", alignItems: "center", gap: 8,
          animation: "fadeSlideUp 0.3s ease",
        }}>
          <span>✅</span> Back online — all data synced!
        </div>
      )}

      {/* Queued badge */}
      {queued > 0 && (
        <div style={{
          background: "rgba(245,158,11,0.15)", border: "1px solid rgba(245,158,11,0.3)",
          borderRadius: 10, padding: "8px 14px", fontSize: 13, color: "#f59e0b",
          display: "flex", alignItems: "center", gap: 8,
        }}>
          {syncing ? "🔄 Syncing..." : `📥 ${queued} change${queued > 1 ? "s" : ""} pending sync`}
        </div>
      )}
    </div>
  );
}
