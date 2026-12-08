import { z } from "zod";

export const stopSuggestionSchema = z.object({
  stopName: z.string().min(1),
  source: z.enum(["gemini", "fallback"]),
  travelTimeHint: z.string().min(1),
  placesToVisit: z.array(z.string().min(1)).length(3),
  localFoods: z.array(z.string().min(1)).length(3),
  tip: z.string().min(1),
});

export type StopSuggestion = z.infer<typeof stopSuggestionSchema>;

const STATIC_DESTINATION_SUGGESTIONS: Record<
  string,
  Omit<StopSuggestion, "stopName" | "source">
> = {
  jaipur: {
    travelTimeHint: "Arrive morning to cover Amber Fort before peak afternoon heat.",
    placesToVisit: ["Amber Fort & Maota Lake", "Hawa Mahal & Bapu Bazaar", "Nahargarh Fort Sunset"],
    localFoods: ["Dal Baati Churma", "Pyaaz Kachori at Rawat", "Lassi at Lassiwala MI Road"],
    tip: "Book a composite monument ticket to skip lines across Amber, Hawa Mahal, and Jantar Mantar.",
  },
  pushkar: {
    travelTimeHint: "About 30 mins from Ajmer over the Nag Pahar ghat road.",
    placesToVisit: ["Pushkar Lake & Varaha Ghat", "Savitri Mata Ropeway Hill", "Brahma Temple"],
    localFoods: ["Malpua near the main ghat", "Kadhi Kachori", "Falafel wraps in Main Bazaar"],
    tip: "Remove footwear before stepping onto the ghat steps and avoid photography at sacred bathing ghats.",
  },
  udaipur: {
    travelTimeHint: "Allow 4–5 hrs by road from Jodhpur or ~4 hrs from Pushkar via NH58.",
    placesToVisit: [
      "City Palace & Museum",
      "Lake Pichola Boat Ride to Jagmandir",
      "Monsoon Palace (Sajjangarh)",
    ],
    localFoods: [
      "Kachori & Mirchi Bada",
      "Mewari Thali by Ambrai Ghat",
      "Kesar Pista Kullhad Milk",
    ],
    tip: "Stay near Lal Ghat or Chandpole so you can walk across pedestrian bridges to evening lakeside cafes.",
  },
  ajmer: {
    travelTimeHint: "2 hrs from Jaipur via NH48 expressway or Vande Bharat rail.",
    placesToVisit: ["Ajmer Sharif Dargah", "Ana Sagar Lake Promenade", "Adhai Din Ka Jhonpra"],
    localFoods: ["Sohan Halwa", "Kadhi Kachori", "Chhole Bhature near Station Road"],
    tip: "Park outside the old city lanes and take an e-rickshaw to the Dargah gate to avoid congestion.",
  },
  goa: {
    travelTimeHint: "Budget 45–60 mins between North and South Goa beaches during peak hours.",
    placesToVisit: [
      "Chapora Fort & Vagator",
      "Fontainhas Latin Quarter (Panjim)",
      "Palolem / Agonda Beach",
    ],
    localFoods: ["Goan Fish Curry & Rice", "Prawn Rava Fry", "Bebinca & Serradura"],
    tip: "Rent two-wheelers with valid helmets and carry cash for beach shacks and ferry crossings.",
  },
  manali: {
    travelTimeHint:
      "Overnight bus from Delhi (~11–13 hrs); check Atal Tunnel timings for Solang/Sissu.",
    placesToVisit: [
      "Hadimba Devi Temple Cedar Forest",
      "Old Manali & Manu Temple",
      "Solang Valley & Atal Tunnel",
    ],
    localFoods: ["Himachali Siddu with Ghee", "Fresh River Trout", "Hot Momos & Thukpa"],
    tip: "Keep a buffer day for mountain weather and carry light woolens even in summer evenings.",
  },
  kolkata: {
    travelTimeHint: "Use Kolkata Metro (North-South / East-West) to bypass central traffic.",
    placesToVisit: [
      "Victoria Memorial & Maidan",
      "Howrah Bridge & Mullick Ghat Flower Market",
      "Park Street & Indian Museum",
    ],
    localFoods: [
      "Kathi Rolls at Nizam's / Kusum",
      "Phuchka & Jhalmuri",
      "Nolen Gur Sandesh & Mishti Doi",
    ],
    tip: "Visit Mullick Ghat Flower Market before 8 AM for the best light and freshest blooms by the Hooghly.",
  },
  patna: {
    travelTimeHint: "Marine Drive (JP Ganga Path) gives the quickest east-west riverfront link.",
    placesToVisit: ["Bihar Museum", "Golghar & Gandhi Maidan", "Takht Sri Patna Sahib Gurudwara"],
    localFoods: ["Litti Chokha with Desi Ghee", "Khaja & Tilkut", "Chana Ghugni"],
    tip: "Evening walks along JP Ganga Path (Patna Marine Drive) are great for sunset views and street food.",
  },
};

export function getFallbackStopSuggestion(
  stopName: string,
  prevStopName?: string | null,
  nextStopName?: string | null
): StopSuggestion {
  const cleanName = stopName.trim() || "This stop";
  const lower = cleanName.toLowerCase();

  for (const [key, entry] of Object.entries(STATIC_DESTINATION_SUGGESTIONS)) {
    if (lower.includes(key)) {
      return {
        stopName: cleanName,
        source: "fallback",
        ...entry,
      };
    }
  }

  const routeContext =
    prevStopName && nextStopName
      ? `Midpoint stop between ${prevStopName} and ${nextStopName} — plan 2–4 hours or an overnight break.`
      : prevStopName
        ? `Check road/rail transfer times from ${prevStopName} before locking arrival.`
        : "Plan morning arrival to beat local traffic and check-in queues.";

  return {
    stopName: cleanName,
    source: "fallback",
    travelTimeHint: routeContext,
    placesToVisit: [
      `${cleanName} Historic Old Quarter / Landmark`,
      `${cleanName} Local Sunset Viewpoint`,
      `${cleanName} Evening Market Walk`,
    ],
    localFoods: [
      `Regional Thali / Homestyle Lunch in ${cleanName}`,
      `${cleanName} Famous Street Snack`,
      "Local Chai & Dessert Spot",
    ],
    tip: `Download offline OpenStreetMap tiles for ${cleanName} and confirm luggage storage if arriving before check-in.`,
  };
}
