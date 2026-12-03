import type { MetadataRoute } from "next";
import { APP_NAME } from "@/lib/site";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: APP_NAME,
    short_name: "Elevate",
    description: "Elevate Gym management",
    start_url: "/dashboard",
    scope: "/",
    display: "standalone",
    background_color: "#070907",
    theme_color: "#070907",
    // PNGs for phones that do not take SVG app icons; "maskable" keeps the mark inside
    // the middle of the square, where every launcher shape leaves it whole.
    icons: [
      { src: "/icon.svg", sizes: "any", type: "image/svg+xml" },
      { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
