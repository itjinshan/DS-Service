import { SPOT_CATEGORIES } from '../DB_Models/DB_DestinationSpot';

const SPOT_CATEGORY_LIST = SPOT_CATEGORIES.map(c => `"${c}"`).join(' or ');

export const DESTINATION_SPOT_QUERY = `List the must-visit spots in %s.
Respond with ONLY a single JSON object (no markdown fences, no commentary) matching exactly this shape:

{
  "spots": [
    {
      "name": string,
      "nameZh": string — Chinese name for the same spot (the real Chinese name if one is commonly used, otherwise a natural Chinese translation; not pinyin),
      "streetAddress": string,
      "streetAddressZh": string — Chinese version of the address,
      "city": string,
      "stateOrProvince": string,
      "country": string,
      "latitude": number,
      "longitude": number,
      "bestTimeToVisitInDay": { "description": string, "descriptionZh": string — Chinese translation of description, "startTime": string or null (24h "HH:mm"), "endTime": string or null },
      "bestTimeToVisitInYear": { "description": string, "months": string[] },
      "averageTimeSpent": { "description": string, "descriptionZh": string — Chinese translation of description, "minMinutes": number or null, "maxMinutes": number or null },
      "fees": { "currency": string or null, "adult": number or null, "senior": number or null, "child": number or null, "parking": number or null, "vehicle": number or null, "notes": string or null },
      "rating": number,
      "category": one of ${SPOT_CATEGORY_LIST} — pick whichever single category best describes the spot
    }
  ]
}

"rating" is the worthiness of visiting, scored out of 100. Use null for values you don't know instead of omitting the key. Return at least %d of the best spots (up to %d if there are genuinely that many worth listing).`;

export const DESTINATION_ACCOMMODATION_QUERY = `List lodging options in %s that fit a "%s" budget tier.
Respond with ONLY a single JSON object (no markdown fences, no commentary) matching exactly this shape:

{
  "accommodations": [
    {
      "name": string,
      "nameZh": string — the lodging's Chinese name (its official one if it has one, otherwise a natural Simplified Chinese rendering),
      "address": string,
      "addressZh": string — the address in Simplified Chinese,
      "city": string,
      "country": string,
      "latitude": number,
      "longitude": number,
      "priceTier": "budget" or "mid-range" or "luxury",
      "currency": string or null,
      "rating": number
    }
  ]
}

"priceTier" must match the requested budget tier. "rating" is the worthiness of staying, scored out of 100. Use null for values you don't know instead of omitting the key. Return 5 to 10 of the best matching options.`;

// Field vocabulary for /nlu/extract — a plain function rather than a fixed
// sprintf template, since the set of requested fields is dynamic per call
// (an intentional, minimal deviation from this file's usual convention).
export const NLU_FIELD_DEFINITIONS: Record<string, string> = {
    destination: '"destination": string or null   // a proper place name (city, region, or country) the traveler mentioned; null if none is mentioned',
    destinationEn: '"destinationEn": string or null   // the same destination\'s standard English name (e.g. "Harbin" for 哈尔滨), whatever language the traveler wrote in; null if no destination is mentioned',
    destinationZh: '"destinationZh": string or null   // the same destination\'s standard Simplified Chinese name (e.g. "哈尔滨" for Harbin, "里斯本" for Lisbon), whatever language the traveler wrote in; null if no destination is mentioned',
    duration: '"duration": number or null   // trip length in days, as an integer; null if not mentioned',
    numOfTravelers: '"numOfTravelers": number or null   // number of people traveling, as an integer; null if not mentioned',
    budget: '"budget": "budget" or "mid-range" or "luxury" or null   // the traveler\'s budget tier; null if not mentioned',
    pace: '"pace": "relaxed" or "standard" or "packed" or null   // how full the traveler wants each day\'s itinerary to be; null if not mentioned',
    transportMode: '"transportMode": "walking" or "public_transit" or "taxi" or "driving" or null   // how the traveler plans to get around the destination; null if not mentioned',
    arrivalPoint: '"arrivalPoint": string or null   // the named place (airport, train station, port, etc.) the traveler said they\'re arriving at/through/via; null if none is mentioned',
    departurePoint: '"departurePoint": string or null   // the named place (airport, train station, port, etc.) the traveler said they\'re departing from/via at the end of the trip; null if none is mentioned',
    arrivalPointEn: '"arrivalPointEn": string or null   // the same arrival place\'s standard English name (e.g. "Yanji Chaoyangchuan International Airport" for 延吉机场), whatever language the traveler wrote in; null if no arrival place is mentioned',
    departurePointEn: '"departurePointEn": string or null   // the same departure place\'s standard English name, whatever language the traveler wrote in; null if no departure place is mentioned',
    startDate: '"startDate": string (YYYY-MM-DD) or null   // the date the trip is planned to start, resolved to an absolute YYYY-MM-DD date even if the traveler gave a relative expression (e.g. "next Friday", "in two weeks") — use Today\'s date below as the anchor for resolving it; null if not mentioned',
    yesno: '"yesno": "yes" or "no" or null   // whether the traveler answered affirmatively or negatively; null if unclear',
    dayNumber: '"dayNumber": number or null   // the 1-based day number (Day 1, Day 2, etc.) the traveler is referring to; null if not mentioned',
    targetSpotHint: '"targetSpotHint": string or null   // a short description of which spot on that day the traveler wants replaced — its name, or a description like "the museum" or "the second stop"; null if not mentioned',
    replacementCategory: `"replacementCategory": ${SPOT_CATEGORY_LIST} or null   // the category of spot the traveler wants instead, mapped to the closest matching option even if they used different wording (e.g. "somewhere outdoorsy" -> "park"); null if the traveler didn't express a preference`
};

const TRANSLATION_LANGUAGE_NAMES: Record<string, string> = {
    en: 'English',
    zh: 'Simplified Chinese'
};

// /nlu/translate-names: one call for a short list of place names.
export function buildNameTranslationQuery(names: string[], target: string): string {
    const language = TRANSLATION_LANGUAGE_NAMES[target];
    return `Give the standard ${language} name of each place below (hotels, airports, stations, landmarks). Use the name the place itself or major travel sites use in ${language} where one exists; otherwise translate it naturally. Keep the same order. Respond with ONLY a single JSON object (no markdown fences, no commentary) of the shape {"names": [string, ...]} with exactly ${names.length} entries.

${names.map((name, i) => `${i + 1}. ${name}`).join('\n')}`;
}

export function buildNluExtractionQuery(message: string, fields: string[], context?: string): string {
    const fieldLines = fields
        .map(field => NLU_FIELD_DEFINITIONS[field])
        .filter(Boolean)
        .join(',\n  ');
    const contextLine = context ? `\nContext: ${context}` : '';
    // Only startDate needs an anchor date to resolve relative expressions —
    // every other field vocabulary is prompt content the traveler already
    // stated in absolute terms, so this line is omitted unless requested.
    const todayLine = fields.includes('startDate') ? `\nToday's date: ${new Date().toISOString().slice(0, 10)}` : '';

    return `Extract the following fields from a traveler's chat message. Respond with ONLY a single JSON object (no markdown fences, no commentary) matching exactly this shape:

{
  ${fieldLines}
}

Message: "${message}"${contextLine}${todayLine}

Use null for any field that genuinely isn't present or determinable from the message — do not guess.`;
}
