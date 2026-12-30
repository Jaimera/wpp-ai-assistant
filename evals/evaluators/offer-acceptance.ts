import assert from 'node:assert/strict';
import { test } from 'node:test';
import { SqliteBookingStore } from '../../src/scheduling/adapters/sqlite/sqlite-booking-store';
import { bookConversation } from '../../src/scheduling/application/book-conversation';
import { inspectConversation } from '../../src/scheduling/application/inspect-conversation';
import { minutesSinceMidnight } from '../../src/scheduling/domain/local-time';
import type { OfferCase } from '../datasets/synthetic/offer-history';
import { extractSlotExclusions } from '../../src/scheduling/adapters/openai/extract-slot-exclusions';

export function evaluateOffers(cases: readonly OfferCase[], live = false) {
  for (const scenario of cases) {
    if (live && !['Q08', 'Q13', 'Q13-CONFLICT', 'Q13-PARTIAL-OVERLAP', 'Q46', 'Q49', 'Q52'].includes(scenario.id)) continue;
    test(scenario.id, { todo: scenario.pending }, async (t) => {
      const store = new SqliteBookingStore(':memory:');
      t.after(() => store.onApplicationShutdown());
      const date = '2026-12-19';
      // Keep the original offer in the request to exercise the transactional conflict check.
      const start = scenario.occupiedTime ? minutesSinceMidnight(scenario.occupiedTime) : undefined;
      const existing = start === undefined ? undefined : {
        requestId: 'prior-booking', customerId: 'another-customer', date,
        startMinutes: start, endMinutes: start + 60,
      };
      if (existing) {
        assert.equal((await store.reserve(existing, 'fixture')).status, 'booked');
        assert.deepEqual(await store.listBookedIntervals(date), [{ startMinutes: start, endMinutes: existing.endMinutes }]);
      }
      const before = await store.listBookedIntervals(date);
      const input = {
        date, requestId: scenario.id, customerId: 'synthetic',
        message: scenario.message, history: scenario.history, availableTimes: scenario.availableTimes,
      };
      const result = await bookConversation(input, (request) => inspectConversation(request, async (message, history) => {
        if (live) {
          const response = await extractSlotExclusions(message, history);
          t.diagnostic(JSON.stringify(response));
          assert.equal(response.interpretation.selectedTime, scenario.selectedTime ?? null);
          return response;
        }
        return {
          model: 'stub',
          interpretation: {
            excludedTimes: [], excludedAfter: scenario.excludedAfter ?? null,
            wantsOtherTimes: scenario.wantsOtherTimes ?? false,
            selectedTime: scenario.selectedTime ?? null,
          },
        };
      }), store);

      const bookings = await store.listBookedIntervals(date);
      if (live) t.diagnostic(JSON.stringify({ message: input.message, before, result, bookings }));
      let observed: string = result.status;
      if (result.status === 'booked') {
        observed = 'booked ' + result.booking.startTime;
        assert.equal(result.message, 'Agendado');
        const startMinutes = minutesSinceMidnight(result.booking.startTime);
        assert.deepEqual(bookings, [{ startMinutes, endMinutes: startMinutes + 60 }]);
      } else if (existing) {
        assert.deepEqual(result, { status: 'slot_already_booked' });
        assert.deepEqual(bookings, before);
        assert.deepEqual(await store.findReplay(existing.requestId, 'fixture'), { status: 'booked', booking: existing });
      } else {
        assert.deepEqual(bookings, []);
        if (result.status === 'selection_not_ready') {
          const decision = result.decision;
          observed = decision.action;
          if ('offeredTimes' in decision) observed += ' ' + decision.offeredTimes.join(', ');
          if ('selectedTime' in decision) observed += ' ' + decision.selectedTime;
          if ('reason' in decision) observed += ' ' + decision.reason;
        }
      }
      t.diagnostic(JSON.stringify({ id: scenario.id, observed }));
      assert.equal(observed, scenario.expected);
    });
  }
}
