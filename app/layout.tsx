import type { Metadata, Viewport } from "next";
import { Archivo } from "next/font/google";
import "./globals.css";

const font = Archivo({ subsets: ["latin"], variable: "--font" });
export const metadata: Metadata = {
  title: { default: "ProviderReady", template: "%s | ProviderReady" },
  description: "Correct QCTO enrolment files on time, and a complete monitoring file.",
  robots: { index: false, follow: false },
};
export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#14363b" };

export default function Layout({ children }: { children: React.ReactNode }) {
  return <html lang="en-ZA" className={font.variable}><body>{children}</body></html>;
}
