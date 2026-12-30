import { randomUUID } from 'node:crypto';
import { AgentAddress, Client } from 'langsmith';
import { getCurrentRunTree, traceable } from 'langsmith/traceable';

const uploadTraces = process.argv.includes('--trace');

if (uploadTraces && !process.env.LANGSMITH_API_KEY?.trim()) {
  throw new Error('Set LANGSMITH_API_KEY in .env before running eval:conversation:trace.');
}

const client = uploadTraces ? new Client() : undefined;

export async function traceEval<Input, Output>(
  caseId: string,
  input: Input,
  evaluate: (input: Input) => Promise<Output>,
): Promise<Output> {
  if (!client) return evaluate(input);

  const traceId = randomUUID();
  const address = new AgentAddress(process.env.LANGSMITH_AGENT_ID?.trim() || 'wpp-ai-assistant', 'local');
  console.log(`[LangSmith] ${caseId} trace_id=${traceId}`);
  const traced = traceable(evaluate, {
    id: traceId,
    name: caseId,
    run_type: 'chain',
    address,
    client,
    tracingEnabled: true,
    tags: ['eval', 'synthetic'],
    metadata: { eval_case_id: caseId, thread_id: traceId },
  }) as typeof evaluate;
  return traced(input);
}

export async function traceStep<Input, Output>(
  name: string,
  input: Input,
  execute: (input: Input) => Promise<Output>,
  runType: 'chain' | 'tool' = 'chain',
): Promise<Output> {
  const parent = getCurrentRunTree(true);
  if (!parent?.tracingEnabled) return execute(input);

  const traced = traceable(execute, { name, run_type: runType, client: parent.client }) as typeof execute;
  return traced(input);
}

export async function flushEvalTraces(): Promise<void> {
  await client?.awaitPendingTraceBatches();
}
