import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "TripSplit — Plan together. Split fairly.",
    short_name: "TripSplit",
    description:
      "Multi-stop group trip planner with live map, date-aware expense splitting in exact paise, and instant UPI settlements.",
    start_url: "/",
    display: "standalone",
    orientation: "portrait-primary",
    background_color: "#F5F5FB",
    theme_color: "#4F46E5",
    categories: ["travel", "finance", "utilities"],
    icons: [
      {
        src: "/icons/icon-192.png",
        sizes: "192x192",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icons/icon-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
      {
        src: "/icons/icon.svg",
        sizes: "any",
        type: "image/svg+xml",
      },
    ],
  };
}
