import { Component } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';

import { EmptyStateComponent } from './empty-state.component';

@Component({
  imports: [EmptyStateComponent],
  template: `
    <app-empty-state icon="people-outline" heading="Todavía no hay clientes">
      <button class="host-action" type="button">Invitar</button>
    </app-empty-state>
  `,
})
class HostComponent {}

describe('EmptyStateComponent', () => {
  let fixture: ComponentFixture<EmptyStateComponent>;
  let element: HTMLElement;

  beforeEach(async () => {
    await TestBed.configureTestingModule({}).compileComponents();

    fixture = TestBed.createComponent(EmptyStateComponent);
    fixture.componentRef.setInput('icon', 'calendar-outline');
    fixture.componentRef.setInput('heading', 'No tienes citas próximas');
    fixture.detectChanges();
    element = fixture.nativeElement;
  });

  it('dice qué falta', () => {
    expect(element.querySelector('.empty-state__heading')?.textContent).toContain(
      'No tienes citas próximas',
    );
  });

  it('sin mensaje no deja un párrafo vacío', () => {
    expect(element.querySelector('.empty-state__message')).toBeNull();

    fixture.componentRef.setInput('message', 'Cuando reserves, aparecerá aquí.');
    fixture.detectChanges();

    expect(element.querySelector('.empty-state__message')?.textContent).toContain(
      'Cuando reserves',
    );
  });

  it('el icono es de adorno: el lector de pantalla lee el titular', () => {
    const icon = element.querySelector('ion-icon');

    expect(icon?.getAttribute('aria-hidden')).toBe('true');
  });

  it('pinta la acción que le pasa la pantalla', () => {
    const host = TestBed.createComponent(HostComponent);
    host.detectChanges();

    expect(host.nativeElement.querySelector('.host-action')?.textContent).toBe(
      'Invitar',
    );
  });
});
