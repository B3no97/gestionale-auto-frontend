import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, provideRouter } from '@angular/router';
import { NzMessageService } from 'ng-zorro-antd/message';
import { GestioneService } from '../gestione.service';
import { MarketingComponent } from './marketing';

describe('MarketingComponent', () => {
  let component: MarketingComponent;
  let fixture: ComponentFixture<MarketingComponent>;

  beforeEach(async () => {
    const gestioneService = {
      loadAuto: async () => [],
      loadVetrineGestionale: async () => [],
      loadMovimenti: async () => [],
      getEconomia: () => undefined
    };
    const messageService = {
      error: () => undefined,
      success: () => undefined,
      warning: () => undefined
    };

    await TestBed.configureTestingModule({
      imports: [MarketingComponent],
      providers: [
        provideRouter([]),
        { provide: ActivatedRoute, useValue: { snapshot: { queryParamMap: { get: () => null } } } },
        { provide: GestioneService, useValue: gestioneService },
        { provide: NzMessageService, useValue: messageService }
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(MarketingComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
    await fixture.whenStable();
  });

  it('creates the component with isolated service dependencies', () => {
    expect(component).toBeTruthy();
    expect(component.datiCaricati).toBeTrue();
    expect(component.autoList).toEqual([]);
  });
});
