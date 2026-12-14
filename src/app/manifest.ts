import type { MetadataRoute } from "next";

/**
 * Makes the app installable on a phone (PWA). The icons are drawn by
 * scripts/gen-icons.mts from public/icons/icon.svg. BACKEND: a school's own
 * name and logo can later be served here per domain.
 */
export default function manifest(): MetadataRoute.Manifest {
  return {
    // A fixed id, so the installed app stays the same app even if start_url changes later.
    id: "/",
    name: "Skoolix AI",
    short_name: "Skoolix",
    description:
      "Homework checked with AI help. Teachers get their time back. Parents stay informed.",
    start_url: "/sign-in",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#F4F2EA",
    theme_color: "#14213D",
    lang: "en-IN",
    categories: ["education"],
    // Shown in the install sheet on Android and by app stores. Sample data only.
    screenshots: [
      {
        src: "/screenshots/parent-home.png",
        sizes: "1080x2340",
        type: "image/png",
        form_factor: "narrow",
        label: "Parent home: attendance, homework and marks",
      },
      {
        src: "/screenshots/teacher-attendance.png",
        sizes: "1080x2340",
        type: "image/png",
        form_factor: "narrow",
        label: "Teacher: attendance in a few taps",
      },
      {
        src: "/screenshots/admin-dashboard.png",
        sizes: "1080x2340",
        type: "image/png",
        form_factor: "narrow",
        label: "School admin dashboard",
      },
    ],
    icons: [
      {
        src: "/icons/icon-192.png",
        sizes: "192x192",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icons/icon-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icons/maskable-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
  };
}
