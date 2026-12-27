import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NZ_MODAL_DATA, NzModalRef } from 'ng-zorro-antd/modal';
import { ActionDialogComponent } from './action-dialog.component';
import { ActionDialogOptions } from './action-dialog.types';

describe('ActionDialogComponent', () => {
  let fixture: ComponentFixture<ActionDialogComponent>;
  let execute: jasmine.Spy;
  let close: jasmine.Spy;
  const options: ActionDialogOptions = {
    title: 'Riapri registrazione IVA',
    description: 'La registrazione torna in revisione.',
    summary: [{ label: 'Periodo', value: '12/2026' }],
    reasonRequired: true,
    confirmLabel: 'Riapri registrazione',
    execute: async value => { await execute(value); }
  };

  beforeEach(async () => {
    execute = jasmine.createSpy('execute').and.resolveTo();
    close = jasmine.createSpy('close');
    await TestBed.configureTestingModule({
      imports: [ActionDialogComponent],
      providers: [
        { provide: NZ_MODAL_DATA, useValue: options },
        { provide: NzModalRef, useValue: { close } }
      ]
    }).compileComponents();
    fixture = TestBed.createComponent(ActionDialogComponent);
    fixture.detectChanges();
  });

  it('espone dialog ARIA e riepilogo', () => {
    const dialog = fixture.nativeElement.querySelector('[role="dialog"]');
    expect(dialog.getAttribute('aria-modal')).toBe('true');
    expect(dialog.getAttribute('aria-labelledby')).toBeTruthy();
    expect(fixture.nativeElement.textContent).toContain('12/2026');
  });

  it('blocca motivo vuoto senza invocare API', async () => {
    await fixture.componentInstance.confirm();
    expect(execute).not.toHaveBeenCalled();
    expect(fixture.componentInstance.validationError).toContain('motivo');
  });


  it('annulla con Escape senza invocare il callback API', () => {
    const dialog = fixture.nativeElement.querySelector('[role="dialog"]') as HTMLElement;
    dialog.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    expect(execute).not.toHaveBeenCalled();
    expect(close).toHaveBeenCalledWith(false);
  });

  it('imposta un focus iniziale sicuro sul controllo Annulla', () => {
    const cancel = fixture.nativeElement.querySelector('button.secondary') as HTMLButtonElement;
    expect(cancel.hasAttribute('autofocus')).toBeTrue();
  });

  it('invia una sola volta il motivo valorizzato', async () => {
    fixture.componentInstance.reason = 'Correzione dati';
    await fixture.componentInstance.confirm();
    expect(execute).toHaveBeenCalledTimes(1);
    expect(execute).toHaveBeenCalledWith({ reason: 'Correzione dati', date: '' });
    expect(close).toHaveBeenCalledWith(true);
  });

  it('non invoca API quando si annulla', () => {
    fixture.componentInstance.cancel();
    expect(execute).not.toHaveBeenCalled();
    expect(close).toHaveBeenCalledWith(false);
  });


  it('ignora il doppio invio mentre la richiesta è in corso', async () => {
    let finish!: () => void;
    execute.and.returnValue(new Promise<void>(resolve => finish = resolve));
    fixture.componentInstance.reason = 'Correzione dati';
    const first = fixture.componentInstance.confirm();
    expect(fixture.componentInstance.loading).toBeTrue();
    await fixture.componentInstance.confirm();
    expect(execute).toHaveBeenCalledTimes(1);
    finish();
    await first;
    expect(close).toHaveBeenCalledTimes(1);
  });

  it('mostra errore backend inline e mantiene aperta la modale', async () => {
    execute.and.rejectWith({ error: { message: 'Periodo chiuso' } });
    fixture.componentInstance.reason = 'Correzione dati';
    await fixture.componentInstance.confirm();
    expect(fixture.componentInstance.error).toBe('Periodo chiuso');
    expect(close).not.toHaveBeenCalled();
  });
});
