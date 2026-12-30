import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { test } from 'node:test';
import { isCalendarDate, readConversationInput } from '../../src/scheduling/adapters/http/conversation-input';
import { SqliteBookingStore } from '../../src/scheduling/adapters/sqlite/sqlite-booking-store';
import { bookConversation } from '../../src/scheduling/application/book-conversation';
import { inspectConversation } from '../../src/scheduling/application/inspect-conversation';
import type { InterpretConversation } from '../../src/scheduling/application/interpret-conversation';
import { formatLocalTime, minutesSinceMidnight } from '../../src/scheduling/domain/local-time';

const localTime = /^(?:[01]\d|2[0-3]):[0-5]\d$/;
const interpret: InterpretConversation = async () => ({
  model: 'stub',
  interpretation: { excludedTimes: [], excludedAfter: null, wantsOtherTimes: false, selectedTime: null },
});

export function evaluateGoldenCases(dataset: DatabaseSync, showConversation = false) {
  const rows = dataset.prepare(`SELECT case_id, title, input_json, expected_json FROM golden_dataset_cases ORDER BY case_id`).all();
  assert.ok(rows.length > 0, 'Golden Dataset is empty. Insert a reviewed case before running eval:golden.');

  for (const row of rows) {
    test(`${row.case_id} ${row.title}`, async (t) => {
      const input = readObject(JSON.parse(String(row.input_json)), 'input_json');
      const expected = readObject(JSON.parse(String(row.expected_json)), 'expected_json');
      const operation = input.operation ?? 'inspect';
      assert.ok(operation === 'inspect' || operation === 'book', 'operation must be inspect or book.');
      const setup = readObject(input.setup, 'setup');
      const requestBody = readObject(input.request, 'request');
      const request = readConversationInput(requestBody);
      if (showConversation) {
        const conversation = [...(request.history ?? []), { role: 'customer', message: request.message }];
        t.diagnostic(`Conversation ${JSON.stringify(conversation)}`);
      }
      assert.ok(request.date, 'request.date is required for an agenda evaluation.');
      assert.ok(Array.isArray(setup.bookings), 'setup.bookings must be an array.');
      if (operation === 'inspect') readObject(expected.decision, 'expected_json.decision');
      else {
        readObject(expected.result, 'expected_json.result');
        assert.ok(Array.isArray(expected.bookedIntervals), 'expected_json.bookedIntervals must be an array.');
      }

      const calendar = new SqliteBookingStore(':memory:');
      try {
        for (const [index, value] of setup.bookings.entries()) {
          const booking = readObject(value, `setup.bookings[${index}]`);
          const { date } = booking;
          assert.ok(isCalendarDate(date), 'A fixture booking requires a valid YYYY-MM-DD date.');
          const startMinutes = readTime(booking.startTime, 'booking.startTime');
          const endMinutes = booking.endTime === '24:00' ? 24 * 60 : readTime(booking.endTime, 'booking.endTime');
          assert.ok(startMinutes < endMinutes, 'A fixture booking must end after it starts.');
          const saved = await calendar.reserve({
            requestId: `golden-fixture-${index}`, customerId: 'golden-fixture', date, startMinutes, endMinutes,
          });
          assert.equal(saved.status, 'booked', `Fixture booking ${index} could not be saved.`);
        }

        let observed: unknown;
        if (operation === 'inspect') {
          const { decision } = await inspectConversation(request, interpret, calendar);
          observed = { decision };
        } else {
          const { requestId, customerId } = requestBody;
          assert.ok(typeof requestId === 'string' && requestId.trim(), 'request.requestId is required for a booking evaluation.');
          assert.ok(typeof customerId === 'string' && customerId.trim(), 'request.customerId is required for a booking evaluation.');
          const result = await bookConversation(
            { ...request, date: request.date, requestId: requestId.trim(), customerId: customerId.trim() },
            (bookingRequest) => inspectConversation(bookingRequest, interpret),
            calendar,
          );
          const bookedIntervals = (await calendar.listBookedIntervals(request.date)).map(({ startMinutes, endMinutes }) => ({
            startTime: formatLocalTime(startMinutes),
            endTime: formatLocalTime(endMinutes),
          }));
          observed = { result, bookedIntervals };
        }
        t.diagnostic(`Expected ${JSON.stringify(expected)}`);
        t.diagnostic(`Observed ${JSON.stringify(observed)}`);
        assert.deepEqual(observed, expected);
      } finally {
        calendar.onApplicationShutdown();
      }
    });
  }
}

function readObject(value: unknown, field: string): Record<string, unknown> {
  assert.ok(typeof value === 'object' && value !== null && !Array.isArray(value), `${field} must be an object.`);
  return value as Record<string, unknown>;
}

function readTime(value: unknown, field: string): number {
  assert.ok(typeof value === 'string' && localTime.test(value), `${field} must be a local HH:mm time.`);
  return minutesSinceMidnight(value);
}
