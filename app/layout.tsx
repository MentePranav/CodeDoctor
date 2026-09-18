import type { Metadata } from "next";
import "./globals.css";
import { APP_CONFIG } from "@/config/constants";

export const metadata: Metadata = {
  title: `${APP_CONFIG.name} — AI Debugging & Programming-Learning Platform`,
  description: APP_CONFIG.tagline,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="dark">
      <body className="min-h-screen bg-[#090d16] text-slate-100 antialiased flex flex-col">
        {children}
      </body>
    </html>
  );
}
