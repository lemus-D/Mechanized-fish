import type { MetadataRoute } from "next";

export const dynamic = "force-static";

const base = process.env.NEXT_PUBLIC_BASE_PATH ?? "";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Mechanized Fish",
    short_name: "Mech Fish",
    description: "Learn Spanish or English by scrolling short videos.",
    start_url: `${base}/`,
    scope: `${base}/`,
    display: "standalone",
    orientation: "portrait",
    background_color: "#000000",
    theme_color: "#000000",
    icons: [
      { src: `${base}/icons/192.png`, sizes: "192x192", type: "image/png" },
      { src: `${base}/icons/512.png`, sizes: "512x512", type: "image/png" },
      { src: `${base}/icons/512.png`, sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
