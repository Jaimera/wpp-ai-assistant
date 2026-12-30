import type { BookingInterval } from '../domain/rank-slot-offers';
export type { BookingInterval } from '../domain/rank-slot-offers';

export interface Booking {
  requestId: string;
  customerId: string;
  date: string;
  startMinutes: number;
  endMinutes: number;
}

export type BookingWriteResult =
  | { status: 'booked'; booking: Booking }
  | { status: 'slot_already_booked' | 'idempotency_conflict' };

export interface BookingStore {
  findReplay(requestId: string, fingerprint: string): Promise<BookingWriteResult | null>;
  reserve(booking: Booking, fingerprint?: string): Promise<BookingWriteResult>;
}

export interface BookingCalendar {
  listBookedIntervals(date: string): Promise<readonly BookingInterval[]>;
  listHeldIntervals?(date: string, customerId?: string): Promise<readonly BookingInterval[]>;
}

export interface SlotHold extends BookingInterval {
  expiresAt: string;
}

export interface OfferCalendar extends BookingCalendar {
  holdSlots(date: string, customerId: string, slots: readonly BookingInterval[]): Promise<readonly SlotHold[]>;
}
