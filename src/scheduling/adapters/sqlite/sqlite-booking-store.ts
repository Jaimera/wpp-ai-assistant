import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import type { Booking, BookingInterval, BookingStore, BookingWriteResult, OfferCalendar, SlotHold } from '../../application/booking-store';

export class SqliteBookingStore implements BookingStore, OfferCalendar {
  private readonly database: DatabaseSync;

  constructor(path: string, private readonly holdHours = 4, private readonly now = Date.now) {
    if (!Number.isFinite(holdHours) || holdHours <= 0 || !Number.isSafeInteger(holdHours * 3_600_000)) {
      throw new Error('BOOKING_HOLD_HOURS must be a positive duration in hours.');
    }
    if (path !== ':memory:') mkdirSync(dirname(path), { recursive: true });
    this.database = new DatabaseSync(path);
    this.database.exec(`
      PRAGMA busy_timeout = 2000;
      CREATE TABLE IF NOT EXISTS bookings (
        request_id TEXT PRIMARY KEY,
        customer_id TEXT NOT NULL,
        booking_date TEXT NOT NULL,
        start_minutes INTEGER NOT NULL CHECK (start_minutes >= 0),
        end_minutes INTEGER NOT NULL CHECK (end_minutes > start_minutes AND end_minutes <= 1440)
      ) STRICT;
      CREATE INDEX IF NOT EXISTS bookings_by_date ON bookings (booking_date, start_minutes);
      CREATE TABLE IF NOT EXISTS slot_holds (
        booking_date TEXT NOT NULL,
        customer_id TEXT NOT NULL,
        start_minutes INTEGER NOT NULL CHECK (start_minutes >= 0),
        end_minutes INTEGER NOT NULL CHECK (end_minutes > start_minutes AND end_minutes <= 1440),
        expires_at_ms INTEGER NOT NULL,
        PRIMARY KEY (booking_date, customer_id, start_minutes, end_minutes)
      ) STRICT;
      CREATE TABLE IF NOT EXISTS booking_request_fingerprints (
        request_id TEXT PRIMARY KEY REFERENCES bookings (request_id),
        fingerprint TEXT NOT NULL
      ) STRICT;
      CREATE TABLE IF NOT EXISTS golden_dataset_cases (
        case_id TEXT PRIMARY KEY CHECK (trim(case_id) <> ''),
        title TEXT NOT NULL CHECK (trim(title) <> ''),
        input_json TEXT NOT NULL CHECK (CASE WHEN json_valid(input_json) THEN json_type(input_json) = 'object' ELSE 0 END),
        expected_json TEXT NOT NULL CHECK (CASE WHEN json_valid(expected_json) THEN json_type(expected_json) = 'object' ELSE 0 END),
        notes TEXT,
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
      ) STRICT;
    `);
  }

  async listBookedIntervals(date: string): Promise<readonly BookingInterval[]> {
    const rows = this.database.prepare(`
      SELECT start_minutes, end_minutes FROM bookings WHERE booking_date = ? ORDER BY start_minutes
    `).all(date);
    return rows.map(({ start_minutes, end_minutes }) => ({
      startMinutes: Number(start_minutes),
      endMinutes: Number(end_minutes),
    }));
  }

  async listHeldIntervals(date: string, customerId = ''): Promise<readonly BookingInterval[]> {
    return this.database.prepare(`
      SELECT start_minutes, end_minutes FROM slot_holds
      WHERE booking_date = ? AND expires_at_ms > ? AND customer_id <> ?
    `).all(date, this.now(), customerId).map(row => ({
      startMinutes: Number(row.start_minutes), endMinutes: Number(row.end_minutes),
    }));
  }

  async holdSlots(date: string, customerId: string, slots: readonly BookingInterval[]): Promise<readonly SlotHold[]> {
    if (!customerId.trim() || slots.length > 2) throw new Error('A customer and at most two slots are required.');
    return this.transaction(() => {
      const now = this.now();
      this.database.prepare('DELETE FROM slot_holds WHERE expires_at_ms <= ?').run(now);
      const previous = this.database.prepare(`
        SELECT start_minutes, end_minutes, expires_at_ms FROM slot_holds
        WHERE booking_date = ? AND customer_id = ?
      `).all(date, customerId);
      this.releaseHolds(date, customerId);
      const insert = this.database.prepare(`
        INSERT INTO slot_holds (booking_date, customer_id, start_minutes, end_minutes, expires_at_ms)
        VALUES (?, ?, ?, ?, ?)
      `);
      const held: SlotHold[] = [];
      for (const slot of slots) {
        if (this.hasConflict(date, slot, now)) continue;
        const existing = previous.find(row => row.start_minutes === slot.startMinutes && row.end_minutes === slot.endMinutes);
        const expiresAt = existing ? Number(existing.expires_at_ms) : now + this.holdHours * 3_600_000;
        insert.run(date, customerId, slot.startMinutes, slot.endMinutes, expiresAt);
        held.push({ ...slot, expiresAt: new Date(expiresAt).toISOString() });
      }
      return held;
    });
  }

  private releaseHolds(date: string, customerId: string) {
    this.database.prepare('DELETE FROM slot_holds WHERE booking_date = ? AND customer_id = ?').run(date, customerId);
  }

  private hasConflict(date: string, slot: BookingInterval, now: number, customerId = '') {
    return this.database.prepare(`
      SELECT 1 FROM bookings WHERE booking_date = ? AND start_minutes < ? AND end_minutes > ?
      UNION ALL
      SELECT 1 FROM slot_holds WHERE booking_date = ? AND start_minutes < ? AND end_minutes > ?
        AND expires_at_ms > ? AND customer_id <> ?
      LIMIT 1
    `).get(date, slot.endMinutes, slot.startMinutes, date, slot.endMinutes, slot.startMinutes, now, customerId);
  }

  async findReplay(requestId: string, fingerprint: string): Promise<BookingWriteResult | null> {
    const existing = this.readBooking(requestId);
    if (!existing?.fingerprint) return null;
    return existing.fingerprint === fingerprint
      ? { status: 'booked', booking: existing.booking }
      : { status: 'idempotency_conflict' };
  }

  async reserve(booking: Booking, fingerprint?: string): Promise<BookingWriteResult> {
    return this.transaction(() => this.writeBooking(booking, fingerprint));
  }

  private transaction<T>(write: () => T): T {
    // Acquire the write lock before reading availability so other connections cannot insert between the check and the write.
    this.database.exec('BEGIN IMMEDIATE');
    try {
      const result = write();
      this.database.exec('COMMIT');
      return result;
    } catch (error) {
      this.database.exec('ROLLBACK');
      throw error;
    }
  }

  onApplicationShutdown(): void {
    this.database.close();
  }

  private writeBooking(booking: Booking, fingerprint?: string): BookingWriteResult {
    const existing = this.readBooking(booking.requestId);
    if (existing) {
      const saved = existing.booking;
      const sameBooking = saved.customerId === booking.customerId && saved.date === booking.date &&
        saved.startMinutes === booking.startMinutes && saved.endMinutes === booking.endMinutes;
      if (!sameBooking || (existing.fingerprint && existing.fingerprint !== fingerprint)) {
        return { status: 'idempotency_conflict' };
      }
      if (fingerprint && !existing.fingerprint) this.saveFingerprint(booking.requestId, fingerprint);
      return { status: 'booked', booking: saved };
    }

    if (this.hasConflict(booking.date, booking, this.now(), booking.customerId)) {
      return { status: 'slot_already_booked' };
    }

    this.database.prepare(`
      INSERT INTO bookings (request_id, customer_id, booking_date, start_minutes, end_minutes) VALUES (?, ?, ?, ?, ?)
    `).run(booking.requestId, booking.customerId, booking.date, booking.startMinutes, booking.endMinutes);
    if (fingerprint) this.saveFingerprint(booking.requestId, fingerprint);
    this.releaseHolds(booking.date, booking.customerId);
    return { status: 'booked', booking };
  }

  private readBooking(requestId: string) {
    const row = this.database.prepare(`
      SELECT customer_id, booking_date, start_minutes, end_minutes, fingerprint
      FROM bookings LEFT JOIN booking_request_fingerprints USING (request_id) WHERE request_id = ?
    `).get(requestId);
    if (!row) return;

    return {
      fingerprint: typeof row.fingerprint === 'string' ? row.fingerprint : undefined,
      booking: {
        requestId, customerId: String(row.customer_id), date: String(row.booking_date),
        startMinutes: Number(row.start_minutes), endMinutes: Number(row.end_minutes),
      },
    };
  }

  private saveFingerprint(requestId: string, fingerprint: string): void {
    this.database.prepare(`
      INSERT INTO booking_request_fingerprints (request_id, fingerprint) VALUES (?, ?)
    `).run(requestId, fingerprint);
  }
}
