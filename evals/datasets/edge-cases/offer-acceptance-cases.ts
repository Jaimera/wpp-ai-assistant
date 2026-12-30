import { choices, offer, pair, previous, uncertain, type OfferCase } from '../synthetic/offer-history';

export const pendingOffers: readonly OfferCase[] = [
  {
    id: 'Q12', message: 'Pode marcar às 17h', history: [offer('Tenho 13h ou 15h.', ['13:00', '15:00'])],
    availableTimes: ['13:00', '15:00', '17:00'], expected: 'handoff requested_slot_not_offered',
    selectedTime: '17:00', criterion: 'Encaminhar em silêncio, mesmo com 17h livres.', pending: 'Handoff por horário fora da oferta.',
  },
  {
    id: 'Q46', message: 'Às 17h vocês ainda estão atendendo?', history: choices, availableTimes: pair,
    expected: 'answer_question', criterion: 'Responder à pergunta e aguardar escolha.',
    pending: 'Distinguir pergunta de aceite.',
  },
  {
    id: 'Q47', message: '17h é melhor pra mim, se der pra sair até as 18h', history: choices,
    availableTimes: pair, excludedAfter: '18:00', expected: 'booked 17:00',
    criterion: 'O serviço termina exatamente às 18h.', pending: 'Interpretar condição de saída.',
  },
  {
    id: 'Q49', message: '17h fica meio apertado, mas acho que vai.', history: choices, availableTimes: pair,
    expected: 'await_decision', criterion: 'Sugerir que pense e avise. Manter a vaga livre.',
    pending: 'Reconhecer dúvida.',
  },
  {
    id: 'Q50', message: 'Boa!', history: uncertain, availableTimes: pair,
    expected: 'wait_silently', criterion: 'Aguardar sem responder nem gravar.',
    pending: 'Distinguir reação de autorização.',
  },
  {
    id: 'Q51', message: 'Me organizei aqui, pode marcar', history: uncertain, availableTimes: pair,
    expected: 'booked 17:00', criterion: 'Retomar a escolha pendente após duas horas.',
    pending: 'Recuperar preferência pendente.',
  },
  {
    id: 'Q81', message: 'Tem mais algum?', history: previous.slice(0, 1),
    availableTimes: ['16:00', '17:00', '18:00'], wantsOtherTimes: true,
    expected: 'offer_slots 17:00', criterion: 'Acrescentar uma opção ao bloqueio das 16h.',
    pending: 'Limitar opções pelo bloqueio ativo.',
  },
  {
    id: 'Q84', message: 'Consegui me organizar, pode marcar às 16h',
    history: [previous[0], { role: 'customer', message: '16h não dá' }, previous[2]],
    availableTimes: ['16:00', '17:00'], expected: 'booked 16:00',
    criterion: 'Recuperar a oferta válida após recusa e revalidar a vaga.',
    pending: 'Recuperar oferta anterior válida.',
  },
];
