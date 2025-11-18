import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';

@Injectable({ providedIn: 'root' })
export class AutoService {
  private baseUrl = 'http://localhost:8080/api/auto';

  constructor(private http: HttpClient) {}

  getAll(): Observable<any[]> {
    return this.http.get<any[]>(this.baseUrl);
  }

  getById(id: number): Observable<any> {
    return this.http.get<any>(`${this.baseUrl}/${id}`);
  }

  getMovimenti(id: number): Observable<any[]> {
    return this.http.get<any[]>(`${this.baseUrl}/${id}/movimenti`);
  }

  addMovimento(id: number, mov: any): Observable<any> {
    return this.http.post<any>(`${this.baseUrl}/${id}/movimenti`, mov);
  }
}
