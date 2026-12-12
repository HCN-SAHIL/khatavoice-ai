import type { Metadata } from "next";
import "./globals.css";
import { KhataProvider } from "@/lib/store";

export const metadata: Metadata = {
  title: "KhataVoice AI — Voice-First Kirana Ledger & Inventory",
  description:
    "Voice-first inventory, billing, and digital udhaar ledger built for Indian local kirana stores and small merchants.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-slate-50 text-slate-900">
        <KhataProvider>{children}</KhataProvider>
      </body>
    </html>
  );
}
