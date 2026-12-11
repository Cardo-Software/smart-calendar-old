import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MessageService } from 'primeng/api';
import { ButtonModule } from 'primeng/button';
import { InputNumberModule } from 'primeng/inputnumber';
import { InputTextModule } from 'primeng/inputtext';
import { MessageModule } from 'primeng/message';
import { SelectModule } from 'primeng/select';
import { TextareaModule } from 'primeng/textarea';
import { ToggleSwitchModule } from 'primeng/toggleswitch';

import { fieldErrors, type ApiError } from '../../../../common/api-error';
import { errorMessage } from '../../../../common/labels';
import { trackChanges, type ChangeTracker } from '../../../../common/track-changes';
import type { Business } from '../../../../core/domain/business/business.models';
import { AuthStore } from '../../../../data/auth/auth.store';
import { BusinessService } from '../../../../data/business/business.service';
import { EmptyState, Skeleton } from '../../../shared/atoms';
import { PageHeader } from '../../../shared/molecules';
import { DeleteAccountDialog, ImageUpload } from '../../../shared/organisms';
import { AccountEmailCard } from './account-email-card';
import { AccountPasswordCard } from './account-password-card';
import { OpeningHoursCard } from './opening-hours-card';
import { TableZonesCard } from './table-zones-card';
import { timezoneOptions } from '../../../../core/domain/business/timezones';

type Block = 'contact' | 'page' | 'reminders';
type BusinessUpdate = Parameters<BusinessService['update']>[0];

/**
 * Configuración del negocio en tres bloques independientes: datos de
 * contacto, página pública y recordatorios. Cada bloque guarda sólo lo suyo.
 * Debajo, la cuenta del dueño: el correo con el que inicia sesión (que no es
 * el de contacto), su contraseña opcional y la baja del negocio.
 */
@Component({
  selector: 'app-business-settings',
  imports: [
    FormsModule,
    ButtonModule,
    InputNumberModule,
    InputTextModule,
    MessageModule,
    SelectModule,
    TextareaModule,
    ToggleSwitchModule,
    EmptyState,
    Skeleton,
    PageHeader,
    ImageUpload,
    AccountEmailCard,
    AccountPasswordCard,
    OpeningHoursCard,
    TableZonesCard,
    DeleteAccountDialog,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './business-settings.html',
})
export class BusinessSettingsPage {
  private readonly api = inject(BusinessService);
  private readonly messages = inject(MessageService);
  protected readonly auth = inject(AuthStore);

  protected readonly timezones = timezoneOptions();
  /** Un restaurante tiene un horario propio; los demás lo ponen a cada profesional. */
  protected readonly isRestaurant = computed(() => this.auth.vertical()?.resourceKind === 'TABLE');
  protected readonly business = signal<Business | null>(null);
  protected readonly loading = signal(true);
  protected readonly loadError = signal<ApiError | null>(null);
  protected readonly deleting = signal(false);

  /** La llamada que hace el diálogo, con la contraseña del dueño si la tiene. */
  protected readonly requestDeletion = (password?: string) => this.api.requestDeletion(password);
  /** Las sesiones guardadas antes del código no lo traen: entonces todas tenían. */
  protected readonly hasPassword = computed(() => this.auth.user()?.hasPassword ?? true);

  // Contacto
  protected readonly name = signal('');
  protected readonly address = signal('');
  protected readonly phone = signal('');
  protected readonly contactEmail = signal('');
  protected readonly timezone = signal('');

  // Página pública
  protected readonly photo = signal<string | null>(null);
  protected readonly headline = signal('');
  protected readonly description = signal('');
  protected readonly googleReviewUrl = signal('');

  // Recordatorios
  protected readonly remindersEnabled = signal(true);
  protected readonly reminderHoursBefore = signal<number | null>(24);

  /** Cada bloque sabe si tiene algo sin guardar: sin cambios, su "Guardar" se apaga. */
  protected readonly changes: Record<Block, ChangeTracker> = {
    contact: trackChanges(() => this.contactPayload()),
    page: trackChanges(() => this.pagePayload()),
    reminders: trackChanges(() => this.remindersPayload()),
  };

  protected readonly busy = signal<Block | null>(null);
  protected readonly error = signal<ApiError | null>(null);

  protected readonly fieldError = computed(() => {
    const error = this.error();
    return error ? fieldErrors(error) : {};
  });
  protected readonly errorKey = computed(() => {
    const error = this.error();
    return error && error.code !== 'VALIDATION_FAILED' ? errorMessage(error) : null;
  });
  protected readonly publicUrl = computed(() => {
    const slug = this.business()?.slug;
    return slug ? `${window.location.origin}/n/${slug}` : '';
  });

  constructor() {
    this.load();
  }

  protected load(): void {
    this.loading.set(true);
    this.api.get().subscribe({
      next: (business) => {
        this.business.set(business);
        this.name.set(business.name);
        this.address.set(business.address ?? '');
        this.phone.set(business.phone ?? '');
        this.contactEmail.set(business.contactEmail ?? '');
        this.timezone.set(business.timezone);
        this.photo.set(business.photo);
        this.headline.set(business.headline ?? '');
        this.description.set(business.description ?? '');
        this.googleReviewUrl.set(business.googleReviewUrl ?? '');
        this.remindersEnabled.set(business.remindersEnabled);
        this.reminderHoursBefore.set(business.reminderHoursBefore);
        this.changes.contact.markSaved();
        this.changes.page.markSaved();
        this.changes.reminders.markSaved();
        this.loading.set(false);
      },
      error: (error: ApiError) => {
        this.loadError.set(error);
        this.loading.set(false);
      },
    });
  }

  protected saveContact(): void {
    this.save('contact', this.contactPayload());
  }

  protected savePage(): void {
    this.save('page', this.pagePayload());
  }

  protected saveReminders(): void {
    this.save('reminders', this.remindersPayload());
  }

  private contactPayload(): BusinessUpdate {
    return {
      name: this.name().trim(),
      address: this.address().trim() || null,
      phone: this.phone().trim() || null,
      contactEmail: this.contactEmail().trim() || null,
      timezone: this.timezone().trim(),
    };
  }

  private pagePayload(): BusinessUpdate {
    return {
      photo: this.photo(),
      headline: this.headline().trim() || null,
      description: this.description().trim() || null,
      googleReviewUrl: this.googleReviewUrl().trim() || null,
    };
  }

  private remindersPayload(): BusinessUpdate {
    return {
      remindersEnabled: this.remindersEnabled(),
      reminderHoursBefore: this.reminderHoursBefore() ?? 24,
    };
  }

  private save(block: Block, payload: BusinessUpdate): void {
    this.busy.set(block);
    this.error.set(null);

    this.api.update(payload).subscribe({
      next: (business) => {
        this.business.set(business);
        this.auth.patchBusiness({ name: business.name, timezone: business.timezone });
        this.changes[block].markSaved(payload);
        this.busy.set(null);
        this.messages.add({ severity: 'success', summary: 'Cambios guardados', life: 2500 });
      },
      error: (error: ApiError) => {
        this.error.set(error);
        this.busy.set(null);
      },
    });
  }
}
