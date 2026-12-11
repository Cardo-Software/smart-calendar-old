import { ComponentFixture, TestBed } from '@angular/core/testing';

import type { PortfolioItem } from '../../../api/resources.types';
import { PortfolioEditorComponent } from './portfolio-editor.component';

describe('PortfolioEditorComponent', () => {
  let component: PortfolioEditorComponent;
  let fixture: ComponentFixture<PortfolioEditorComponent>;

  const item: PortfolioItem = {
    id: 'p1',
    beforePhoto: 'data:image/jpeg;base64,antes',
    afterPhoto: 'data:image/jpeg;base64,despues',
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({}).compileComponents();

    fixture = TestBed.createComponent(PortfolioEditorComponent);
    component = fixture.componentInstance;
    fixture.componentRef.setInput('items', [item]);
    fixture.detectChanges();
  });

  it('parte del portafolio guardado', () => {
    expect(component.rows()).toEqual([
      { beforePhoto: item.beforePhoto, afterPhoto: item.afterPhoto },
    ]);
  });

  it('deja fuera las parejas a las que les falta una foto', () => {
    const emitted: { beforePhoto: string; afterPhoto: string }[][] = [];
    component.save.subscribe((value) => emitted.push(value));

    component.addRow();
    component.submit();

    expect(emitted).toEqual([
      [{ beforePhoto: item.beforePhoto, afterPhoto: item.afterPhoto }],
    ]);
  });

  it('quita la pareja que se elimina', () => {
    component.removeRow(0);

    expect(component.rows()).toEqual([]);
  });
});
