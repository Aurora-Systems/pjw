import type { Metadata } from "next";
import { Barlow_Condensed, Poppins } from "next/font/google";
import "./globals.css";
import { THEME_INIT_SCRIPT } from "./lib/theme";
import SeasonalTheme from "./components/festive/SeasonalTheme";
import AppDownloadPrompt from "./components/AppDownloadPrompt";
import JsonLd from "./components/seo/JsonLd";
import { appSchema, graph, organizationSchema, personSchema, SITE_URL, websiteSchema } from "./lib/seo";
import { INTRO_ONCE_SCRIPT } from "./components/hero/introScript";

// Poppins is self-hosted by next/font at build time (downloaded once, then served from our
// own origin), so there's no runtime dependency on Google Fonts.
const poppins = Poppins({
  variable: "--font-poppins",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
  display: "swap",
});

// Condensed display face for big section headings (Airtasker-style), also self-hosted.
const display = Barlow_Condensed({
  variable: "--font-barlow",
  subsets: ["latin"],
  weight: ["700", "800"],
  display: "swap",
});


export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: "PocketJobs: Hire Local Help and Find Jobs in Zimbabwe",
    template: "%s | PocketJobs",
  },
  description:
    "Hire verified cleaners, plumbers, gardeners and handymen near you in Zimbabwe, or find paid work. Post a job free and pay in cash. Get the app.",
  applicationName: "PocketJobs",
  authors: [{ name: "Amen Ndoro", url: `${SITE_URL}/founder` }],
  creator: "Amen Ndoro",
  keywords: [
    "PocketJobs",
    "Pocket Jobs",
    "jobs in Zimbabwe",
    "Harare jobs",
    "hire a cleaner Harare",
    "hire a plumber Harare",
    "gig work Zimbabwe",
    "odd jobs Zimbabwe",
  ],
  openGraph: {
    title: "PocketJobs: Hire Local Help and Find Jobs in Zimbabwe",
    description: "Find verified local service providers across Zimbabwe, or find paid work near you. Post free, pay in cash.",
    url: SITE_URL,
    siteName: "PocketJobs",
    type: "website",
    locale: "en_ZW",
    images: [{ url: "/og.jpg", width: 1200, height: 630, alt: "PocketJobs: hire trusted local help across Zimbabwe" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "PocketJobs: Hire Local Help and Find Jobs in Zimbabwe",
    description: "Find verified local service providers across Zimbabwe. Post free, pay in cash.",
    images: ["/og.jpg"],
  },
  other: { "apple-itunes-app": "app-id=6791999235" },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    // suppressHydrationWarning: the script below sets data-pj-theme on <html> before React
    // hydrates, so the server and client markup legitimately differ on that attribute.
    <html lang="en" className={`${poppins.variable} ${display.variable} h-full`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
        {/* Home intro plays once per visit: mark <html> before the hero paints if it already ran. */}
        <script dangerouslySetInnerHTML={{ __html: INTRO_ONCE_SCRIPT }} />
        <JsonLd data={graph(organizationSchema(), websiteSchema(), appSchema(), personSchema())} />
      </head>
      <body className="min-h-full flex flex-col font-sans antialiased">
        {children}
        {/* Site-wide "get the app" prompt; it decides for itself when (and whether) to show. */}
        <AppDownloadPrompt />
        <SeasonalTheme />
      </body>
    </html>
  );
}
