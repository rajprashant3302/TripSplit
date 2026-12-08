import { ImageResponse } from "next/og";

export const runtime = "edge";
export const alt = "TripSplit — Plan the trip. Split the cost. Skip the arguments.";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpenGraphImage() {
  return new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        padding: "56px 64px",
        background: "linear-gradient(135deg, #4F46E5 0%, #4338CA 45%, #1E1B4B 82%, #0B1020 100%)",
        color: "#FFFFFF",
        fontFamily: "sans-serif",
      }}
    >
      {/* Left: Brand Logo + Headline + Tagline */}
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          height: "100%",
          width: "62%",
          paddingRight: "32px",
        }}
      >
        {/* Favicon-matching Logo */}
        <div style={{ display: "flex", alignItems: "center", gap: "16px" }}>
          <svg width="56" height="56" viewBox="0 0 512 512">
            <rect
              width="512"
              height="512"
              rx="112"
              fill="#4F46E5"
              stroke="#818CF8"
              strokeWidth="18"
            />
            <path
              d="M168 336 C210 250, 290 262, 336 176"
              fill="none"
              stroke="#FFFFFF"
              strokeWidth="36"
              strokeLinecap="round"
            />
            <circle cx="168" cy="336" r="44" fill="#FFFFFF" />
            <circle cx="336" cy="176" r="52" fill="#FF6B4A" />
          </svg>
          <div style={{ fontSize: "34px", fontWeight: 800, letterSpacing: "-0.02em" }}>
            TripSplit
          </div>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
          <div style={{ fontSize: "52px", fontWeight: 800, lineHeight: 1.08 }}>
            Plan the trip. Split the cost. Skip the arguments.
          </div>
          <div style={{ fontSize: "23px", opacity: 0.9, lineHeight: 1.35, color: "#E0E7FF" }}>
            Shared multi-stop routes, exact integer-paise splits, and one-tap UPI settlements.
          </div>
        </div>

        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: "12px",
            fontSize: "19px",
            fontWeight: 700,
            color: "#C7D2FE",
          }}
        >
          <span>No sign-up needed</span>
          <span>•</span>
          <span>Works on any phone</span>
          <span>•</span>
          <span>Free</span>
        </div>
      </div>

      {/* Right: Phone Mockup Preview */}
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          width: "330px",
          height: "510px",
          borderRadius: "36px",
          border: "6px solid #0B1020",
          background: "#F5F5FB",
          color: "#0B1020",
          padding: "22px",
          boxShadow: "0 24px 60px rgba(0, 0, 0, 0.45)",
          justifyContent: "space-between",
        }}
      >
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <span style={{ fontSize: "16px", fontWeight: 800 }}>Rajasthan Trip</span>
          <span
            style={{
              background: "#D1FAE5",
              color: "#065F46",
              padding: "4px 10px",
              borderRadius: "999px",
              fontSize: "12px",
              fontWeight: 700,
            }}
          >
            Day 1–6
          </span>
        </div>

        <div
          style={{
            display: "flex",
            flexDirection: "column",
            borderRadius: "18px",
            padding: "18px",
            background: "linear-gradient(135deg, #4F46E5, #6D28D9)",
            color: "#FFFFFF",
          }}
        >
          <span style={{ fontSize: "13px", color: "#E0E7FF" }}>You are owed</span>
          <span style={{ fontSize: "34px", fontWeight: 800, marginTop: "4px" }}>₹4,900</span>
        </div>

        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            gap: "6px",
            fontSize: "12px",
            fontWeight: 700,
            color: "#3730A3",
          }}
        >
          <span>Delhi → Jaipur → Ajmer → Pushkar</span>
        </div>

        <div
          style={{
            display: "flex",
            flexDirection: "column",
            gap: "10px",
            background: "#FFFFFF",
            borderRadius: "14px",
            padding: "14px",
          }}
        >
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              fontSize: "14px",
              fontWeight: 700,
            }}
          >
            <span>Jaipur hotel</span>
            <span>₹9,000</span>
          </div>
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              fontSize: "14px",
              fontWeight: 700,
            }}
          >
            <span>Dinner (Riya)</span>
            <span>₹2,400</span>
          </div>
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              fontSize: "14px",
              fontWeight: 700,
            }}
          >
            <span>Cab split</span>
            <span>₹3,500</span>
          </div>
        </div>
      </div>
    </div>,
    { ...size }
  );
}
