import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { MessageService } from 'primeng/api';
import { ButtonModule } from 'primeng/button';
import { DialogModule } from 'primeng/dialog';
import { InputTextModule } from 'primeng/inputtext';
import { debounceTime, distinctUntilChanged, Subject } from 'rxjs';

import type { ClientView } from '../../../../api/clients.api';
import { apiErrorMessage } from '../../../../core/http/api-error-message';
import {
  CreateClientUseCase,
  SearchClientsUseCase,
} from '../../../../domain/clients/use-cases';
import { initials } from '../../../shared/initials';
import { SkeletonRowsComponent } from '../../../shared/skeleton';

interface CreateClientForm {
  name: FormControl<string>;
  phone: FormControl<string>;
}

@Component({
  selector: 'app-clients-list',
  imports: [
    ReactiveFormsModule,
    ButtonModule,
    DialogModule,
    InputTextModule,
    SkeletonRowsComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './clients-list.html',
})
export class ClientsList {
  private readonly searchClientsUseCase = inject(SearchClientsUseCase);
  private readonly createClientUseCase = inject(CreateClientUseCase);
  private readonly messageService = inject(MessageService);
  private readonly router = inject(Router);

  protected readonly initials = initials;
  protected readonly clients = signal<ClientView[]>([]);
  protected readonly loading = signal(true);
  protected readonly searchTerm = signal('');
  protected readonly dialogVisible = signal(false);
  protected readonly submitting = signal(false);

  private readonly search$ = new Subject<string>();

  protected readonly form = new FormGroup<CreateClientForm>({
    name: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.minLength(2)],
    }),
    phone: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.pattern(/^\+?[0-9]{8,15}$/)],
    }),
  });

  constructor() {
    this.search$.pipe(debounceTime(300), distinctUntilChanged()).subscribe((term) => {
      this.load(term);
    });
    this.load('');
  }

  onSearchInput(term: string): void {
    this.searchTerm.set(term);
    this.search$.next(term);
  }

  private load(term: string): void {
    this.loading.set(true);
    this.searchClientsUseCase.execute({ search: term || undefined }).subscribe({
      next: (clients) => {
        this.clients.set(clients);
        this.loading.set(false);
      },
      error: (error: unknown) => {
        this.loading.set(false);
        this.messageService.add({
          severity: 'error',
          summary: 'No se pudo cargar la lista',
          detail: apiErrorMessage(error),
        });
      },
    });
  }

  openCreateDialog(): void {
    this.form.reset({ name: '', phone: '' });
    this.dialogVisible.set(true);
  }

  submit(): void {
    if (this.form.invalid || this.submitting()) {
      this.form.markAllAsTouched();
      return;
    }

    this.submitting.set(true);
    const request = this.form.getRawValue();

    this.createClientUseCase.execute(request).subscribe({
      next: () => {
        this.submitting.set(false);
        this.dialogVisible.set(false);
        this.messageService.add({
          severity: 'success',
          summary: 'Cliente creado',
          detail: request.name,
        });
        this.load(this.searchTerm());
      },
      error: (error: unknown) => {
        this.submitting.set(false);
        this.messageService.add({
          severity: 'error',
          summary: 'No se pudo crear el cliente',
          detail: apiErrorMessage(error),
        });
      },
    });
  }

  openDetail(client: ClientView): void {
    void this.router.navigate(['/admin/clientes', client.id]);
  }
}
