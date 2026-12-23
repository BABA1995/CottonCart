import { Component, inject, OnDestroy } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { IonContent, NavController } from '@ionic/angular/standalone';
import { AuthService } from '../../../services/auth.service';

@Component({
  selector: 'app-login', standalone: true,
  imports: [FormsModule, IonContent],
  templateUrl: './login.page.html', styleUrls: ['./login.page.scss']
})
export class LoginPage implements OnDestroy {
  auth = inject(AuthService);
  nav = inject(NavController);
  phone = '';
  code = '';
  sent = false;
  busy = false;
  error = '';
  wait = 0;
  autoFilled = false;
  private expiresAt = 0;
  timer?: ReturnType<typeof setInterval>;

  ionViewWillEnter() {
    this.changeNumber();
    if (this.auth.online) this.phone = this.auth.testPhone;
    this.wait = this.auth.cooldown;
    clearInterval(this.timer);
    this.timer = setInterval(() => {
      this.wait = this.auth.cooldown;
      if (this.sent && !this.busy && Date.now() >= this.expiresAt) {
        this.changeNumber();
        this.error = 'OTP expired. Request a new code.';
      }
    }, 1000);
  }
  ngOnDestroy() { clearInterval(this.timer); }
  changeNumber() {
    this.error = '';
    this.code = '';
    this.sent = false;
    this.autoFilled = false;
  }
  async send() {
    if (this.busy || this.wait || !/^\d{10}$/.test(this.phone)) return;
    this.busy = true;
    this.error = '';
    try {
      const started = Date.now();
      this.code = '';
      this.autoFilled = false;
      const otp = await this.auth.requestCode(this.phone);
      this.expiresAt = started + 300000;
      this.wait = this.auth.cooldown;
      this.sent = true;
      this.code = otp;
      this.autoFilled = !!otp;
    } catch (e: any) {
      this.error = this.auth.online ? 'Test sign-in unavailable. Check the connection and Firebase settings (' + (e.code || 'network') + ').' : 'Could not request an OTP. Check the local emulator and try again.';
    } finally { this.busy = false; }
  }
  async verify() {
    if (this.busy || !/^\d{6}$/.test(this.code)) return;
    this.busy = true;
    this.error = '';
    try {
      const profile = await this.auth.verifyCode(this.code);
      await this.nav.navigateRoot(profile ? this.auth.destination(profile.role) : '/signup');
    } catch (e: any) {
      this.error = e.code === 'paused' ? 'Account paused. Contact BabaBedding for review.' : e.code === 'permission-denied' ? 'Firestore access denied. Check the test rules.' : 'Code incorrect or expired. Try again or request a new OTP.';
      this.code = '';
      this.autoFilled = false;
    } finally { this.busy = false; }
  }
}
