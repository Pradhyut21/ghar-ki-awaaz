import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Ghar Ki Awaaz",
    short_name: "Ghar Ki Awaaz",
    start_url: "/",
    display: "standalone",
    theme_color: "#fcf8ef",
    background_color: "#fcf8ef",
    icons: [192, 512].map((n) => ({
      src: "/home-" + n + ".png",
      sizes: n + "x" + n,
      type: "image/png",
    })),
    shortcuts: [
      { name: "Group talk", url: "/group" },
      { name: "Letters", url: "/letters" },
    ],
  };
}
