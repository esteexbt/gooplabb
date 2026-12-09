import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/share";

export default function sitemap(): MetadataRoute.Sitemap {
  return ["", "/obituary", "/method", "/agents", "/brand"].map((path) => ({
    url: `${SITE_URL}${path}`,
    changeFrequency: path === "/obituary" ? "hourly" : "weekly",
  }));
}
