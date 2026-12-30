import type { ConversationTurn } from '../../../src/scheduling/application/interpret-conversation';

export const pair = ['12:00', '17:00'];
export const single = ['10:00'];
export const offer = (message: string, offeredTimes: string[]): ConversationTurn => ({
  role: 'assistant', message, offeredTimes,
});
export const choices = [offer('Tenho 12h ou 17h. Qual fica melhor?', pair)];
export const only = [offer('Posso reservar as 10h pra ti?', single)];
export const uncertain: ConversationTurn[] = [
  ...choices,
  { role: 'customer', message: '17h fica meio apertado, mas acho que vai.' },
  { role: 'assistant', message: 'Pensa melhor e me avisa.' },
];
export const previous = [
  offer('Tenho 16h. Pode ser?', ['16:00']),
  { role: 'customer', message: 'Tem mais algum?' } as const,
  offer('Também consigo às 17h.', ['17:00']),
];

export interface OfferCase {
  id: string;
  message: string;
  history: ConversationTurn[];
  availableTimes: string[];
  expected: string;
  criterion: string;
  pending?: string;
  wantsOtherTimes?: boolean;
  excludedAfter?: string;
  selectedTime?: string;
  occupiedTime?: string;
}
