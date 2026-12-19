import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "VENDORWISE — AI Vendor Exception & Payment Intelligence Agent",
  description:
    "Remember Every Vendor. Resolve Every Exception. Enterprise accounts-payable exception management with persistent Hindsight agent memory.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-slate-50 text-slate-900 antialiased">
        {children}
      </body>
    </html>
  );
}
