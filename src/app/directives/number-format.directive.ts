import { Directive, ElementRef, HostListener, Input, OnInit } from '@angular/core';
import { NgControl } from '@angular/forms';

@Directive({
  selector: '[appNumberFormat]',
  standalone: true
})
export class NumberFormatDirective implements OnInit {
  @Input() appNumberFormat: 'decimal' | 'integer' | 'currency' = 'integer';
  @Input() locale: string = 'it-IT';
  @Input() maxDecimals: number = 2;

  private previousValue: string = '';

  constructor(
    private el: ElementRef,
    private control: NgControl
  ) {}

  ngOnInit() {
    if (this.control.value) {
      this.formatValue(this.control.value.toString());
    }
  }

  @HostListener('input', ['$event'])
  onInput(event: any): void {
    let value = event.target.value;

    // Permetti solo cifre, virgola e punto
    value = value.replace(/[^\d.,]/g, '');

    // Converti virgola → punto
    value = value.replace(',', '.');

    const parts = value.split('.');
    if (parts.length > 2) {
      value = parts[0] + '.' + parts.slice(1).join('');
    }

    // Rimuovi decimali per integer
    if (this.appNumberFormat === 'integer') {
      value = value.replace(/\./g, '');
    } else if (parts.length > 1) {
      value = parts[0] + '.' + parts[1].substring(0, this.maxDecimals);
    }

    this.formatValue(value);
  }

  @HostListener('blur')
  onBlur(): void {
    if (this.control.value) {
      this.formatValue(this.control.value.toString());
    }
  }

  @HostListener('focus')
  onFocus(): void {
    const value = this.control.value;
    if (value) {
      const unformatted = value.toString().replace(/[^\d.]/g, '');
      this.el.nativeElement.value = unformatted;
      this.control.control?.setValue(parseFloat(unformatted) || 0, { emitEvent: false });
    }
  }

  private formatValue(value: string): void {
    if (!value) {
      this.el.nativeElement.value = '';
      this.control.control?.setValue(null, { emitEvent: false });
      return;
    }

    const numericValue = parseFloat(value);
    if (isNaN(numericValue)) {
      this.el.nativeElement.value = this.previousValue;
      return;
    }

    let formatted: string;

    switch (this.appNumberFormat) {
      case 'currency':
        formatted = new Intl.NumberFormat(this.locale, {
          style: 'currency',
          currency: 'EUR',
          minimumFractionDigits: 2,
          maximumFractionDigits: 2
        }).format(numericValue);
        break;

      case 'decimal':
        formatted = new Intl.NumberFormat(this.locale, {
          minimumFractionDigits: 0,
          maximumFractionDigits: this.maxDecimals
        }).format(numericValue);
        break;

      case 'integer':
      default:
        formatted = new Intl.NumberFormat(this.locale, {
          minimumFractionDigits: 0,
          maximumFractionDigits: 0
        }).format(numericValue);
        break;
    }

    this.previousValue = formatted;
    this.el.nativeElement.value = formatted;

    // Salva valore numerico nel form
    this.control.control?.setValue(numericValue, { emitEvent: false });
  }
}
