export class ChapterAutoplay {
  constructor(enabled){
    this.enabled=enabled;
    this.reset();
  }

  reset(){
    this.key="";
    this.remaining=0;
  }

  step({phase,index,missing,settled},dt){
    const rest=phase==="ready" && !missing?2:phase==="won" && settled?4:0;
    if(!this.enabled || !rest){
      this.reset();
      return false;
    }
    const key=phase+":"+index;
    if(this.key!==key){
      this.key=key;
      this.remaining=rest;
    }
    this.remaining=Math.max(0,this.remaining-dt);
    if(this.remaining>0)return false;
    this.reset();
    return true;
  }
}