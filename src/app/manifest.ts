import type { MetadataRoute } from "next";
import { APP_CONFIG } from "../../config/app.config";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: `${APP_CONFIG.appName} — Smart AI Study Companion`,
    short_name: APP_CONFIG.shortName,
    description: APP_CONFIG.tagline,
    start_url: "/dashboard",
    display: "standalone",
    background_color: "#0f172a",
    theme_color: "#4f46e5",
    orientation: "portrait-primary",
    icons: [
      {
        src: "/icons/icon.svg",
        sizes: "any",
        type: "image/svg+xml",
        purpose: "any",
      },
      {
        src: "/icons/icon-maskable.svg",
        sizes: "any",
        type: "image/svg+xml",
        purpose: "maskable",
      },
    ],
  };
}
