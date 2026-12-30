import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Client } from 'langsmith';
import { traceable } from 'langsmith/traceable';
import { createOpenAIClient } from '../../src/scheduling/adapters/openai/create-openai-client';
import { traceStep } from './conversation-tracing';

test('the Responses API records model usage as a child of the conversation turn', async (t) => {
  const client = new Client({ apiKey: 'test-key', apiUrl: 'https://example.invalid', autoBatchTracing: false });
  const created: Parameters<Client['createRun']>[0][] = [];
  const updated = new Map<string, Parameters<Client['updateRun']>[1]>();
  t.mock.method(client, 'createRun', async (run: Parameters<Client['createRun']>[0]) => { created.push(run); });
  t.mock.method(client, 'updateRun', async (id: string, update: Parameters<Client['updateRun']>[1]) => { updated.set(id, update); });

  t.mock.method(globalThis, 'fetch', async (input: RequestInfo | URL, init?: RequestInit) => {
    const request = new Request(input, init);
    assert.match(new URL(request.url).pathname, /\/responses$/);
    return Response.json({
      object: 'response', status: 'completed', model: 'gpt-6-luna',
      usage: { input_tokens: 100, output_tokens: 20, total_tokens: 120, input_tokens_details: { cached_tokens: 10 } },
      output: [{ type: 'message', content: [{ type: 'output_text', text: 'Tenho 10h.' }] }],
    });
  });

  const conversation = traceable(async () => traceStep('Conversation turn', 'Tem horário?', async (message) => {
    const openai = createOpenAIClient({ apiKey: 'synthetic-openai-key' }, 'OpenAI: Interpret conversation');
    return openai.responses.create({ model: 'gpt-6-luna', input: message, store: false });
  }), { name: 'Synthetic conversation', client, project_name: 'test', tracingEnabled: true });

  const response = await conversation();
  assert.equal(response.output_text, 'Tenho 10h.');
  await client.awaitPendingTraceBatches();

  const root = created.find((run) => run.name === 'Synthetic conversation');
  const turn = created.find((run) => run.name === 'Conversation turn');
  const llm = created.find((run) => run.name === 'OpenAI: Interpret conversation');
  assert.ok(root?.id && turn?.id && llm?.id);
  assert.equal(turn.parent_run_id, root.id);
  assert.equal(llm.parent_run_id, turn.id);
  assert.equal(llm.trace_id, root.id);
  assert.equal(llm.run_type, 'llm');
  assert.equal(llm.extra?.metadata?.ls_model_name, 'gpt-6-luna');
  const result = updated.get(llm.id);
  assert.ok(result?.end_time);
  assert.equal(result.outputs?.usage_metadata.input_tokens, 100);
  assert.equal(result.outputs?.usage_metadata.output_tokens, 20);
  assert.equal(result.outputs?.usage_metadata.total_tokens, 120);
  assert.equal(result.outputs?.usage_metadata.input_token_details.cache_read, 10);
});
