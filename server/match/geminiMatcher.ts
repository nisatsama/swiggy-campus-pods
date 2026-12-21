import { GoogleGenAI } from '@google/genai';
import type { CatalogSource, Restaurant, SmartMatchResponse } from '../../src/types';
import {
  GEMINI_MATCH_SCHEMA,
  SanitizedMatchRequest,
  buildCandidateContext,
  runRuleBasedMatch,
  validateAndGroundGeminiOutput,
} from './matcher';

export const SMART_MATCH_MODEL = 'gemini-helium';

type MatchInvoker = (prompt: string, systemInstruction: string) => Promise<string>;

function createGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) return null;
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

function buildMatchPrompt(
  req: SanitizedMatchRequest,
  restaurants: Restaurant[],
  pods: ReturnType<typeof buildCandidateContext>['eligiblePods'],
  catalogSource: CatalogSource
): string {
  const payload = {
    catalogSource,
    userRequest: {
      query: req.query,
      budgetPerPersonINR: req.budgetPerPerson ?? null,
      cuisinePreference: req.cuisine ?? null,
      desiredTime: req.desiredTime ?? null,
      groupSize: req.groupSize,
      pickupLocation: req.pickupLocation ?? null,
    },
    eligibleOpenRestaurants: restaurants.map((r) => ({
      id: r.id,
      name: r.name,
      cuisine: r.cuisine,
      isPureVeg: r.isPureVeg,
      areaLabel: r.areaLabel,
      deliveryFeeINR: r.deliveryFeeKnown === false ? null : r.deliveryFee,
      minOrderINR: r.minOrder || null,
      etaMinutes: r.etaMinutes,
      inStockMenuItems: r.menu
        .filter((m) => m.inStock !== false)
        .map((m) => ({
          id: m.id,
          name: m.name,
          category: m.category,
          priceINR: m.priceKnown === false ? null : m.price,
          isVeg: m.isVeg,
        })),
    })),
    eligibleJoinablePods: pods.map((p) => ({
      id: p.id,
      title: p.title,
      restaurantId: p.restaurantId,
      cuisine: p.cuisine,
      budgetPerPersonINR: p.budgetPerPerson,
      orderingSlot: p.orderingSlot,
      cutoffTime: p.cutoffTime,
      pickupLocation: p.pickupLocation,
      spotsLeft: p.maxMembers - p.members.length,
      currentMembersCount: p.members.length,
      note: p.note,
    })),
  };

  return `Recommend up to 5 best matches (pods and/or restaurants) for this Adamas University student request using ONLY the supplied JSON data.\n\n${JSON.stringify(payload)}`;
}

const SYSTEM_INSTRUCTION = [
  'You are the Swiggy Campus Pods matcher for Adamas University, Barasat.',
  'STRICT GROUNDING RULES:',
  '- Recommend ONLY IDs present inside eligibleJoinablePods or eligibleOpenRestaurants.',
  '- Never invent restaurant IDs, pod IDs, dish IDs, prices, discounts, ratings, or future availability.',
  '- Only cite menu item IDs present in that restaurant\'s inStockMenuItems array.',
  '- Score each match from 0 to 100 based on cuisine, budget per person, veg preference, group capacity, pickup spot, and ordering window.',
  '- Keep explanations concise (1 sentence, plain friendly English) and list any limitations (missing prices, future-time uncertainty, demo data).',
  '- If nothing reasonably satisfies the request, return matches: [] with a helpful summary.',
].join('\n');

export async function runSmartMatch(
  req: SanitizedMatchRequest,
  restaurants: Restaurant[],
  catalogSource: CatalogSource,
  options?: { invoker?: MatchInvoker }
): Promise<SmartMatchResponse> {
  const ctx = buildCandidateContext(req, restaurants, catalogSource);

  if (ctx.eligibleRestaurants.length === 0 && ctx.eligiblePods.length === 0) {
    return {
      success: true,
      engine: 'rule_based_fallback',
      catalogSource,
      summary: 'No open restaurants or joinable pods are currently available to match.',
      matches: [],
      notice: 'Catalogue returned no eligible open restaurants or joinable pods.',
      meta: {
        eligiblePods: 0,
        eligibleRestaurants: 0,
        excludedPodsCount: ctx.excludedPodsCount,
        excludedRestaurantsCount: ctx.excludedRestaurantsCount,
        rejectedHallucinations: 0,
      },
    };
  }

  let invoker: MatchInvoker | null = options?.invoker ?? null;

  if (!invoker) {
    const ai = createGeminiClient();
    if (!ai) {
      return runRuleBasedMatch(
        req,
        ctx,
        'Gemini API key is not configured on the server. Showing rule-based matches instead of AI-generated results.'
      );
    }
    invoker = async (prompt: string, systemInstruction: string) => {
      const interaction = await ai.interactions.create({
        model: SMART_MATCH_MODEL,
        input: prompt,
        system_instruction: systemInstruction,
        generation_config: { thinking_level: 'low' },
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: GEMINI_MATCH_SCHEMA,
        },
        store: false,
      });
      return interaction.output_text?.trim() ?? '';
    };
  }

  const prompt = buildMatchPrompt(req, ctx.eligibleRestaurants, ctx.eligiblePods, catalogSource);

  let rawText: string;
  try {
    rawText = await invoker(prompt, SYSTEM_INSTRUCTION);
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Gemini request failed.';
    console.warn('[smart-match] Gemini unavailable, using rule-based fallback:', msg);
    return runRuleBasedMatch(
      req,
      ctx,
      'Gemini AI is temporarily unavailable. Showing rule-based matches instead of AI-generated results.'
    );
  }

  if (!rawText) {
    return runRuleBasedMatch(
      req,
      ctx,
      'Gemini returned an empty response. Showing rule-based matches instead of AI-generated results.'
    );
  }

  const validated = validateAndGroundGeminiOutput(rawText, req, ctx);
  if (!validated.ok) {
    console.warn('[smart-match] Invalid Gemini output, using rule-based fallback:', validated.error);
    return runRuleBasedMatch(
      req,
      ctx,
      'Gemini returned invalid output format. Showing rule-based matches instead of AI-generated results.'
    );
  }

  // If every single candidate Gemini returned was hallucinated/ineligible, safely fall back instead of showing fabricated/empty confusion
  if (validated.rawCount > 0 && validated.matches.length === 0) {
    const fb = runRuleBasedMatch(
      req,
      ctx,
      'AI recommendations failed server-side grounding checks. Showing verified rule-based matches instead.'
    );
    return {
      ...fb,
      meta: {
        ...fb.meta,
        rejectedHallucinations: validated.rejectedHallucinations,
      },
    };
  }

  return {
    success: true,
    engine: 'gemini',
    model: SMART_MATCH_MODEL,
    catalogSource,
    summary: validated.summary,
    matches: validated.matches,
    ...(validated.rejectedHallucinations > 0
      ? {
          notice: `Filtered out ${validated.rejectedHallucinations} unverified AI suggestion${validated.rejectedHallucinations === 1 ? '' : 's'} that did not match current data.`,
        }
      : {}),
    meta: {
      eligiblePods: ctx.eligiblePods.length,
      eligibleRestaurants: ctx.eligibleRestaurants.length,
      excludedPodsCount: ctx.excludedPodsCount,
      excludedRestaurantsCount: ctx.excludedRestaurantsCount,
      rejectedHallucinations: validated.rejectedHallucinations,
    },
  };
}
