import type { MetadataRoute } from "next";
import { site } from "@/lib/site";
import { products } from "@/lib/products";

export default function sitemap(): MetadataRoute.Sitemap {
  const pages = ["", "/about", "/leadership", "/products", "/lending-policy", "/membership", "/notices", "/downloads", "/contact"];
  return [...pages, ...products.map((p) => `/products/${p.slug}`)].map((path) => ({ url: `${site.url}${path}` }));
}
