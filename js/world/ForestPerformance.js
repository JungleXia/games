const clamp=n=>Math.max(0,Math.min(1,n));
const warningTime=1.6;
const diveTime=.46;
const recoveryTime=.52;
export const woodLandingZ=5;

function diveProgress(warning) {
  return clamp(1-warning/diveTime);
}

export function forestMove(game) {
  if(game.index<3 || game.index>24 || game.phase!=="fight" || game.finisher)return null;
  const kind=game.index===24?"snake":game.stage.foe?.name?.includes("木魃")?"wood":null;
  if(!kind)return null;

  const impact=game.enemyImpact;
  const age=game.time-(impact?.at??-Infinity);
  const warning=game.warning;
  const preparing=warning>0;
  if(!preparing && (age<0 || age>=recoveryTime))return null;
  const caster=preparing?game.attackCaster:game.foes.find(foe=>foe.id===impact?.sourceId);
  if(!caster && preparing)return null;
  const x=caster?.x??impact?.x??0;
  const z=caster?.z??impact?.z??0;

  if(kind==="snake"){
    const pose=preparing?1:impact.kind==="counter"?3:2;
    return {kind,sourceId:caster?.id??impact?.sourceId,x,z,y:0,pose,preparing,age,
      progress:preparing?clamp(1-warning/warningTime):clamp(age/recoveryTime)};
  }

  const atContact=preparing?0:impact.kind==="hit"?1:diveProgress(warningTime*(1-impact.progress));
  const flight=preparing?diveProgress(warning):atContact;
  const retreat=preparing?1:1-clamp(age/recoveryTime)**.76;
  const depth=flight**1.25*retreat;
  const pose=preparing?(flight>0?2:1):3;
  return {kind,sourceId:caster?.id??impact?.sourceId,x:x*(1-depth),z:z+(woodLandingZ-z)*depth,
    y:Math.sin(Math.PI*flight)*1.95*retreat,pose,preparing,age,progress:preparing?flight:1-retreat};
}

export function stoneSnakeFeedback(game) {
  const event=game.enemyImpact;
  if(game.index!==24 || !event || game.time-event.at>=.95 || game.warning>0)return "";
  if(event.kind==="counter")return "地阴火术破鳞 · 回气已截断";
  if(event.healed>0)return "盘穴换鳞 · 蛇王回气 +"+event.healed;
  return "石鳞合拢 · 防线受击";
}
