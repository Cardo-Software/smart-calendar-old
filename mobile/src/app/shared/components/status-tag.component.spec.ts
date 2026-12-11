import { ComponentFixture, TestBed } from '@angular/core/testing';

import { StatusTagComponent } from './status-tag.component';

describe('StatusTagComponent', () => {
  let component: StatusTagComponent;
  let fixture: ComponentFixture<StatusTagComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({}).compileComponents();

    fixture = TestBed.createComponent(StatusTagComponent);
    component = fixture.componentInstance;
    fixture.componentRef.setInput('status', 'PENDING');
    fixture.detectChanges();
  });

  it('se crea', () => {
    expect(component).toBeTruthy();
  });

  it('traduce el estado del backend', () => {
    expect(component.label()).toBe('Pendiente');

    fixture.componentRef.setInput('status', 'CONFIRMED');
    expect(component.label()).toBe('Confirmada');

    fixture.componentRef.setInput('status', 'CANCELLED');
    expect(component.label()).toBe('Cancelada');
  });
});
