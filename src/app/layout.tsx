import type { Metadata, Viewport } from "next";
import { IBM_Plex_Mono, IBM_Plex_Sans } from "next/font/google";
import "./globals.css";
import { Chrome } from "@/components/Chrome";
import { RegisterSW } from "@/components/RegisterSW";

const sans = IBM_Plex_Sans({
  subsets: ["latin"],
  weight: ["300", "400", "500"],
  variable: "--font-ibm-sans",
});

const mono = IBM_Plex_Mono({
  subsets: ["latin"],
  weight: ["400", "500"],
  variable: "--font-ibm-mono",
});

export const metadata: Metadata = {
  title: "Cinder — Counter-ops",
  description:
    "Authorized incident response and live public-intel watch. Pay Cinder, not the ransom.",
  applicationName: "Cinder",
  manifest: "/manifest.json",
  appleWebApp: {
    capable: true,
    title: "Cinder",
    statusBarStyle: "black-translucent",
  },
};

export const viewport: Viewport = {
  themeColor: "#000000",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${sans.variable} ${mono.variable}`}>
      <body className="font-sans font-light antialiased bg-void text-frost">
        <RegisterSW />
        <Chrome>{children}</Chrome>
      </body>
    </html>
  );
}
