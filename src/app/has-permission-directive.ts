import { Directive, effect, input, TemplateRef, ViewContainerRef } from '@angular/core';
import { AuthService } from './services/auth-service';

@Directive({
  selector: '[appHasPermission]', // <-- Mesmo nome usado no HTML com *
  standalone: true
})
export class HasPermissionDirective {
  // Usando input() como Signal (padrão moderno do Angular 20)
  appHasPermission = input.required<string>();

  constructor(
    private templateRef: TemplateRef<any>,
    private viewContainer: ViewContainerRef,
    private authService: AuthService
  ) {
    // O effect reage automaticamente sempre que a permissão ou o usuário mudar
    effect(() => {
      const requiredPermission = this.appHasPermission();
      const currentPermissions = this.authService.permissions();
      
      this.updateView(requiredPermission, currentPermissions);
    });
  }

  private updateView(requiredPermission: string, currentPermissions: string[]) {
    this.viewContainer.clear();
    if (currentPermissions.includes(requiredPermission)) {
      this.viewContainer.createEmbeddedView(this.templateRef);
    }
  }
}