import type { Metadata, Viewport } from "next";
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

export const viewport: Viewport = {
  themeColor: "#f4f1e8",
};

const themeBoot = `try{if(localStorage.getItem("night-theme")==="dark"){document.documentElement.dataset.theme="dark";}}catch(e){}`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeBoot }} />
      </head>
      <body>{children}</body>
    </html>
  );
}
