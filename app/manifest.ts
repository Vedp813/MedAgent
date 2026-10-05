import type { MetadataRoute } from "next";

// Makes MedAgent installable to a phone/desktop home screen, opening full-screen like a native app.
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "MedAgent",
    short_name: "MedAgent",
    description: "Find out why your prescription costs more than your copay — and where it's cheaper.",
    start_url: "/dashboard",
    display: "standalone",
    background_color: "#F9FAFB",
    theme_color: "#1D9E75",
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
