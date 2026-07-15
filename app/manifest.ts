import type { MetadataRoute } from "next";

// theme_color matches --brand-strong (and layout's viewport); background_color matches --bg
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "What's for Dinner?",
    short_name: "What's for Dinner?",
    description:
      "Save recipes, plan your week, and build grocery lists your family shares.",
    start_url: "/",
    display: "standalone",
    theme_color: "#123f32",
    background_color: "#f5ecda",
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
      {
        src: "/icon-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
  };
}
