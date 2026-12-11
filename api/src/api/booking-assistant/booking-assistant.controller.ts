import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Post,
} from '@nestjs/common';

import { CurrentActor, Roles, type RequestActor } from '../authentication';
import { AssistantRateLimit } from '../common';
import {
  AskBookingAssistantDto,
  type BookingAssistantReplyView,
  type BookingAssistantView,
} from './dto';
import { AskBookingAssistantApi } from './services/ask-booking-assistant';
import { GetBookingAssistantApi } from './services/get-booking-assistant';

/**
 * Asistente de reservas del portal del cliente: preguntas sobre el negocio y
 * reservas en lenguaje natural, con tope mensual. La reserva que propone la
 * confirma el cliente con `POST /me/bookings`.
 */
@Controller('me/assistant')
@Roles('CLIENT')
export class BookingAssistantController {
  constructor(
    private readonly getApi: GetBookingAssistantApi,
    private readonly askApi: AskBookingAssistantApi,
  ) {}

  @Get()
  conversation(
    @CurrentActor() actor: RequestActor,
  ): Promise<BookingAssistantView> {
    return this.getApi.execute(actor);
  }

  @Post()
  @HttpCode(HttpStatus.OK)
  @AssistantRateLimit()
  ask(
    @CurrentActor() actor: RequestActor,
    @Body() dto: AskBookingAssistantDto,
  ): Promise<BookingAssistantReplyView> {
    return this.askApi.execute(actor, dto);
  }
}
