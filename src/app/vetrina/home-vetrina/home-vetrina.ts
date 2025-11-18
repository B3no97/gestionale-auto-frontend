import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { GestioneService, Auto } from '../../features/gestionale/gestione.service';

// NG-ZORRO
import { NzCardModule } from 'ng-zorro-antd/card';
import { NzGridModule } from 'ng-zorro-antd/grid';
import { NzButtonModule } from 'ng-zorro-antd/button';
import { NzIconModule } from 'ng-zorro-antd/icon';
import { NzTagModule } from 'ng-zorro-antd/tag';
import { NzInputModule } from 'ng-zorro-antd/input';
import { NzSelectModule } from 'ng-zorro-antd/select';
import { NzSpinModule } from 'ng-zorro-antd/spin';
import { NzEmptyModule } from 'ng-zorro-antd/empty';
import { NzCarouselModule } from 'ng-zorro-antd/carousel';
import { NzStatisticModule } from 'ng-zorro-antd/statistic';
import { NzDividerModule } from 'ng-zorro-antd/divider';
import { LucideAngularModule, Calendar, Gauge, Fuel, Cog, Phone, Mail, MessageCircle, MapPin, Clock } from 'lucide-angular';
import { NzPaginationModule } from 'ng-zorro-antd/pagination';

interface AutoConImmagine extends Auto {
  immaginePrincipale?: string;
  prezzoVetrina?: number;
  descrizione?: string;
}

@Component({
  selector: 'app-home-vetrina',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    NzCardModule,
    NzGridModule,
    NzButtonModule,
    NzIconModule,
    NzTagModule,
    NzInputModule,
    NzSelectModule,
    NzSpinModule,
    NzEmptyModule,
    NzCarouselModule,
    NzStatisticModule,
    NzDividerModule,
    LucideAngularModule,
    NzPaginationModule
  ],
  templateUrl: './home-vetrina.html',
  styleUrls: ['./home-vetrina.scss']
})
export class HomeVetrinaComponent implements OnInit {
  private gestione = inject(GestioneService);
  private router = inject(Router);

  autoDisponibili: AutoConImmagine[] = [];
  autoFiltrate: AutoConImmagine[] = [];
  loading = true;

  readonly Calendar = Calendar;
  readonly Gauge = Gauge;
  readonly Fuel = Fuel;
  readonly Cog = Cog;
  readonly Phone = Phone;
  readonly Mail = Mail;
  readonly MessageCircle = MessageCircle;
  readonly MapPin = MapPin;
  readonly Clock = Clock;

  // Filtri
  searchText = '';
  selectedMarca: string | null = null;
  marche: string[] = [];

  // Statistiche
  totalAuto = 0;

  // Placeholder image
  private readonly PLACEHOLDER_IMAGE = 'https://via.placeholder.com/800x600/f0f0f0/666666?text=Nessuna+Immagine';

  ngOnInit() {
    this.caricaAuto();
  }

  async caricaAuto() {
    this.loading = true;
    try {
      // ✅ Carica tutte le auto
      await this.gestione.loadAuto();
      
      // ✅ Carica le auto pubblicate in vetrina
      const autoInVetrina = await this.gestione.loadAutoInVetrina();
      
      console.log('📋 Auto in vetrina:', autoInVetrina);
      
      // ✅ Filtra solo auto disponibili E pubblicate
      const autoDisponibili = this.gestione.autoList()
        .filter(auto => auto.stato === 'Disponibile');
      
      // ✅ Combina dati auto + dati vetrina
      this.autoDisponibili = autoDisponibili.map(auto => {
        // 🔹 FIX: Usa "autoId" invece di "auto_id"
        const vetrina = autoInVetrina.find(v => v.autoId === auto.id);
        
        if (vetrina) {
          console.log(`✅ Trovata vetrina per auto ${auto.id}:`, {
            immaginePrincipale: vetrina.immaginePrincipale,
            prezzoVendita: vetrina.prezzoVendita
          });
        }
        
        return {
          ...auto,
          immaginePrincipale: vetrina?.immaginePrincipale,
          prezzoVetrina: vetrina?.prezzoVendita,
          descrizione: vetrina?.descrizione
        };
      }).filter(auto => auto.immaginePrincipale); // ✅ Mostra solo auto con immagini
      
      this.autoFiltrate = [...this.autoDisponibili];
      this.totalAuto = this.autoDisponibili.length;
      
      // Estrai marche uniche
      this.marche = [...new Set(this.autoDisponibili.map(a => a.marca))].sort();
      
      console.log('✅ Auto caricate con immagini:', this.autoDisponibili.length);
    } catch (error) {
      console.error('❌ Errore caricamento auto:', error);
    } finally {
      this.loading = false;
    }
  }

  applicaFiltri() {
    this.autoFiltrate = this.autoDisponibili.filter(auto => {
      const matchSearch = !this.searchText || 
        auto.marca.toLowerCase().includes(this.searchText.toLowerCase()) ||
        auto.modello.toLowerCase().includes(this.searchText.toLowerCase());
      
      const matchMarca = !this.selectedMarca || auto.marca === this.selectedMarca;
      
      return matchSearch && matchMarca;
    });
  }

  resetFiltri() {
    this.searchText = '';
    this.selectedMarca = null;
    this.autoFiltrate = [...this.autoDisponibili];
  }

  vediDettaglio(auto: Auto) {
    this.router.navigate(['/vetrina/auto', auto.id]);
  }

  getCostoAcquisto(autoId: number): number {
    return this.gestione.getCostoAcquistoByAuto(autoId);
  }

  getPrezzoVendita(auto: AutoConImmagine): number {
    // ✅ Usa il prezzo dalla vetrina se disponibile
    if (auto.prezzoVetrina) {
      return auto.prezzoVetrina;
    }
    
    // Altrimenti calcola con margine
    const costoAcquisto = this.getCostoAcquisto(auto.id);
    const costiAggiuntivi = this.gestione.getCostiAggiuntivi(auto.id);
    const totale = costoAcquisto + costiAggiuntivi;
    return Math.round(totale * 1.2);
  }

  getGiorniFerma(auto: Auto): number {
    const oggi = new Date();
    const dataAcquisto = new Date(auto.dataAcquisto);
    return Math.floor((oggi.getTime() - dataAcquisto.getTime()) / (1000 * 60 * 60 * 24));
  }

  getImageUrl(auto: AutoConImmagine): string {
    // ✅ Usa l'immagine principale dalla vetrina
    return auto.immaginePrincipale || this.PLACEHOLDER_IMAGE;
  }
}