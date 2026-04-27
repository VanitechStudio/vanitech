import type { Metadata } from "next";
import { JetBrains_Mono, Manrope } from "next/font/google";

import { ToastProvider } from "@/providers/toast-provider";

import "./globals.css";

const manrope = Manrope({
  variable: "--font-manrope",
  subsets: ["latin"],
});

const jetbrainsMono = JetBrains_Mono({
  variable: "--font-jetbrains-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Vanium | Vanitech",
  description: "Vanium user workspace for files, teams, and shared activity.",
  icons: {
    apple: "/branding/Vanium_Icon%20Only.png",
    icon: [
      {
        type: "image/png",
        url: "/branding/Vanium_Icon%20Only.png",
      },
    ],
    shortcut: "/branding/Vanium_Icon%20Only.png",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${manrope.variable} ${jetbrainsMono.variable} h-full antialiased`}
    >
      <body className="min-h-full font-sans text-foreground antialiased">
        <ToastProvider>{children}</ToastProvider>
      </body>
    </html>
  );
}
