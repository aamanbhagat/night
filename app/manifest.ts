import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "night — personal study desk",
    short_name: "night",
    description: "Local-first personal study desk with FSRS recall, AI duck checks, diagrams, and playground.",
    start_url: "/",
    display: "standalone",
    background_color: "#f4f1e8",
    theme_color: "#161512",
    icons: [
      {
        src: "/icon.svg",
        sizes: "any",
        type: "image/svg+xml",
      },
      {
        src: "/apple-icon.png",
        sizes: "180x180",
        type: "image/png",
      },
    ],
  };
}
