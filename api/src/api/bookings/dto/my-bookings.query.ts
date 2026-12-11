import { IsIn, IsOptional } from 'class-validator';

export const BOOKING_SCOPES = ['all', 'upcoming', 'past'] as const;
export type BookingListScope = (typeof BOOKING_SCOPES)[number];

export class MyBookingsQuery {
  @IsOptional()
  @IsIn(BOOKING_SCOPES)
  scope: BookingListScope = 'upcoming';
}
