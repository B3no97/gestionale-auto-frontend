import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormsModule, FormBuilder, FormGroup, Validators } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { NzFormModule } from 'ng-zorro-antd/form';
import { NzInputModule } from 'ng-zorro-antd/input';
import { NzSelectModule } from 'ng-zorro-antd/select';
import { NzDatePickerModule } from 'ng-zorro-antd/date-picker';
import { NzButtonModule } from 'ng-zorro-antd/button';
import { NzMessageService } from 'ng-zorro-antd/message';
import { NzModalModule } from 'ng-zorro-antd/modal';
import { AutoService } from './auto.service';
import { NzTagModule } from 'ng-zorro-antd/tag';

// NG-ZORRO
import { NzInputNumberModule } from 'ng-zorro-antd/input-number';
import { NzTableModule } from 'ng-zorro-antd/table';
import { NzGridModule } from 'ng-zorro-antd/grid';
import { NzAlertModule } from 'ng-zorro-antd/alert';
import { NzCardModule } from 'ng-zorro-antd/card';
import { NzStatisticModule } from 'ng-zorro-antd/statistic';


@Component({
  selector: 'app-movimenti',
  standalone: true,
  templateUrl: './movimenti.html',
  styleUrls: ['./movimenti.scss'],
  imports: [
    CommonModule,
    FormsModule,
    ReactiveFormsModule,
    NzFormModule,
    NzInputModule,
    NzInputNumberModule,
    NzTableModule,
    NzButtonModule,
    NzGridModule,
    NzSelectModule,
    NzModalModule,
    NzAlertModule,  // ✅ aggiunto qui
    NzTagModule,     // ✅ necessario per <nz-tag>
    NzDatePickerModule,
    NzCardModule,
    NzStatisticModule
  ]
})
export class MovimentiComponent implements OnInit {


  movimenti: any[] = [];
  auto: any;
  loading = false;
  isModalVisible = false;
  movimentoForm!: FormGroup;

  constructor(
    private route: ActivatedRoute,
    private autoService: AutoService,
    private fb: FormBuilder,
    private msg: NzMessageService
  ) {}

  ngOnInit(): void {
    const id = Number(this.route.snapshot.paramMap.get('id'));
    this.initForm();
    this.loadData(id);

    // 👉 Apri il modal solo se arrivi da "nuova auto"
    const nuovo = this.route.snapshot.queryParamMap.get('nuovo');

    if (nuovo === 'true') {
      queueMicrotask(() => this.showAddModal());
    }
  }


  initForm(): void {
    this.movimentoForm = this.fb.group({
      tipo: ['costo', [Validators.required]],
      descrizione: ['', [Validators.required]],
      data: [null, [Validators.required]],
      importo: [0, [Validators.required, Validators.min(0.01)]]
    });
  }

  loadData(id: number): void {
    this.loading = true;

    this.autoService.getById(id).subscribe({
      next: (a: any) => { this.auto = a; },
      error: () => this.msg.error('Errore caricamento auto')
    });

    this.autoService.getMovimenti(id).subscribe({
      next: (m: any[]) => {
        this.movimenti = m;
        this.loading = false;
      },
      error: () => {
        this.loading = false;
        this.msg.error('Errore caricamento movimenti');
      }
    });
  }

  get margine(): number {
    const costi = this.movimenti.filter(m => m.tipo === 'costo').reduce((s, m) => s + (m.importo || 0), 0);
    const ricavi = this.movimenti.filter(m => m.tipo === 'ricavo').reduce((s, m) => s + (m.importo || 0), 0);
    return ricavi - costi;
  }

  showAddModal(): void {
    this.isModalVisible = true;
    this.movimentoForm.reset({
      tipo: 'costo',
      descrizione: '',
      data: null,
      importo: 0
    });
  }

  handleOk(): void {
    for (const i of Object.keys(this.movimentoForm.controls)) {
      const control = this.movimentoForm.controls[i];
      control.markAsDirty();
      control.updateValueAndValidity();
    }

    if (this.movimentoForm.invalid) return;

    const payload = {
      tipo: this.movimentoForm.value.tipo,
      descrizione: this.movimentoForm.value.descrizione,
      data: this.movimentoForm.value.data?.format
        ? this.movimentoForm.value.data.format('YYYY-MM-DD')
        : this.movimentoForm.value.data,
      importo: this.movimentoForm.value.importo
    };

    this.autoService.addMovimento(this.auto.id, payload).subscribe({
      next: () => {
        this.msg.success('Movimento aggiunto');
        this.isModalVisible = false;
        this.loadData(this.auto.id);
      },
      error: () => this.msg.error('Errore aggiunta movimento')
    });
  }

  handleCancel(): void {
    this.isModalVisible = false;
  }
}
