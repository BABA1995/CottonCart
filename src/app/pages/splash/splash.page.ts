import { AuthService } from '../../services/auth.service';
import { Component, OnInit } from '@angular/core';
import { IonContent, IonSpinner, NavController } from '@ionic/angular/standalone';

@Component({
  selector: 'app-splash',
  templateUrl: './splash.page.html',
  styleUrls: ['./splash.page.scss'],
  standalone: true,
  imports: [IonContent, IonSpinner],
})
export class SplashPage implements OnInit {

  constructor(private service: AuthService, private navCtrl: NavController) {
  }

  async ngOnInit() {
    const profile = await this.service.restore().catch(() => null);
    this.navCtrl.navigateRoot(profile ? this.service.destination(profile.role) : '/role-select');
  }
}
