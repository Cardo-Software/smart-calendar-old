import { ChangeDetectionStrategy, Component, inject, OnInit, signal } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { MessageService } from 'primeng/api';
import { TableModule } from 'primeng/table';
import { TagModule } from 'primeng/tag';

import type { ClientDetailView } from '../../../../api/clients.api';
import { apiErrorMessage } from '../../../../core/http/api-error-message';
import { GetClientUseCase } from '../../../../domain/clients/use-cases';
import {
  appointmentStatusLabel,
  appointmentStatusSeverity,
} from '../../../shared/appointment-status';
import { initials } from '../../../shared/initials';
import { SkeletonLinesComponent } from '../../../shared/skeleton';

@Component({
  selector: 'app-client-detail',
  imports: [TableModule, TagModule, SkeletonLinesComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './client-detail.html',
})
export class ClientDetail implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly getClientUseCase = inject(GetClientUseCase);
  private readonly messageService = inject(MessageService);

  protected readonly loading = signal(true);
  protected readonly client = signal<ClientDetailView | null>(null);
  protected readonly appointmentStatusLabel = appointmentStatusLabel;
  protected readonly appointmentStatusSeverity = appointmentStatusSeverity;
  protected readonly initials = initials;

  ngOnInit(): void {
    const clientId = this.route.snapshot.paramMap.get('clientId') ?? '';

    this.getClientUseCase.execute(clientId).subscribe({
      next: (client) => {
        this.client.set(client);
        this.loading.set(false);
      },
      error: (error: unknown) => {
        this.loading.set(false);
        this.messageService.add({
          severity: 'error',
          summary: 'No se pudo cargar el cliente',
          detail: apiErrorMessage(error),
        });
        void this.router.navigateByUrl('/admin/clientes');
      },
    });
  }
}
