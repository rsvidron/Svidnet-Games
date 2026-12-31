import type { Metadata, Viewport } from "next";
import { Inter, Anton, Fraunces } from "next/font/google";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

const anton = Anton({
  subsets: ["latin"],
  weight: "400",
  variable: "--font-anton",
  display: "swap",
});

const fraunces = Fraunces({
  subsets: ["latin"],
  axes: ["opsz"],
  style: ["normal", "italic"],
  variable: "--font-fraunces",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Svidnet",
  description: "Movie rankings and wrestling PPV predictions among friends.",
  // Tells iOS Safari this is a web app, so when the user adds it to
  // the home screen it opens full-screen without browser chrome.
  appleWebApp: {
    capable: true,
    title: "Svidnet",
    statusBarStyle: "black-translucent",
  },
};

// Lock the viewport to device width with no pinch-zoom so the app
// reads as an app on a phone, not a webpage you pan around. viewportFit
// "cover" lets us paint into the notch/home-indicator safe areas.
export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  viewportFit: "cover",
  themeColor: "#0b0b0b",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className={`${inter.variable} ${anton.variable} ${fraunces.variable}`}>
      <body>{children}</body>
    </html>
  );
}
