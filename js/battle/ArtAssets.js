const playerEffects = {
  'silver-cut':1,'frost-bloom':2,'fire-ring':3,'chain-bolt':4,'gold-lance':5,'blood-crescent':6,
  'cloud-rain':7,'void-spiral':8,phoenix:3,'mirror-beam':5,'five-thunder':4,'taiji-field':9,'twin-cross':10,
  'jade-comet':1,'prism-fan':2,'razor-line':5,'fire-pillar':3,'element-wheel':9,'sky-bolt':4,'gold-bell':11,
  'clear-wave':1,lotus:12,'crimson-scissors':6,'soul-vortex':8,'ink-steps':8,'square-grid':9,
  'talisman-rain':7,'seal-stamp':9,'portal-hop':8,'blink-slash':10,'star-collapse':8,'mountain-cleave':5,
  'frost-spear':2,'red-feather':3,'monk-dome':11,'healing-links':12,'hollow-split':10,'mirror-shards':2,
  'ember-storm':3,'lightning-net':4,'cross-portal':10,'scarlet-drain':6,'rune-crown':9,
  'heaven-rain':7,'beast-claw':1,'trial-bolt':4
};
const creatureEffects = {
  'wolf-fangs':1,'bat-rake':2,'venom-pool':3,'fox-gale':4,'stone-crush':5,'web-trap':6,'rust-borer':7,
  'mantis-sickles':8,'ape-quake':9,'willow-bind':10,'tiger-roar':11,'nether-embers':12
};
const greaterEffects = {
  'fire-feathers':1,'stag-ice':2,'soul-cleaver':3,'tortoise-break':4,'boss-brush':5,'dragon-surge':6,
  'demon-spark':7,'demon-rift':8,'dragon-tide':9
};

const key = (group,id) => 'fx_'+group+'_'+String(id).padStart(2,'0');
export const effectKeys = [
  ...Array.from({ length:12 },(_,i)=>key('jade',i+1)),
  ...Array.from({ length:12 },(_,i)=>key('demon',i+1)),
  ...Array.from({ length:9 },(_,i)=>key('boss',i+1))
];

export function effectTexture(style) {
  if (Object.hasOwn(playerEffects,style)) return key('jade',playerEffects[style]);
  if (Object.hasOwn(creatureEffects,style)) return key('demon',creatureEffects[style]);
  if (Object.hasOwn(greaterEffects,style)) return key('boss',greaterEffects[style]);
  return null;
}

export function effectAsset(id) { return 'assets/effects/'+id+'.webp'; }

export function surfaceSize(width,height,dpr,quality) {
  const budget = quality==='高' ? 2200000 : quality==='标准' ? 1050000 : 520000;
  const limit = quality==='高' ? 4 : quality==='标准' ? 2 : 1;
  const ratio = Math.max(1,Math.min(dpr,limit,1440/width,2200/height,Math.sqrt(budget/(width*height))));
  return { ratio, width:Math.round(width*ratio), height:Math.round(height*ratio) };
}
