import type { MetadataRoute } from "next";
export default function manifest(): MetadataRoute.Manifest {
  return { name: "ProviderReady", short_name: "ProviderReady", description: "QCTO compliance for training providers", start_url: "/", display: "standalone", background_color: "#eef3f2", theme_color: "#14363b", icons: [{ src: "/icon-192.png", sizes: "192x192", type: "image/png" }, { src: "/icon-512.png", sizes: "512x512", type: "image/png" }, { src: "/icon-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" }] };
}
