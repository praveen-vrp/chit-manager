import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Chit Manager",
    short_name: "Chits",
    description: "Track your chits and bids.",
    start_url: "/",
    display: "standalone",
    background_color: "#f5f6f0",
    theme_color: "#254b38",
    icons: [{ src: "/icon.svg", sizes: "any", type: "image/svg+xml", purpose: "any" }],
  };
}
