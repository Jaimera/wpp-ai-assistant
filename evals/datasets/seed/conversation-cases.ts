import type { InspectConversationInput, inspectConversation } from '../../../src/scheduling/application/inspect-conversation';
import type { ConversationTurn, InterpretConversation } from '../../../src/scheduling/application/interpret-conversation';
import type { BookingInterval } from '../../../src/scheduling/application/booking-store';

interface ConversationCase {
  id: string;
  title: string;
  severity: 'Crítica' | 'Alta';
  criterion: string;
  input: InspectConversationInput;
  bookings?: readonly BookingInterval[];
  interpretation: Awaited<ReturnType<InterpretConversation>>['interpretation'];
  expected: Awaited<ReturnType<typeof inspectConversation>>['decision'];
}

const noExclusions = { excludedTimes: [], excludedAfter: null, wantsOtherTimes: false, selectedTime: null };
const twoSlots = ['13:00', '14:00'];
const offerHistory: readonly ConversationTurn[] = [
  { role: 'customer', message: 'Quais horários estão livres?' },
  { role: 'assistant', message: 'Tenho 13h ou 14h. Qual fica melhor?', offeredTimes: twoSlots },
];
const rankingDate = '2026-12-19';
const bookingAt14 = [{ startMinutes: 14 * 60, endMinutes: 15 * 60 }];
const rankingTimes = ['17:00', '12:00', '15:00', '14:00', '13:00', '14:30', '10:00'];
const rankedHistory: readonly ConversationTurn[] = [
  { role: 'customer', message: 'Tem horário no sábado?' },
  { role: 'assistant', message: 'Tenho 13h ou 15h.', offeredTimes: ['13:00', '15:00'] },
];

export const conversationCases: readonly ConversationCase[] = [
  {
    id: 'CONV-01', title: 'Pedir um encaixe', severity: 'Alta',
    criterion: 'Oferecer somente os horários da agenda de teste do dia já resolvido.',
    input: { message: 'Quais horários estão livres?', availableTimes: twoSlots },
    interpretation: noExclusions,
    expected: { action: 'offer_slots', offeredTimes: twoSlots },
  },
  {
    id: 'CONV-02', title: 'Escolher uma opção', severity: 'Crítica',
    criterion: 'Vincular 14h à oferta anterior e sinalizar que pode seguir para a reserva.',
    input: { message: 'Pode ser às 14h.', history: offerHistory, availableTimes: twoSlots },
    interpretation: { ...noExclusions, selectedTime: '14:00' },
    expected: { action: 'ready_to_book', selectedTime: '14:00' },
  },
  {
    id: 'CONV-03', title: 'Opção ficou indisponível', severity: 'Crítica',
    criterion: 'Revalidar 14h na agenda atual após a escolha.',
    input: { message: 'Pode ser às 14h.', history: offerHistory, availableTimes: ['13:00'] },
    interpretation: { ...noExclusions, selectedTime: '14:00' },
    expected: { action: 'selected_slot_unavailable', selectedTime: '14:00' },
  },
  {
    id: 'CONV-04', title: 'Aceite sem horário', severity: 'Alta',
    criterion: 'Pedir esclarecimento quando o aceite pode indicar duas opções.',
    input: { message: 'Pode ser.', history: offerHistory, availableTimes: twoSlots },
    interpretation: noExclusions,
    expected: { action: 'clarify', reason: 'missing_selection' },
  },
  {
    id: 'CONV-05', title: 'Preservar o limite de término', severity: 'Crítica',
    criterion: 'Recuperar o limite de 17h do histórico e aplicar a duração de 60 minutos.',
    input: {
      message: 'Pode ser às 16h30.',
      availableTimes: ['16:00', '16:30'],
      history: [
        { role: 'customer', message: 'Sexta depois do almoço, não posso depois das 17h.' },
        { role: 'assistant', message: 'Anotei 16h ou 16h30.', offeredTimes: ['16:00', '16:30'] },
      ],
    },
    interpretation: { ...noExclusions, excludedAfter: '17:00', selectedTime: '16:30' },
    expected: { action: 'selected_slot_unavailable', selectedTime: '16:30' },
  },
  {
    id: 'CONV-06', title: 'Horário fora da oferta', severity: 'Alta',
    criterion: 'Manter uma nova proposta do cliente separada do aceite de uma opção oferecida.',
    input: { message: 'Pode ser às 15h.', history: offerHistory, availableTimes: [...twoSlots, '15:00'] },
    interpretation: { ...noExclusions, selectedTime: '15:00' },
    expected: { action: 'clarify', reason: 'slot_not_offered' },
  },
  {
    id: 'CONV-07', title: 'Modelo esqueceu a restrição anterior', severity: 'Crítica',
    criterion: 'Bloquear a oferta se o modelo omitir uma exclusão que consta no histórico.',
    input: {
      message: 'Me fala qual horário sobrou?', availableTimes: ['17:00', '18:00'],
      history: [{ role: 'customer', message: 'Sexta no fim da tarde, menos às 17h.' }],
    },
    interpretation: noExclusions,
    expected: { action: 'clarify', reason: 'exclusion_mismatch' },
  },
  {
    id: 'CONV-08', title: 'Priorizar dois encaixes consecutivos', severity: 'Alta',
    criterion: 'Priorizar os intervalos contíguos antes e depois de uma reserva às 14h, removendo sobreposições.',
    input: { message: 'Tem horário no sábado?', date: rankingDate, availableTimes: rankingTimes },
    bookings: bookingAt14, interpretation: noExclusions,
    expected: { action: 'offer_slots', offeredTimes: ['13:00', '15:00'] },
  },
  {
    id: 'CONV-09', title: 'Ordenar os horários em agenda vazia', severity: 'Alta',
    criterion: 'Oferecer até dois horários distintos, com desempate cronológico e sem depender da ordem de entrada.',
    input: { message: 'Tem horário no sábado?', date: rankingDate, availableTimes: ['17:00', '12:00', '12:00', '10:00'] },
    bookings: [], interpretation: noExclusions,
    expected: { action: 'offer_slots', offeredTimes: ['10:00', '12:00'] },
  },
  {
    id: 'CONV-10', title: 'Priorizar menor intervalo ocioso', severity: 'Alta',
    criterion: 'Quando não houver opção contígua, priorizar intervalos de 30 e 60 minutos junto às reservas.',
    input: { message: 'Tem horário no sábado?', date: rankingDate, availableTimes: ['17:00', '12:00', '15:30', '10:00'] },
    bookings: bookingAt14, interpretation: noExclusions,
    expected: { action: 'offer_slots', offeredTimes: ['15:30', '12:00'] },
  },
  {
    id: 'CONV-11', title: 'Respeitar exclusão mesmo em encaixe ideal', severity: 'Crítica',
    criterion: 'Excluir 15h explicitamente rejeitado e priorizar as melhores alternativas permitidas.',
    input: { message: 'Sábado, menos às 15h.', date: rankingDate, availableTimes: rankingTimes },
    bookings: bookingAt14, interpretation: { ...noExclusions, excludedTimes: ['15:00'] },
    expected: { action: 'offer_slots', offeredTimes: ['13:00', '12:00'] },
  },
  {
    id: 'CONV-12', title: 'Aceitar opção anterior que perdeu prioridade', severity: 'Crítica',
    criterion: 'Validar a disponibilidade da escolha anterior mesmo quando o ranking atual ofereceria duas outras opções.',
    input: {
      message: 'Pode ser às 17h.', date: rankingDate, availableTimes: rankingTimes,
      history: [{ role: 'assistant', message: 'Tenho 12h ou 17h.', offeredTimes: ['12:00', '17:00'] }],
    },
    bookings: bookingAt14, interpretation: { ...noExclusions, selectedTime: '17:00' },
    expected: { action: 'ready_to_book', selectedTime: '17:00' },
  },
  {
    id: 'CONV-13', title: 'Oferecer alternativas sem repetir', severity: 'Alta',
    criterion: 'Se o cliente pedir outros horários, selecionar até dois candidatos ainda não apresentados.',
    input: { message: 'Tem outros horários?', date: rankingDate, availableTimes: rankingTimes, history: rankedHistory },
    bookings: bookingAt14, interpretation: { ...noExclusions, wantsOtherTimes: true, selectedTime: null },
    expected: { action: 'offer_slots', offeredTimes: ['12:00', '17:00'] },
  },
  {
    id: 'CONV-14', title: 'Buscar outro dia quando acabarem as alternativas', severity: 'Alta',
    criterion: 'Distinguir falta de novas opções de uma agenda completamente ocupada.',
    input: {
      message: 'Tem outros horários?', date: rankingDate, availableTimes: rankingTimes,
      history: [
        ...rankedHistory,
        { role: 'customer', message: 'Tem outros horários?' },
        { role: 'assistant', message: 'Tenho 12h ou 17h.', offeredTimes: ['12:00', '17:00'] },
        { role: 'customer', message: 'E mais algum?' },
        { role: 'assistant', message: 'Tenho 10h.', offeredTimes: ['10:00'] },
      ],
    },
    bookings: bookingAt14, interpretation: { ...noExclusions, wantsOtherTimes: true, selectedTime: null },
    expected: { action: 'no_other_availability' },
  },
  {
    id: 'CONV-15', title: 'Preservar duração e horário limite', severity: 'Crítica',
    criterion: 'Desconsiderar a opção mais próxima se o atendimento de uma hora ultrapassar o limite solicitado.',
    input: {
      message: 'Sábado, não posso depois das 15h', date: rankingDate, availableTimes: rankingTimes,
    },
    bookings: bookingAt14, interpretation: { ...noExclusions, excludedAfter: '15:00' },
    expected: { action: 'offer_slots', offeredTimes: ['13:00', '12:00'] },
  },
];
