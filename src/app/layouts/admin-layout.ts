import { Component, ElementRef, HostListener, ViewChild, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterLink, RouterOutlet } from '@angular/router';
import { NzIconModule } from 'ng-zorro-antd/icon';
import { NzTooltipModule } from 'ng-zorro-antd/tooltip';
import { filter, map } from 'rxjs';
import { AuthService } from '../services/auth.service';
import { BRAND, NAV, NavItem } from './admin-nav';

const STORAGE_KEY = 'sidebar_collapsed';

@Component({
  selector: 'app-admin-layout',
  standalone: true,
  imports: [RouterOutlet, RouterLink, NzIconModule, NzTooltipModule],
  templateUrl: './admin-layout.html',
  styleUrls: ['./admin-layout.scss'],
})
export class AdminLayoutComponent {
  private router = inject(Router);
  private authService = inject(AuthService);
  private drawerQuery = window.matchMedia('(max-width: 1023px)');

  readonly brand = BRAND;
  readonly nav = computed(() => NAV.map(group => ({
    ...group,
    items: group.items.filter(item => item.path !== '/admin/amministrazione/strumenti-avanzati/reset-documenti'
      || this.authService.canResetDocuments())
  })).filter(group => group.items.length > 0));

  @ViewChild('sidebar') private sidebar?: ElementRef<HTMLElement>;
  @ViewChild('menuButton') private menuButton?: ElementRef<HTMLButtonElement>;

  readonly mobile = signal(this.drawerQuery.matches);
  readonly open = signal(false);
  private preference = signal(this.readPreference());
  /** Senza una scelta dell'utente, la barra è compatta sotto i 1280px. */
  readonly collapsed = computed(
    () => !this.mobile() && (this.preference() ?? window.innerWidth < 1280),
  );

  private url = toSignal(
    this.router.events.pipe(
      filter((e) => e instanceof NavigationEnd),
      map((e) => e.urlAfterRedirects),
    ),
    { initialValue: this.router.url },
  );

  readonly username = computed(() => this.authService.currentUser()?.username || 'Utente');
  readonly role = computed(() =>
    this.authService.currentUser()?.role === 'admin' ? 'Amministratore' : 'Utente',
  );

  constructor() {
    this.drawerQuery.onchange = (e) => {
      this.mobile.set(e.matches);
      this.open.set(false);
    };
  }

  isActive(item: NavItem): boolean {
    const path = this.url().split(/[?#]/)[0];
    return path === item.path || [item.path + '/', ...(item.also ?? [])].some((p) => path.startsWith(p));
  }

  toggleCollapsed(): void {
    const next = !this.collapsed();
    this.preference.set(next);
    try {
      localStorage.setItem(STORAGE_KEY, String(next));
    } catch {
      // Preferenza non persistente: la barra funziona comunque
    }
  }

  apriMenu(): void {
    this.open.set(true);
    queueMicrotask(() => this.sidebar?.nativeElement.querySelector<HTMLElement>('a, button')?.focus());
  }

  gestisciTastieraMenu(event: KeyboardEvent): void {
    if (!this.mobile() || !this.open() || event.key !== 'Tab') return;
    const elements = Array.from(this.sidebar?.nativeElement.querySelectorAll<HTMLElement>(
      'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
    ) ?? []).filter(element => element.getClientRects().length > 0);
    if (!elements.length) return;
    const first = elements[0];
    const last = elements[elements.length - 1];
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  }

  @HostListener('document:keydown.escape')
  close(): void {
    const restoreFocus = this.mobile() && this.open();
    this.open.set(false);
    if (restoreFocus) queueMicrotask(() => this.menuButton?.nativeElement.focus());
  }

  logout(): void {
    this.authService.logout();
  }

  private readPreference(): boolean | null {
    try {
      const value = localStorage.getItem(STORAGE_KEY);
      return value === null ? null : value === 'true';
    } catch {
      return null;
    }
  }
}
