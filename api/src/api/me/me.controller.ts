import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';

import { CurrentActor, Roles, type RequestActor } from '../authentication';
import {
  ChangeBookingStatusApi,
  CreateBookingApi,
  CreateBookingDto,
  GetBookingApi,
  ListClientBookingsApi,
  MyBookingsQuery,
  RescheduleBookingApi,
  RescheduleBookingDto,
  type BookingScope,
  type BookingView,
} from '../bookings';
import {
  UpdateMyProfileDto,
  VerifyMyEmailDto,
  type MyProfileView,
} from './dto';
import { GetMyProfileApi } from './services/get-my-profile';
import { ResendMyVerificationApi } from './services/resend-my-verification';
import { AuthRateLimit } from '../common/throttling';
import { UpdateMyProfileApi } from './services/update-my-profile';
import { VerifyMyEmailApi } from './services/verify-my-email';

/**
 * Portal del cliente. Reutiliza los casos de uso de reservas con el alcance
 * acotado a sus propias reservas: una ajena responde 404.
 */
@Controller('me')
@Roles('CLIENT')
export class MeController {
  constructor(
    private readonly getProfileApi: GetMyProfileApi,
    private readonly updateProfileApi: UpdateMyProfileApi,
    private readonly listBookingsApi: ListClientBookingsApi,
    private readonly getBookingApi: GetBookingApi,
    private readonly createBookingApi: CreateBookingApi,
    private readonly statusApi: ChangeBookingStatusApi,
    private readonly rescheduleApi: RescheduleBookingApi,
    private readonly resendVerificationApi: ResendMyVerificationApi,
    private readonly verifyEmailApi: VerifyMyEmailApi,
  ) {}

  private scope(actor: RequestActor): BookingScope {
    return { businessId: actor.businessId, clientId: actor.id };
  }

  @Get()
  profile(@CurrentActor() actor: RequestActor): Promise<MyProfileView> {
    return this.getProfileApi.execute(actor);
  }

  @Patch()
  updateProfile(
    @CurrentActor() actor: RequestActor,
    @Body() dto: UpdateMyProfileDto,
  ): Promise<MyProfileView> {
    return this.updateProfileApi.execute(actor, dto);
  }

  /** Reenvía el código para confirmar el correo. Siempre 202. */
  @Post('resend-verification')
  @HttpCode(HttpStatus.ACCEPTED)
  resendVerification(@CurrentActor() actor: RequestActor): Promise<void> {
    return this.resendVerificationApi.execute(actor);
  }

  /** El código que llegó al correo nuevo: lo confirma. */
  @AuthRateLimit()
  @Post('verify-email')
  @HttpCode(HttpStatus.OK)
  verifyEmail(
    @CurrentActor() actor: RequestActor,
    @Body() dto: VerifyMyEmailDto,
  ): Promise<MyProfileView> {
    return this.verifyEmailApi.execute(actor, dto);
  }

  @Get('bookings')
  bookings(
    @CurrentActor() actor: RequestActor,
    @Query() query: MyBookingsQuery,
  ): Promise<BookingView[]> {
    return this.listBookingsApi.execute({
      businessId: actor.businessId,
      clientId: actor.id,
      scope: query.scope,
    });
  }

  @Post('bookings')
  book(
    @CurrentActor() actor: RequestActor,
    @Body() dto: CreateBookingDto,
  ): Promise<BookingView> {
    return this.createBookingApi.execute(this.scope(actor), dto);
  }

  @Get('bookings/:bookingId')
  booking(
    @CurrentActor() actor: RequestActor,
    @Param('bookingId', ParseUUIDPipe) bookingId: string,
  ): Promise<BookingView> {
    return this.getBookingApi.execute(this.scope(actor), bookingId);
  }

  @Patch('bookings/:bookingId/confirm')
  @HttpCode(HttpStatus.OK)
  confirm(
    @CurrentActor() actor: RequestActor,
    @Param('bookingId', ParseUUIDPipe) bookingId: string,
  ): Promise<BookingView> {
    return this.statusApi.execute(this.scope(actor), bookingId, 'confirm');
  }

  @Patch('bookings/:bookingId/cancel')
  @HttpCode(HttpStatus.OK)
  cancel(
    @CurrentActor() actor: RequestActor,
    @Param('bookingId', ParseUUIDPipe) bookingId: string,
  ): Promise<BookingView> {
    return this.statusApi.execute(this.scope(actor), bookingId, 'cancel');
  }

  @Patch('bookings/:bookingId/reschedule')
  @HttpCode(HttpStatus.OK)
  reschedule(
    @CurrentActor() actor: RequestActor,
    @Param('bookingId', ParseUUIDPipe) bookingId: string,
    @Body() dto: RescheduleBookingDto,
  ): Promise<BookingView> {
    return this.rescheduleApi.execute(this.scope(actor), bookingId, dto);
  }
}
