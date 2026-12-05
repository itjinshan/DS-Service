import { Router, Request, Response } from 'express';
import deepseek from '../Deepseek/deepseek';
import { buildNluExtractionQuery, buildNameTranslationQuery } from '../Utils/queryScripts';
import { parseExtractionResponse, parseNameTranslationResponse } from '../mappers/nluMapper';
import { requireAuth } from '../Utils/auth';

const VALID_FIELDS = ['destination', 'destinationEn', 'destinationZh', 'duration', 'numOfTravelers', 'budget', 'pace', 'transportMode', 'arrivalPoint', 'arrivalPointEn', 'departurePoint', 'departurePointEn', 'startDate', 'yesno', 'dayNumber', 'targetSpotHint', 'replacementCategory'];

const router = Router();

router.post("/", requireAuth, (_req: Request, res: Response) => {
    res.send("Welcome to DS-Service NLU API");
});

router.post("/extract", requireAuth, async (req: Request, res: Response) => {
    const { ds, message, fields, context } = req.body;

    if (!message) {
        res.status(400).send("Missing required field: message");
        return;
    }
    if (!Array.isArray(fields) || fields.length === 0) {
        res.status(400).send("Missing required field: fields");
        return;
    }
    const invalidField = fields.find((field: string) => !VALID_FIELDS.includes(field));
    if (invalidField) {
        res.status(400).send(`Invalid field: ${invalidField}`);
        return;
    }

    switch (ds) {
        case "deepseek": {
            try {
                const query = buildNluExtractionQuery(message, fields, context);
                const llmResponse = await deepseek(query, { jsonMode: true });
                const extracted = parseExtractionResponse(llmResponse.content ?? "", fields);
                res.status(200).json({ extracted });
            } catch (err) {
                console.error("Error extracting fields from deepseek:", err);
                res.status(502).send("Failed to extract fields");
            }
            break;
        }
        case "chatgpt":
            res.status(501).send("chatgpt data source is not implemented yet");
            break;
        default:
            res.status(400).send("Invalid data source");
    }
});

const TRANSLATION_TARGETS = ['en', 'zh'];
const MAX_TRANSLATED_NAMES = 20;
const MAX_NAME_LENGTH = 200;

// Translates a short list of place names (hotels, airports, landmarks) into
// their standard names in one language, in one LLM call. Used by TBS for
// place names that only come in one language, e.g. Amap's Chinese-only
// search results shown to an English-mode traveler.
router.post("/translate-names", requireAuth, async (req: Request, res: Response) => {
    const { ds, names, target } = req.body;

    if (!Array.isArray(names) || names.length === 0) {
        res.status(400).send("Missing required field: names");
        return;
    }
    if (names.length > MAX_TRANSLATED_NAMES || names.some((name: unknown) => typeof name !== 'string' || !name.trim() || name.length > MAX_NAME_LENGTH)) {
        res.status(400).send(`Invalid names: up to ${MAX_TRANSLATED_NAMES} non-empty strings of at most ${MAX_NAME_LENGTH} characters`);
        return;
    }
    if (!TRANSLATION_TARGETS.includes(target)) {
        res.status(400).send("Invalid target: must be 'en' or 'zh'");
        return;
    }

    switch (ds) {
        case "deepseek": {
            try {
                const query = buildNameTranslationQuery(names, target);
                const llmResponse = await deepseek(query, { jsonMode: true });
                const translated = parseNameTranslationResponse(llmResponse.content ?? "", names.length);
                res.status(200).json({ names: translated });
            } catch (err) {
                console.error("Error translating names with deepseek:", err);
                res.status(502).send("Failed to translate names");
            }
            break;
        }
        case "chatgpt":
            res.status(501).send("chatgpt data source is not implemented yet");
            break;
        default:
            res.status(400).send("Invalid data source");
    }
});

export default router;
