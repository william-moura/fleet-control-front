import { Component, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { routes } from '../../app.routes';
import { Route, RouterModule } from '@angular/router';
import { AuthService } from '../../services/auth-service';
import { NewWindow } from '../../directives/new-window';
import { MenuItem } from '../../models/menu-item';
import { MatIconModule } from '@angular/material/icon';
import { MatExpansionModule } from '@angular/material/expansion';

@Component({
  selector: 'app-side-menu',
  standalone: true,
  imports: [RouterModule, CommonModule, NewWindow, MatIconModule, MatExpansionModule],
  templateUrl: './side-menu.component.html',
  styleUrl: './side-menu.component.scss'
})
export class SideMenuComponent {
  private authService = inject(AuthService);
  isCollapsed = false;
  protected readonly routes = routes;
  protected filteredRoutes: Route[] = [];
  isOpen = signal<boolean>(false);
  searchTerm = signal<string>('');
  userName = signal<string | null>(null);
  userRole = signal<string | null>(null);

  // Controla quais submenus estão abertos sem perder o estado quando o computed recalcula
  private expandedGroups = signal<Record<string, boolean>>({});

  // 1. Filtra as rotas reativamente pelas permissões do AuthService
  menuItems = computed<MenuItem[]>(() => {
    const userPermissions = this.authService.permissions();
    const expandedState = this.expandedGroups();

    return this.routes
      .map((route): MenuItem | null => {
        const data = (route.data as { icon: string; name: string; permission: string; display: boolean }) || {};
        const groupKey = data.name || route.path || '';

        // Caso 1: Item com submenus (Cadastros, Movimentação)
        if (route.children && route.children.length > 0) {
          const allowedChildren: MenuItem[] = route.children
            .filter((child) => {
              if (child.data?.['display'] === false) return false;
              const perm = child.data?.['permission'];
              return !perm || userPermissions.includes(perm);
            })
            .map((child) => ({
              path: child.path,
              title: (child.data?.['name'] as string) || '',
              icon: (child.data?.['icon'] as string) || '',
              data: (child.data as { icon: string; name: string; permission: string; display: boolean }) || {},
            }));

          // Se o usuário não tem permissão para nenhum filho, oculta o grupo inteiro
          if (allowedChildren.length === 0) return null;

          return {
            path: route.path,
            title: data.name || '',
            icon: data.icon || '',
            data,
            expanded: !!expandedState[groupKey],
            children: allowedChildren,
          };
        }

        // Caso 2: Item simples (Dashboard, Relatórios, Welcome, etc.)
        if (!data.display) return null;
        if (data.permission && !userPermissions.includes(data.permission)) return null;

        return {
          path: route.path,
          title: data.name || '',
          icon: data.icon || '',
          data,
          children: [],
        };
      })
      .filter((item): item is MenuItem => item !== null);
  });

  // 2. Aplica o filtro de busca por texto em cima dos itens já permitidos
  filteredMenuItems = computed<MenuItem[]>(() => {
    const term = this.searchTerm().toLowerCase().trim();
    if (!term) return this.menuItems();

    return this.menuItems()
      .map((item) => {
        if (!item.data?.name) return null;

        const matchesParent = item.data.name.toLowerCase().includes(term);
        const filteredChildren =
          item.children?.filter((child) => child.data.name.toLowerCase().includes(term)) || [];

        if (matchesParent || filteredChildren.length > 0) {
          return {
            ...item,
            expanded: true,
            children: matchesParent && filteredChildren.length === 0 ? item.children : filteredChildren,
          } as MenuItem;
        }
        return null;
      })
      .filter((item): item is MenuItem => item !== null);
  });

  toggleSidebar() {
    this.isCollapsed = !this.isCollapsed;
  }

  onLogout() {
    if (confirm('Deseja realmente sair do sistema?')) {
      this.authService.logout();
    }
  }

  newWindow(url: string) {
    const largura = Math.round(screen.width * 0.9);
    const altura = Math.round(screen.height * 0.9);
    const configuracoesJanela = `width=${largura},height=${altura},menubar=yes,toolbar=yes,location=yes,status=yes`;
    window.open(url + '?sidebar=false', '_blank', configuracoesJanela);
  }

  toggleSubmenu(item: MenuItem): void {
    const groupKey = item.data?.name || item.path || '';
    if (!groupKey) return;

    this.expandedGroups.update((state) => ({
      ...state,
      [groupKey]: !state[groupKey],
    }));
  }

  filterRoutes(search: string) {
    this.searchTerm.set(search);
  }

  ngOnInit() {
    this.userName.set(localStorage.getItem('userName') as string);
    this.userRole.set(localStorage.getItem('roles')?.replace(/[\[\]()"'`]/g, '') as string);
  }
}