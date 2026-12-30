import { deepStrictEqual } from 'node:assert/strict';
import { test } from 'node:test';
import { bookConversation, type BookConversationInput } from '../../src/scheduling/application/book-conversation';
import type { Booking, BookingWriteResult } from '../../src/scheduling/application/booking-store';
import { inspectConversation } from '../../src/scheduling/application/inspect-conversation';
import type { InterpretConversation } from '../../src/scheduling/application/interpret-conversation';

const interpretWithoutExclusions: InterpretConversation = async () => ({
  model: 'stub', interpretation: { excludedTimes: [], excludedAfter: null, wantsOtherTimes: false, selectedTime: null },
});

test('refusing two batches uses the history without inferring explicit exclusions', async () => {
  const input = {
    message: 'Esses também não consigo. Tem mais algum horário?',
    availableTimes: ['10:00', '12:00', '13:00', '15:00', '17:00'],
    history: [
      { role: 'assistant', message: 'Tenho 13h ou 15h.', offeredTimes: ['13:00', '15:00'] },
      { role: 'customer', message: 'Nenhum desses serve. Tem outros horários?' },
      { role: 'assistant', message: 'Tenho 12h ou 17h.', offeredTimes: ['12:00', '17:00'] },
    ],
  } as const;
  const correct = await inspectConversation(input, async () => ({
    model: 'stub', interpretation: { excludedTimes: [], excludedAfter: null, wantsOtherTimes: true, selectedTime: null },
  }));
  deepStrictEqual(correct.decision, { action: 'offer_slots', offeredTimes: ['10:00'] });

  const misclassified = await inspectConversation(input, async () => ({
    model: 'stub', interpretation: { excludedTimes: ['13:00', '15:00', '12:00', '17:00'], excludedAfter: null, wantsOtherTimes: true, selectedTime: null },
  }));
  deepStrictEqual(misclassified.decision, { action: 'clarify', reason: 'exclusion_mismatch' });
});

test('Boa! needs a time when two options were offered', async () => {
  const report = await inspectConversation({
    message: 'Boa!', availableTimes: ['09:40', '13:00'],
    history: [{ role: 'assistant', message: 'Tenho 9h40 ou 13h.', offeredTimes: ['09:40', '13:00'] }],
  }, interpretWithoutExclusions);
  deepStrictEqual(report.decision, { action: 'clarify', reason: 'missing_selection' });
});

test('Boa! waits for the booking store before replying Agendado', async () => {
  const input: BookConversationInput = {
    date: '2027-04-10', customerId: 'test-customer', requestId: 'test-boa',
    message: 'Boa!', availableTimes: ['09:40'],
    history: [
      { role: 'assistant', message: 'Tenho 9h40.', offeredTimes: ['09:40'] },
      { role: 'assistant', message: 'Quer que eu reserve?' },
    ],
  };
  const writes: Booking[] = [];
  let finishCommit!: (result: BookingWriteResult) => void;
  const commit = new Promise<BookingWriteResult>((resolve) => { finishCommit = resolve; });
  const confirmation = bookConversation(input, (request) => inspectConversation(request, interpretWithoutExclusions), {
    async findReplay() { return null; },
    async reserve(booking) {
      writes.push(booking);
      return commit;
    },
  });

  // Let any prematurely resolved promise settle while the store is still waiting for commit.
  const pending = Symbol('pending');
  try {
    const beforeCommit = await Promise.race([confirmation, new Promise((resolve) => setImmediate(resolve, pending))]);
    deepStrictEqual(beforeCommit, pending);
    deepStrictEqual(writes, [{ requestId: 'test-boa', customerId: 'test-customer', date: '2027-04-10', startMinutes: 580, endMinutes: 640 }]);
  } finally {
    finishCommit(writes[0] ? { status: 'booked', booking: writes[0] } : { status: 'slot_already_booked' });
  }
  deepStrictEqual(await confirmation, {
    status: 'booked', message: 'Agendado',
    booking: { requestId: 'test-boa', customerId: 'test-customer', date: '2027-04-10', startTime: '09:40', endTime: '10:40' },
  });
});

test('Boa! does not accept an offer from before the previous customer turn', async () => {
  const report = await inspectConversation({
    message: 'Boa!', availableTimes: ['09:40'],
    history: [
      { role: 'assistant', message: 'Tenho 9h40.', offeredTimes: ['09:40'] },
      { role: 'customer', message: 'Antes me explica onde fica?' },
      { role: 'assistant', message: 'Fica perto da praça.' },
    ],
  }, interpretWithoutExclusions);
  deepStrictEqual(report.decision, { action: 'offer_slots', offeredTimes: ['09:40'] });
});
