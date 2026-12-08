import { ImageResponse } from "next/og";

export const runtime = "edge";
export const alt = "TripSplit — Plan together. Split fairly.";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpenGraphImage() {
  return new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        padding: "64px",
        background: "linear-gradient(135deg, #4F46E5 0%, #3730A3 55%, #0B1020 100%)",
        color: "#FFFFFF",
        fontFamily: "sans-serif",
      }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: "18px" }}>
        <div
          style={{
            width: "64px",
            height: "64px",
            borderRadius: "18px",
            background: "#FF6B4A",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            fontSize: "34px",
            fontWeight: 800,
          }}
        >
          ₹
        </div>
        <div style={{ fontSize: "36px", fontWeight: 800, letterSpacing: "-0.02em" }}>TripSplit</div>
      </div>

      <div style={{ display: "flex", flexDirection: "column", gap: "18px", maxWidth: "900px" }}>
        <div style={{ fontSize: "66px", fontWeight: 800, lineHeight: 1.08 }}>
          Plan together. Split fairly.
        </div>
        <div style={{ fontSize: "28px", opacity: 0.9, lineHeight: 1.35 }}>
          Multi-stop routes on a live map, date-aware splits in exact paise, and instant UPI
          settlements.
        </div>
      </div>

      <div
        style={{
          display: "flex",
          gap: "16px",
          fontSize: "22px",
          fontWeight: 700,
          color: "#E0E7FF",
        }}
      >
        <span>Delhi → Jaipur → Pushkar → Udaipur</span>
        <span>•</span>
        <span>Zero float rounding errors</span>
      </div>
    </div>,
    { ...size }
  );
}
