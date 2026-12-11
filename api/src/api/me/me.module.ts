import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';

import { ClientEntity } from '../../domain/smart_calendar/entities';
import { ClientAdaptersModule } from '../../domain/smart_calendar/modules';
import { SessionsModule } from '../authentication/sessions';
import { OtpModule } from '../authentication/otp';
import { BookingsModule } from '../bookings';
import { MeController } from './me.controller';
import {
  GetMyProfileProvider,
  ResendMyVerificationProvider,
  UpdateMyProfileProvider,
  VerifyMyEmailProvider,
} from './services';

@Module({
  imports: [
    ClientAdaptersModule,
    BookingsModule,
    SessionsModule,
    OtpModule,
    TypeOrmModule.forFeature([ClientEntity]),
  ],
  controllers: [MeController],
  providers: [
    GetMyProfileProvider,
    UpdateMyProfileProvider,
    ResendMyVerificationProvider,
    VerifyMyEmailProvider,
  ],
})
export class MeModule {}
