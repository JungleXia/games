export const shankuiLandingZ=5;
export const shankuiFlightTime=.43;
export const shankuiSwordTime=.76;
const settleTime=.72;
const clamp=value=>Math.max(0,Math.min(1,value));

export function shankuiLanding(game) {
  if(game.index!==2 || game.enemyImpact?.kind!=="hit")return null;
  const age=game.time-game.enemyImpact.at;
  if(age<0 || age>=settleTime)return null;
  const {shielded,hpLost}=game.enemyImpact;
  const result=shielded?(hpLost===0?"block":"absorb"):"hit";
  return {age,result};
}

export function shankuiMotion(game,foe) {
  const motion={pose:0,width:5.0,z:foe.z,y:0,lean:0,squash:1,opacity:1};
  const landing=shankuiLanding(game);
  const recoil=landing ? clamp((landing.age-.17)/(settleTime-.17)) : 1;
  if(landing){
    const settle=recoil*recoil*(3-2*recoil);
    motion.z=shankuiLandingZ+(foe.z-shankuiLandingZ)*settle;
  }

  if(game.finisher){
    const elapsed=game.time-(game.finisher-1.6);
    const falling=clamp((elapsed-shankuiSwordTime)/.39);
    return {...motion,pose:"back",lean:-.36*falling,squash:1-.38*falling,opacity:1-clamp((elapsed-1.04)/.30)};
  }
  if(game.warning>0 && game.phase==="fight"){
    const flight=clamp(1-game.warning/shankuiFlightTime);
    if(flight===0){
      const windup=clamp((1.6-game.warning)/(1.6-shankuiFlightTime));
      return {...motion,pose:"brace",z:foe.z-.36*windup,squash:1-.07*windup};
    }
    return {...motion,pose:flight<.34?"spring":2,width:5.28,z:foe.z+(shankuiLandingZ-foe.z)*flight**1.18,
      y:Math.sin(Math.PI*flight)*2.15,lean:-.07*flight};
  }
  if(foe.hp<=18)return {...motion,pose:"back",width:5.1};
  if(landing){
    const compression=(1-clamp(landing.age/.23))**2;
    return {...motion,pose:recoil<.5?3:"recover",squash:1-.11*compression,
      y:Math.sin(Math.PI*recoil)*.42,lean:.06*compression};
  }
  return motion;
}
