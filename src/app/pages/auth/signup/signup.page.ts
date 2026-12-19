import { Component, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { IonContent, NavController } from '@ionic/angular/standalone';
import { AuthService } from '../../../services/auth.service';

@Component({
  selector:'app-signup', standalone:true, imports:[FormsModule,IonContent],
  templateUrl:'./signup.page.html', styleUrls:['./signup.page.scss']
})
export class SignupPage {
  auth = inject(AuthService);
  nav = inject(NavController);
  name = '';
  role = localStorage.getItem('selectedRole') === 'shop' ? 'shop' as const : 'customer' as const;
  ready = false;
  busy = false;
  error = '';
  async ngOnInit() {
    const user = await this.auth.verifiedUser();
    if (!user) { await this.nav.navigateRoot('/login'); return; }
    const profile = await this.auth.getUserProfile(user.uid);
    if (profile) { await this.nav.navigateRoot(this.auth.destination(profile.role)); return; }
    this.ready = true;
  }
  async finish() {
    if (!this.name.trim() || this.busy) return;
    this.busy = true;
    try {
      const profile = await this.auth.finishSignup(this.name, this.role);
      await this.nav.navigateRoot(this.auth.destination(profile.role));
    } catch { this.error = 'Unable to save your name. Please try again.'; }
    finally { this.busy = false; }
  }
  async cancel() {
    await this.auth.logout();
    await this.nav.navigateRoot('/role-select');
  }
}
