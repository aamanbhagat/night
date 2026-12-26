import type { Metadata } from "next";
import "katex/dist/katex.min.css";
import "../src/style.css";

export const metadata: Metadata = {
  title: "night",
  description: "night — a personal study desk.",
  icons: {
    icon: [
      { url: "/favicon.ico", sizes: "any" },
      { url: "/icon.svg", type: "image/svg+xml" },
    ],
    apple: [{ url: "/apple-icon.png", sizes: "180x180" }],
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
