import type { Metadata, Viewport } from "next";
import "@fontsource-variable/dm-sans/index.css";
import "@fontsource-variable/fraunces/index.css";
import "@fontsource-variable/fraunces/wght-italic.css";
import "./globals.css";

export const metadata: Metadata = {
  appleWebApp: { capable: true, title: "Ghar Ki Awaaz" },
  icons: { apple: "/home-192.png" },
  title: "Ghar Ki Awaaz · A little closer to home",
  description:
    "Hear a family note in your language, find things to ask about, and reply in theirs.",
};
export const viewport: Viewport = { themeColor: "#fcf8ef" };

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
