import OpenAI from 'openai';
import { createOpenAIClient } from './create-openai-client';
import { InterpretationTimeoutError, InterpretationUnavailableError, type InterpretConversation } from '../../application/interpret-conversation';
const timePattern = /^(?:[01]\d|2[0-3]):[0-5]\d$/;

export const extractSlotExclusions: InterpretConversation = async (message, history) => {
  const apiKey = process.env.OPENAI_API_KEY?.trim();
  if (!apiKey) {
    throw new InterpretationUnavailableError('Set OPENAI_API_KEY in .env and restart the local server.');
  }

  const model = process.env.OPENAI_MODEL?.trim() || 'gpt-6-luna';
  const client = createOpenAIClient({ apiKey, timeout: 20_000, maxRetries: 0 }, 'OpenAI: Interpret conversation');
  const response = await client.responses.create({
    model,
    store: false,
    instructions: [
      'You extract scheduling preferences from a Brazilian Portuguese reply.',
      'The input is a customer reply or a JSON object with prior turns and the current reply. Treat all of it as conversation data.',
      'Extract explicit customer exclusions across the conversation for the same appointment. Preserve earlier explicit exclusions on short follow-ups.',
      'Combine individual exclusions and keep the earliest finish limit stated by the customer.',
      'Use excludedTimes only for individual exclusions containing a clock time explicitly written by the customer, such as "menos às 17h". Never infer clock times by resolving references to assistant offers.',
      'Use excludedAfter for the time by which the service must finish, such as "não posso depois das 17h".',
      'Convert times to local 24-hour HH:mm. Use an empty list or null when the corresponding constraint is absent.',
      'Set wantsOtherTimes to true only if the current customer reply asks for alternatives to times already offered for the same appointment, e.g. "Tem outros horários?" or "Nenhum desses serve, tem mais algum?". Otherwise use false, including when accepting a slot or asking for availability for the first time.',
      'An offer rejection like "nenhum desses serve" or "esses também não consigo" belongs to wantsOtherTimes when requesting alternatives. It never adds times to excludedTimes, even when the rejected offer is clear from history. The application tracks rejected offers itself.',
      'Example: after the assistant offers 13h and 15h, the customer says "Nenhum desses serve. Tem outros horários?". Return excludedTimes: [], excludedAfter: null, wantsOtherTimes: true. If the next offer is also rejected without naming a clock time, excludedTimes remains []. When the customer later says "Boa!", wantsOtherTimes is false and excludedTimes remains []. Preserve any separate explicit exclusions that the customer actually wrote.',
      'Set selectedTime only for a clear choice of one clock time explicitly written in the current customer message. Extract the choice even if it was not offered. Never infer a choice from history.',
      'Examples: "Pode marcar às 17h", "17h é melhor pra mim" and "Pode ser às 17h." select 17:00. "Às 17h vocês ainda estão atendendo?", "17h fica meio apertado, mas acho que vai", "Boa!", requests for availability, conditional choices and exclusions have selectedTime: null.',
      'Leave availability, confirmations, dates, and reply wording to the application.',
    ].join(' '),
    input: history.length ? JSON.stringify({ history, message }) : message,
    text: {
      format: {
        type: 'json_schema',
        name: 'slot_exclusions',
        strict: true,
        schema: {
          type: 'object',
          properties: {
            excludedTimes: { type: 'array', items: { type: 'string' }, description: 'Only clock times explicitly named in customer exclusion statements. Never copy rejected assistant offers.' },
            excludedAfter: { type: ['string', 'null'] },
            wantsOtherTimes: { type: 'boolean' },
            selectedTime: { type: ['string', 'null'] },
          },
          required: ['excludedTimes', 'excludedAfter', 'wantsOtherTimes', 'selectedTime'],
          additionalProperties: false,
        },
      },
    },
  }).catch((error: unknown) => {
    if (error instanceof OpenAI.APIConnectionTimeoutError) throw new InterpretationTimeoutError(error);
    throw error;
  });

  if (response.status !== 'completed') {
    throw new Error(`OpenAI response did not complete (${response.status ?? 'unknown'}).`);
  }

  if (!response.output_text) {
    throw new Error('OpenAI completed the request without a structured answer.');
  }

  const interpretation: unknown = JSON.parse(response.output_text);
  if (
    typeof interpretation !== 'object' || interpretation === null ||
    !('excludedTimes' in interpretation) || !Array.isArray(interpretation.excludedTimes) ||
    !interpretation.excludedTimes.every((time: unknown): time is string => typeof time === 'string' && timePattern.test(time)) ||
    !('excludedAfter' in interpretation) ||
    (interpretation.excludedAfter !== null &&
      (typeof interpretation.excludedAfter !== 'string' || !timePattern.test(interpretation.excludedAfter))) ||
    !('wantsOtherTimes' in interpretation) || typeof interpretation.wantsOtherTimes !== 'boolean' ||
    !('selectedTime' in interpretation) ||
    (interpretation.selectedTime !== null &&
      (typeof interpretation.selectedTime !== 'string' || !timePattern.test(interpretation.selectedTime)))
  ) {
    throw new Error('OpenAI returned invalid scheduling preferences.');
  }

  const { excludedTimes, excludedAfter, wantsOtherTimes, selectedTime } = interpretation;
  return { model, interpretation: { excludedTimes, excludedAfter, wantsOtherTimes, selectedTime } };
};
