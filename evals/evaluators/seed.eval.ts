import './slot-exclusion.eval';
import { deepStrictEqual } from 'node:assert/strict';
import { test } from 'node:test';
import { inspectConversation } from '../../src/scheduling/application/inspect-conversation';
import { conversationCases } from '../datasets/seed/conversation-cases';

if (!conversationCases.length) throw new Error('The conversation seed dataset is empty.');

for (const scenario of conversationCases) {
  test(`${scenario.id} ${scenario.title}`, async () => {
    const bookings = scenario.bookings;
    const report = await inspectConversation(scenario.input, async (message, history) => {
      deepStrictEqual(message, scenario.input.message);
      deepStrictEqual(history, scenario.input.history ?? []);
      return { model: 'stub', interpretation: scenario.interpretation };
    }, bookings && { async listBookedIntervals() { return bookings; } });
    deepStrictEqual(report.decision, scenario.expected);
  });
}
