import { Component, Input, OnChanges } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Sale, Prospect, Traffic, Rating, performanceReport } from './models/performance';

@Component({
  selector:'app-performance',standalone:true,imports:[FormsModule],
  templateUrl:'./performance-panel.html',styleUrls:['./performance-panel.scss']
})
export class PerformancePanel implements OnChanges {
  @Input() orders:Sale[]=[];
  @Input() leads:Prospect[]=[];
  @Input() visits:Traffic[]=[];
  @Input() reviews:Rating[]=[];
  @Input() shops:{id:string;name:string}[]=[];
  @Input() owner='';
  days=30;
  selected='';
  report=performanceReport(this,this.days);
  comparison:{name:string;id:string;result:ReturnType<typeof performanceReport>}[]=[];
  private formatter=new Intl.NumberFormat('en-IN',{style:'currency',currency:'INR'});
  money(paise:number){return this.formatter.format(paise/100);}
  ngOnChanges(){this.refresh();}
  refresh(){
    const now=Date.now();
    if(!this.shops.some(s=>s.id===this.selected)) this.selected='';
    this.report=performanceReport(this,this.days,this.owner || this.selected,now);
    this.comparison=this.owner || this.selected ? [] : this.shops.map(s=>({
      id:s.id,name:s.name,result:performanceReport(this,this.days,s.id,now)
    })).sort((a,b)=>b.result.delivered-a.result.delivered || b.result.leads-a.result.leads);
  }
  choose(id:string){this.selected=id;this.refresh();}
}

