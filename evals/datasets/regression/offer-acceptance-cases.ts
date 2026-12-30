import { choices, only, pair, previous, single, type OfferCase } from '../synthetic/offer-history';

export const regressionOffers: readonly OfferCase[] = [
  {
    id: 'Q02', message: 'Boa!', history: only, availableTimes: single,
    expected: 'booked 10:00', criterion: 'Confirmar a única opção após gravar.',
  },
  {
    id: 'Q08', message: 'Pode marcar às 17h', history: choices, availableTimes: pair,
    expected: 'booked 17:00', criterion: 'Gravar sem pedir confirmação extra.',
    selectedTime: '17:00',
  },
  {
    id: 'Q13', message: '17h é melhor pra mim', history: choices, availableTimes: pair,
    expected: 'booked 17:00', criterion: 'Uma escolha direta autoriza a reserva.',
    selectedTime: '17:00',
  },
  {
    id: 'Q13-CONFLICT', message: '17h é melhor pra mim', history: choices, availableTimes: pair,
    selectedTime: '17:00', occupiedTime: '17:00', expected: 'slot_already_booked',
    criterion: 'Preservar a reserva do outro cliente sem confirmar o novo pedido.',
  },
  {
    id: 'Q13-PARTIAL-OVERLAP', message: '17h é melhor pra mim', history: choices, availableTimes: pair,
    selectedTime: '17:00', occupiedTime: '16:30', expected: 'slot_already_booked',
    criterion: 'Rejeitar a sobreposição das 17h às 17h30 e preservar a reserva original das 16h30 às 17h30.',
  },
  {
    id: 'Q52', message: 'Pode ser às 17h.', history: choices, availableTimes: ['12:00', '15:00', '16:00'],
    selectedTime: '17:00', expected: 'selected_slot_unavailable 17:00', criterion: 'Detectar perda da vaga e impedir gravação.',
  },
  {
    id: 'Q65', message: 'Nenhum desses serve. Tem outros horários?', history: choices,
    availableTimes: ['10:00', ...pair, '18:00'], wantsOtherTimes: true,
    expected: 'offer_slots 10:00, 18:00', criterion: 'Oferecer alternativas sem repetir as recusadas.',
  },
  {
    id: 'Q69', message: 'Tem horário no sábado?', history: [], availableTimes: ['13:00'],
    expected: 'offer_slots 13:00', criterion: 'Oferecer uma opção quando só ela está livre.',
  },
  {
    id: 'Q85', message: 'Boa!', history: previous, availableTimes: ['16:00', '17:00'],
    expected: 'booked 17:00', criterion: 'Aceitar somente a opção da última mensagem.',
  },
];
