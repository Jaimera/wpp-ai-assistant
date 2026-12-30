import OpenAI, { type ClientOptions } from 'openai';
import { getCurrentRunTree } from 'langsmith/traceable';
import { wrapOpenAI } from 'langsmith/wrappers';

export function createOpenAIClient(options: ClientOptions, traceName: string): OpenAI {
  const client = new OpenAI(options);
  const parent = getCurrentRunTree(true);

  // Trace only inside an explicitly enabled workflow, such as a synthetic Eval.
  if (!parent?.tracingEnabled) return client;

  return wrapOpenAI(client, { name: traceName, client: parent.client });
}
