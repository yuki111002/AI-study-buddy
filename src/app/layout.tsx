import type { Metadata, Viewport } from "next";
import "./globals.css";

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export const metadata: Metadata = {
  title: "StudyBuddy",
  description:
    "Turn your study notes into an interactive 10-question AI quiz with live frustration tracking and spoken buddy reactions.",
  icons: {
    icon: "/StudyBuddy-logo.jpg",
    shortcut: "/StudyBuddy-logo.jpg",
    apple: "/StudyBuddy-logo.jpg",
  },
};

const THEME_INIT_SCRIPT = `(function(){try{var t=localStorage.getItem("studybuddy_theme");if(t==="violet"||t==="ocean"||t==="emerald"||t==="dark"){document.documentElement.dataset.theme=t;}else if(window.matchMedia&&window.matchMedia("(prefers-color-scheme: dark)").matches){document.documentElement.dataset.theme="dark";}}catch(e){}})();`;

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <meta name="color-scheme" content="light dark" />
        <meta name="text-scale" content="scale" />
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link
          rel="preconnect"
          href="https://fonts.gstatic.com"
          crossOrigin="anonymous"
        />
        <link
          href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=Plus+Jakarta+Sans:wght@600;700;800&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="min-h-screen w-full overflow-x-clip antialiased bg-background text-foreground selection:bg-primary/20">
        {children}
      </body>
    </html>
  );
}
