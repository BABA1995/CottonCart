import { Component, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { IonContent, NavController } from '@ionic/angular/standalone';
import { AuthService } from '../../../services/auth.service';

@Component({
  selector:'app-profile', standalone:true, imports:[FormsModule,IonContent],
  templateUrl:'./profile.page.html', styleUrls:['../../account.scss']
})
export class ProfilePage {
  nav = inject(NavController);
  service = inject(AuthService);
  name = '';
  message = '';
  async ngOnInit() { this.name = (await this.service.restore())?.name || ''; }
  async save() {
    try {
      await this.service.saveName(this.name);
      this.message = 'Name saved';
    } catch { this.message = 'Unable to save your name'; }
  }
  async remove() {
    if (!confirm('Submit a deletion request for manual review?')) return;
    try {
      await this.service.requestDeletion();
      this.message = 'Deletion requested. Your account remains active until reviewed.';
    } catch { this.message = 'Request already submitted or unavailable.'; }
  }
}
