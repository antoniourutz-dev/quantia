import { buildCorsHeaders, corsPreflightResponse } from '../_shared/cors.ts';

// The tutor and the admin panel must both accept the verified production origin.
// Do not replace the configured allowlist with a wildcard.
export const GOLD_AI_REQUIRED_ORIGINS = ['https://kuantia.vercel.app'] as const;
export const goldAiPreflight = (req:Request) => corsPreflightResponse(req,GOLD_AI_REQUIRED_ORIGINS);
export const goldAiCorsHeaders = (req:Request) => buildCorsHeaders(req,GOLD_AI_REQUIRED_ORIGINS);
