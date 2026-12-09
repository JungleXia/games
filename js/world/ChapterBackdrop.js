const realmBackdrops=[
  "", "ciyun-court", "river-eye", "poison-den", "east-sea",
  "illusion-pool", "purple-cloud-palace", "north-sea"
];

export class ChapterBackdrop {
  constructor(container) {
    this.container=container;
    this.images=new Map();
    this.active="";
  }

  draw(game) {
    const key=game.index===84?"ghost-valley":game.index===89?"bone-road":realmBackdrops[game.sceneRegion];
    if(key && !this.images.has(key)){
      const image=new Image();
      const url=new URL("../../assets/production/web/"+key+".webp",import.meta.url).href;
      const state={url,ready:false};
      this.images.set(key,state);
      image.onload=()=>{state.ready=true;};
      image.src=url;
    }
    const available=this.images.get(key)?.ready?key:"";
    if(available!==this.active){
      this.active=available;
      this.container.classList.toggle("painted-stage",Boolean(available));
      this.container.style.backgroundImage=available?'url("'+this.images.get(available).url+'")':"";
    }
    return Boolean(available);
  }
}
