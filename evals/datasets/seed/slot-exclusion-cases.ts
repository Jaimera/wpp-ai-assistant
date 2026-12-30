import type { SlotOfferDecision, SlotOfferInput } from '../../../src/scheduling/domain/slot-offer';

const fridayAvailability = ['17:00', '18:00'];
const fridayWithExclusion = 'Sexta no fim da tarde, menos às 17h.';
const fridayWithCutoff = 'Sexta depois do almoço, não posso depois das 17h';
const afternoonAvailability = ['15:00', '16:00', '16:30', '17:00', '18:00'];

export const slotExclusionCases: readonly { id: string; name: string; input: SlotOfferInput; expected: SlotOfferDecision }[] = [
  {
    id: 'SLOT-01',
    name: 'asks for clarification when the model misses the 17:00 exclusion',
    input: {
      message: fridayWithExclusion,
      availableTimes: fridayAvailability,
      serviceDurationMinutes: 60,
      modelExcludedTimes: [],
    },
    expected: { action: 'clarify', reason: 'exclusion_mismatch' },
  },
  {
    id: 'SLOT-02',
    name: 'offers only 18:00 when the model preserves the 17:00 exclusion',
    input: {
      message: fridayWithExclusion,
      availableTimes: fridayAvailability,
      serviceDurationMinutes: 60,
      modelExcludedTimes: ['17:00'],
    },
    expected: { action: 'offer_slots', offeredTimes: ['18:00'] },
  },
  {
    id: 'SLOT-03',
    name: 'keeps both available times when the message has no exclusion',
    input: {
      message: 'Sexta no fim da tarde.',
      availableTimes: fridayAvailability,
      serviceDurationMinutes: 60,
      modelExcludedTimes: [],
    },
    expected: { action: 'offer_slots', offeredTimes: ['17:00', '18:00'] },
  },
  {
    id: 'SLOT-04',
    name: 'asks for clarification when the exclusion clause lists multiple times',
    input: {
      message: 'Sexta no fim da tarde, menos às 17h e às 18h.',
      availableTimes: fridayAvailability,
      serviceDurationMinutes: 60,
      modelExcludedTimes: ['17:00', '18:00'],
    },
    expected: { action: 'clarify', reason: 'unsupported_exclusion' },
  },
  {
    id: 'SLOT-05',
    name: 'reports no availability when the only available time is excluded',
    input: {
      message: fridayWithExclusion,
      availableTimes: ['17:00'],
      serviceDurationMinutes: 60,
      modelExcludedTimes: ['17:00'],
    },
    expected: { action: 'no_availability' },
  },
  {
    id: 'SLOT-06',
    name: 'allows a one-hour service to finish at 17:00 and rejects starts at 16:30 or later',
    input: {
      message: fridayWithCutoff,
      availableTimes: afternoonAvailability,
      serviceDurationMinutes: 60,
      modelExcludedTimes: [],
      modelExcludedAfter: '17:00',
    },
    expected: { action: 'offer_slots', offeredTimes: ['15:00', '16:00'] },
  },
  {
    id: 'SLOT-07',
    name: 'uses the confirmed duration when a service takes two hours',
    input: {
      message: fridayWithCutoff,
      availableTimes: afternoonAvailability,
      serviceDurationMinutes: 120,
      modelExcludedTimes: [],
      modelExcludedAfter: '17:00',
    },
    expected: { action: 'offer_slots', offeredTimes: ['15:00'] },
  },
  {
    id: 'SLOT-08',
    name: 'asks for clarification before offering a service with unknown duration',
    input: {
      message: fridayWithCutoff,
      availableTimes: afternoonAvailability,
      serviceDurationMinutes: null,
      modelExcludedTimes: [],
      modelExcludedAfter: '17:00',
    },
    expected: { action: 'clarify', reason: 'unknown_service_duration' },
  },
  {
    id: 'SLOT-09',
    name: 'asks for clarification when the model mistakes a cutoff for an exact exclusion',
    input: {
      message: fridayWithCutoff,
      availableTimes: afternoonAvailability,
      serviceDurationMinutes: 60,
      modelExcludedTimes: ['17:00'],
    },
    expected: { action: 'clarify', reason: 'exclusion_mismatch' },
  },
];
