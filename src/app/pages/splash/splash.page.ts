import { AuthService } from '../../services/auth.service';
import { Component, OnInit } from '@angular/core';
import { IonContent, IonIcon, IonSpinner, NavController } from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import { bedOutline } from 'ionicons/icons';

@Component({
  selector: 'app-splash',
  templateUrl: './splash.page.html',
  styleUrls: ['./splash.page.scss'],
  standalone: true,
  imports: [IonContent, IonIcon, IonSpinner],
})
export class SplashPage implements OnInit {

  constructor(private service: AuthService, private navCtrl: NavController) {
    addIcons({ bedOutline });
  }

  async ngOnInit() {
    const profile = await this.service.restore().catch(() => null);
    this.navCtrl.navigateRoot(profile ? this.service.destination(profile.role) : '/role-select');
  }
}
