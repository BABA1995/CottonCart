import { Component, Injectable, inject, signal } from '@angular/core';
import { IonIcon } from '@ionic/angular/standalone';
import { moonOutline, sunnyOutline } from 'ionicons/icons';
import { initialMode, nextMode } from './models/appearance';

@Injectable({providedIn:'root'})
export class Appearance {
  readonly mode=signal(initialMode(document.documentElement.dataset['theme']??null,matchMedia('(prefers-color-scheme: dark)').matches));
  toggle(){
    const mode=nextMode(this.mode());
    this.mode.set(mode);
    const root=document.documentElement;
    root.dataset['theme']=mode;
    root.classList.toggle('ion-palette-dark',mode==='dark');
    try{localStorage.setItem('cottoncart.theme',mode);}catch{/* Session only when storage is blocked. */}
  }
}

@Component({
  standalone:true,selector:'app-theme-toggle',imports:[IonIcon],
  template:`<button type="button" (click)="theme.toggle()" [attr.title]="label" [attr.aria-label]="label">
    <ion-icon aria-hidden="true" [icon]="theme.mode()==='dark'?sun:moon"/>
  </button>`,
  styles:[`:host{display:inline-flex;vertical-align:middle}
    button{background:transparent;color:inherit;display:grid;place-items:center;width:42px;height:42px;border-radius:50%;font-size:21px}
    button:hover,button:focus-visible{background:rgba(130,170,150,.22)}
    ion-icon{transition:transform .24s ease}button:hover ion-icon{transform:rotate(18deg)}`]
})
export class ThemeToggle {
  theme=inject(Appearance);
  sun=sunnyOutline;
  moon=moonOutline;
  get label(){return 'Switch to '+nextMode(this.theme.mode())+' mode';}
}

