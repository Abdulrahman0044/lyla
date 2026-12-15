import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "FAT Culinary — Lyla",
  description: "A voice-enabled restaurant assistant you can customize with your own documents.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
