import { environment, localOtp } from '../../environments/environment';
import { RecaptchaVerifier, signInWithPhoneNumber, ConfirmationResult } from '@angular/fire/auth';
import { Injectable, inject } from '@angular/core';
import {
  Auth,
  signOut,
  user
} from '@angular/fire/auth';
import {
  Firestore,
  doc,
  setDoc,
  getDoc, serverTimestamp
} from '@angular/fire/firestore';
import { UserModel } from '../models/user.model';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private auth      = inject(Auth);
  private firestore = inject(Firestore);

  /** Observable of the currently signed-in Firebase user */
  currentUser$ = user(this.auth);

  readonly local = !environment.production && environment.firebase.projectId === 'demo-cottoncart';
  readonly online = !environment.production && environment.firebase.projectId === 'cottoncart-dev';
  readonly prefix = '+91';
  readonly owners=[
    {name:'Fern Cotton · Jayanagar',phone:'5550101301'},
    {name:'Indigo Sleep · Whitefield',phone:'5550101302'},
    {name:'Terra Loom · Rajajinagar',phone:'5550101303'},
    {name:'Lotus Bedding · Indiranagar',phone:'5550101304'},
    {name:'Previous test shop',phone:'8976543210'}
  ];
  readonly buyers=[{name:'Anu · Demo customer',phone:'5550101305'},{name:'Previous test customer',phone:'9876543210'}];
  get options(){return localStorage.getItem('selectedRole')==='shop'?this.owners:this.buyers;}
  get testPhone(){return this.options[0].phone;}
  private pending?: ConfirmationResult;
  private retryAt = 0;
  get cooldown() { return Math.max(0, Math.ceil((this.retryAt - Date.now()) / 1000)); }
  private expires = 0;
  private attempts = 0;

  async requestCode(value: string) {
    if ((this.local && value==='0000000707') || (!this.local && !(this.online && this.options.some(a=>a.phone===value))) || !/^\d{10}$/.test(value) || Date.now() < this.retryAt) throw Error('Invalid number or cooldown');
    this.pending = undefined;
    if (this.online) {
      const verifier = new RecaptchaVerifier(this.auth, 'test-recaptcha', { size:'invisible' });
      try { this.pending = await signInWithPhoneNumber(this.auth, this.prefix + value, verifier); }
      finally { verifier.clear(); }
    } else {
      const verifier = { type:'recaptcha', verify:async ()=>'emulator-only', _reset() {} };
      this.pending = await signInWithPhoneNumber(this.auth, this.prefix + value, verifier);
    }
    this.retryAt = Date.now() + 30000;
    this.attempts = 0;
    this.expires = Date.now() + 300000;
    return localOtp('+91' + value, this.pending.verificationId).catch(() => '');
  }

  async verifyCode(code: string) {
    if ((!this.local && !this.online) || !this.pending || Date.now() >= this.expires || ++this.attempts > 5) {
      throw Error('Request a new code');
    }
    const { user } = await this.pending.confirm(code);
    this.pending = undefined;
    this.retryAt = 0;
    return this.getUserProfile(user.uid);
  }

  async verifiedUser() {
    await this.auth.authStateReady();
    const current = this.auth.currentUser;
    if (!current) return null;
    const token = await current.getIdTokenResult();
    if (token.signInProvider === 'phone' && current.phoneNumber &&
        (!this.online || [...this.owners,...this.buyers].some(a=>this.prefix+a.phone===current.phoneNumber))) return current;
    await signOut(this.auth);
    return null;
  }

  async finishSignup(name: string, role: UserModel['role']) {
    const account = await this.verifiedUser();
    if (!account?.phoneNumber || !name.trim()) throw Error('Verification required');
    const profile: UserModel = {
      uid: account.uid, role: this.online ? (this.owners.some(a=>account.phoneNumber === this.prefix + a.phone) ? 'shop' : 'customer') : role, name: name.trim(), email: '',
      phone: account.phoneNumber.slice(-10), createdAt: new Date()
    };
    await setDoc(doc(this.firestore, 'users', account.uid), profile);
    return profile;
  }

  destination(role: UserModel['role']) {
    const path = sessionStorage.getItem('resumeShop') || '';
    sessionStorage.removeItem('resumeShop');
    if (role === 'shop') return '/shop/dashboard';
    return /^\/customer\/(shop|item-detail)\/[a-zA-Z0-9_/-]+$/.test(path) ? path : '/customer';
  }

  async restore() {
    const account = await this.verifiedUser();
    return account ? this.getUserProfile(account.uid) : null;
  }

  async saveName(name: string) {
    await setDoc(doc(this.firestore, 'users', this.auth.currentUser!.uid), { name: name.trim() }, {merge:true});
  }

  async requestDeletion() {
    await setDoc(doc(this.firestore, 'deletionRequests', this.auth.currentUser!.uid), {requestedAt: serverTimestamp()});
  }

  async getUserProfile(uid: string): Promise<UserModel | null> {
    const snap = await getDoc(doc(this.firestore, 'users', uid));
    if (snap.data()?.['disabled']) {
      await this.logout();
      throw Object.assign(Error('Account paused'),{code:'paused'});
    }
    return snap.exists() ? (snap.data() as UserModel) : null;
  }

  async logout(): Promise<void> {
    await signOut(this.auth);
    this.pending = undefined;
    localStorage.removeItem('selectedRole');
    sessionStorage.removeItem('resumeShop');
  }
}
