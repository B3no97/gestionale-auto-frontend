// src/app/guards/auth.guard.ts
import { inject } from '@angular/core';
import { Router } from '@angular/router';

export const authGuard = () => {
  const router = inject(Router);
  
  // Per ora controlla se c'è un token in localStorage
  const token = localStorage.getItem('auth_token');
  
  if (token) {
    return true;
  }
  
  // Reindirizza al login (da creare)
  return router.createUrlTree(['/login']);
};