import { Injectable } from '@angular/core';
import { NzModalService } from 'ng-zorro-antd/modal';
import { ActionDialogComponent } from './action-dialog.component';
import { ActionDialogOptions } from './action-dialog.types';

@Injectable({ providedIn: 'root' })
export class ActionDialogService {
  constructor(private readonly modal: NzModalService) {}

  open(options: ActionDialogOptions): void {
    this.modal.create({
      nzTitle: null,
      nzContent: ActionDialogComponent,
      nzData: options,
      nzFooter: null,
      nzWidth: 540,
      nzClosable: false,
      nzMaskClosable: false,
      nzKeyboard: false,
      nzCentered: true,
      nzBodyStyle: { padding: '20px' }
    });
  }
}
