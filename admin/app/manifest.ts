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
    icons: [{ src: "/icon.svg", sizes: "any", type: "image/svg+xml" }],
  };
}
