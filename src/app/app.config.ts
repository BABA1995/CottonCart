import { ApplicationConfig } from '@angular/core';
import { RouteReuseStrategy, provideRouter, withPreloading, PreloadAllModules } from '@angular/router';
import { routes } from './app.routes';
import { IonicRouteStrategy, provideIonicAngular } from '@ionic/angular/standalone';
import { provideHttpClient } from '@angular/common/http';

// Firebase
import { initializeApp, provideFirebaseApp } from '@angular/fire/app';
import { provideAuth, getAuth, connectAuthEmulator } from '@angular/fire/auth';
import { provideFirestore, getFirestore, connectFirestoreEmulator } from '@angular/fire/firestore';
import { provideStorage, getStorage, connectStorageEmulator } from '@angular/fire/storage';
import { environment } from '../environments/environment';

export const appConfig: ApplicationConfig = {
  providers: [
    // ✅ KEY FIX: IonicRouteStrategy tells ion-router-outlet how to switch pages
    { provide: RouteReuseStrategy, useClass: IonicRouteStrategy },

    provideRouter(routes, withPreloading(PreloadAllModules)),
    provideIonicAngular({ mode: 'md' }),
    provideHttpClient(),

    // Firebase
    provideFirebaseApp(() => initializeApp(environment.firebase)),
    provideAuth(() => {
      const auth = getAuth();
      if (!environment.production) connectAuthEmulator(auth, 'http://127.0.0.1:9099');
      return auth;
    }),
    provideFirestore(() => {
      const db = getFirestore();
      if (!environment.production) connectFirestoreEmulator(db, '127.0.0.1', 8080);
      return db;
    }),
    provideStorage(() => {
      const storage = getStorage();
      // No local Storage service in V0.1. Keep legacy calls off the network.
      if (!environment.production) connectStorageEmulator(storage, '127.0.0.1', 9199);
      return storage;
    }),
  ]
};
