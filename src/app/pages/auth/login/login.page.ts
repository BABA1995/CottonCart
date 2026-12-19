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
  timer?: ReturnType<typeof setInterval>;

  ionViewWillEnter() {
    this.changeNumber();
    this.wait = this.auth.cooldown;
    clearInterval(this.timer);
    this.timer = setInterval(() => this.wait = this.auth.cooldown, 1000);
  }
  ngOnDestroy() { clearInterval(this.timer); }
  changeNumber() {
    this.error = '';
    this.code = '';
    this.sent = false;
  }
  async send() {
    if (this.busy || this.wait || !/^\d{10}$/.test(this.phone)) return;
    this.busy = true;
    this.error = '';
    try {
      await this.auth.requestCode(this.phone);
      this.wait = this.auth.cooldown;
      this.sent = true;
      this.code = '';
    } catch {
      this.error = 'Could not request an OTP. Check the local emulator and try again.';
    } finally { this.busy = false; }
  }
  async verify() {
    if (this.busy || !/^\d{6}$/.test(this.code)) return;
    this.busy = true;
    this.error = '';
    try {
      const profile = await this.auth.verifyCode(this.code);
      await this.nav.navigateRoot(profile ? this.auth.destination(profile.role) : '/signup');
    } catch {
      this.error = 'Code incorrect or expired. Try again or request a new OTP.';
      this.code = '';
    } finally { this.busy = false; }
  }
}
