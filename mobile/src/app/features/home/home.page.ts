import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { Router } from '@angular/router';
import {
  IonButton,
  IonContent,
  IonIcon,
  IonNote,
} from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import {
  calendarOutline,
  imageOutline,
  starOutline,
  timeOutline,
} from 'ionicons/icons';

import { BusinessContextService } from '../../core/services/business-context.service';
import { ClientPreviewService } from '../../core/services/client-preview.service';
import { SkeletonComponent } from '../../shared/components/skeleton.component';
import { VERTICAL_ICONS } from '../../shared/utils/business-verticals';
import { BusinessShowcase } from './business-showcase';

@Component({
  selector: 'app-home',
  imports: [IonButton, IonContent, IonIcon, IonNote, SkeletonComponent],
  providers: [BusinessShowcase],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './home.page.html',
  styleUrls: ['./home.page.scss'],
})
export class HomePage {
  private readonly showcase = inject(BusinessShowcase);
  private readonly router = inject(Router);
  private readonly businessContext = inject(BusinessContextService);

  /** En la vista de cliente del panel, el cliente de ejemplo y no el dueño. */
  readonly user = inject(ClientPreviewService).user;
  readonly business = this.showcase.business;
  readonly isLoading = this.showcase.isLoading;
  readonly errorMessage = this.showcase.errorMessage;
  readonly headline = this.showcase.headline;
  readonly description = this.showcase.description;
  readonly reviewUrl = this.showcase.reviewUrl;
  readonly vertical = this.businessContext.vertical;

  constructor() {
    addIcons({
      ...VERTICAL_ICONS,
      calendarOutline,
      imageOutline,
      starOutline,
      timeOutline,
    });
    this.showcase.load();
  }

  goToBooking(): void {
    void this.router.navigateByUrl(this.businessContext.url('tabs', 'reservar'));
  }

  goToBarbers(): void {
    void this.router.navigateByUrl(this.businessContext.url('tabs', 'barberos'));
  }

  goToAppointments(): void {
    void this.router.navigateByUrl(this.businessContext.url('tabs', 'citas'));
  }

  openReviews(): void {
    this.showcase.openReviews();
  }
}
