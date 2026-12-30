import { BadRequestException } from '@nestjs/common';
import type { InspectConversationInput } from '../../application/inspect-conversation';
import type { ConversationTurn } from '../../application/interpret-conversation';

export function readConversationInput(body: Record<string, unknown> | undefined): InspectConversationInput {
  const { message, date, service, history = [], availableTimes, customerId } = body ?? {};
  if (typeof message !== 'string' || !message.trim()) {
    throw new BadRequestException('message must be a non-empty string.');
  }
  if (service !== undefined && service !== 'haircut_and_beard' && service !== 'variable_duration') {
    throw new BadRequestException('service must be haircut_and_beard or variable_duration.');
  }
  if (!Array.isArray(history) || !history.every(isConversationTurn)) {
    throw new BadRequestException('history must contain customer or assistant turns with a message.');
  }
  if (availableTimes !== undefined && !isTimeList(availableTimes)) {
    throw new BadRequestException('availableTimes must be an array of local HH:mm times.');
  }
  if (date !== undefined && !isCalendarDate(date)) {
    throw new BadRequestException('date must be a valid YYYY-MM-DD calendar date.');
  }
  if (customerId !== undefined && (typeof customerId !== 'string' || !customerId.trim() || !date)) {
    throw new BadRequestException('A customerId requires a non-empty string and a booking date.');
  }
  return { message: message.trim(), date, service, history, availableTimes, customerId: customerId?.trim() };
}

export function isCalendarDate(value: unknown): value is string {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(value);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

function isConversationTurn(value: unknown): value is ConversationTurn {
  if (typeof value !== 'object' || value === null || !('role' in value) || !('message' in value) ||
    typeof value.message !== 'string' || !value.message.trim()) return false;

  if (value.role === 'customer') return !('offeredTimes' in value);
  return value.role === 'assistant' && (!('offeredTimes' in value) || isTimeList(value.offeredTimes));
}

function isTimeList(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((time: unknown) =>
    typeof time === 'string' && /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(time),
  );
}
