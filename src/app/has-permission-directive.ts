import { Directive, effect, input, TemplateRef, ViewContainerRef } from '@angular/core';
import { AuthService } from './services/auth-service';

@Directive({
  selector: '[appHasPermission]', // <-- Deve ser igual ao usado no HTML: *appHasPermission
  standalone: true
})
export class HasPermissionDirective {
  appHasPermission = input.required<string>();
  private hasView = false;

  constructor(
    private templateRef: TemplateRef<any>,
    private viewContainer: ViewContainerRef,
    private authService: AuthService
  ) {
    effect(() => {
      const requiredPermission = this.appHasPermission();
      const currentPermissions = this.authService.permissions();
      const hasPermission = currentPermissions.includes(requiredPermission);

      if (hasPermission && !this.hasView) {
        this.viewContainer.createEmbeddedView(this.templateRef);
        this.hasView = true;
      } else if (!hasPermission && this.hasView) {
        this.viewContainer.clear();
        this.hasView = false;
      }
    });
  }
}