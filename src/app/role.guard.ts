import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthService } from './services/auth.service';
import { UserModel } from './models/user.model';

export function requireRole(role: UserModel['role']): CanActivateFn {
  return async () => {
    const service = inject(AuthService);
    const login = inject(Router).parseUrl('/role-select');
    try {
      const user = await service.verifiedUser();
      if (!user) return login;
      const profile = await service.getUserProfile(user.uid);
      return profile?.role === role || login;
    } catch {
      return login;
    }
  };
}

export const browse: CanActivateFn = async () => {
  const service = inject(AuthService);
  const router = inject(Router);
  const user = await service.verifiedUser();
  if (!user) return true;
  const profile = await service.getUserProfile(user.uid).catch(()=>null);
  if (profile?.role === 'shop') return router.parseUrl('/shop/dashboard');
  return profile?.role === 'customer' || router.parseUrl('/role-select');
};
