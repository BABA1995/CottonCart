// Keep a live product stream for each visible shop, independent of display order and ratings.
export class CatalogWatch {
  private streams=new Map<string,{unsubscribe():void;closed?:boolean}>();
  sync(ids:string[],open:(id:string)=>{unsubscribe():void;closed?:boolean},remove:(id:string)=>void){
    const wanted=new Set(ids);
    for(const [id,sub] of this.streams){
      if(!wanted.has(id)||sub.closed){
        sub.unsubscribe();
        this.streams.delete(id);
        remove(id);
      }
    }
    for(const id of wanted) if(!this.streams.has(id)) this.streams.set(id,open(id));
  }
  destroy(){
    this.streams.forEach(sub=>sub.unsubscribe());
    this.streams.clear();
  }
}

