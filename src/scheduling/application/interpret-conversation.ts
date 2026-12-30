export type ConversationTurn =
  | { role: 'customer'; message: string }
  | { role: 'assistant'; message: string; offeredTimes?: readonly string[] };

export type ConversationReplySource = 'model' | 'fallback';

export type InterpretConversation = (message: string, history: readonly ConversationTurn[]) => Promise<{
  model: string;
  interpretation: {
    excludedTimes: readonly string[];
    excludedAfter: string | null;
    wantsOtherTimes: boolean;
    selectedTime: string | null;
  };
}>;

export class InterpretationUnavailableError extends Error {}

export class InterpretationTimeoutError extends Error {
  readonly code = 'interpretation_timeout';

  constructor(cause: unknown) {
    super('OpenAI timed out while interpreting the message. Please retry.', { cause });
  }
}
