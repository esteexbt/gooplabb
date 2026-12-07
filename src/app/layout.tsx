import type { Metadata, Viewport } from "next";
import "@fontsource-variable/manrope/index.css";
import "@fontsource-variable/geist-mono/index.css";
import "./globals.css";
import { SITE_URL } from "@/lib/share";

export const metadata: Metadata = {
  // Preview images must point at the public domain; Vercel deployment URLs can sit behind a login.
  metadataBase: new URL(SITE_URL),
  title: { default: "Gooplabb: how did this token die?", template: "%s · Gooplabb" },
  description: "Paste a Solana token address. Gooplabb reconstructs its life from launch to collapse and shows the evidence for what ended it.",
  applicationName: "Gooplabb",
  openGraph: { siteName: "Gooplabb", type: "website" },
  twitter: { card: "summary_large_image" },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f6f6f3" },
    { media: "(prefers-color-scheme: dark)", color: "#000000" },
  ],
};

// Applies a saved theme before first paint so the page doesn't flash.
const themeScript = `try{var t=localStorage.getItem("gooplabb-theme");if(t==="light"||t==="dark")document.documentElement.dataset.theme=t}catch(e){}`;

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      {/* Browser extensions often add attributes to <body>; that is not a bug in the app. */}
      <body suppressHydrationWarning>
        <div className="shell">{children}</div>
      </body>
    </html>
  );
}
