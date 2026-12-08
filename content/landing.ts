export interface LandingFeatureItem {
  id: string;
  icon: "map" | "calculator" | "calendar" | "gitBranch" | "qrCode" | "film";
  tone: "primary" | "accent" | "positive";
  title: string;
  description: string;
  detail: string;
}

export interface LandingStepItem {
  number: string;
  title: string;
  description: string;
}

export interface LandingProofItem {
  id: string;
  label: string;
  headline: string;
  amountLabel: string;
  explanation: string;
  tone: "primary" | "accent" | "positive";
}

export const LANDING_CONTENT = {
  brand: {
    name: "TripSplit",
    tagline: "Shared routes, integer-paise splits, and clean UPI settlements for group travel.",
  },
  nav: {
    links: [
      { label: "Features", href: "#features" },
      { label: "How it works", href: "#how-it-works" },
      { label: "Rajasthan demo", href: "/demo" },
      { label: "Design system", href: "/design" },
    ],
    primaryCta: { label: "Start a trip", href: "/new" },
    demoCta: { label: "Try the live demo", href: "/demo" },
    joinCta: { label: "Join with code" },
  },
  hero: {
    eyebrow: "Shared India routes · Integer-paise math · UPI ready",
    headlineBefore: "Plan the trip. Split the cost. Skip the ",
    headlineHighlight: "arguments",
    headlineAfter: ".",
    subheadline:
      "TripSplit gives your group one shared route, live expenses, and a fair settlement, even when friends join late or leave early.",
    primaryCta: { label: "Start a trip", href: "/new" },
    secondaryCta: { label: "Try the live demo", href: "/demo" },
    firstVisitTip: "Start here — preloaded Rajasthan & Cycle Test sandbox",
    joinLink: { label: "Join with code" },
    trustLine: "No sign-up needed. Works on any phone. Free.",
    crewCaption: "A trip with friends, settled in seconds",
    crewMembers: [
      { id: "aman", name: "Aman", color: "#4F46E5", isOnline: true },
      { id: "riya", name: "Riya", color: "#FF6B4A", isOnline: true },
      { id: "karan", name: "Karan", color: "#10B981", isOnline: true },
      { id: "neha", name: "Neha", color: "#F59E0B", isOnline: false },
    ],
    phoneMockup: {
      tripName: "Rajasthan Trip",
      statusLabel: "Day 1–6",
      balanceTitle: "You are owed",
      owedPaise: 490000,
      balanceSub: "3 settlements ready",
      routeChips: ["Delhi", "Jaipur", "Ajmer", "Pushkar"],
      recentExpenses: [
        {
          id: "hotel",
          title: "Jaipur hotel",
          subtitle: "Aman paid · Planned",
          category: "stay" as const,
          amountMinor: 900000,
        },
        {
          id: "dinner",
          title: "Dinner",
          subtitle: "Riya paid · 3 people",
          category: "food" as const,
          amountMinor: 240000,
        },
        {
          id: "cab",
          title: "Jaipur–Pushkar cab",
          subtitle: "Aman paid · Exact split",
          category: "transport" as const,
          amountMinor: 350000,
        },
        {
          id: "scooter",
          title: "Scooter rental",
          subtitle: "Karan paid · 4 incl. Neha",
          category: "transport" as const,
          amountMinor: 120000,
        },
      ],
    },
    orbitCards: {
      join: "Neha joined on Day 4",
      dinner: "Riya paid ₹2,400 for dinner",
      settlements: "3 payments instead of 9",
      legPrefix: "Jaipur > Ajmer",
    },
  },
  tripsSection: {
    title: "Your trips",
    subtitle: "Trips you created or joined on this device or account.",
    newButton: "New trip",
    emptyTitle: "No trips on this device yet",
    emptyDescription:
      "Start a trip in under a minute, join with a friend's 6-character code, or launch our pre-filled Rajasthan sandbox.",
  },
  proofSection: {
    eyebrow: "Built on deterministic math",
    title: "Every paisa accounted for. Zero spreadsheet guesswork.",
    subtitle:
      "Calculations run exclusively in integer paise with pure TypeScript rules you can inspect line by line.",
    items: [
      {
        id: "rounding",
        label: "Largest-remainder rounding",
        headline: "₹1,000 lunch ÷ 3 friends",
        amountLabel: "₹333.33 + ₹333.33 + ₹333.34",
        explanation:
          "Leftover single-paisa remainders rotate deterministically via FNV-1a hash so totals balance strictly to zero.",
        tone: "primary",
      },
      {
        id: "cycles",
        label: "Cycle cancellation",
        headline: "Aman → Bhavna → Charan → Aman",
        amountLabel: "0 transfers",
        explanation:
          "Bitmask dynamic programming detects and eliminates circular debt chains automatically instead of asking for 3 payments.",
        tone: "positive",
      },
      {
        id: "timeline",
        label: "Date-aware eligibility",
        headline: "Neha joined Day 4 · Karan left Day 5",
        amountLabel: "Auto-filtered",
        explanation:
          "Expenses only charge travelers active on that trip calendar day, with explicit admin override tags when needed.",
        tone: "accent",
      },
    ] satisfies LandingProofItem[],
  },
  featuresSection: {
    eyebrow: "Everything in one link",
    title: "Made for how groups actually travel",
    subtitle:
      "Stop juggling pinned chat messages for your itinerary, Excel sheets for hotel splits, and awkward reminders at checkout.",
    items: [
      {
        id: "route-map",
        icon: "map",
        tone: "primary",
        title: "Live India route & modes",
        description:
          "Drag-and-drop or keyboard-reorder stops and track every leg by train, car, bus, bike, walking trail, or flight on Leaflet OpenStreetMap.",
        detail: "Fractional stop ordering + curved flight arcs",
      },
      {
        id: "paise-engine",
        icon: "calculator",
        tone: "accent",
        title: "Integer-paise split engine",
        description:
          "Record expenses with equal or custom exact shares, separate planned fixed bookings from actual spend, and avoid float drift.",
        detail: "Validated server-side via PostgreSQL triggers",
      },
      {
        id: "date-eligibility",
        icon: "calendar",
        tone: "positive",
        title: "Late joiners & early leavers",
        description:
          "Set when each traveler arrives or leaves. Earlier bills automatically exclude them unless an organizer force-includes a shared cost.",
        detail: "Timezone-accurate calendar day checks",
      },
      {
        id: "smart-settle",
        icon: "gitBranch",
        tone: "primary",
        title: "Minimum transfer solver",
        description:
          "When you close the trip, turn dozens of shared receipts into the smallest possible list of peer-to-peer transfers.",
        detail: "Inspect every balance under 'Why this balance?'",
      },
      {
        id: "upi-pwa",
        icon: "qrCode",
        tone: "positive",
        title: "One-tap UPI & offline PWA",
        description:
          "Generate deep links and scannable UPI QR codes per settlement, install to home screen, and view your last trip offline.",
        detail: "Real-time sync + optimistic version locking",
      },
      {
        id: "trip-movie",
        icon: "film",
        tone: "accent",
        title: "Animated Trip Movie & Wrapped",
        description:
          "Replay your route across India with smooth map zooming, animated expense scenes, and optional WebM tab recording.",
        detail: "Plus shareable Trip Wrapped cards & CSV/PDF export",
      },
    ] satisfies LandingFeatureItem[],
  },
  howItWorks: {
    eyebrow: "Three clean steps",
    title: "From first stop to settled up",
    steps: [
      {
        number: "01",
        title: "Share one room link",
        description:
          "Create a trip with stops and dates, then share the 6-character code or QR. Friends join from any browser with zero sign-up friction.",
      },
      {
        number: "02",
        title: "Plan stops & log expenses live",
        description:
          "Edit the Leaflet map route together in real time and add shared bills in seconds—TripSplit handles rounding, subsets, and late arrivals.",
      },
      {
        number: "03",
        title: "Close, watch, and pay cleanly",
        description:
          "Lock final balances, inspect the simplified payment plan with UPI links and QR codes, export reports, or replay your Trip Movie.",
      },
    ] satisfies LandingStepItem[],
  },
  bottomCta: {
    headline: "Test every edge case before packing a bag",
    description:
      "Open the Rajasthan Trip sandbox as Aman in your own isolated copy, or start a fresh group trip in 30 seconds.",
    primaryCta: { label: "Start a trip", href: "/new" },
    secondaryCta: { label: "Try the live demo", href: "/demo" },
  },
  footer: {
    columns: [
      {
        heading: "Product",
        links: [
          { label: "Start a trip", href: "/new" },
          { label: "Rajasthan live demo", href: "/demo" },
          { label: "Features", href: "#features" },
          { label: "How it works", href: "#how-it-works" },
        ],
      },
      {
        heading: "Resources",
        links: [
          { label: "Design system", href: "/design" },
          { label: "Health status", href: "/api/health" },
          { label: "Sign in / Guest", href: "/auth" },
        ],
      },
      {
        heading: "Source",
        links: [
          {
            label: "GitHub Repository",
            href: "https://github.com/rajprashant3302/TripSplit",
            external: true,
          },
          {
            label: "Built in 1 day (Stack)",
            href: "/changelog",
          },
        ],
      },
    ],
    credit: "Built for GDG IIT Patna x Hack2Skill",
    builtNote: "Built in 1 day with Next.js 14, TypeScript, Supabase, Leaflet & Framer Motion",
  },
} as const;
