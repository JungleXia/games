import * as T from "../../assets/vendor/three-r160.module.js";
import {furnaceSites} from "./RiverFurnaceDefense.js";
import {milliseconds} from "./LiveCast.js";

export class RiverFurnaceArts {
  constructor(scene){
    const geometry=new T.TorusGeometry(1.28,.065,5,42);
    this.sites=furnaceSites.map(site=>{
      const root=scene.group(),body=new T.Group();
      root.add(body);
      root.visible=false;
      root.position.set(site.x,0,site.z);
      scene.piece("orb",0x776346,0,1.02,0,1.36,.88,1.22,body);
      for(const x of [-.44,.44])scene.piece("trunk",0x494939,x,.35,0,.2,.7,.25,body);
      scene.piece("trunk",0xb08552,0,1.51,0,1.55,.15,1.4,body);
      const ring=new T.Mesh(geometry,new T.MeshBasicMaterial({transparent:true,depthWrite:false}));
      ring.rotation.x=-Math.PI/2;
      ring.position.y=.12;
      root.add(ring);
      const plate=scene.caption(root,site.name,2.32);
      plate.scale.set(3.3,.9,1);
      return {root,body,ring,plate};
    });
  }

  draw(scene,game){
    const objective=game.furnaces;
    const visible=!!objective && game.phase!=="trial" && game.phase!=="promoting";
    const cast=game.furnaceCast,active=cast?.view(milliseconds(game.time));
    for(const [index,art] of this.sites.entries()){
      const {root,body,ring,plate}=art;
      const activeSite=visible && index<objective.sites.length;
      root.visible=activeSite;
      if(!activeSite)continue;
      const warning=!!active && cast.move.furnace===index;
      const result=objective.results[index],saved=result==="protected",lost=result==="quenched";
      const age=objective.last?.index===index?game.time-objective.last.at:Infinity;
      const flare=age<.6?1-age/.6:0;
      scene.art.draw(body,"river-furnace",Number(warning),2.7);
      const painted=body.userData.artSprite;
      if(painted)painted.material.color.set(lost?0x806d61:saved?0xc9f2d7:0xffffff);
      plate.visible=warning;
      ring.visible=warning||saved||lost;
      ring.material.color.set(warning?0xf5c169:saved?0x82e4bf:0xa58979);
      ring.material.opacity=warning?.65+.25*active.progress:saved?.49+.35*flare:.42;
      ring.scale.setScalar(warning?1.25-.2*active.progress:1+.26*flare);
    }
  }
}
