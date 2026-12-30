import { Module } from '@nestjs/common';
import { AppController } from './app.controller';
import { BOOK_CONVERSATION, LocalBookingController } from './scheduling/adapters/http/local-booking.controller';
import { INSPECT_CONVERSATION, LocalEvalController } from './scheduling/adapters/http/local-eval.controller';
import { chooseConversationReply } from './scheduling/adapters/openai/choose-conversation-reply';
import { extractSlotExclusions } from './scheduling/adapters/openai/extract-slot-exclusions';
import { SqliteBookingStore } from './scheduling/adapters/sqlite/sqlite-booking-store';
import { bookConversation, type BookConversation } from './scheduling/application/book-conversation';
import { draftConversation } from './scheduling/application/draft-conversation';
import { inspectConversation, offerConversation, type InspectConversation } from './scheduling/application/inspect-conversation';

@Module({
  controllers: [AppController, LocalEvalController, LocalBookingController],
  providers: [
    {
      provide: INSPECT_CONVERSATION,
      inject: [SqliteBookingStore],
      useFactory: (store: SqliteBookingStore): InspectConversation =>
        async (input) => {
          const report = await offerConversation(input, extractSlotExclusions, store);
          if (process.env.LLM_CONVERSATION_ENABLED !== 'true') return report;
          const reply = await draftConversation(input, report.decision, chooseConversationReply);
          return { ...report, ...reply };
        },
    },
    {
      provide: SqliteBookingStore,
      useFactory: () => new SqliteBookingStore(
        process.env.BOOKINGS_DB_PATH || '.data/bookings.sqlite',
        Number(process.env.BOOKING_HOLD_HOURS ?? 4),
      ),
    },
    {
      provide: BOOK_CONVERSATION,
      inject: [SqliteBookingStore],
      useFactory: (store: SqliteBookingStore): BookConversation =>
        // The transaction checks the final interval and handles retries of a request already committed.
        (input) => bookConversation(input, (request) => inspectConversation(request, extractSlotExclusions), store),
    },
  ],
})
export class AppModule {}
