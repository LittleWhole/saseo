import type { Metadata } from "next";
import localFont from "next/font/local";
import { Analytics } from "@vercel/analytics/next";
import "./globals.css";

const geistSans = localFont({
  src: "./fonts/GeistVF.woff",
  variable: "--font-geist-sans",
  weight: "100 900",
});
export const metadata: Metadata = {
  title: "Saseo",
  description: "Saseo, a Korean-English dictionary",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: `try {
          if (localStorage.getItem("saseo-theme") === "light") document.documentElement.dataset.theme = "light";
        } catch {}` }} />
      </head>
      <body
        className={`${geistSans.variable} antialiased`}
      >
        {children}
        <Analytics />
      </body>
    </html>
  );
}
