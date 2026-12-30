import assert from 'node:assert/strict';
import { test } from 'node:test';
import { SqliteBookingStore } from '../../src/scheduling/adapters/sqlite/sqlite-booking-store';
import { offerConversation } from '../../src/scheduling/application/inspect-conversation';
import { draftConversation } from '../../src/scheduling/application/draft-conversation';

const date = '2026-12-19';
const at = (hour: number) => Date.parse(`2026-12-18T${String(hour).padStart(2, '0')}:00:00-03:00`);

test('HOLD-03 preserves the original noon expiry when offering 18:00', async (t) => {
  let now = at(9);
  const store = new SqliteBookingStore(':memory:', 4, () => now);
  t.after(() => store.onApplicationShutdown());
  const customerId = 'ana';
  const interpret = async (message: string) => ({
    model: 'stub',
    interpretation: {
      excludedTimes: [], excludedAfter: null, wantsOtherTimes: false,
      selectedTime: message === '17h é melhor pra mim' ? '17:00' : null,
    },
  });
  const first = await offerConversation({
    date, customerId, message: 'Tem horário no sábado?', availableTimes: ['12:00', '17:00', '18:00'],
  }, interpret, store);
  assert.deepEqual(first.decision, { action: 'offer_slots', offeredTimes: ['12:00', '17:00'] });
  assert.ok('holds' in first);
  assert.deepEqual(first.holds.map(hold => Date.parse(hold.expiresAt)), [at(13), at(13)]);
  const initial = await draftConversation({ message: first.message }, first.decision, async (_, options) => options[0]);

  now = at(10);
  const input = {
    date, customerId, message: '17h é melhor pra mim', history: initial.conversation,
    availableTimes: ['12:00', '18:00'],
  };
  const next = await offerConversation(input, interpret, store);
  assert.deepEqual(next.decision, { action: 'offer_slots', offeredTimes: ['12:00', '18:00'], unavailableTime: '17:00' });
  assert.ok('holds' in next);
  assert.deepEqual(next.holds.map(hold => Date.parse(hold.expiresAt)), [at(13), at(14)]);
  const reply = await draftConversation(input, next.decision, async (_, options) => options[0]);
  const text = reply.conversation.at(-1)?.message;
  assert.ok(text);
  assert.match(text, /17:00.*12:00.*18:00/);
  assert.doesNotMatch(text, /Agendado/i);
  assert.deepEqual(await store.listBookedIntervals(date), []);
  t.diagnostic(`09h → 12h e 17h até 13h. 10h → ${text}`);
  t.diagnostic('12h vence às 13h. 18h vence às 14h. Reservas gravadas: 0.');
  now = at(13) - 1;
  assert.equal((await store.listHeldIntervals(date, 'bruno')).length, 2);
  now = at(13);
  assert.deepEqual(await store.listHeldIntervals(date, 'bruno'), [{ startMinutes: 1080, endMinutes: 1140 }]);
  now = at(14);
  assert.deepEqual(await store.listHeldIntervals(date, 'bruno'), []);
});

test('custom duration protects overlapping intervals and releases the other slot after booking', async (t) => {
  let now = at(9);
  const store = new SqliteBookingStore(':memory:', 2, () => now);
  t.after(() => store.onApplicationShutdown());
  const slots = [{ startMinutes: 720, endMinutes: 780 }, { startMinutes: 1020, endMinutes: 1080 }];
  const holds = await store.holdSlots(date, 'ana', slots);
  assert.equal(Date.parse(holds[0].expiresAt), at(11));
  const other = { requestId: 'b', customerId: 'bruno', date, startMinutes: 750, endMinutes: 810 };
  assert.deepEqual(await store.reserve(other), { status: 'slot_already_booked' });
  assert.deepEqual(await store.holdSlots(date, 'bruno', [other]), []);
  assert.equal((await store.reserve({ requestId: 'a', customerId: 'ana', date, ...slots[1] })).status, 'booked');
  assert.deepEqual(await store.listHeldIntervals(date), []);
  assert.equal((await store.reserve(other)).status, 'booked');
  now = at(11);
  assert.deepEqual(await store.holdSlots(date, 'ana', slots), []);
});
