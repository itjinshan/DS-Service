import { ACCOMMODATION_STATUSES } from '../Utils/converseQuery';

// /nlu/converse: checks the LLM's JSON answer. A missing or empty reply is
// an error (the route answers 502); anything else that's off is dropped
// rather than passed on, so TBS only ever sees values from the vocabularies
// in the API Contract.

export const CONVERSE_INTENTS = ['info', 'question', 'correction', 'multi_city', 'off_topic', 'ready'];

const MAX_REPLY_LENGTH = 1500;
const MAX_NAME_LENGTH = 200;
// Sanity bounds only; TBS applies the product's own limits.
const MAX_DURATION_DAYS = 60;
const MAX_TRAVELERS = 50;

const NAME_FIELDS = ['destination', 'destinationEn', 'destinationZh', 'arrivalPoint', 'arrivalPointEn', 'departurePoint', 'departurePointEn'];
const ENUM_FIELDS: Record<string, string[]> = {
    budget: ['budget', 'mid-range', 'luxury'],
    pace: ['relaxed', 'standard', 'packed'],
    transportMode: ['walking', 'public_transit', 'taxi', 'driving']
};

export interface ConverseResult {
    reply: string;
    briefUpdates: Record<string, string | number>;
    accommodation: { status: string | null; name: string | null; pickedIndex: number | null };
    intent: string;
}

function toPositiveInteger(value: unknown, max: number): number | null {
    const n = typeof value === 'string' ? Number(value.trim()) : value;
    return typeof n === 'number' && Number.isInteger(n) && n >= 1 && n <= max ? n : null;
}

function toName(value: unknown): string | null {
    return typeof value === 'string' && value.trim() && value.trim().length <= MAX_NAME_LENGTH ? value.trim() : null;
}

function isRealDate(value: unknown): value is string {
    if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
    const date = new Date(value + 'T00:00:00Z');
    return !isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

function cleanBriefUpdates(raw: any): Record<string, string | number> {
    const updates: Record<string, string | number> = {};
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return updates;

    for (const field of NAME_FIELDS) {
        const name = toName(raw[field]);
        if (name) updates[field] = name;
    }
    for (const field of Object.keys(ENUM_FIELDS)) {
        if (ENUM_FIELDS[field].includes(raw[field])) updates[field] = raw[field];
    }
    const duration = toPositiveInteger(raw.duration, MAX_DURATION_DAYS);
    if (duration) updates.duration = duration;
    const travelers = toPositiveInteger(raw.numOfTravelers, MAX_TRAVELERS);
    if (travelers) updates.numOfTravelers = travelers;
    if (isRealDate(raw.startDate)) updates.startDate = raw.startDate;
    return updates;
}

export function parseConverseResponse(content: string, candidateCount: number): ConverseResult {
    let payload: any;
    try {
        payload = JSON.parse(content);
    } catch (err) {
        throw new Error("LLM response was not valid JSON");
    }
    if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
        throw new Error("LLM response was not a JSON object");
    }
    if (typeof payload.reply !== 'string' || !payload.reply.trim()) {
        throw new Error("LLM response had no reply");
    }

    const rawAccommodation = payload.accommodation && typeof payload.accommodation === 'object' ? payload.accommodation : {};
    const pickedIndex = candidateCount ? toPositiveInteger(rawAccommodation.pickedIndex, candidateCount) : null;

    return {
        reply: payload.reply.trim().slice(0, MAX_REPLY_LENGTH),
        briefUpdates: cleanBriefUpdates(payload.briefUpdates),
        accommodation: {
            status: ACCOMMODATION_STATUSES.includes(rawAccommodation.status) ? rawAccommodation.status : null,
            name: toName(rawAccommodation.name),
            pickedIndex
        },
        intent: CONVERSE_INTENTS.includes(payload.intent) ? payload.intent : 'info'
    };
}
