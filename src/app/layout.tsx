import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "AI Study & Quiz Buddy — 10-Question Pilot",
  description:
    "Turn your study notes into an interactive 10-question AI quiz with live frustration tracking and spoken buddy reactions.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link
          rel="preconnect"
          href="https://fonts.gstatic.com"
          crossOrigin="anonymous"
        />
        <link
          href="https://fonts.googleapis.com/css2?family=Fredoka:wght@500;600;700&family=Nunito:wght@400;500;600;700&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="min-h-screen antialiased bg-background text-foreground selection:bg-primary/20">
        {children}
      </body>
    </html>
  );
}
