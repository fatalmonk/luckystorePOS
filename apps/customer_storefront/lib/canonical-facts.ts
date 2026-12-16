import 'server-only';
import { DELIVERY_POLICY, COVERED_AREAS } from '../app/lib/deliveryData';

/**
 * Canonical business facts for Lucky Store — single source of truth for validation.
 * Imports from authoritative configuration to avoid duplication.
 * Kept in sync with: apps/customer_storefront/app/lib/deliveryData.ts
 * and apps/customer_storefront/app/lib/i18n/dictionaries.ts
 */
export const CANONICAL_FACTS = {
  store: {
    name: DELIVERY_POLICY.storeName,
    establishedYear: DELIVERY_POLICY.establishedYear,
    reestablishedYear: DELIVERY_POLICY.reestablishedYear,
    address: DELIVERY_POLICY.hubAddress,
    neighbourhood: DELIVERY_POLICY.shortLocation.split(',')[0].trim(),
    city: 'Chattogram',
    country: 'Bangladesh',
    coordinates: DELIVERY_POLICY.hubCoordinates,
  },
  delivery: {
    radiusKm: DELIVERY_POLICY.radiusKm,
    radiusMeters: DELIVERY_POLICY.radiusMeters,
    radiusLabel: DELIVERY_POLICY.radiusLabel,
    freeDeliveryThresholdBdt: DELIVERY_POLICY.freeDeliveryThresholdBdt,
    standardDeliveryFeeBdt: DELIVERY_POLICY.standardDeliveryFeeBdt,
    hours: DELIVERY_POLICY.deliveryHours,
    paymentMethods: {
      cod: DELIVERY_POLICY.paymentMethods.cod,
      bkash: DELIVERY_POLICY.paymentMethods.bkash,
      bkashNumber: DELIVERY_POLICY.paymentMethods.bkashNumber,
    },
    fulfillment: 'Dispatched from our Chawkbazar store',
    coveredAreas: COVERED_AREAS.map((a) => a.name),
    // Option B: Paid delivery beyond 1 km subject to verified coverage
    // No maximum service distance invented; no extended delivery fees invented
    extendedDelivery: {
      available: true,
      basis: 'verified coverage',
      maxDistanceKm: null, // Not invented — subject to verified coverage
      feeStructure: null, // Not invented — subject to verified coverage
    },
  },
  returnPolicy: {
    doorstepInspection: 'Items checked at door before payment',
    defectiveReturnWindowHours: 24,
    returnMethod: 'in-store equivalent (doorstep)',
    returnFees: 'free for defective',
  },
  // Prohibited/contradictory claim patterns for validation.
  // Gaps are bounded to the same sentence/line so unrelated neighbouring
  // sentences cannot combine into a false positive.
  prohibitedClaims: [
    {
      pattern: /\bno (?:physical |real |actual )?(?:grocery )?shop\b|\b(?:not|isn't|is not|doesn't|does not) (?:a )?(?:physical |real |actual )?(?:grocery )?shop\b|\bshop (?:doesn't|does not|isn't|is not) (?:exist|real|there)\b|\b(?:unclear|unconfirmed|uncertain|questionable|no evidence)[^.\n]{0,40}\b(?:physical )?shop\b|\bquestion(?:s|ed|ing)? (?:whether|if)[^.\n]{0,40}\bshop\b|\bphysical presence\b[^.\n]{0,30}\b(?:unclear|unconfirmed|uncertain|questioned|in question|doubtful)\b|\b(?:unclear|unconfirmed|uncertain|questioned|in question|doubtful)\b[^.\n]{0,30}\bphysical presence\b|\bdoubt[^.\n]{0,30}\bphysical\b/i,
      code: 'NO_PHYSICAL_SHOP',
      expectedFact: `${DELIVERY_POLICY.storeName} operates a physical shop at ${DELIVERY_POLICY.hubAddress}; established in ${DELIVERY_POLICY.establishedYear} and re-established in ${DELIVERY_POLICY.reestablishedYear}`,
      severity: 'high' as const,
    },
    {
      pattern: /\bdelivery (?:is )?(?:not available|unavailable|unconfirmed|questionable)\b|\bdelivery availability[^.\n]{0,40}\b(?:questionable|unconfirmed|unclear|uncertain)\b|\bdelivery[^.\n]{0,40}\b(?:unconfirmed|questionable)\b/i,
      code: 'DELIVERY_UNAVAILABLE',
      expectedFact: `Delivery is available within the verified ${DELIVERY_POLICY.radiusKm} km radius, ${DELIVERY_POLICY.deliveryHours.display}`,
      severity: 'high' as const,
    },
    {
      pattern: /\bfree delivery\b(?:(?!\b(?:paid|charged|standard|nominal|additional|extra)\b)[^.;\n]){0,60}\b(?:beyond|outside|past)\b|\bfree delivery\b(?:(?!\b(?:paid|charged|standard|nominal|additional|extra)\b)[^.;\n]){0,30}\b[2-9](?:\.\d+)?\s?km\b/i,
      code: 'FREE_DELIVERY_BEYOND_RADIUS',
      expectedFact: 'Free delivery only within 1 km for orders ৳500+',
      severity: 'high' as const,
    },
    {
      pattern: /\bextended delivery (?:fee|charge)s?\s*(?:of|is|are|:)?\s*(?:৳|tk\.?|bdt)\s*\d/i,
      code: 'INVENTED_DELIVERY_FEES',
      expectedFact: `Within ${DELIVERY_POLICY.radiusKm} km, standard fee is ৳${DELIVERY_POLICY.standardDeliveryFeeBdt} below ৳${DELIVERY_POLICY.freeDeliveryThresholdBdt}; free delivery on ৳${DELIVERY_POLICY.freeDeliveryThresholdBdt}+. Extended fees require confirmation.`,
      severity: 'high' as const,
    },
    {
      pattern: /\bgeofenc(?:ing|ed)(?:(?!\b(?:not|never|isn't|is not|doesn't|does not)\b)[^.\n]){0,30}\b(?:works|tested|verified|operational)\b/i,
      code: 'UNTESTED_GEOFENCING_CLAIM',
      expectedFact: 'Checkout geofencing is not tested/verified; team confirms coverage manually via landmark',
      severity: 'medium' as const,
    },
    {
      pattern: /\bthird.?party courier|\boutsourced delivery|\bthird.?party delivery/i,
      code: 'THIRD_PARTY_COURIER_CLAIM',
      expectedFact: "Delivery is by Lucky Store's own staff/partners, not third-party couriers",
      severity: 'high' as const,
    },
    {
      pattern: /\bradius\s*(?:is|of|:)?\s*(?:[2-9]|[1-9]\d)(?:\.\d+)?\s?km\b|\b(?:[2-9]|[1-9]\d)(?:\.\d+)?\s?km radius\b|\bdelivery (?:radius|area)[^.\n]{0,25}\b(?:[2-9]|[1-9]\d)(?:\.\d+)?\s?km\b/i,
      code: 'INCORRECT_RADIUS',
      expectedFact: 'Standard delivery zone is 1 km from the Chawkbazar shop; paid delivery beyond requires coverage confirmation',
      severity: 'high' as const,
    },
    {
      pattern: /\bhours?\b[^.\n]{0,30}\b(?:[78]|0?[78]):00\b|\b(?:7|8)\s?AM\b|\bdelivery (?:starts?|begins?)[^.\n]{0,12}\b(?:7|8)\b/i,
      code: 'INCORRECT_HOURS',
      expectedFact: `Delivery hours are ${DELIVERY_POLICY.deliveryHours.display} daily`,
      severity: 'medium' as const,
    },
    {
      pattern: /\bminimum (?:order|basket|spend)\b/i,
      code: 'MINIMUM_ORDER_CLAIM',
      expectedFact: 'There is no minimum basket size requirement',
      severity: 'medium' as const,
    },
    {
      pattern: /\bprepayment required|\bpay online first|\bpay before delivery|\badvance payment/i,
      code: 'PREPAYMENT_CLAIM',
      expectedFact: 'No prepayment required. Payment is Cash on Delivery or bKash at doorstep after inspection',
      severity: 'high' as const,
    },
    {
      pattern: /\bsubscription required|\brecurring order required|\bcommitment required/i,
      code: 'SUBSCRIPTION_CLAIM',
      expectedFact: 'No subscription required. Order whenever needed, no minimum frequency',
      severity: 'medium' as const,
    },
    {
      pattern: /\bmaximum (?:service )?distance|\bmaximum delivery distance|\bservice limit[^.\n]{0,20}\bkm\b|\bcoverage limit[^.\n]{0,20}\bkm\b/i,
      code: 'MAX_DISTANCE_INVENTED',
      expectedFact: 'No maximum service distance invented. Paid delivery beyond 1 km subject to verified coverage only.',
      severity: 'high' as const,
    },
  ] as const,
} as const;

export type CanonicalFacts = typeof CANONICAL_FACTS;
export type ProhibitedClaim = typeof CANONICAL_FACTS.prohibitedClaims[number];
export type ValidationSeverity = 'high' | 'medium' | 'low';
export type ValidationFinding = 'PASS' | 'REVIEW' | 'HOLD';

export interface ValidationIssue {
  type: 'prohibited_claim' | 'missing_fact' | 'contradiction' | 'ambiguous';
  severity: ValidationSeverity;
  code: string;
  message: string;
  expectedFact: string;
  foundText: string;
  articleSlug: string;
  finding: ValidationFinding;
}

function classifyFinding(issue: Omit<ValidationIssue, 'finding'>): ValidationFinding {
  switch (issue.type) {
    case 'prohibited_claim':
    case 'contradiction':
      return issue.severity === 'high' ? 'HOLD' : 'REVIEW';
    case 'missing_fact':
      return 'REVIEW';
    case 'ambiguous':
      return 'REVIEW';
    default:
      return 'REVIEW';
  }
}

function decodeCodePoint(value: number): string {
  if (!Number.isFinite(value) || value < 0 || value > 0x10ffff) return '';
  try {
    return String.fromCodePoint(value);
  } catch {
    return '';
  }
}

// Decode the entities that could otherwise hide or split a claim in article HTML.
function decodeBasicEntities(text: string): string {
  const named: Record<string, string> = {
    nbsp: ' ', amp: '&', lt: '<', gt: '>', quot: '"', apos: "'",
  };
  return text.replace(/&(#x[0-9a-f]+|#\d+|nbsp|amp|lt|gt|quot|apos);/gi, (_, entity: string) => {
    const key = entity.toLowerCase();
    if (key.startsWith('#x')) return decodeCodePoint(parseInt(key.slice(2), 16));
    if (key.startsWith('#')) return decodeCodePoint(parseInt(key.slice(1), 10));
    return named[key];
  });
}

// Strip non-visible markup and normalise entities so prose split across tags
// ("<strong>Delivery fee:</strong> ৳40") is matched contiguously.
function toSearchableText(post: { title: string; meta_description: string | null; content_html: string }): string {
  const html = post.content_html
    .replace(/<script\b[^>]*>[\s\S]*?<\/script\b[^>]*>/gi, ' ')
    .replace(/<style\b[^>]*>[\s\S]*?<\/style\b[^>]*>/gi, ' ')
    .replace(/<!--[\s\S]*?-->/g, ' ')
    .replace(/<\/?(?:p|div|section|article|h[1-6]|li|ul|ol|br|blockquote|table|tr|td|th)\b[^>]*>/gi, '\n')
    .replace(/<[^>]*>/g, ' ');
  return [post.title, post.meta_description ?? '', html].map(decodeBasicEntities).join('\n').toLowerCase();
}

// Only suppress a claim when the immediately preceding words negate that claim.
// Unrelated negations in another field, HTML block, or coordinated clause do not apply.
function isNegated(text: string, matchIndex: number, matchLength: number): boolean {
  const before = text.slice(Math.max(0, matchIndex - 80), matchIndex);
  const clause = before.split(/[.!?;\n]|,(?!\d)|\b(?:and|but|however|yet)\b/).pop()?.trimEnd() ?? '';
  const prefixNegated = /(?:^|\s)(?:no|not|never|without|cannot|can't|won't|don't|doesn't|didn't|isn't|aren't|excluding|exclude|except)(?:\s+(?:offer|provide|deliver|use|require|charge|allow|support|guarantee|accept|have|publish|claim|sell|free|a|any|the|currently|actually|at|within)){0,4}\s*$/.test(clause);
  const after = text.slice(matchIndex + matchLength, matchIndex + matchLength + 80);
  return prefixNegated || /^(?:\s+\d+(?:\.\d+)?\s*km)?\s+(?:is|are|was|were)\s+not\s+(?:offered|available|provided|supported|allowed|required|guaranteed)\b/i.test(after);
}

function claimClause(text: string, start: number, end: number): string {
  const boundary = /[!?;\n]|(?<!\btk)\.(?!\d)|\b(?:but|however|yet)\b|(?:,\s*|\b(?:and|while)\s+)(?=(?:the\s+)?(?:(?:standard|extended)\s+)?delivery\s+(?:fee|charge))/g;
  const before = text.slice(Math.max(0, start - 180), start).split(boundary).pop() ?? '';
  const after = text.slice(end, end + 180).split(boundary)[0] ?? '';
  return before + text.slice(start, end) + after;
}

export function validateNotFairContent(post: { title: string; meta_description: string | null; content_html: string; slug: string }): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  const seenCodes = new Set<string>();
  const pushIssue = (issue: Omit<ValidationIssue, 'finding'>) => {
    // One finding per rule per article is enough for an advisory gate.
    if (seenCodes.has(issue.code)) return;
    seenCodes.add(issue.code);
    issues.push({ ...issue, finding: classifyFinding(issue) });
  };
  const searchableText = toSearchableText(post);

  // Check for prohibited/incorrect claims
  for (const prohibited of CANONICAL_FACTS.prohibitedClaims) {
    const regex = new RegExp(prohibited.pattern.source, prohibited.pattern.flags + 'g');
    const matches = [...searchableText.matchAll(regex)];
    for (const match of matches) {
      if (match.index !== undefined && !isNegated(searchableText, match.index, match[0].length)) {
        pushIssue({
          type: 'prohibited_claim',
          severity: prohibited.severity,
          code: prohibited.code,
          message: `Article contains claim contradicting verified Lucky Store facts: ${prohibited.code}`,
          expectedFact: prohibited.expectedFact,
          foundText: match[0],
          articleSlug: post.slug,
        });
      }
    }
  }

  // Numeric delivery-fee check: compare the quoted amount to the canonical fee.
  const feeAmountPattern = /delivery (?:fee|charge)s?\s*(?:(?:is|are|of|starts?\s+at)\s+)?[:–-]?\s*(?:৳|tk\.?|bdt)?\s*(\d[\d,]*(?:\.\d+)?)/gi;
  for (const match of searchableText.matchAll(feeAmountPattern)) {
    if (match.index === undefined) continue;
    if (isNegated(searchableText, match.index, match[0].length)) continue;
    const amount = Number(match[1].replace(/,/g, ''));
    if (!Number.isFinite(amount)) continue;
    const clause = claimClause(searchableText, match.index, match.index + match[0].length);
    const threshold = DELIVERY_POLICY.freeDeliveryThresholdBdt;
    const radius = DELIVERY_POLICY.radiusKm;
    const distances = [...clause.matchAll(/\bwithin\s+(\d+(?:\.\d+)?)\s*km\b/g)];
    const withinZone = distances.length > 0 && distances.every(m => Number(m[1]) <= radius);
    const qualifyingOrder = new RegExp(`\\b(?:orders?|basket|subtotal)(?:\\s+(?:of|worth|valued at))?\\s*(?:(?:at least|from)\\s*(?:৳|tk\\.?|bdt)?\\s*${threshold}\\b|(?:৳|tk\\.?|bdt)?\\s*${threshold}\\s*(?:\\+|and above|or more|or above|and up))`).test(clause);
    const outsideZone = /\b(?:beyond|outside|past)\s+(?:the\s+)?\d+(?:\.\d+)?\s*km\b/.test(clause) || distances.some(m => Number(m[1]) > radius);
    const unconditional = /\b(?:all|every|any)\s+(?:orders?|addresses?)\b/.test(clause) && !qualifyingOrder;
    if (amount === 0 && withinZone && qualifyingOrder && !outsideZone) continue;
    if (amount === DELIVERY_POLICY.standardDeliveryFeeBdt && !qualifyingOrder && !outsideZone && !unconditional) continue;
    pushIssue({
      type: 'prohibited_claim',
      severity: 'high',
      code: 'INVENTED_DELIVERY_FEES',
      message: `Article quotes a delivery fee of ৳${amount}; the quoted fee does not match the applicable standard-zone tier`,
      expectedFact: `Within ${DELIVERY_POLICY.radiusKm} km, standard fee is ৳${DELIVERY_POLICY.standardDeliveryFeeBdt} below ৳${DELIVERY_POLICY.freeDeliveryThresholdBdt}; free delivery on ৳${DELIVERY_POLICY.freeDeliveryThresholdBdt}+. Extended fees require confirmation.`,
      foundText: match[0],
      articleSlug: post.slug,
    });
  }

  // Numeric free-delivery threshold check.
  const freeThresholdPattern = /\bfree delivery[^.\n]{0,60}?(?:৳|tk\.?|bdt)\s*(\d[\d,]*)/gi;
  for (const match of searchableText.matchAll(freeThresholdPattern)) {
    if (match.index === undefined) continue;
    if (isNegated(searchableText, match.index, match[0].length)) continue;
    const amount = Number(match[1].replace(/,/g, ''));
    if (!Number.isFinite(amount) || amount === DELIVERY_POLICY.freeDeliveryThresholdBdt) continue;
    pushIssue({
      type: 'prohibited_claim',
      severity: 'high',
      code: 'INCORRECT_FREE_THRESHOLD',
      message: `Article quotes a free-delivery threshold of ৳${amount}; canonical threshold is ৳${DELIVERY_POLICY.freeDeliveryThresholdBdt}`,
      expectedFact: `Free delivery on orders ৳${DELIVERY_POLICY.freeDeliveryThresholdBdt}+ within ${DELIVERY_POLICY.radiusKm} km`,
      foundText: match[0],
      articleSlug: post.slug,
    });
  }

  // Numeric delivery-radius check for radii greater than the verified boundary.
  const radiusAmountPattern = /(?:deliver(?:y|s|ed)?|radius|within|up\s+to|coverage)[^.\n]{0,25}?(\d+(?:\.\d+)?)\s*(?:km|kilometers?)\b/gi;
  for (const match of searchableText.matchAll(radiusAmountPattern)) {
    if (match.index === undefined) continue;
    if (isNegated(searchableText, match.index, match[0].length)) continue;
    const amount = Number(match[1]);
    if (!Number.isFinite(amount) || amount <= DELIVERY_POLICY.radiusKm) continue;
    pushIssue({
      type: 'prohibited_claim',
      severity: 'high',
      code: 'INCORRECT_RADIUS',
      message: `Article quotes a delivery radius of ${amount} km; canonical radius is ${DELIVERY_POLICY.radiusKm} km`,
      expectedFact: `Standard delivery zone is ${DELIVERY_POLICY.radiusKm} km from the Chawkbazar shop; paid delivery beyond requires coverage confirmation`,
      foundText: match[0],
      articleSlug: post.slug,
    });
  }

  // Check for missing critical facts (articles about delivery/shop with body content)
  const hasContent = post.content_html.trim().length > 0;
  const isDeliveryArticle = /\bdelivery\b|\bshop\b|\bchawkbazar\b/i.test(post.title) || /\bdelivery\b|\bshop\b|\bchawkbazar\b/i.test(post.meta_description ?? '');
  if (isDeliveryArticle && hasContent) {
    const requiredFacts = [
      {
        pattern: /(?<![\d.])1\s?(?:km|kilometers?)\b|\bone\s?kilometer\b/i,
        code: 'MISSING_RADIUS',
        fact: `1 km delivery radius (${CANONICAL_FACTS.delivery.radiusLabel})`,
      },
      {
        pattern: /(?<!\d)৳?\s?500(?!\d)|\bfive hundred\b|\b500\s?taka\b/i,
        code: 'MISSING_FREE_THRESHOLD',
        fact: `৳${CANONICAL_FACTS.delivery.freeDeliveryThresholdBdt} free delivery threshold`,
      },
      {
        pattern: /09:00|\b9\s?AM\b/i,
        code: 'MISSING_HOURS_START',
        fact: `${CANONICAL_FACTS.delivery.hours.start} delivery start`,
      },
      {
        pattern: /\bcash on delivery\b|\bcod\b|\bbkash\b/i,
        code: 'MISSING_PAYMENT',
        fact: 'Cash on Delivery / bKash payment',
      },
      {
        pattern: /\bdoorstep inspect(?:ion)?\b|\binspect(?:ion)? at the door\b|\bcheck[^.\n]{0,30}\bbefore[^.\n]{0,20}\bpay/i,
        code: 'MISSING_INSPECTION',
        fact: 'Doorstep inspection before payment',
      },
    ];

    for (const required of requiredFacts) {
      if (!required.pattern.test(searchableText)) {
        pushIssue({
          type: 'missing_fact',
          severity: 'medium',
          code: required.code,
          message: `Delivery article missing critical verified fact: ${required.fact}`,
          expectedFact: required.fact,
          foundText: '(not found)',
          articleSlug: post.slug,
        });
      }
    }
  }

  // Check for ambiguous/unverifiable claims (REVIEW)
  const ambiguousPatterns = [
    { pattern: /\bguaranteed delivery\b|\bdelivery[^.\n]{0,30}\bguaranteed\b|\balways deliver(?:s|ed)?\b/i, code: 'DELIVERY_GUARANTEE', fact: 'Delivery subject to coverage verification and operational capacity' },
    { pattern: /\binstant delivery\b|\bdelivery in (?:\d+|minutes)\b|\bexpress delivery\b/i, code: 'INSTANT_DELIVERY_CLAIM', fact: 'Same-day delivery within delivery hours; no instant/express service claimed' },
    { pattern: /\bnationwide delivery\b|\bdeliver(?:y|s|ed)? nationwide\b|\bcountrywide delivery\b|\ball of bangladesh\b|\ball of chattogram\b/i, code: 'NATIONWIDE_CLAIM', fact: 'Delivery limited to verified 1 km Chawkbazar radius; paid delivery beyond subject to verified coverage' },
    { pattern: /\b24\s?\/\s?7 delivery\b|\bround[- ]the[- ]clock\b|\bany\s?time delivery\b/i, code: 'TWENTY_FOUR_SEVEN_CLAIM', fact: `Delivery hours are ${CANONICAL_FACTS.delivery.hours.display} daily` },
  ];

  for (const ambiguous of ambiguousPatterns) {
    const regex = new RegExp(ambiguous.pattern.source, ambiguous.pattern.flags + 'g');
    const matches = [...searchableText.matchAll(regex)];
    for (const match of matches) {
      if (match.index !== undefined && !isNegated(searchableText, match.index, match[0].length)) {
        pushIssue({
          type: 'ambiguous',
          severity: 'medium',
          code: ambiguous.code,
          message: `Article contains ambiguous/unverifiable claim: ${ambiguous.code}`,
          expectedFact: ambiguous.fact,
          foundText: match[0],
          articleSlug: post.slug,
        });
      }
    }
  }

  // Check for Bengali content contradictions (where supported)
  // Exclude currency symbol ৳ (U+09F3) which is commonly used in English text
  const bnSearchableText = `${post.title} ${post.meta_description ?? ''} ${post.content_html}`;
  if (/[\u0980-\u09F2\u09F4-\u09FF]/.test(bnSearchableText)) {
    // Bengali text detected - validate against Bengali dictionaries
    // For now, flag as REVIEW for manual Bengali content verification
    pushIssue({
      type: 'ambiguous',
      severity: 'low',
      code: 'BENGALI_CONTENT_DETECTED',
      message: 'Article contains Bengali text — requires manual verification against Bengali dictionaries',
      expectedFact: 'Verify Bengali content against apps/customer_storefront/app/lib/i18n/dictionaries.ts',
      foundText: 'Bengali characters detected',
      articleSlug: post.slug,
    });
  }

  return issues;
}

export function getValidationSummary(issues: ValidationIssue[], articleCount = 0): { PASS: number; REVIEW: number; HOLD: number; hasHOLD: boolean } {
  const REVIEW = issues.filter(i => i.finding === 'REVIEW').length;
  const HOLD = issues.filter(i => i.finding === 'HOLD').length;
  const flaggedArticles = new Set(
    issues.filter(i => i.finding === 'HOLD' || i.finding === 'REVIEW').map(i => i.articleSlug),
  );
  return {
    PASS: Math.max(0, articleCount - flaggedArticles.size),
    REVIEW,
    HOLD,
    hasHOLD: HOLD > 0,
  };
}

export function logValidationIssues(issues: ValidationIssue[], articleCount = 0): void {
  if (issues.length === 0) return;
  console.warn('[NotFair Content Validation]', JSON.stringify({
    timestamp: new Date().toISOString(),
    articleCount,
    summary: getValidationSummary(issues, articleCount),
    issues: issues.map(i => ({
      type: i.type,
      severity: i.severity,
      code: i.code,
      finding: i.finding,
      articleSlug: i.articleSlug,
      message: i.message,
      expectedFact: i.expectedFact,
    })),
  }, null, 2));
}
