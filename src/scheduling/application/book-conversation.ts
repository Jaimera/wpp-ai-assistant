import { createHash } from 'node:crypto';
import { formatLocalTime, minutesSinceMidnight } from '../domain/local-time';
import type { BookingStore, BookingWriteResult } from './booking-store';
import type { InspectConversation, InspectConversationInput } from './inspect-conversation';

export interface BookConversationInput extends InspectConversationInput {
  date: string;
  customerId: string;
  requestId: string;
}

export type BookConversation = (input: BookConversationInput) => ReturnType<typeof bookConversation>;

export async function bookConversation(input: BookConversationInput, inspect: InspectConversation, store: BookingStore) {
  const fingerprint = createHash('sha256').update(JSON.stringify({
    date: input.date,
    customerId: input.customerId,
    message: input.message,
    service: input.service ?? 'haircut_and_beard',
    history: (input.history ?? []).map((turn) => ({
      role: turn.role, message: turn.message,
      offeredTimes: turn.role === 'assistant' ? turn.offeredTimes : undefined,
    })),
    availableTimes: input.availableTimes,
  })).digest('hex');
  const replay = await store.findReplay(input.requestId, fingerprint);
  if (replay) return bookingResponse(replay);

  const { decision, serviceDurationMinutes } = await inspect(input);
  if (decision.action !== 'ready_to_book' || serviceDurationMinutes === null) {
    return { status: 'selection_not_ready', decision } as const;
  }

  const startMinutes = minutesSinceMidnight(decision.selectedTime);
  const endMinutes = startMinutes + serviceDurationMinutes;
  if (endMinutes > 24 * 60) {
    return { status: 'service_ends_after_booking_date' } as const;
  }

  const result = await store.reserve({
    requestId: input.requestId,
    customerId: input.customerId,
    date: input.date,
    startMinutes,
    endMinutes,
  }, fingerprint);
  return bookingResponse(result);
}

function bookingResponse(result: BookingWriteResult) {
  if (result.status !== 'booked') return result;

  const { requestId, customerId, date } = result.booking;
  return {
    status: 'booked',
    message: 'Agendado',
    booking: { requestId, customerId, date, startTime: formatLocalTime(result.booking.startMinutes), endTime: formatLocalTime(result.booking.endMinutes) },
  } as const;
}
