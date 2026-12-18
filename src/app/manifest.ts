import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "ArtPraxis",
    short_name: "ArtPraxis",
    description:
      "Personalized, stage-by-stage art lessons for seven painting and drawing media.",
    start_url: "/",
    display: "standalone",
    background_color: "#F2ECE3",
    theme_color: "#F2ECE3",
    icons: [
      {
        src: "/brand/artpraxis-pigment-icon-192.png",
        sizes: "192x192",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/brand/artpraxis-pigment-icon.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "any",
      },
    ],
  };
}
