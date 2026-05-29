import { useState, useRef } from "react";
import { useLocalStorage } from "../hooks/useLocalStorage";
import { useAuth } from "../context/AuthContext";

interface ProgressPhoto { id: string; date: string; weight: string; note: string; dataUrl: string; }

export default function PhotoProgress() {
  const { user } = useAuth() as any;
  const [photos, setPhotos] = useLocalStorage<ProgressPhoto[]>(`ft_photos_${user?._id}`, []);
  const [note, setNote] = useState("");
  const [weight, setWeight] = useState("");
  const [compare, setCompare] = useState<[number,number]>([0,1]);
  const [view, setView] = useState<"gallery"|"compare">("gallery");
  const fileRef = useRef<HTMLInputElement>(null);
  const T = { border:"#1f2937", muted:"#4a5a6a", secondary:"#8b949e" };

  const handleUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const newPhoto: ProgressPhoto = {
        id: Date.now().toString(),
        date: new Date().toISOString().split("T")[0],
        weight, note,
        dataUrl: reader.result as string,
      };
      setPhotos(prev => [newPhoto, ...prev]);
      setNote(""); setWeight("");
    };
    reader.readAsDataURL(file);
    if (fileRef.current) fileRef.current.value = "";
  };

  const deletePhoto = (id: string) => setPhotos(prev => prev.filter(p => p.id !== id));

  return (
    <div className="layout">
      <div className="page-header">
        <h1>📸 Progress Photos</h1>
        <p>Track your visual transformation week by week. Compare side by side to see your progress.</p>
      </div>

      {/* Upload */}
      <div className="dashboard-card" style={{ marginBottom:24 }}>
        <h3 style={{ marginBottom:16 }}>Add Progress Photo</h3>
        <div style={{ display:"flex", gap:14, flexWrap:"wrap", alignItems:"flex-end" }}>
          <div style={{ flex:1, minWidth:160 }}>
            <label style={{ fontSize:11, fontWeight:600, color:T.muted, textTransform:"uppercase", letterSpacing:1, display:"block", marginBottom:6 }}>Current Weight (kg)</label>
            <input value={weight} onChange={e=>setWeight(e.target.value)} placeholder="72.5"
              style={{ padding:"10px 12px", background:"var(--bg-card-2)", border:`1px solid ${T.border}`, borderRadius:10, color:"var(--text-primary)", fontFamily:"var(--font-body)", fontSize:14, outline:"none", width:"100%", marginTop:0 }}/>
          </div>
          <div style={{ flex:2, minWidth:200 }}>
            <label style={{ fontSize:11, fontWeight:600, color:T.muted, textTransform:"uppercase", letterSpacing:1, display:"block", marginBottom:6 }}>Note</label>
            <input value={note} onChange={e=>setNote(e.target.value)} placeholder="e.g. Week 4 — feeling stronger"
              style={{ padding:"10px 12px", background:"var(--bg-card-2)", border:`1px solid ${T.border}`, borderRadius:10, color:"var(--text-primary)", fontFamily:"var(--font-body)", fontSize:14, outline:"none", width:"100%", marginTop:0 }}/>
          </div>
          <input ref={fileRef} type="file" accept="image/*" onChange={handleUpload} style={{ display:"none" }}/>
          <button onClick={()=>fileRef.current?.click()} className="primary-btn" style={{ margin:0, minWidth:160 }}>📷 Choose Photo</button>
        </div>
      </div>

      {photos.length === 0 ? (
        <div className="dashboard-card" style={{ textAlign:"center", padding:"60px 20px" }}>
          <div style={{ fontSize:64, marginBottom:16 }}>📸</div>
          <div style={{ fontSize:18, fontWeight:700, color:"var(--text-primary)", marginBottom:8 }}>No Photos Yet</div>
          <div style={{ fontSize:14, color:T.secondary }}>Upload your first progress photo to start tracking your transformation.</div>
        </div>
      ) : (
        <>
          {/* View toggle */}
          <div style={{ display:"flex", gap:10, marginBottom:20 }}>
            {(["gallery","compare"] as const).map(v => (
              <button key={v} onClick={()=>setView(v)} style={{ padding:"8px 20px", borderRadius:99, border:"none", cursor:"pointer", background:view===v?"var(--accent)":"var(--bg-card)", color:view===v?"#080c10":"var(--text-secondary)", fontWeight:600, fontSize:13, fontFamily:"var(--font-body)", textTransform:"capitalize" }}>{v}</button>
            ))}
          </div>

          {view === "gallery" ? (
            <div style={{ display:"grid", gridTemplateColumns:"repeat(auto-fill,minmax(220px,1fr))", gap:16 }}>
              {photos.map((p, i) => (
                <div key={p.id} className="dashboard-card" style={{ padding:0, overflow:"hidden" }}>
                  <img src={p.dataUrl} alt={p.date} style={{ width:"100%", aspectRatio:"3/4", objectFit:"cover", display:"block" }}/>
                  <div style={{ padding:"12px 14px" }}>
                    <div style={{ fontWeight:700, fontSize:13, color:"var(--text-primary)" }}>{new Date(p.date).toLocaleDateString("en-IN",{day:"numeric",month:"short",year:"numeric"})}</div>
                    {p.weight && <div style={{ fontSize:12, color:"var(--accent)", marginTop:2 }}>⚖️ {p.weight} kg</div>}
                    {p.note && <div style={{ fontSize:12, color:T.secondary, marginTop:4, lineHeight:1.4 }}>{p.note}</div>}
                    <div style={{ display:"flex", gap:8, marginTop:10 }}>
                      <button onClick={()=>setCompare([i, compare[1]])} style={{ flex:1, padding:"5px 0", fontSize:11, background:"rgba(61,220,132,0.1)", border:"1px solid rgba(61,220,132,0.2)", borderRadius:6, color:"var(--accent)", cursor:"pointer", fontFamily:"var(--font-body)" }}>Set Before</button>
                      <button onClick={()=>setCompare([compare[0], i])} style={{ flex:1, padding:"5px 0", fontSize:11, background:"rgba(14,165,233,0.1)", border:"1px solid rgba(14,165,233,0.2)", borderRadius:6, color:"#0ea5e9", cursor:"pointer", fontFamily:"var(--font-body)" }}>Set After</button>
                      <button onClick={()=>deletePhoto(p.id)} style={{ padding:"5px 10px", fontSize:11, background:"rgba(239,68,68,0.1)", border:"1px solid rgba(239,68,68,0.2)", borderRadius:6, color:"#ef4444", cursor:"pointer", fontFamily:"var(--font-body)" }}>🗑</button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="dashboard-card">
              <h3 style={{ marginBottom:20 }}>Side-by-Side Comparison</h3>
              <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:20 }}>
                {["Before","After"].map((label,si) => {
                  const idx = compare[si];
                  const p = photos[idx];
                  return (
                    <div key={label}>
                      <div style={{ fontSize:11, fontWeight:700, textTransform:"uppercase", letterSpacing:1, color:si===0?"#f59e0b":"#3ddc84", marginBottom:10 }}>{label}</div>
                      {p ? (
                        <>
                          <img src={p.dataUrl} alt={label} style={{ width:"100%", aspectRatio:"3/4", objectFit:"cover", borderRadius:12 }}/>
                          <div style={{ marginTop:8, fontSize:13, color:T.secondary }}>{new Date(p.date).toLocaleDateString("en-IN",{day:"numeric",month:"short",year:"numeric"})}{p.weight ? ` — ${p.weight}kg` : ""}</div>
                        </>
                      ) : (
                        <div style={{ aspectRatio:"3/4", background:"var(--bg-card-2)", borderRadius:12, border:`2px dashed ${T.border}`, display:"flex", alignItems:"center", justifyContent:"center", color:T.muted, fontSize:13 }}>Use "Set {label}" in gallery</div>
                      )}
                    </div>
                  );
                })}
              </div>
              {photos[compare[0]] && photos[compare[1]] && photos[compare[0]].weight && photos[compare[1]].weight && (
                <div style={{ marginTop:20, padding:"14px 18px", background:"rgba(61,220,132,0.08)", border:"1px solid rgba(61,220,132,0.2)", borderRadius:12, textAlign:"center" }}>
                  <span style={{ fontSize:15, color:"var(--text-primary)" }}>
                    Weight change: <strong style={{ color:"var(--accent)" }}>{(parseFloat(photos[compare[1]].weight) - parseFloat(photos[compare[0]].weight)).toFixed(1)} kg</strong> from {photos[compare[0]].date} to {photos[compare[1]].date}
                  </span>
                </div>
              )}
            </div>
          )}
        </>
      )}
    </div>
  );
}
