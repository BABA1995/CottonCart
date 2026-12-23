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
    provideIonicAngular({ mode: 'md', animated: !window.matchMedia('(prefers-reduced-motion: reduce)').matches }),
    provideHttpClient(),

    // Firebase
    provideFirebaseApp(() => initializeApp(environment.firebase)),
    provideAuth(() => {
      const auth = getAuth();
      if (environment.firebase.projectId === 'demo-cottoncart') connectAuthEmulator(auth, 'http://127.0.0.1:9099');
      if (environment.firebase.projectId === 'cottoncart-dev') auth.settings.appVerificationDisabledForTesting = true;
      return auth;
    }),
    provideFirestore(() => {
      const db = getFirestore();
      if (environment.firebase.projectId === 'demo-cottoncart') connectFirestoreEmulator(db, '127.0.0.1', 8080);
      return db;
    }),
    provideStorage(() => {
      const storage = getStorage();
      // No local Storage service in V0.1. Keep legacy calls off the network.
      if (environment.firebase.projectId === 'demo-cottoncart') connectStorageEmulator(storage, '127.0.0.1', 9199);
      return storage;
    }),
  ]
};
