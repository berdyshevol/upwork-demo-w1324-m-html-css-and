import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Relativity Clock — a year feels faster as you age",
  description: "An interactive life-circle whose clock hand slows as your life grows.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="font-sans antialiased">{children}</body>
    </html>
  );
}
