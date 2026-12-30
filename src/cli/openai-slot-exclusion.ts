import OpenAI from 'openai';
import { inspectConversation } from '../scheduling/application/inspect-conversation';
import { extractSlotExclusions } from '../scheduling/adapters/openai/extract-slot-exclusions';

const defaultMessage = 'Sexta no fim da tarde, menos às 17h.';
const message = process.argv.slice(2).join(' ').trim() || defaultMessage;

inspectConversation({ message }, extractSlotExclusions).then((report) => {
  console.log(JSON.stringify(report, null, 2));
}).catch((error: unknown) => {
  if (error instanceof OpenAI.APIError) {
    console.error(`OpenAI request failed (${error.status ?? error.name}).`);
  } else {
    console.error(error instanceof Error ? error.message : 'Unexpected live eval error.');
  }
  process.exitCode = 1;
});
