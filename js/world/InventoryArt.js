import {campaignItems} from "./CampaignArt.js";

const production = "../../assets/production/web/";
const atlases = {
  ...campaignItems,
  "early-supplies": {
    fungus:[55,70,423,395], antidote:[639,56,306,407], treasure0:[1115,115,304,300],
    firePaper:[72,610,395,327], iron:[583,596,375,354], dan0:[1081,629,370,285]
  },
  "ciyun-swords": {
    sword1:[52,21,434,473], S02_2:[585,22,393,470], S02_3:[1093,16,415,475],
    S02_4:[98,589,314,350], S02_5:[586,533,396,473], treasure11:[1086,533,420,454]
  },
  "ciyun-spells": {
    JF_02:[57,49,541,511], treasure12:[711,11,473,600], S10_01:[59,629,547,609]
  },
  "first-items-alpha": {
    qingfeng:[35,125,322,643], pill:[374,279,263,370], sand:[689,360,311,264],
    fang:[17,876,311,513], hide:[326,924,368,465], knot:[690,838,321,635]
  },
  "mangcang-equipment": {
    S01_2:[61,4,451,490], S01_3:[512,0,506,497], S01_4:[1088,39,411,428],
    S01_5:[58,530,424,478], manual0:[534,538,449,457], wine:[1076,525,383,484]
  },
  "ciyun-items": {
    dan1:[163,77,299,412], treasure10:[625,64,322,420], treasure9:[1077,12,342,478],
    manual1:[65,544,409,439], robe1:[519,551,494,437], tassel1:[1061,517,373,496]
  }
};
const cells = new Map(Object.entries(atlases).flatMap(([filename, items])=>
  Object.entries(items).map(([id, cell])=>[id,{filename,cell}])
));
const pending = new Map();

function inventoryAtlas(filename) {
  if(!pending.has(filename))pending.set(filename,new Promise(resolve=>{
    const image=new Image();
    image.onload=()=>resolve(image);
    image.onerror=()=>resolve(null);
    image.src=new URL(production+filename+".webp",import.meta.url).href;
  }));
  return pending.get(filename);
}

export function inventoryArtwork(id) {
  const entry=cells.get(id);
  if(!entry)return null;
  return {cell:entry.cell, image:inventoryAtlas(entry.filename)};
}

export function inventoryIcon(id) {
  const entry=inventoryArtwork(id);
  if(!entry)return null;
  const {image,cell}=entry;
  const icon=document.createElement("canvas");
  icon.className="inventory-icon";
  icon.width=icon.height=76;
  icon.hidden=true;
  icon.setAttribute("aria-hidden","true");
  image.then(atlas=>{
    if(!atlas)return;
    const scale=68/Math.max(cell[2],cell[3]);
    const width=cell[2]*scale,height=cell[3]*scale;
    icon.getContext("2d").drawImage(atlas,...cell,(76-width)/2,(76-height)/2,width,height);
    icon.hidden=false;
  });
  return icon;
}
