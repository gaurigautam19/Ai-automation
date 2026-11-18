
import type { Metadata } from "next";
import type { ReactNode } from "react";
import "./globals.css";

export const metadata: Metadata = {
  title: "AI Social Agent | Dashboard",
  description:
    "AI-powered marketing automation dashboard with human approval workflows.",
};

export default function RootLayout({
  children,
}: {
  children: ReactNode;
}) {
  return (
    <html lang="en">
      <body className="bg-[#fafaf9] text-zinc-900 antialiased">
        {children}
      </body>
    </html>
  );
}
