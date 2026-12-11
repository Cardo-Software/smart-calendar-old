import { ComponentFixture, TestBed } from '@angular/core/testing';

import { SkeletonComponent } from './skeleton.component';

describe('SkeletonComponent', () => {
  let component: SkeletonComponent;
  let fixture: ComponentFixture<SkeletonComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({}).compileComponents();

    fixture = TestBed.createComponent(SkeletonComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('se crea', () => {
    expect(component).toBeTruthy();
  });

  it('pinta tantas piezas como se le piden', () => {
    fixture.componentRef.setInput('count', 5);
    fixture.detectChanges();

    expect(
      fixture.nativeElement.querySelectorAll('.skeleton__piece'),
    ).toHaveLength(5);
  });
});
