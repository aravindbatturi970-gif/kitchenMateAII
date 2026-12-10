import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "KitchenMate AI — Your Kitchen. Your Ingredients. Endless Possibilities.",
    template: "%s · KitchenMate AI",
  },
  description:
    "KitchenMate AI turns the ingredients you already have into personalised recipe suggestions, shopping lists and meal plans.",
  applicationName: "KitchenMate AI",
  keywords: ["recipes", "kitchen inventory", "AI cooking", "meal planning", "food waste"],
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f6f2e8" },
    { media: "(prefers-color-scheme: dark)", color: "#0b1510" },
  ],
};

const themeScript = `(function(){try{var stored=localStorage.getItem('km-theme')||'system';var dark=stored==='dark'||(stored==='system'&&window.matchMedia('(prefers-color-scheme: dark)').matches);document.documentElement.classList.toggle('dark',dark);}catch(e){}})();`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body className="min-h-screen antialiased">{children}</body>
    </html>
  );
}
