import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Veidi",
    short_name: "Veidi",
    description: "Free. A few minutes a day. No sign-up to start.",
    start_url: "/",
    display: "standalone",
    // --paper (light) in src/app/globals.css
    background_color: "#F5F6F2",
    theme_color: "#F5F6F2",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      {
        src: "/icons/icon-maskable-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
  };
}
