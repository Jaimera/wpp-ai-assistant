import assert from 'node:assert/strict';
import { after, test, type TestContext } from 'node:test';
import { chooseConversationReply } from '../../src/scheduling/adapters/openai/choose-conversation-reply';
import { extractSlotExclusions } from '../../src/scheduling/adapters/openai/extract-slot-exclusions';
import { SqliteBookingStore } from '../../src/scheduling/adapters/sqlite/sqlite-booking-store';
import { bookConversation } from '../../src/scheduling/application/book-conversation';
import { draftConversation } from '../../src/scheduling/application/draft-conversation';
import { inspectConversation, type InspectConversationInput } from '../../src/scheduling/application/inspect-conversation';
import type { BookingCalendar } from '../../src/scheduling/application/booking-store';
import type { ConversationTurn } from '../../src/scheduling/application/interpret-conversation';
import { formatLocalTime, minutesSinceMidnight } from '../../src/scheduling/domain/local-time';
import { conversationCases } from '../datasets/seed/conversation-cases';
import { flushEvalTraces, traceEval, traceStep } from './conversation-tracing';

type Report = Awaited<ReturnType<typeof inspectConversation>>;

assert.ok(process.env.OPENAI_API_KEY?.trim(), 'Set OPENAI_API_KEY in .env before running the live Eval.');
after(flushEvalTraces);

function showConversation(t: TestContext, conversation: readonly ConversationTurn[]) {
  for (const turn of conversation) {
    t.diagnostic(`${turn.role === 'customer' ? 'Cliente' : 'Assistente'}: ${turn.message}`);
  }
}

function showDecision(t: TestContext, report: Report) {
  t.diagnostic(JSON.stringify({ model: report.model, interpretation: report.interpretation, decision: report.decision }));
}

async function runTurn(input: InspectConversationInput, calendar: BookingCalendar) {
  return traceStep('Conversation turn', input, async (request) => {
    const report = await traceStep('Inspect and decide', request, (value) => inspectConversation(value, extractSlotExclusions, {
      listBookedIntervals: (date) => traceStep('Read booked intervals', date, (day) => calendar.listBookedIntervals(day), 'tool'),
    }));
    const draft = await traceStep('Draft response', { input: request, decision: report.decision },
      ({ input, decision }) => draftConversation(input, decision, chooseConversationReply));
    return { report, ...draft };
  });
}

for (const scenario of conversationCases.filter(({ id }) => Number(id.slice(5)) >= 8)) {
  test(`${scenario.id} ${scenario.title} (live)`, async (t) => {
    await traceEval(scenario.id, scenario, async (example) => {
      const calendar = { async listBookedIntervals() { return example.bookings ?? []; } };
      const result = await runTurn(example.input, calendar);
      showConversation(t, result.conversation);
      showDecision(t, result.report);
      t.diagnostic(`replySource: ${result.replySource}`);
      assert.deepEqual(result.report.interpretation, example.interpretation, 'The model must preserve the annotated intent.');
      assert.deepEqual(result.report.decision, example.expected, 'The backend must produce the expected decision.');
      return result;
    });
  });
}

const initialOffers = [
  { message: 'Tem horário no sábado?', offeredTimes: ['13:00', '15:00'], wantsOtherTimes: false, selectedTime: null },
  { message: 'Nenhum desses serve. Tem outros horários?', offeredTimes: ['12:00', '17:00'], wantsOtherTimes: true, selectedTime: null },
];

const flowCases = [
  {
    id: 'LIVE-FLOW-01', title: 'recusar dois horários, receber alternativas e confirmar a reserva',
    offers: initialOffers, confirmationMessage: 'Pode ser às 17h.', selectedTime: '17:00',
  },
  {
    id: 'LIVE-FLOW-02', title: 'recusar quatro horários e reservar a última opção com Boa!',
    offers: [
      ...initialOffers,
      { message: 'Esses também não consigo. Tem mais algum horário?', offeredTimes: ['10:00'], wantsOtherTimes: true, selectedTime: null },
    ],
    confirmationMessage: 'Boa!', selectedTime: '10:00',
  },
];

for (const scenario of flowCases) test(`${scenario.id} ${scenario.title}`, async (t) => {
  await traceEval(scenario.id, scenario, (example) => runBookingFlow(example, t));
});

async function runBookingFlow(scenario: (typeof flowCases)[number], t: TestContext) {
  const calendar = new SqliteBookingStore(':memory:');
  t.after(() => calendar.onApplicationShutdown());
  const date = '2026-12-19';
  const availableTimes = ['17:00', '12:00', '15:00', '14:00', '13:00', '14:30', '10:00'];
  const fixture = await calendar.reserve({
    requestId: 'existing-booking', customerId: 'fixture', date, startMinutes: 840, endMinutes: 900,
  });
  assert.equal(fixture.status, 'booked');

  let history: readonly ConversationTurn[] = [];
  for (const expected of scenario.offers) {
    const turn = await runTurn({ date, availableTimes, history, message: expected.message }, calendar);
    showConversation(t, turn.conversation.slice(history.length));
    showDecision(t, turn.report);
    t.diagnostic(`replySource: ${turn.replySource}`);
    assert.deepEqual(turn.report.interpretation, {
      excludedTimes: [], excludedAfter: null, wantsOtherTimes: expected.wantsOtherTimes, selectedTime: null,
    });
    assert.deepEqual(turn.report.decision, { action: 'offer_slots', offeredTimes: expected.offeredTimes });
    const reply = turn.conversation.at(-1);
    assert.ok(reply?.role === 'assistant');
    assert.deepEqual(reply.offeredTimes, expected.offeredTimes);
    history = turn.conversation;
  }

  const message = scenario.confirmationMessage;
  t.diagnostic(`Cliente: ${message}`);
  const bookingInput = {
    date, availableTimes, history, message,
    customerId: 'live-eval-customer', requestId: 'live-eval-booking',
  };
  const receipt = await traceStep('Book conversation', bookingInput, (request) => bookConversation(request, async (input) => {
    // Match the booking path: final overlap validation belongs to the store transaction.
    const report = await traceStep('Inspect and decide', input, (value) => inspectConversation(value, extractSlotExclusions));
    showDecision(t, report);
    assert.deepEqual(report.interpretation, { excludedTimes: [], excludedAfter: null, wantsOtherTimes: false, selectedTime: message === 'Boa!' ? null : scenario.selectedTime });
    assert.deepEqual(report.decision, { action: 'ready_to_book', selectedTime: scenario.selectedTime });
    return report;
  }, {
    findReplay: (requestId, fingerprint) => traceStep('Check idempotency', { requestId }, () => calendar.findReplay(requestId, fingerprint), 'tool'),
    reserve: (booking, fingerprint) => traceStep('Commit reservation', booking, (value) => calendar.reserve(value, fingerprint), 'tool'),
  }));
  assert.equal(receipt.status, 'booked');
  assert.equal(receipt.message, 'Agendado');
  t.diagnostic(`Assistente: ${receipt.message}`);
  const startMinutes = minutesSinceMidnight(scenario.selectedTime);
  const expectedBookings = [
    { startMinutes: 840, endMinutes: 900 }, { startMinutes, endMinutes: startMinutes + 60 },
  ].sort((a, b) => a.startMinutes - b.startMinutes);
  const bookedIntervals = await calendar.listBookedIntervals(date);
  assert.deepEqual(bookedIntervals, expectedBookings);
  t.diagnostic(`SQLite: ${bookedIntervals.map(({ startMinutes, endMinutes }) => `${formatLocalTime(startMinutes)}–${formatLocalTime(endMinutes)}`).join(', ')}`);
  return {
    conversation: [...history, { role: 'customer', message }, { role: 'assistant', message: receipt.message }],
    receipt,
    bookedIntervals,
  };
}
