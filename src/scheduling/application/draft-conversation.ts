import type { ConversationReplySource, ConversationTurn } from './interpret-conversation';
import type { InspectConversation, InspectConversationInput } from './inspect-conversation';

type Decision = Awaited<ReturnType<InspectConversation>>['decision'];
type ReplyOptions = readonly [string, string];
export type ChooseReply = (customerMessage: string, options: ReplyOptions) => Promise<string>;

export async function draftConversation(input: InspectConversationInput, decision: Decision, chooseReply: ChooseReply) {
  const options = repliesFor(decision);
  let message = options[0];
  let replySource: ConversationReplySource = 'fallback';
  try {
    const chosen = await chooseReply(input.message, options);
    if (options.includes(chosen)) {
      message = chosen;
      replySource = 'model';
    }
  } catch {
    // A failure in the optional wording step can fall back to the first approved reply.
  }

  const reply: ConversationTurn = decision.action === 'offer_slots'
    ? { role: 'assistant', message, offeredTimes: decision.offeredTimes }
    : { role: 'assistant', message };
  const customer: ConversationTurn = { role: 'customer', message: input.message };
  return { conversation: [...(input.history ?? []), customer, reply], replySource };
}

function repliesFor(decision: Decision): ReplyOptions {
  switch (decision.action) {
    case 'offer_slots': {
      const times = decision.offeredTimes.join(' ou ');
      if ('unavailableTime' in decision) {
        return [
          `Poxa, amigo, as ${decision.unavailableTime} já foram. Consigo te oferecer ${times}. Fica bom pra ti?`,
          `As ${decision.unavailableTime} ficaram indisponíveis. Tenho ${times}. Qual fica melhor pra ti?`,
        ];
      }
      if (decision.offeredTimes.length === 1) {
        return [`Tenho ${times}. Pode ser?`, `Consigo te oferecer ${times}. Fica bom pra ti?`];
      }
      return [`Tenho ${times}. Qual fica melhor?`, `Consigo te oferecer ${times}. Qual fica melhor pra ti?`];
    }
    case 'ready_to_book':
      return [`Anotei tua escolha das ${decision.selectedTime}. Vou verificar a reserva.`, `Boa! Vou conferir a reserva das ${decision.selectedTime}.`];
    case 'selected_slot_unavailable':
      return [`${decision.selectedTime} ficou indisponível. Quer ver outro horário?`, `A vaga das ${decision.selectedTime} saiu da agenda. Posso procurar outra pra ti?`];
    case 'no_availability':
      return ['Nesse período não tenho vaga. Quer outro horário?', 'Nesse período tá sem vaga. Tem outro horário que serve pra ti?'];
    case 'no_other_availability':
      return ['Não encontrei outro horário nesse período. Quer que eu veja outro dia?', 'Por enquanto não encontrei outra opção nesse período. Posso conferir outro dia pra ti?'];
    case 'clarify':
      if (decision.reason === 'unknown_service_duration') {
        return ['Qual serviço tu quer fazer?', 'Me diz qual serviço tu quer pra eu conferir a duração?'];
      }
      if (decision.reason === 'missing_selection' || decision.reason === 'slot_not_offered') {
        return ['Qual horário tu prefere?', 'Me diz qual horário fica melhor pra ti?'];
      }
      return ['Qual horário funciona pra ti?', 'Me confirma qual horário tu consegue?'];
  }
}
