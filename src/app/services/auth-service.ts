import { Injectable, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { tap, catchError, throwError, Observable } from 'rxjs';
import { Router } from '@angular/router';
import { AuthResponse, LoginCredentials } from '../models/auth.model';
import { environment } from '../../environments/environment';
import { Role } from '../models/role';
import { Permission } from '../models/permission';
import { User } from '../models/user';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private http = inject(HttpClient);
  private router = inject(Router);
  private readonly API_URL = environment.apiUrl + '/auth';

  private isAuthenticatedSignal = signal<boolean>(!!localStorage.getItem('token'));
  
  // Única fonte da verdade para permissões e roles
  permissions = signal<string[]>(this.getFromStorage('permissions'));
  userRoles = signal<string[]>(this.getFromStorage('roles'));
  user = signal<User | null>(null);
  currentUser = signal<AuthResponse['user'] | null>(null);

  constructor() {
    // Sincroniza caso o usuário altere algo em outra aba do navegador
    window.addEventListener('storage', (event) => {
      if (event.key === 'permissions') {
        this.permissions.set(this.getFromStorage('permissions'));
      }
      if (event.key === 'roles') {
        this.userRoles.set(this.getFromStorage('roles'));
      }
    });
  }

  private getFromStorage(key: string): string[] {
    try {
      const data = localStorage.getItem(key);
      return data ? JSON.parse(data) : [];
    } catch {
      return [];
    }
  }

  // Extrai o nome independente se vier objeto { name: '...' } ou string '...'
  private normalizeNames(items: Array<Permission | Role | string> = []): string[] {
    return items.map(item => typeof item === 'string' ? item : item.name);
  }

  setSession(authRes: any) {
    localStorage.setItem('token', authRes.token);
    
    if (authRes.permissions) {
      const permNames = this.normalizeNames(authRes.permissions);
      localStorage.setItem('permissions', JSON.stringify(permNames));
      this.permissions.set(permNames); // Atualiza o Signal imediatamente
    }

    if (authRes.role) {
      const roleNames = this.normalizeNames(authRes.role);
      localStorage.setItem('roles', JSON.stringify(roleNames));
      this.userRoles.set(roleNames);
    }

    if (authRes.user) {
      this.user.set(authRes.user);
      this.currentUser.set(authRes.user);
      localStorage.setItem('userName', authRes.user.name);
    }
  }

  // Chame este método após salvar alterações na tela de Gerenciar Cargos (Roles)
  refreshUserPermissions(): Observable<any> {
    return this.http.get<any>(`${environment.apiUrl}/me`).pipe( // Ajuste para sua rota que retorna o user/permissions
      tap((res) => {
        if (res.permissions) {
          const permNames = this.normalizeNames(res.permissions);
          localStorage.setItem('permissions', JSON.stringify(permNames));
          this.permissions.set(permNames);
        }
      })
    );
  }

  isAuthenticated() {
    return this.isAuthenticatedSignal();
  }

  login(credentials: LoginCredentials): Observable<AuthResponse> {
    return this.http.post<AuthResponse>(`${environment.apiUrl}/login`, credentials).pipe(
      tap((res) => {
        this.isAuthenticatedSignal.set(true);
        this.setSession(res);
        this.router.navigate(['kilometers']);
      }),
      catchError((error) => {
        console.error('Erro na requisição de login', error);
        return throwError(() => new Error('Falha na comunicação com o servidor.'));
      })
    );
  }

  logout(): void {
    localStorage.clear();
    this.currentUser.set(null);
    this.user.set(null);
    this.isAuthenticatedSignal.set(false);
    this.permissions.set([]);
    this.userRoles.set([]);

    this.http.post(`${environment.apiUrl}/logout`, {}).subscribe({
      error: (error) => console.error('Erro ao realizar logout', error)
    });

    this.router.navigate(['/login']);
  }

  getRoles(): Observable<Role[]> {
    return this.http.get<Role[]>(`${this.API_URL}/roles`);
  }

  hasPermission(permission: string): boolean {
    return this.permissions().includes(permission);
  }

  hasRole(role: Role): boolean {
    return this.userRoles().includes(role.name);
  }

  esqueciSenha(email: string): Observable<any> {
    return this.http.post<any>(`${this.API_URL}/esqueci-senha`, { email });
  }
}