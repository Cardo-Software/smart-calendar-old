import { ComponentFixture, TestBed } from '@angular/core/testing';
import type { SegmentCustomEvent } from '@ionic/angular/standalone';

import { ColorSchemeService } from '../../core/services/color-scheme.service';
import { ColorSchemePickerComponent } from './color-scheme-picker.component';

describe('ColorSchemePickerComponent', () => {
  let component: ColorSchemePickerComponent;
  let fixture: ComponentFixture<ColorSchemePickerComponent>;
  let colorScheme: ColorSchemeService;

  function pick(value: string): void {
    component.choose({ detail: { value } } as SegmentCustomEvent);
  }

  beforeEach(async () => {
    await TestBed.configureTestingModule({}).compileComponents();

    colorScheme = TestBed.inject(ColorSchemeService);
    fixture = TestBed.createComponent(ColorSchemePickerComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  afterEach(() => {
    localStorage.clear();
    document.documentElement.classList.remove('ion-palette-dark');
  });

  it('se crea', () => {
    expect(component).toBeTruthy();
  });

  it('pasa la elección al servicio', () => {
    pick('dark');

    expect(colorScheme.preference()).toBe('dark');
  });

  it('ignora un valor que no es un modo', () => {
    pick('sepia');

    expect(colorScheme.preference()).toBe('system');
  });
});
