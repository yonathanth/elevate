import type { Metadata, Viewport } from "next";
import { Anton, Urbanist } from "next/font/google";
import "./globals.css";
import { AuthProvider } from "@/contexts/AuthContext";
import { APP_NAME } from "@/lib/site";

// The public website's type: Urbanist for everything, Anton for display numbers.
const urbanist = Urbanist({
  variable: "--font-urbanist",
  subsets: ["latin"],
});

const anton = Anton({
  variable: "--font-anton",
  weight: "400",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: {
    default: APP_NAME,
    template: `%s · ${APP_NAME}`,
  },
  description: "Elevate Gym management",
  applicationName: APP_NAME,
  // A staff tool: never indexed.
  robots: { index: false, follow: false },
  manifest: "/manifest.webmanifest",
  // Tab and home-screen icons come from app/icon.svg, favicon.ico and apple-icon.png.
};

export const viewport: Viewport = {
  themeColor: "#070907",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`dark ${urbanist.variable} ${anton.variable}`}>
      <body className="bg-background text-on-background overflow-x-hidden antialiased">
        {/* One sign-in state for the whole app. */}
        <AuthProvider>{children}</AuthProvider>
      </body>
    </html>
  );
}
