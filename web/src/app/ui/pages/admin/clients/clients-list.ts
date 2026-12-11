import {
  ChangeDetectionStrategy,
  Component,
  effect,
  inject,
  signal,
  untracked,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';
import { PaginatorModule, type PaginatorState } from 'primeng/paginator';
import { Subject, debounceTime, distinctUntilChanged } from 'rxjs';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';

import type { ApiError } from '../../../../common/api-error';
import type { Page } from '../../../../common/envelope';
import type { Client } from '../../../../core/domain/clients/clients.models';
import { ClientsService } from '../../../../data/clients/clients.service';
import { AvatarInitials, EmptyState, Skeleton } from '../../../shared/atoms';
import { PageHeader } from '../../../shared/molecules';

const PAGE_SIZE = 24;

/** Clientes del negocio: búsqueda paginada. Las fichas sólo nacen del registro público. */
@Component({
  selector: 'app-clients-list',
  imports: [
    RouterLink,
    ButtonModule,
    InputTextModule,
    PaginatorModule,
    AvatarInitials,
    EmptyState,
    Skeleton,
    PageHeader,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './clients-list.html',
})
export class ClientsListPage {
  private readonly api = inject(ClientsService);

  protected readonly search = signal('');
  protected readonly offset = signal(0);
  protected readonly page = signal<Page<Client> | null>(null);
  protected readonly loading = signal(true);
  protected readonly error = signal<ApiError | null>(null);
  protected readonly pageSize = PAGE_SIZE;

  private readonly searchInput$ = new Subject<string>();

  constructor() {
    this.searchInput$
      .pipe(debounceTime(300), distinctUntilChanged(), takeUntilDestroyed())
      .subscribe((term) => {
        this.search.set(term);
        this.offset.set(0);
      });

    effect(() => {
      const search = this.search();
      const offset = this.offset();
      untracked(() => this.load(search, offset));
    });
  }

  protected onSearchInput(term: string): void {
    this.searchInput$.next(term.trim());
  }

  protected onPage(event: PaginatorState): void {
    this.offset.set(event.first ?? 0);
  }

  protected load(search = this.search(), offset = this.offset()): void {
    this.loading.set(true);
    this.error.set(null);
    this.api.list({ search: search || undefined, limit: PAGE_SIZE, offset }).subscribe({
      next: (page) => {
        this.page.set(page);
        this.loading.set(false);
      },
      error: (error: ApiError) => {
        this.error.set(error);
        this.loading.set(false);
      },
    });
  }
}
