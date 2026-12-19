"use client";

// Shown when a page breaks. It says what went wrong in small print, so a phone screenshot tells us the cause.
export default function PageError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <main style={{ minHeight: "70vh", display: "grid", placeItems: "center", padding: 24, textAlign: "center", fontFamily: "system-ui, sans-serif" }}>
      <div style={{ maxWidth: 420 }}>
        <h1 style={{ fontSize: 24, margin: "0 0 8px" }}>TAXIYA</h1>
        <p style={{ margin: "0 0 16px" }}>Algo ha fallado. Vuelve a intentarlo.</p>
        <button onClick={() => reset()} style={{ background: "#E2001A", color: "#fff", border: 0, borderRadius: 12, padding: "12px 20px", fontSize: 16, fontWeight: 700 }}>Reintentar</button>
        <p style={{ marginTop: 20, fontSize: 12, color: "#555", wordBreak: "break-word" }}>{error?.message || "error"}{error?.digest ? " · " + error.digest : ""}</p>
      </div>
    </main>
  );
}
