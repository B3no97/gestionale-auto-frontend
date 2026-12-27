import { TestBed } from '@angular/core/testing';
import { NzModalService } from 'ng-zorro-antd/modal';
import { ActionDialogService } from './action-dialog.service';
import { ActionDialogComponent } from './action-dialog.component';

describe('ActionDialogService', () => {
  it('uses the accessible internal modal with Escape cancellation and a locked backdrop', () => {
    const create = jasmine.createSpy('create').and.returnValue({ afterClose: { subscribe: () => undefined } });
    TestBed.configureTestingModule({
      providers: [ActionDialogService, { provide: NzModalService, useValue: { create } }]
    });
    const service = TestBed.inject(ActionDialogService);
    service.open({
      title: 'Riapertura IVA', description: 'Descrizione',
      reasonRequired: true, confirmLabel: 'Riapri', execute: async () => undefined
    });
    expect(create).toHaveBeenCalledTimes(1);
    const config = create.calls.mostRecent().args[0] as any;
    expect(config.nzContent).toBe(ActionDialogComponent);
    expect(config.nzKeyboard).toBeFalse();
    expect(config.nzMaskClosable).toBeFalse();
    expect(config.nzClosable).toBeFalse();
    expect(config.nzFooter).toBeNull();
    expect(config.nzData.reasonRequired).toBeTrue();
  });
});
