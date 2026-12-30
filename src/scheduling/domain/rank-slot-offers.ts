import { minutesSinceMidnight } from './local-time';

const MAX_OFFERED_SLOTS = 2;

export interface BookingInterval {
  startMinutes: number;
  endMinutes: number;
}

/** Candidates have already passed the availability and customer constraint checks. */
export function rankSlotOffers(
  eligibleTimes: readonly string[],
  serviceDurationMinutes: number,
  bookings: readonly BookingInterval[],
): string[] {
  return [...new Set(eligibleTimes)]
    .map((time) => {
      const start = minutesSinceMidnight(time);
      const end = start + serviceDurationMinutes;
      const gap = bookings.reduce(
        (closest, booking) => Math.min(closest, Math.max(booking.startMinutes - end, start - booking.endMinutes, 0)),
        Infinity,
      );
      return { time, start, gap };
    })
    .sort((a, b) => a.gap === b.gap ? a.start - b.start : a.gap - b.gap)
    .slice(0, MAX_OFFERED_SLOTS)
    .map(({ time }) => time);
}
