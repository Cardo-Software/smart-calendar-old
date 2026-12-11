import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { BusinessContextService } from '../../core/services/business-context.service';
import { ClientPreviewService } from '../../core/services/client-preview.service';
import { ClientPreviewPage } from './client-preview.page';

describe('ClientPreviewPage', () => {
  let fixture: ComponentFixture<ClientPreviewPage>;
  let preview: ClientPreviewService;

  function bar(): HTMLElement {
    return (fixture.nativeElement as HTMLElement).querySelector(
      '.client-preview-bar',
    ) as HTMLElement;
  }

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
      ],
    }).compileComponents();

    preview = TestBed.inject(ClientPreviewService);
    fixture = TestBed.createComponent(ClientPreviewPage);
    fixture.detectChanges();
  });

  it('dice en qué vista está el dueño y que ahí no se guarda nada', () => {
    expect(
      bar().querySelector('.client-preview-bar__title')?.textContent?.trim(),
    ).toBe('Vista de cliente');
    expect(
      bar().querySelector('.client-preview-bar__hint')?.textContent?.trim(),
    ).toBe('Así te ven tus clientes. Nada se guarda.');
  });

  it('dice cuándo se mira con la sesión del cliente de ejemplo', () => {
    TestBed.inject(BusinessContextService).enterPreview('estetica-luz');
    preview.signIn();
    fixture.detectChanges();

    expect(
      bar().querySelector('.client-preview-bar__hint')?.textContent?.trim(),
    ).toBe('Con la sesión de un cliente de ejemplo. Nada se guarda.');
  });

  it('salir devuelve al panel', () => {
    vi.spyOn(preview, 'exit').mockImplementation(() => undefined);

    bar()
      .querySelector<HTMLButtonElement>('.client-preview-bar__exit')
      ?.click();

    expect(preview.exit).toHaveBeenCalled();
  });
});
