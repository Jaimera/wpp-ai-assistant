import { minutesSinceMidnight } from '../domain/local-time';
import { decideSlotOffer } from '../domain/slot-offer';
import { rankSlotOffers } from '../domain/rank-slot-offers';
import type { BookingCalendar, OfferCalendar, SlotHold } from './booking-store';
import type { ConversationReplySource, ConversationTurn, InterpretConversation } from './interpret-conversation';

const afternoonTimes = ['12:00', '12:30', '15:00', '16:00', '16:30', '17:00', '18:00'];
const lateAfternoonTimes = ['15:00', '16:00', '16:30', '17:00', '18:00'];

export interface InspectConversationInput {
  message: string;
  date?: string;
  customerId?: string;
  service?: 'haircut_and_beard' | 'variable_duration';
  history?: readonly ConversationTurn[];
  availableTimes?: readonly string[];
}

export type InspectConversation = (input: InspectConversationInput) => Promise<
  Awaited<ReturnType<typeof inspectConversation>> & { holds?: readonly SlotHold[]; conversation?: readonly ConversationTurn[]; replySource?: ConversationReplySource }
>;

export async function offerConversation(input: InspectConversationInput, interpret: InterpretConversation, calendar: OfferCalendar) {
  const report = await inspectConversation(input, interpret, calendar, 'offer');
  const { date, customerId } = input;
  const { decision, serviceDurationMinutes } = report;
  if (!date || !customerId || serviceDurationMinutes === null) return report;
  if (decision.action === 'clarify' || decision.action === 'ready_to_book') return report;
  const times = decision.action === 'offer_slots' ? decision.offeredTimes : [];
  const slots = times.map(time => {
    const startMinutes = minutesSinceMidnight(time);
    return { startMinutes, endMinutes: startMinutes + serviceDurationMinutes };
  });
  const holds = await calendar.holdSlots(date, customerId, slots);
  if (decision.action !== 'offer_slots') return { ...report, holds };
  const offeredTimes = times.filter(time => holds.some(hold => hold.startMinutes === minutesSinceMidnight(time)));
  if (!offeredTimes.length) return { ...report, holds, decision: { action: 'no_availability' as const } };
  return { ...report, holds, decision: { ...decision, offeredTimes } };
}

export async function inspectConversation(
  input: InspectConversationInput,
  interpret: InterpretConversation,
  calendar?: BookingCalendar,
  mode: 'inspect' | 'offer' = 'inspect',
) {
  const { message, date, service = 'haircut_and_beard', history = [] } = input;
  const serviceDurationMinutes = service === 'haircut_and_beard' ? 60 : null;
  const previousCustomerMessages = history.filter((turn) => turn.role === 'customer').map((turn) => turn.message);
  const afterLunch = [...previousCustomerMessages, message].some((text) => /\bdepois\s+do\s+almoço\b/iu.test(text));
  const scenarioTimes = input.availableTimes ?? (afterLunch ? afternoonTimes : lateAfternoonTimes);
  const { model, interpretation } = await interpret(message, history);
  const bookedIntervals = date && calendar ? await calendar.listBookedIntervals(date) : [];
  const heldIntervals = date && calendar?.listHeldIntervals ? await calendar.listHeldIntervals(date, input.customerId) : [];
  const unavailable = [...bookedIntervals, ...heldIntervals];
  const availableTimes = scenarioTimes.filter((time) => {
    if (afterLunch && time <= '12:00') return false;
    if (serviceDurationMinutes === null) return true;

    const start = minutesSinceMidnight(time);
    const end = start + serviceDurationMinutes;
    return end <= 1440 && !unavailable.some((booking) => start < booking.endMinutes && end > booking.startMinutes);
  });
  const eligibility = decideSlotOffer({
    message,
    previousCustomerMessages,
    availableTimes,
    serviceDurationMinutes,
    modelExcludedTimes: interpretation.excludedTimes,
    modelExcludedAfter: interpretation.excludedAfter,
  });
  const lastOfferOrCustomer = [...history].reverse().find((turn) => turn.role === 'customer' || turn.offeredTimes !== undefined);
  const offeredTimes = lastOfferOrCustomer?.role === 'assistant' ? (lastOfferOrCustomer.offeredTimes ?? []) : [];
  const selection = eligibleSelection(eligibility, offeredTimes, interpretation.selectedTime, message);
  let decision: typeof eligibility | NonNullable<typeof selection> | { action: 'no_other_availability' } |
    { action: 'offer_slots'; offeredTimes: readonly string[]; unavailableTime: string } = selection ?? eligibility;
  const lost = mode === 'offer' && input.customerId && date && selection?.action === 'selected_slot_unavailable'
    ? selection.selectedTime : undefined;
  if ((!selection || lost) && eligibility.action === 'offer_slots' && serviceDurationMinutes !== null) {
    const previouslyOffered = new Set(history.flatMap((turn) => turn.role === 'assistant' ? turn.offeredTimes ?? [] : []));
    const candidates = interpretation.wantsOtherTimes
      ? eligibility.offeredTimes.filter((time) => !previouslyOffered.has(time))
      : eligibility.offeredTimes;
    decision = candidates.length
      ? { action: 'offer_slots', offeredTimes: rankSlotOffers(candidates, serviceDurationMinutes, bookedIntervals),
          ...(lost ? { unavailableTime: lost } : {}) }
      : { action: 'no_other_availability' };
  }
  return { model, message, service, serviceDurationMinutes, availableTimes, interpretation, decision };
}

function eligibleSelection(
  eligibility: ReturnType<typeof decideSlotOffer>,
  offeredTimes: readonly string[],
  selectedTime: string | null,
  message: string,
) {
  if (eligibility.action === 'clarify') return;
  const acceptsWithBoa = /^boa\s*[.!]?$/iu.test(message);
  const acceptsOnlyOffer = acceptsWithBoa && offeredTimes.length === 1;
  if (!selectedTime && !acceptsOnlyOffer) {
    if (offeredTimes.length && (acceptsWithBoa || /^(?:pode\s+ser|sim|esse|essa)\s*[.!]?$/iu.test(message))) {
      return { action: 'clarify', reason: 'missing_selection' } as const;
    }
    return;
  }

  if (selectedTime) {
    const mentioned = [...message.matchAll(/\b([01]?\d|2[0-3])(?:h([0-5]\d)?|:([0-5]\d))\b/giu)];
    const [match] = mentioned;
    if (mentioned.length !== 1 || message.includes('?') ||
      `${match[1].padStart(2, '0')}:${match[2] ?? match[3] ?? '00'}` !== selectedTime) {
      return { action: 'clarify', reason: 'missing_selection' } as const;
    }
  }
  const time = selectedTime ?? offeredTimes[0];
  if (!offeredTimes.includes(time)) return { action: 'clarify', reason: 'slot_not_offered' } as const;
  if (eligibility.action !== 'offer_slots' || !eligibility.offeredTimes.includes(time)) {
    return { action: 'selected_slot_unavailable', selectedTime: time } as const;
  }
  return { action: 'ready_to_book', selectedTime: time } as const;
}
