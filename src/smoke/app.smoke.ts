import 'reflect-metadata';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { mkdtemp, rm, rmdir } from 'node:fs/promises';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { test } from 'node:test';
import type { INestApplication } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { AppModule } from '../app.module';
import { conversationCases } from '../../evals/datasets/seed/conversation-cases';
import type { BookConversationInput } from '../scheduling/application/book-conversation';
import type { InspectConversationInput } from '../scheduling/application/inspect-conversation';
import type { ConversationTurn } from '../scheduling/application/interpret-conversation';

const live = process.argv.includes('--live');
const httpFetch = globalThis.fetch;

test(`application smoke (${live ? 'live OpenAI' : 'simulated OpenAI transport'})`, { timeout: 120_000 }, async (t) => {
  const simulatedRequests: { input: string; format: string }[] = [];
  const previousConversationFlag = process.env.LLM_CONVERSATION_ENABLED;
  process.env.LLM_CONVERSATION_ENABLED = 'false';
  t.after(() => {
    if (previousConversationFlag === undefined) delete process.env.LLM_CONVERSATION_ENABLED;
    else process.env.LLM_CONVERSATION_ENABLED = previousConversationFlag;
  });
  let replyFault: 'unapproved' | 'timeout' | undefined;
  let simulateInterpretationTimeout = false;
  let wordingTimeouts = 0;
  if (live) {
    assert.ok(process.env.OPENAI_API_KEY?.trim(), 'Set OPENAI_API_KEY in .env for smoke:live.');
  } else {
    const previousKey = process.env.OPENAI_API_KEY;
    process.env.OPENAI_API_KEY = 'smoke-test-key';
    t.after(() => {
      if (previousKey === undefined) delete process.env.OPENAI_API_KEY;
      else process.env.OPENAI_API_KEY = previousKey;
    });

    t.mock.method(globalThis, 'fetch', async (input: RequestInfo | URL, init?: RequestInit) => {
      const request = new Request(input, init);
      assert.match(new URL(request.url).pathname, /\/responses$/);
      assert.equal(request.method, 'POST');
      const payload = await request.json();
      const format = payload.text.format.name;
      simulatedRequests.push({ input: payload.input, format });
      if (format === 'slot_exclusions' && simulateInterpretationTimeout) {
        throw new DOMException('OpenAI request timed out.', 'TimeoutError');
      }
      if (format === 'conversation_reply' && replyFault === 'timeout') {
        if (!request.signal.aborted) await once(request.signal, 'abort');
        wordingTimeouts++;
        throw request.signal.reason;
      }
      const customerMessage = format === 'slot_exclusions' && payload.input.startsWith('{')
        ? JSON.parse(payload.input).message : payload.input;
      const selections = new Map([
        ['Pode ser às 14h.', '14:00'],
        ['Pode ser às 14h30.', '14:30'],
        ['Pode ser às 15h.', '15:00'],
      ]);
      const output = format === 'conversation_reply'
        ? { reply: replyFault === 'unapproved' ? 'Agendado às 99h.' : JSON.parse(payload.input).options[1] }
        : {
          excludedTimes: [], excludedAfter: null,
          wantsOtherTimes: customerMessage === 'Tem outros horários?',
          selectedTime: selections.get(customerMessage) ?? null,
        };
      return Response.json({
        object: 'response',
        status: 'completed',
        output: [{
          type: 'message',
          content: [{ type: 'output_text', text: JSON.stringify(output) }],
        }],
      });
    });
  }

  const directory = await mkdtemp(join(tmpdir(), 'wpp-booking-smoke-'));
  const databasePath = join(directory, 'bookings.sqlite');
  const previousDatabasePath = process.env.BOOKINGS_DB_PATH;
  process.env.BOOKINGS_DB_PATH = databasePath;
  const apps: INestApplication[] = [];
  t.after(async () => {
    for (const app of apps) await app.close();
    if (previousDatabasePath === undefined) delete process.env.BOOKINGS_DB_PATH;
    else process.env.BOOKINGS_DB_PATH = previousDatabasePath;
    await rm(databasePath, { force: true });
    await rmdir(directory);
  });

  const app = await NestFactory.create(AppModule, { abortOnError: false, logger: false });
  apps.push(app);
  let droppedStatus: number | undefined;
  app.use((request: IncomingMessage, response: ServerResponse, next: () => void) => {
    if (request.headers['x-smoke-drop-reply'] === 'true') {
      response.end = () => {
        droppedStatus = response.statusCode;
        return response.destroy();
      };
    }
    next();
  });
  const secondApp = await NestFactory.create(AppModule, { abortOnError: false, logger: false });
  apps.push(secondApp);
  await app.listen(0, '127.0.0.1');
  await secondApp.listen(0, '127.0.0.1');
  const origin = await app.getUrl();
  const secondOrigin = await secondApp.getUrl();
  const postJson = (url: string, body: InspectConversationInput, headers: Record<string, string> = {}) => httpFetch(url, {
    method: 'POST',
    headers: { 'content-type': 'application/json', ...headers },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(25_000),
  });
  const post = (body: InspectConversationInput, address = origin) => postJson(`${address}/local/evals/slot-exclusion`, body);
  const reserve = (body: BookConversationInput, address = origin) => postJson(`${address}/local/bookings`, body);

  await t.test('GET / responds after startup', async () => {
    const response = await httpFetch(`${origin}/`, { signal: AbortSignal.timeout(5_000) });
    assert.equal(response.status, 200);
    assert.equal(await response.text(), 'Hello, world!');
  });

  await t.test('rejects a blank message before interpretation', async () => {
    const response = await post({ message: ' ' });
    assert.equal(response.status, 400);
    assert.match((await response.json()).message, /non-empty string/);
    assert.equal(simulatedRequests.length, 0);
  });

  await t.test('The assistant offers options, confirms only after saving, and rejects a competing booking', async () => {
    const requestCase = conversationCases.find(({ id }) => id === 'CONV-01');
    assert.ok(requestCase);
    const { message, availableTimes } = requestCase.input;
    const date = '2027-04-09';

    const initialReply = await post({ message, date, availableTimes });
    assert.equal(initialReply.status, 200);
    assert.deepEqual((await initialReply.json()).decision, requestCase.expected);

    const askForTimes = 'Pode me mandar os horários?';
    const requestHistory: ConversationTurn[] = [
      { role: 'customer', message },
      { role: 'assistant', message: 'Consigo, sim!' },
    ];
    const offerReply = await post({ message: askForTimes, date, history: requestHistory, availableTimes });
    assert.equal(offerReply.status, 200);
    const { decision: offer } = await offerReply.json();
    assert.deepEqual(offer, requestCase.expected);
    assert.ok(offer.action === 'offer_slots');

    const history: ConversationTurn[] = [
      ...requestHistory,
      { role: 'customer', message: askForTimes },
      { role: 'assistant', message: offer.offeredTimes.join(' ou '), offeredTimes: offer.offeredTimes },
    ];
    for (const id of ['CONV-02', 'CONV-03']) {
      const selectionCase = conversationCases.find((scenario) => scenario.id === id);
      assert.ok(selectionCase);
      const selectionReply = await post({ ...selectionCase.input, date, history });
      assert.equal(selectionReply.status, 200, id);
      assert.deepEqual((await selectionReply.json()).decision, selectionCase.expected, id);
      t.diagnostic(`${id} ${JSON.stringify(selectionCase.expected)}`);
    }

    if (!live) {
      assert.equal(simulatedRequests.length, 4);
      assert.deepEqual(JSON.parse(simulatedRequests[2].input).history, history);
    }

    const bookingInput: BookConversationInput = {
      message: 'Pode ser às 14h.', history, availableTimes,
      date, customerId: 'example-customer', requestId: 'example-request',
    };
    const confirmation = await reserve(bookingInput);
    assert.equal(confirmation.status, 201);
    const booking = await confirmation.json();
    assert.deepEqual(booking, {
      status: 'booked', message: 'Agendado', booking: {
        requestId: bookingInput.requestId, customerId: bookingInput.customerId, date: bookingInput.date,
        startTime: '14:00', endTime: '15:00',
      },
    });
    t.diagnostic('Booking scenario: HTTP 201 Agendado at 14:00.');

    // Keep both candidates and omit history to simulate a new customer on the other app instance.
    const newConversation = await post({ message, date, availableTimes }, secondOrigin);
    assert.equal(newConversation.status, 200);
    const newOffer = await newConversation.json();
    assert.deepEqual(newOffer.availableTimes, ['13:00']);
    assert.deepEqual(newOffer.decision, { action: 'offer_slots', offeredTimes: ['13:00'] });
    t.diagnostic('New conversation on the same date offers only 13:00 after 14:00 was booked.');

    const retry = await reserve(bookingInput, secondOrigin);
    assert.equal(retry.status, 201);
    assert.deepEqual(await retry.json(), booking);

    const raceDate = '2027-04-11';
    const responses = await Promise.all([
      reserve({ ...bookingInput, date: raceDate, customerId: 'customer-a', requestId: 'race-a' }),
      reserve({ ...bookingInput, date: raceDate, customerId: 'customer-b', requestId: 'race-b' }, secondOrigin),
    ]);
    assert.deepEqual(responses.map(({ status }) => status).sort(), [201, 409]);
    const winnerResponse = responses.find(({ status }) => status === 201);
    const loserResponse = responses.find(({ status }) => status === 409);
    assert.ok(winnerResponse && loserResponse);
    const winner = await winnerResponse.json();
    assert.equal(winner.message, 'Agendado');
    assert.deepEqual(await loserResponse.json(), { status: 'slot_already_booked' });
    t.diagnostic('Concurrent 14:00 requests on two SQLite connections: one HTTP 201 and one HTTP 409.');

    const overlap = await reserve({
      ...bookingInput, date: raceDate, requestId: 'overlap', message: 'Pode ser às 14h30.', availableTimes: ['14:30'],
      history: [{ role: 'assistant', message: 'Tenho 14h30.', offeredTimes: ['14:30'] }],
    }, secondOrigin);
    assert.equal(overlap.status, 409);
    assert.deepEqual(await overlap.json(), { status: 'slot_already_booked' });

    const adjacentInput: BookConversationInput = {
      ...bookingInput,
      date: raceDate,
      requestId: 'adjacent',
      message: 'Pode ser às 15h.',
      availableTimes: ['15:00'],
      history: [{ role: 'assistant', message: 'Tenho 15h.', offeredTimes: ['15:00'] }],
    };
    const adjacent = await reserve(adjacentInput, secondOrigin);
    assert.equal(adjacent.status, 201);
    assert.deepEqual(await adjacent.json(), {
      status: 'booked', message: 'Agendado', booking: {
        requestId: adjacentInput.requestId, customerId: adjacentInput.customerId, date: raceDate,
        startTime: '15:00', endTime: '16:00',
      },
    });
    t.diagnostic('After the 14:00–15:00 booking: 14:30 conflicts and 15:00 returns Agendado.');

    const saved = new DatabaseSync(databasePath, { readOnly: true });
    try {
      const rows = saved.prepare(`
        SELECT request_id, booking_date, start_minutes, end_minutes
        FROM bookings ORDER BY booking_date, start_minutes
      `).all();
      assert.deepEqual(rows.map((row) => [row.request_id, row.booking_date, row.start_minutes, row.end_minutes]), [
        [bookingInput.requestId, bookingInput.date, 14 * 60, 15 * 60],
        [winner.booking.requestId, raceDate, 14 * 60, 15 * 60],
        [adjacentInput.requestId, raceDate, 15 * 60, 16 * 60],
      ]);
    } finally {
      saved.close();
    }
  });

  await t.test('offers at most two consecutive slots and then other free times from SQLite', async () => {
    // The preceding booking scenario reserved 14:00–15:00 on this date.
    const date = '2027-04-09';
    const availableTimes = ['17:00', '12:00', '15:00', '14:00', '13:00', '14:30', '10:00'];
    process.env.LLM_CONVERSATION_ENABLED = 'true';
    try {
      const first = await post({ date, availableTimes, message: 'Quais horários estão livres?' }, secondOrigin);
      assert.equal(first.status, 200);
      const offer = await first.json();
      assert.deepEqual(offer.decision, { action: 'offer_slots', offeredTimes: ['13:00', '15:00'] });
      assert.deepEqual(offer.conversation.at(-1).offeredTimes, ['13:00', '15:00']);

      const next = await post({ date, availableTimes, message: 'Tem outros horários?', history: offer.conversation });
      assert.equal(next.status, 200);
      const alternatives = await next.json();
      assert.deepEqual(alternatives.decision, { action: 'offer_slots', offeredTimes: ['12:00', '17:00'] });
      assert.deepEqual(alternatives.conversation.at(-1).offeredTimes, ['12:00', '17:00']);
    } finally {
      process.env.LLM_CONVERSATION_ENABLED = 'false';
    }
  });

  await t.test('the Golden Dataset starts empty and accepts a manually reviewed case', () => {
    const database = new DatabaseSync(databasePath);
    try {
      const allCases = database.prepare('SELECT case_id, input_json, expected_json FROM golden_dataset_cases');
      assert.equal(allCases.all().length, 0);
      const insert = database.prepare(`
        INSERT INTO golden_dataset_cases (case_id, title, input_json, expected_json) VALUES (?, ?, ?, ?)
      `);
      const input = {
        setup: { bookings: [{ date: '2027-04-09', startTime: '14:00', endTime: '15:00' }] },
        request: { message: 'Há vagas no início da tarde?', date: '2027-04-09', availableTimes: ['13:00', '14:00'] },
      };
      const expected = { decision: { action: 'offer_slots', offeredTimes: ['13:00'] } };
      assert.throws(() => insert.run('INVALID', 'Invalid case', '[]', JSON.stringify(expected)));
      insert.run('GOLD-001', 'Offer only the free slot', JSON.stringify(input), JSON.stringify(expected));
      const row = allCases.get();
      assert.equal(row?.case_id, 'GOLD-001');
      assert.deepEqual(JSON.parse(String(row?.input_json)), input);
      assert.deepEqual(JSON.parse(String(row?.expected_json)), expected);
    } finally {
      database.close();
    }
  });

  await t.test('replays the committed 09:40 booking after losing the HTTP response', async () => {
    const input: BookConversationInput = {
      date: '2027-04-10', requestId: 'boa-lost-response', customerId: 'saturday-customer',
      message: 'Boa!', availableTimes: ['09:40'], history: [
        { role: 'customer', message: 'Tem uma vaga no sábado pela manhã?' },
        { role: 'assistant', message: 'Posso te oferecer 9h40.', offeredTimes: ['09:40'] },
        { role: 'assistant', message: 'Quer que eu reserve?' },
      ],
    };
    await assert.rejects(postJson(`${origin}/local/bookings`, input, { 'x-smoke-drop-reply': 'true' }), /fetch failed/);
    assert.equal(droppedStatus, 201);

    const saved = new DatabaseSync(databasePath, { readOnly: true });
    try {
      const bookings = saved.prepare('SELECT request_id, start_minutes, end_minutes FROM bookings WHERE booking_date = ?');
      const expectedRows = [[input.requestId, 580, 640]];
      const savedIntervals = () => bookings.all(input.date).map((row) => [row.request_id, row.start_minutes, row.end_minutes]);
      assert.deepEqual(savedIntervals(), expectedRows);

      const previousKey = process.env.OPENAI_API_KEY;
      const requestCount = simulatedRequests.length;
      delete process.env.OPENAI_API_KEY;
      try {
        const replay = await reserve(input, secondOrigin);
        assert.equal(replay.status, 201);
        assert.deepEqual(await replay.json(), {
          status: 'booked', message: 'Agendado', booking: {
            requestId: input.requestId, customerId: input.customerId, date: input.date,
            startTime: '09:40', endTime: '10:40',
          },
        });

        const differentPayload = await reserve({ ...input, customerId: 'another-customer' }, secondOrigin);
        assert.equal(differentPayload.status, 409);
        assert.deepEqual(await differentPayload.json(), { status: 'idempotency_conflict' });
        assert.equal(simulatedRequests.length, requestCount);
      } finally {
        if (previousKey !== undefined) process.env.OPENAI_API_KEY = previousKey;
      }
      assert.deepEqual(savedIntervals(), expectedRows);
    } finally {
      saved.close();
    }
  });

  await t.test('conversation toggle adds an approved assistant turn and preserves the decision', async () => {
    const input: InspectConversationInput = {
      message: 'Tem horário no sábado?', availableTimes: ['09:40'],
    };
    const baseline = await post(input);
    assert.equal(baseline.status, 200);
    const report = await baseline.json();
    assert.ok(!('conversation' in report));

    process.env.LLM_CONVERSATION_ENABLED = 'true';
    try {
      const enabled = await post(input);
      assert.equal(enabled.status, 200);
      const withConversation = await enabled.json();
      assert.deepEqual(withConversation.decision, report.decision);
      assert.equal(withConversation.replySource, 'model');
      assert.deepEqual(withConversation.conversation[0], { role: 'customer', message: input.message });
      const reply = withConversation.conversation[1];
      assert.equal(reply.role, 'assistant');
      assert.deepEqual(reply.offeredTimes, ['09:40']);
      assert.ok(['Tenho 09:40. Pode ser?', 'Consigo te oferecer 09:40. Fica bom pra ti?'].includes(reply.message));

      if (!live) {
        assert.equal(reply.message, 'Consigo te oferecer 09:40. Fica bom pra ti?');
        replyFault = 'unapproved';
        const fallback = await post(input);
        assert.equal(fallback.status, 200);
        const fallbackReport = await fallback.json();
        assert.equal(fallbackReport.replySource, 'fallback');
        assert.equal(fallbackReport.conversation[1].message, 'Tenho 09:40. Pode ser?');
      }
    } finally {
      replyFault = undefined;
      process.env.LLM_CONVERSATION_ENABLED = 'false';
    }
  });

  await t.test('a wording timeout returns the approved fallback and the same decision', { skip: live }, async () => {
    const input: InspectConversationInput = { message: 'Tem horário no sábado?', availableTimes: ['09:40'] };
    const baseline = await post(input);
    assert.equal(baseline.status, 200);
    const { decision } = await baseline.json();
    assert.deepEqual(decision, { action: 'offer_slots', offeredTimes: ['09:40'] });

    const callIndex = simulatedRequests.length;
    process.env.LLM_CONVERSATION_ENABLED = 'true';
    replyFault = 'timeout';
    try {
      const response = await post(input);
      assert.equal(response.status, 200);
      const report = await response.json();
      assert.deepEqual(report.decision, decision);
      assert.equal(report.replySource, 'fallback');
      assert.deepEqual(report.conversation.at(-1), {
        role: 'assistant', message: 'Tenho 09:40. Pode ser?', offeredTimes: ['09:40'],
      });
      assert.equal(wordingTimeouts, 1);
      assert.deepEqual(simulatedRequests.slice(callIndex).map(({ format }) => format), ['slot_exclusions', 'conversation_reply']);
    } finally {
      replyFault = undefined;
      process.env.LLM_CONVERSATION_ENABLED = 'false';
    }
  });

  await t.test('an interpretation timeout returns 504 and retrying the same request books exactly once', { skip: live }, async () => {
    const database = new DatabaseSync(databasePath, { readOnly: true });
    const countBookings = database.prepare('SELECT count(*) AS total FROM bookings');
    const before = countBookings.get();
    const callIndex = simulatedRequests.length;
    const date = '2026-12-19';
    const bookingInput: BookConversationInput = {
      date, customerId: 'timeout-customer', requestId: 'timeout-booking',
      message: 'Boa!', availableTimes: ['09:40'],
      history: [{ role: 'assistant', message: 'Posso te oferecer 9h40.', offeredTimes: ['09:40'] }],
    };

    process.env.LLM_CONVERSATION_ENABLED = 'true';
    simulateInterpretationTimeout = true;
    try {
      const [offer, confirmation] = await Promise.all([
        post({ date, message: 'Tem horário no sábado?', availableTimes: ['09:40'] }),
        reserve(bookingInput),
      ]);
      for (const response of [offer, confirmation]) {
        assert.equal(response.status, 504);
        assert.deepEqual(await response.json(), {
          statusCode: 504,
          code: 'interpretation_timeout',
          message: 'OpenAI timed out while interpreting the message. Please retry.',
        });
      }
      assert.deepEqual(simulatedRequests.slice(callIndex).map(({ format }) => format), ['slot_exclusions', 'slot_exclusions']);
      assert.deepEqual(countBookings.get(), before);

      simulateInterpretationTimeout = false;
      const retry = await reserve(bookingInput, secondOrigin);
      assert.equal(retry.status, 201);
      const receipt = await retry.json();
      assert.deepEqual(receipt, {
        status: 'booked', message: 'Agendado',
        booking: { requestId: bookingInput.requestId, customerId: bookingInput.customerId, date, startTime: '09:40', endTime: '10:40' },
      });

      const replay = await reserve(bookingInput);
      assert.equal(replay.status, 201);
      assert.deepEqual(await replay.json(), receipt);
      assert.deepEqual(simulatedRequests.slice(callIndex).map(({ format }) => format), [
        'slot_exclusions', 'slot_exclusions', 'slot_exclusions',
      ]);
      const saved = database.prepare(`
        SELECT request_id, booking_date, start_minutes, end_minutes FROM bookings WHERE booking_date = ?
      `).all(date);
      assert.deepEqual(saved.map((row) => [row.request_id, row.booking_date, row.start_minutes, row.end_minutes]), [
        [bookingInput.requestId, date, 580, 640],
      ]);
      assert.equal(countBookings.get()?.total, Number(before?.total) + 1);
    } finally {
      simulateInterpretationTimeout = false;
      process.env.LLM_CONVERSATION_ENABLED = 'false';
      database.close();
    }
  });
});
