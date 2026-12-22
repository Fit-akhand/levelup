// Makes the site installable: "Add to Home Screen" opens it full-screen with its own icon.
import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Level Up",
    short_name: "Level Up",
    description: "Workout plans for beginners that adapt to you.",
    start_url: "/plan",
    display: "standalone",
    background_color: "#0a0f0d",
    theme_color: "#0a0f0d",
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
