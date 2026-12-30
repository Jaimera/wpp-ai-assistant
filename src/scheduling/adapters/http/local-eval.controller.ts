import {
  BadGatewayException,
  Body,
  Controller,
  GatewayTimeoutException,
  HttpCode,
  HttpStatus,
  Inject,
  Post,
  ServiceUnavailableException,
} from '@nestjs/common';
import type { InspectConversation } from '../../application/inspect-conversation';
import { InterpretationTimeoutError, InterpretationUnavailableError } from '../../application/interpret-conversation';
import { readConversationInput } from './conversation-input';

export const INSPECT_CONVERSATION = Symbol('INSPECT_CONVERSATION');

@Controller('local/evals')
export class LocalEvalController {
  constructor(@Inject(INSPECT_CONVERSATION) private readonly inspect: InspectConversation) {}

  @Post('slot-exclusion')
  @HttpCode(HttpStatus.OK)
  async runSlotExclusion(@Body() body: Record<string, unknown> | undefined) {
    const input = readConversationInput(body);
    try {
      return await this.inspect(input);
    } catch (error) {
      if (error instanceof InterpretationTimeoutError) {
        throw new GatewayTimeoutException({ statusCode: 504, code: error.code, message: error.message });
      }
      if (error instanceof InterpretationUnavailableError) {
        throw new ServiceUnavailableException(error.message);
      }
      throw new BadGatewayException('OpenAI did not return a usable interpretation.');
    }
  }
}
