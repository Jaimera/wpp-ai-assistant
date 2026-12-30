import {
  BadRequestException, Body, ConflictException, Controller, GatewayTimeoutException, Inject, Post, ServiceUnavailableException,
} from '@nestjs/common';
import type { BookConversation } from '../../application/book-conversation';
import { InterpretationTimeoutError, InterpretationUnavailableError } from '../../application/interpret-conversation';
import { readConversationInput } from './conversation-input';

export const BOOK_CONVERSATION = Symbol('BOOK_CONVERSATION');

@Controller('local/bookings')
export class LocalBookingController {
  constructor(@Inject(BOOK_CONVERSATION) private readonly book: BookConversation) {}

  @Post()
  async reserve(@Body() body: Record<string, unknown> | undefined) {
    const input = readConversationInput(body);
    const { date } = input;
    const { customerId, requestId } = body ?? {};
    if (!date) {
      throw new BadRequestException('date must be a valid YYYY-MM-DD calendar date.');
    }
    if (typeof customerId !== 'string' || !customerId.trim() || typeof requestId !== 'string' || !requestId.trim()) {
      throw new BadRequestException('customerId and requestId must be non-empty strings.');
    }

    try {
      const result = await this.book({ ...input, date, customerId: customerId.trim(), requestId: requestId.trim() });
      if (result.status !== 'booked') throw new ConflictException(result);
      return result;
    } catch (error) {
      if (error instanceof InterpretationTimeoutError) {
        throw new GatewayTimeoutException({ statusCode: 504, code: error.code, message: error.message });
      }
      if (error instanceof InterpretationUnavailableError) throw new ServiceUnavailableException(error.message);
      throw error;
    }
  }
}
