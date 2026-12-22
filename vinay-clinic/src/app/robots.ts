import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  return { rules: { userAgent: "*", disallow: ["/patient", "/doctor", "/api", "/waiting-room", "/go"] } };
}
