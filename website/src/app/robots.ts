import type { MetadataRoute } from "next";
import { absoluteUrl } from "@/lib/site";

/** Every page may be indexed; the sitemap lists them. */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: "*", allow: "/" },
    sitemap: absoluteUrl("/sitemap.xml"),
  };
}
