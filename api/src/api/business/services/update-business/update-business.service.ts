import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';

import { toBusinessRecord } from '../../../../domain/smart_calendar/adapters/business';
import { BusinessEntity } from '../../../../domain/smart_calendar/entities';
import { PhotoStorageService } from '../../../../providers/photo-storage';
import type { RequestActor } from '../../../authentication';
import {
  ErrorCode,
  ResourceNotFoundException,
  ValidationException,
} from '../../../common/exceptions';
import { isValidTimeZone } from '../../../common/time';
import { toBusinessView, type BusinessView } from '../../dto';
import {
  UpdateBusinessApi,
  UpdateBusinessCommand,
} from './update-business.api';

@Injectable()
export class UpdateBusinessService extends UpdateBusinessApi {
  constructor(
    @InjectRepository(BusinessEntity)
    private readonly businesses: Repository<BusinessEntity>,
    private readonly photos: PhotoStorageService,
  ) {
    super();
  }

  async execute(
    actor: RequestActor,
    command: UpdateBusinessCommand,
  ): Promise<BusinessView> {
    if (command.timezone !== undefined && !isValidTimeZone(command.timezone)) {
      throw new ValidationException(
        ErrorCode.BUSINESS_TIMEZONE_INVALID,
        'La zona horaria no es válida.',
        { timezone: command.timezone },
      );
    }

    const business = await this.businesses.findOne({
      where: { id: actor.businessId },
    });

    if (!business) {
      throw new ResourceNotFoundException(
        ErrorCode.BUSINESS_NOT_FOUND,
        'El negocio no existe.',
      );
    }

    const previousPhoto = business.photo;

    if (command.photo !== undefined) {
      business.photo = await this.photos.accept(
        command.photo,
        new Set([previousPhoto]),
        business.id,
        'business',
      );
    }

    this.apply(business, command);
    const saved = await this.businesses.save(business);

    if (saved.photo !== previousPhoto)
      await this.photos.remove([previousPhoto]);

    return toBusinessView(toBusinessRecord(saved));
  }

  /**
   * Sólo pisa lo que vino en el PATCH; `undefined` deja el campo como está.
   * La foto no pasa por aquí: hay que subirla antes (ver `execute`).
   */
  private apply(
    business: BusinessEntity,
    command: UpdateBusinessCommand,
  ): void {
    if (command.name !== undefined) business.name = command.name;
    if (command.timezone !== undefined) business.timezone = command.timezone;
    if (command.address !== undefined) business.address = command.address;
    if (command.phone !== undefined) business.phone = command.phone;
    if (command.contactEmail !== undefined)
      business.contact_email = command.contactEmail;
    if (command.headline !== undefined) business.headline = command.headline;
    if (command.description !== undefined)
      business.description = command.description;
    if (command.googleReviewUrl !== undefined) {
      business.google_review_url = command.googleReviewUrl;
    }
    if (command.remindersEnabled !== undefined) {
      business.reminders_enabled = command.remindersEnabled;
    }
    if (command.reminderHoursBefore !== undefined) {
      business.reminder_hours_before = command.reminderHoursBefore;
    }
  }
}
