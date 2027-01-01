import { ComponentFixture, TestBed } from '@angular/core/testing';
import { LOCALE_ID } from '@angular/core';
import { registerLocaleData } from '@angular/common';
import localeIt from '@angular/common/locales/it';
import { provideHttpClient } from '@angular/common/http';
import { provideAnimations } from '@angular/platform-browser/animations';
import { provideNzIcons } from 'ng-zorro-antd/icon';
import { it_IT, provideNzI18n } from 'ng-zorro-antd/i18n';
import { icons } from '../../../icons-provider';
import { ActivatedRoute, provideRouter } from '@angular/router';
import { NzMessageService } from 'ng-zorro-antd/message';
import { GestioneService } from '../gestione.service';
import { MarketingComponent } from './marketing';

registerLocaleData(localeIt);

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
        provideHttpClient(),
        provideAnimations(),
        provideNzIcons(icons),
        provideNzI18n(it_IT),
        { provide: LOCALE_ID, useValue: 'it-IT' },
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
