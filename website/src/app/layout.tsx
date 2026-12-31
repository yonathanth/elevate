import type { Metadata } from "next";
import { Anton, Cormorant, Urbanist } from "next/font/google";
import SmoothScroll from "@/components/SmoothScroll";
import { MAPS_URL } from "@/lib/contact";
import { SITE, absoluteUrl } from "@/lib/site";
import "./globals.css";

const urbanist = Urbanist({
  variable: "--font-urbanist",
  subsets: ["latin"],
});

const anton = Anton({
  variable: "--font-anton",
  weight: "400",
  subsets: ["latin"],
});

const cormorant = Cormorant({
  variable: "--font-cormorant",
  style: ["normal", "italic"],
  subsets: ["latin"],
});

export const metadata: Metadata = {
  // Makes every relative URL below (canonicals, the share image) absolute on the real domain.
  metadataBase: new URL(SITE.url),
  title: {
    default: "Elevate Gym | The Biggest Gym in Ethiopia, Ayat, Addis Ababa",
    // Pages give their own title; this adds the brand after it.
    template: "%s | Elevate Gym",
  },
  description: SITE.description,
  applicationName: SITE.name,
  keywords: [
    "Elevate Gym",
    "biggest gym in Ethiopia",
    "best gym in Ethiopia",
    "best gym in Addis Ababa",
    "gym in Addis Ababa",
    "gym in Ayat",
    "gym near Semit",
    "gym near CMC",
    "gym near Tafo",
    "24 hour gym Addis Ababa",
    "fitness center Addis Ababa",
    "Mount Moriah Mall gym",
  ],
  // The home page's canonical; every other page sets its own (see each page's metadata).
  alternates: { canonical: "/" },
  openGraph: {
    type: "website",
    siteName: SITE.name,
    locale: SITE.locale,
    title: "Elevate Gym | The Biggest Gym in Ethiopia",
    description: SITE.description,
  },
  twitter: {
    card: "summary_large_image",
    title: "Elevate Gym | The Biggest Gym in Ethiopia",
    description: SITE.description,
  },
  robots: { index: true, follow: true, googleBot: { index: true, follow: true, "max-image-preview": "large" } },
  category: "fitness",
};

/**
 * What search engines read about the gym itself (schema.org): a gym with one address,
 * open around the clock, and the neighbourhoods it serves. Google uses this for the
 * business panel and local results ("gym near Ayat").
 */
const structuredData = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "ExerciseGym",
      "@id": `${SITE.url}/#gym`,
      name: SITE.name,
      alternateName: SITE.shortName,
      url: SITE.url,
      logo: absoluteUrl("/logo-512.png"),
      image: absoluteUrl("/hero-gym.jpg"),
      description: SITE.description,
      slogan: SITE.tagline,
      address: {
        "@type": "PostalAddress",
        streetAddress: `${SITE.address.venue}, ${SITE.address.street}`,
        addressLocality: SITE.address.locality,
        addressRegion: SITE.address.locality,
        addressCountry: SITE.address.country,
      },
      hasMap: MAPS_URL,
      openingHoursSpecification: {
        "@type": "OpeningHoursSpecification",
        dayOfWeek: ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"],
        opens: "00:00",
        closes: "23:59",
      },
      areaServed: [
        ...SITE.nearby.map((name) => ({ "@type": "Place", name: `${name}, Addis Ababa` })),
        { "@type": "City", name: "Addis Ababa" },
        { "@type": "Country", name: "Ethiopia" },
      ],
      amenityFeature: [
        { "@type": "LocationFeatureSpecification", name: "Training floor", value: `${SITE.floorAreaM2} m²` },
        { "@type": "LocationFeatureSpecification", name: "Open 24 hours", value: true },
      ],
    },
    {
      "@type": "WebSite",
      "@id": `${SITE.url}/#website`,
      url: SITE.url,
      name: SITE.name,
      publisher: { "@id": `${SITE.url}/#gym` },
      inLanguage: "en",
    },
  ],
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${urbanist.variable} ${anton.variable} ${cormorant.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col">
        <script
          type="application/ld+json"
          // Escaped so no value can close the script tag.
          dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData).replace(/</g, "\\u003c") }}
        />
        <SmoothScroll />
        {children}
      </body>
    </html>
  );
}
