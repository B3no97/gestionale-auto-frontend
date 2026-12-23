// src/app/layouts/admin-layout.ts - TOP NAVIGATION VERSION

import { Component, OnInit, OnDestroy, HostListener, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterOutlet, RouterLink, Router } from '@angular/router';
import { trigger, transition, style, animate } from '@angular/animations';
import { NzLayoutModule } from 'ng-zorro-antd/layout';
import { NzMenuModule } from 'ng-zorro-antd/menu';
import { NzButtonModule } from 'ng-zorro-antd/button';
import { NzIconModule } from 'ng-zorro-antd/icon';
import { NzDropDownModule } from 'ng-zorro-antd/dropdown';
import { NzAvatarModule } from 'ng-zorro-antd/avatar';
import { NzDividerModule } from 'ng-zorro-antd/divider';
import { NzBadgeModule } from 'ng-zorro-antd/badge';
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
    NzDividerModule,
    NzBadgeModule
  ],
  template: `
    <nz-layout class="app-layout">
      
      <!-- TOP NAVIGATION - DESKTOP ONLY (> 1366px) -->
      <nz-header class="top-header" *ngIf="isDesktop">
        <div class="header-container">
          <!-- Logo & Brand -->
          <div class="brand">
            <span nz-icon nzType="car" nzTheme="outline" class="brand-icon"></span>
            <h1 class="brand-title">M&amp;C Auto</h1>
          </div>

          <!-- Navigation Menu -->
          <ul nz-menu nzTheme="light" nzMode="horizontal" class="nav-menu">
            <li nz-menu-item nzMatchRouter>
              <a routerLink="/admin/dashboard">
                <span nz-icon nzType="dashboard" nzTheme="outline"></span>
                <span>Panoramica</span>
              </a>
            </li>
            <li nz-menu-item nzMatchRouter>
              <a routerLink="/admin/inventario">
                <span nz-icon nzType="car" nzTheme="outline"></span>
                <span>Parco Auto</span>
              </a>
            </li>
            <li nz-menu-item nzMatchRouter>
              <a routerLink="/admin/marketing">
                <span nz-icon nzType="rocket" nzTheme="outline"></span>
                <span>Pubblicazione Vetrina</span>
              </a>
            </li>
            <li nz-menu-item nzMatchRouter>
              <a routerLink="/admin/report">
                <span nz-icon nzType="bar-chart" nzTheme="outline"></span>
                <span>Report</span>
              </a>
            </li>
          </ul>

          <!-- User Actions -->
          <div class="header-actions">
            <div 
              class="user-dropdown"
              nz-dropdown 
              [nzDropdownMenu]="userMenu" 
              nzPlacement="bottomRight"
              nzTrigger="click">
              <div class="user-info">
                <div class="user-details">
                  <span class="username">{{ getUsername() }}</span>
                  <span class="user-role">{{ getUserRole() }}</span>
                </div>
                <nz-avatar 
                  [nzText]="getUserInitials()"
                  nzSize="default"
                  style="background-color: #1890ff;">
                </nz-avatar>
              </div>
            </div>
          </div>
        </div>
      </nz-header>

      <!-- MOBILE HEADER (≤ 1366px) -->
      <nz-header class="mobile-header" *ngIf="!isDesktop">
        <button 
          class="menu-toggle" 
          (click)="toggleMobileMenu()"
          aria-label="Toggle menu">
          <span nz-icon nzType="menu"></span>
        </button>
        <span class="mobile-title">M&amp;C Auto</span>
        <div class="mobile-header-actions">
          <div 
            class="user-avatar-btn"
            nz-dropdown 
            [nzDropdownMenu]="mobileUserMenu" 
            nzPlacement="bottomRight"
            nzTrigger="click">
            <nz-avatar 
              [nzText]="getUserInitials()"
              nzSize="small"
              style="background-color: #1890ff; cursor: pointer;">
            </nz-avatar>
          </div>
        </div>
      </nz-header>

      <!-- MOBILE SIDEBAR (≤ 1366px) -->
      <div class="mobile-sidebar" *ngIf="!isDesktop && mobileMenuOpen" [@fadeAnimation]>
        <div class="sidebar-logo">
          <span nz-icon nzType="car" nzTheme="outline" class="logo-icon"></span>
          <h1>M&amp;C Auto</h1>
        </div>

        <div class="mobile-user-info">
          <nz-avatar 
            [nzText]="getUserInitials()"
            nzSize="large"
            style="background-color: #1890ff;">
          </nz-avatar>
          <div class="info">
            <strong>{{ getUsername() }}</strong>
            <small>{{ getUserEmail() }}</small>
          </div>
        </div>

        <nz-divider style="margin: 0; background: rgba(255, 255, 255, 0.1);"></nz-divider>
        
        <ul nz-menu nzTheme="dark" nzMode="inline">
          <li nz-menu-item nzMatchRouter (click)="closeMobileMenu()">
            <a routerLink="/admin/dashboard">
              <span nz-icon nzType="dashboard" nzTheme="outline"></span>
              <span>Panoramica</span>
            </a>
          </li>
          <li nz-menu-item nzMatchRouter (click)="closeMobileMenu()">
            <a routerLink="/admin/inventario">
              <span nz-icon nzType="car" nzTheme="outline"></span>
              <span>Inventario</span>
            </a>
          </li>
          <li nz-menu-item nzMatchRouter (click)="closeMobileMenu()">
            <a routerLink="/admin/marketing">
              <span nz-icon nzType="rocket" nzTheme="outline"></span>
              <span>Marketing</span>
            </a>
          </li>
          <li nz-menu-item nzMatchRouter (click)="closeMobileMenu()">
            <a routerLink="/admin/report">
              <span nz-icon nzType="bar-chart" nzTheme="outline"></span>
              <span>Report</span>
            </a>
          </li>

          <nz-divider style="margin: 8px 0; background: rgba(255, 255, 255, 0.1);"></nz-divider>

          <li nz-menu-item (click)="logout()" class="logout-menu-item">
            <span nz-icon nzType="logout"></span>
            <span>Esci</span>
          </li>
        </ul>
      </div>

      <!-- MAIN CONTENT -->
      <nz-layout>
        <nz-content>
          <div class="inner-content">
            <router-outlet></router-outlet>
          </div>
        </nz-content>
      </nz-layout>

      <!-- OVERLAY -->
      <div 
        class="sidebar-overlay" 
        *ngIf="!isDesktop && mobileMenuOpen"
        (click)="closeMobileMenu()"
        [@fadeAnimation]>
      </div>
    </nz-layout>

    <!-- USER DROPDOWN MENU (Desktop) -->
    <nz-dropdown-menu #userMenu="nzDropdownMenu">
      <ul nz-menu class="user-dropdown-menu">
        <li nz-menu-item disabled class="user-info-item">
          <div class="dropdown-user-info">
            <strong>{{ getUsername() }}</strong>
            <small>{{ getUserEmail() }}</small>
          </div>
        </li>
        <li nz-menu-divider></li>
        <li nz-menu-item (click)="logout()" class="logout-item">
          <span nz-icon nzType="logout"></span>
          <span>Esci</span>
        </li>
      </ul>
    </nz-dropdown-menu>

    <!-- USER DROPDOWN (Mobile) -->
    <nz-dropdown-menu #mobileUserMenu="nzDropdownMenu">
      <ul nz-menu class="user-dropdown-menu">
        <li nz-menu-item disabled class="user-info-item">
          <div class="dropdown-user-info">
            <strong>{{ getUsername() }}</strong>
            <small>{{ getUserEmail() }}</small>
          </div>
        </li>
        <li nz-menu-divider></li>
        <li nz-menu-item (click)="logout()" class="logout-item">
          <span nz-icon nzType="logout"></span>
          <span>Esci</span>
        </li>
      </ul>
    </nz-dropdown-menu>
  `,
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
  public authService = inject(AuthService);
  private router = inject(Router);

  isDesktop = false;
  mobileMenuOpen = false;
  private resizeTimeout: any;

  ngOnInit(): void {
    this.checkScreenSize();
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
      
      if (!previousDesktopState && this.isDesktop) {
        this.mobileMenuOpen = false;
      }
      
      if (previousDesktopState && !this.isDesktop) {
        this.mobileMenuOpen = false;
      }
    }, 200);
  }

  checkScreenSize(): void {
    this.isDesktop = window.innerWidth > 1366;
  }

  toggleMobileMenu(): void {
    if (!this.isDesktop) {
      this.mobileMenuOpen = !this.mobileMenuOpen;
    }
  }

  closeMobileMenu(): void {
    if (!this.isDesktop) {
      this.mobileMenuOpen = false;
    }
  }

  logout(): void {
    this.authService.logout();
  }

  getUserInitials(): string {
    const user = this.authService.currentUser();
    if (!user) return '?';
    return user.username.charAt(0).toUpperCase();
  }

  getUsername(): string {
    const user = this.authService.currentUser();
    return user?.username || 'Utente';
  }

  getUserEmail(): string {
    const user = this.authService.currentUser();
    return user?.email || '';
  }

  getUserRole(): string {
    const user = this.authService.currentUser();
    if (!user) return 'Ospite';
    
    switch (user.role) {
      case 'admin':
        return 'Amministratore';
      case 'user':
        return 'Utente';
      default:
        return 'Utente';
    }
  }
}