export type ExtractedValue = string | number | null;
export type ExtractionResult = Record<string, ExtractedValue>;

// /nlu/translate-names: the LLM answers { "names": [...] } in input order.
// Anything missing, blank or not a string comes back as null, so the caller
// keeps that name as it was.
export function parseNameTranslationResponse(content: string, expectedCount: number): (string | null)[] {
    let payload: any;
    try {
        payload = JSON.parse(content);
    } catch (err) {
        throw new Error("LLM response was not valid JSON");
    }
    const names = Array.isArray(payload?.names) ? payload.names : null;
    if (!names) {
        throw new Error("LLM response did not contain a 'names' array");
    }
    return Array.from({ length: expectedCount }, (_, i) =>
        typeof names[i] === 'string' && names[i].trim() ? names[i].trim() : null
    );
}

export function parseExtractionResponse(content: string, fields: string[]): ExtractionResult {
    let payload: any;
    try {
        payload = JSON.parse(content);
    } catch (err) {
        throw new Error("LLM response was not valid JSON");
    }

    if (typeof payload !== 'object' || payload === null || Array.isArray(payload)) {
        throw new Error("LLM response was not a JSON object");
    }

    const result: ExtractionResult = {};
    for (const field of fields) {
        const value = payload[field];
        result[field] = value === undefined ? null : value;
    }
    return result;
}
