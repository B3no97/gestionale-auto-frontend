// src/app/layouts/admin-layout.component.ts
import { Component, OnInit, OnDestroy, HostListener, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterOutlet, RouterLink } from '@angular/router';
import { trigger, transition, style, animate } from '@angular/animations';
import { NzLayoutModule } from 'ng-zorro-antd/layout';
import { NzMenuModule } from 'ng-zorro-antd/menu';
import { NzButtonModule } from 'ng-zorro-antd/button';
import { NzIconModule } from 'ng-zorro-antd/icon';
import { NzDropDownModule } from 'ng-zorro-antd/dropdown';
import { NzAvatarModule } from 'ng-zorro-antd/avatar';
import { NzDividerModule } from 'ng-zorro-antd/divider';
import { AuthService } from '../services/auth.service';

@Component({
  selector: 'app-admin-layout',
  standalone: true,
  imports: [
    CommonModule,
    RouterOutlet,
    RouterLink,
    NzLayoutModule,
    NzMenuModule,
    NzButtonModule,
    NzIconModule,
    NzDropDownModule,
    NzAvatarModule,
    NzDividerModule
  ],
  templateUrl: './admin-layout.html',
  styleUrls: ['./admin-layout.scss'],
  animations: [
    trigger('fadeAnimation', [
      transition(':enter', [
        style({ opacity: 0 }),
        animate('300ms ease-in', style({ opacity: 1 }))
      ]),
      transition(':leave', [
        animate('300ms ease-out', style({ opacity: 0 }))
      ])
    ])
  ]
})
export class AdminLayoutComponent implements OnInit, OnDestroy {
  // Inject AuthService
  public authService = inject(AuthService);

  isCollapsed = false;
  isDesktop = false; // TRUE solo per desktop > 1024px
  mobileMenuOpen = false; // Per hamburger menu (tablet + mobile)
  private resizeTimeout: any;

  ngOnInit(): void {
    this.checkScreenSize();
    
    // Imposta lo stato iniziale
    if (this.isDesktop) {
      this.isCollapsed = false; // Desktop: sidebar espansa
      this.mobileMenuOpen = false;
    } else {
      this.mobileMenuOpen = false; // Tablet/Mobile: menu chiuso
    }
  }

  ngOnDestroy(): void {
    if (this.resizeTimeout) {
      clearTimeout(this.resizeTimeout);
    }
  }

  @HostListener('window:resize', ['$event'])
  onResize(event: any): void {
    clearTimeout(this.resizeTimeout);
    this.resizeTimeout = setTimeout(() => {
      const previousDesktopState = this.isDesktop;
      
      this.checkScreenSize();
      
      // Se passiamo da non-desktop a desktop
      if (!previousDesktopState && this.isDesktop) {
        this.mobileMenuOpen = false;
        this.isCollapsed = false;
      }
      
      // Se passiamo da desktop a non-desktop
      if (previousDesktopState && !this.isDesktop) {
        this.mobileMenuOpen = false;
      }
    }, 200);
  }

  /**
   * Controlla la dimensione dello schermo
   * Desktop: > 1024px (sidebar fissa)
   * Tablet/Mobile: <= 1024px (hamburger menu)
   */
  checkScreenSize(): void {
    const width = window.innerWidth;
    this.isDesktop = width > 1366;
  }

  /**
   * Toggle per la sidebar desktop
   */
  toggleCollapse(): void {
    if (this.isDesktop) {
      this.isCollapsed = !this.isCollapsed;
    }
  }

  /**
   * Toggle per il menu hamburger (tablet/mobile)
   */
  toggleMobileMenu(): void {
    if (!this.isDesktop) {
      this.mobileMenuOpen = !this.mobileMenuOpen;
    }
  }

  /**
   * Chiude il menu hamburger
   */
  closeMobileMenu(): void {
    if (!this.isDesktop) {
      this.mobileMenuOpen = false;
    }
  }

  /**
   * Effettua il logout
   */
  logout(): void {
    this.authService.logout();
  }

  /**
   * Ottiene le iniziali dell'utente per l'avatar
   */
  getUserInitials(): string {
    const user = this.authService.currentUser();
    if (!user) return '?';
    return user.username.charAt(0).toUpperCase();
  }

  /**
   * Ottiene il nome utente corrente
   */
  getUsername(): string {
    const user = this.authService.currentUser();
    return user?.username || 'Utente';
  }

  /**
   * Ottiene l'email dell'utente corrente
   */
  getUserEmail(): string {
    const user = this.authService.currentUser();
    return user?.email || '';
  }

  /**
   * Ottiene il ruolo dell'utente
   */
  getUserRole(): string {
    const user = this.authService.currentUser();
    if (!user) return 'Ospite';
    
    switch (user.role) {
      case 'admin':
        return 'Amministratore';
      case 'user':
        return 'Utente';
      default:
        return 'Utente'; // Default se role è undefined
    }
  }
}