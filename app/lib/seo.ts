/**
 * SEO and brand-entity facts for pocketjobs.co. One source of truth for titles, schema and profile links.
 * No em dashes in any copy. Only real facts: free to post, cash paid to the provider on completion with no
 * platform fee for clients, providers pay a 10% commission (lib/wallet.ts COMMISSION_RATE) from a prepaid wallet.
 * Add new official profiles to PJ_SAME_AS / PERSON_SAME_AS and every page picks them up on the next build.
 */

export const SITE_URL = process.env.APP_PUBLIC_URL || "https://pocketjobs.co";

export const STORE = {
  appStore: "https://apps.apple.com/us/app/pocketjobs-co/id6791999235",
  googlePlay: "https://play.google.com/store/apps/details?id=co.pocketjobs.app",
};

export const SOCIAL = {
  instagram: "https://www.instagram.com/pocketjobszw",
  tiktok: "https://www.tiktok.com/@pocketjobszw",
};

export const PJ_SAME_AS = [SOCIAL.instagram, SOCIAL.tiktok, STORE.appStore, STORE.googlePlay];

export const PERSON_ID = "https://keseratech.com/#amen-ndoro";
export const PERSON_SAME_AS = ["https://ameyai.app/founder", "https://keseratech.com", SOCIAL.instagram];

/** Drop a real photo at public/founder.jpg (square, 800px+) and set this to "/founder.jpg". */
export const FOUNDER_PHOTO: string | null = null;

const ORG_ID = `${SITE_URL}/#organization`;

export function personSchema() {
  return {
    "@type": "Person",
    "@id": PERSON_ID,
    name: "Amen Ndoro",
    alternateName: ["Amen Kudakwashe Ndoro", "AmenNdoro", "Amen K. Ndoro"],
    givenName: "Amen",
    additionalName: "Kudakwashe",
    familyName: "Ndoro",
    jobTitle: "Founder & CEO",
    description:
      "Amen Ndoro is a Zimbabwean software developer and entrepreneur from Marondera. He is the Founder & CEO of PocketJobs, Amey AI and Kesera Technologies, and CTO of BikerDash and Naturo Wellness.",
    url: `${SITE_URL}/founder`,
    ...(FOUNDER_PHOTO ? { image: `${SITE_URL}${FOUNDER_PHOTO}` } : {}),
    nationality: { "@type": "Country", name: "Zimbabwe" },
    homeLocation: { "@type": "Place", name: "Marondera, Zimbabwe" },
    knowsAbout: ["Software development", "Marketplaces", "Mobile apps", "Artificial intelligence"],
    worksFor: [
      { "@type": "Organization", name: "PocketJobs", url: SITE_URL },
      { "@type": "Organization", name: "Amey AI", url: "https://ameyai.app" },
      { "@type": "Organization", name: "Kesera Technologies", url: "https://keseratech.com" },
    ],
    sameAs: PERSON_SAME_AS,
  };
}

export function organizationSchema() {
  return {
    "@type": "Organization",
    "@id": ORG_ID,
    name: "PocketJobs",
    alternateName: ["Pocket Jobs", "PocketJobs Zimbabwe", "PocketJobs Co", "pocketjobszw"],
    url: SITE_URL,
    logo: { "@type": "ImageObject", url: `${SITE_URL}/pocket_jobs_logo.png`, width: 1024, height: 1024 },
    image: `${SITE_URL}/og.jpg`,
    slogan: "Work made simple, opportunities made possible",
    description:
      "PocketJobs is a hyper-local gig and service marketplace in Zimbabwe. Hire verified cleaners, plumbers, gardeners and handymen near you, or find paid work in your area.",
    foundingDate: "2025-11-15",
    founder: { "@id": PERSON_ID },
    areaServed: [
      { "@type": "Country", name: "Zimbabwe" },
      { "@type": "City", name: "Harare" },
      { "@type": "City", name: "Bulawayo" },
      { "@type": "City", name: "Chitungwiza" },
      { "@type": "City", name: "Mutare" },
      { "@type": "City", name: "Gweru" },
      { "@type": "City", name: "Marondera" },
    ],
    sameAs: PJ_SAME_AS,
  };
}

export function appSchema() {
  return {
    "@type": "MobileApplication",
    "@id": `${SITE_URL}/#app`,
    name: "PocketJobs",
    alternateName: "PocketJobs Co",
    operatingSystem: "Android, iOS",
    applicationCategory: "BusinessApplication",
    description:
      "Post a job for free, get offers from verified local providers, chat, and pay in cash when the work is done. Providers find paid work near them.",
    url: SITE_URL,
    downloadUrl: [STORE.appStore, STORE.googlePlay],
    installUrl: [STORE.appStore, STORE.googlePlay],
    author: { "@id": PERSON_ID },
    publisher: { "@id": ORG_ID },
    offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
  };
}

export function websiteSchema() {
  return {
    "@type": "WebSite",
    "@id": `${SITE_URL}/#website`,
    name: "PocketJobs",
    alternateName: "Pocket Jobs",
    url: SITE_URL,
    publisher: { "@id": ORG_ID },
    inLanguage: "en-ZW",
  };
}

export function serviceSchema(s: { name: string; serviceType: string; city: string; path: string; description: string }) {
  return {
    "@type": "Service",
    name: s.name,
    serviceType: s.serviceType,
    description: s.description,
    url: `${SITE_URL}${s.path}`,
    provider: { "@id": ORG_ID, "@type": "Organization", name: "PocketJobs" },
    areaServed: { "@type": "City", name: s.city, containedInPlace: { "@type": "Country", name: "Zimbabwe" } },
    offers: { "@type": "Offer", price: "0", priceCurrency: "USD", description: "Posting a job is free. You pay the provider directly." },
  };
}

export function breadcrumbSchema(items: { name: string; path: string }[]) {
  return {
    "@type": "BreadcrumbList",
    itemListElement: [{ name: "Home", path: "/" }, ...items].map((it, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name: it.name,
      item: `${SITE_URL}${it.path === "/" ? "" : it.path}`,
    })),
  };
}

export function faqSchema(qas: { q: string; a: string }[]) {
  return {
    "@type": "FAQPage",
    mainEntity: qas.map((x) => ({ "@type": "Question", name: x.q, acceptedAnswer: { "@type": "Answer", text: x.a } })),
  };
}

export function articleSchema(a: { title: string; description: string; path: string; date: string }) {
  return {
    "@type": "Article",
    headline: a.title,
    description: a.description,
    datePublished: a.date,
    dateModified: a.date,
    mainEntityOfPage: `${SITE_URL}${a.path}`,
    image: `${SITE_URL}/og.jpg`,
    author: { "@id": PERSON_ID, "@type": "Person", name: "Amen Ndoro", url: `${SITE_URL}/founder` },
    publisher: { "@id": ORG_ID, "@type": "Organization", name: "PocketJobs", logo: { "@type": "ImageObject", url: `${SITE_URL}/pocket_jobs_logo.png` } },
  };
}

export function graph(...nodes: object[]) {
  return { "@context": "https://schema.org", "@graph": nodes };
}
