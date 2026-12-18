import type { Metadata, Viewport } from "next";
import { Inter, Mountains_of_Christmas } from "next/font/google";
import "./globals.css";
import { Snow } from "@/components/Snow";
import { SwRegister } from "@/components/SwRegister";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter" });
const xmas = Mountains_of_Christmas({
  subsets: ["latin"],
  weight: ["700"],
  variable: "--font-xmas",
});

export const metadata: Metadata = {
  title: "Secret Santa",
  description: "Office Secret Santa: spin the wheel, find your giftee, share your wishlist.",
  applicationName: "Secret Santa",
  appleWebApp: { capable: true, title: "Secret Santa", statusBarStyle: "black-translucent" },
  icons: { icon: "/icons/192", apple: "/icons/192" },
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  themeColor: "#070b16",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${inter.variable} ${xmas.variable}`}>
      <body>
        <Snow />
        {children}
        <SwRegister />
      </body>
    </html>
  );
}
