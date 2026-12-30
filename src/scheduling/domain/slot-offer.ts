import { minutesSinceMidnight } from './local-time';

export interface SlotOfferInput {
  message: string;
  previousCustomerMessages?: readonly string[];
  /** Local HH:mm times for the date and period already resolved by the backend. */
  availableTimes: readonly string[];
  serviceDurationMinutes: number | null;
  /** Exclusions from the model's interpretation, normalized to local HH:mm. */
  modelExcludedTimes: readonly string[];
  /** Latest accepted finish in local HH:mm. */
  modelExcludedAfter?: string | null;
}

export type SlotOfferDecision =
  | { action: 'clarify'; reason: 'unsupported_exclusion' | 'exclusion_mismatch' | 'unknown_service_duration' }
  | { action: 'no_availability' }
  | { action: 'offer_slots'; offeredTimes: readonly string[] };

export function decideSlotOffer(input: SlotOfferInput): SlotOfferDecision {
  const expectedExclusions = new Set<string>();
  let excludedAfter: string | null = null;

  for (const message of [...(input.previousCustomerMessages ?? []), input.message]) {
    const exclusionClause = /\b(menos\s+às|não\s+posso\s+depois\s+das)\b(.*)/isu.exec(message);
    if (!exclusionClause) continue;

    const hour = /^\s*([01]?\d|2[0-3])h(?:([0-5]\d))?\s*[.!?]?\s*$/iu.exec(exclusionClause[2]);

    if (!hour) {
      return { action: 'clarify', reason: 'unsupported_exclusion' };
    }

    const time = `${hour[1].padStart(2, '0')}:${hour[2] ?? '00'}`;
    if (/^menos/iu.test(exclusionClause[1])) {
      expectedExclusions.add(time);
    } else if (excludedAfter === null || time < excludedAfter) {
      excludedAfter = time;
    }
  }

  const modelExclusions = new Set(input.modelExcludedTimes);
  const exclusionsMatch =
    modelExclusions.size === expectedExclusions.size &&
    [...expectedExclusions].every((time) => modelExclusions.has(time)) &&
    (input.modelExcludedAfter ?? null) === excludedAfter;

  if (!exclusionsMatch) {
    return { action: 'clarify', reason: 'exclusion_mismatch' };
  }

  const duration = input.serviceDurationMinutes;
  if (duration === null || !Number.isSafeInteger(duration) || duration <= 0) {
    return { action: 'clarify', reason: 'unknown_service_duration' };
  }

  const latestFinish = excludedAfter === null ? null : minutesSinceMidnight(excludedAfter);
  const offeredTimes = input.availableTimes.filter(
    (time) => !expectedExclusions.has(time) &&
      (latestFinish === null || minutesSinceMidnight(time) + duration <= latestFinish),
  );

  if (offeredTimes.length === 0) {
    return { action: 'no_availability' };
  }

  return { action: 'offer_slots', offeredTimes };
}
