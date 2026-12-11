import type { ClientAssistantMessageEntity } from '../../../domain/smart_calendar/entities';
import type { BookingAssistantExchangeView, BookingProposalView } from '../dto';

/** Una fila ya contestada como la ve el chat. */
export function toExchangeView(
  row: Pick<
    ClientAssistantMessageEntity,
    'id' | 'question' | 'reply' | 'proposal' | 'created_at'
  >,
): BookingAssistantExchangeView {
  return {
    id: row.id,
    question: row.question,
    reply: row.reply ?? '',
    proposal: (row.proposal as BookingProposalView | null) ?? null,
    createdAt: row.created_at.toISOString(),
  };
}
