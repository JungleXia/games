import { clamp } from '../core/GameConfig.js';

const styles = {
  direct:  { wind:.040, strike:.072, rise:.043, lean:.42, bank:.12, duration:.40 },
  orbit:   { wind:.028, strike:.034, rise:.077, lean:.31, bank:.63, duration:.54 },
  plunge:  { wind:.023, strike:.050, rise:.142, lean:.53, bank:.22, duration:.51 },
  arc:     { wind:.049, strike:.027, rise:.021, lean:.22, bank:.32, duration:.54 },
  weave:   { wind:.035, strike:.042, rise:.055, lean:.38, bank:.83, duration:.49 },
  blink:   { wind:.017, strike:.103, rise:.048, lean:.49, bank:.16, duration:.35 }
};

const ease = p => p*p*(3-2*p);

export function fighterPose({ aim, actor, releaseAge=Infinity, anticipation=0, strong=false, clock=0 }) {
  const style=styles[actor.member.trajectory?.kind] ?? styles.direct;
  const a=Math.atan2(aim.y-actor.y,aim.x-actor.x);
  const dx=Math.cos(a),dy=Math.sin(a);
  const face=aim.x<actor.x ? -1 : 1;
  const p=clamp(releaseAge/style.duration,0,1);
  const thrust=ease(clamp((anticipation-.72)/.28,0,1));
  const follow=Math.max((1-p)**2.2,thrust);
  const wind=ease(anticipation)*(1-thrust);
  const power=strong ? 1.24 : 1;
  const dodge=actor.after>0 ? clamp(actor.after/.5,0,1) : 0;
  const hop=Math.sin((1-dodge)*Math.PI)*Math.sqrt(dodge);
  const step=clamp((actor.step ?? 0)*9,0,1);
  const pulse=Math.sin(clock*(actor.summoned?9:15)+(actor.unit?.id ?? 0)*1.8);
  const drive=(style.strike*follow-style.wind*wind)*power;
  const lateral=Math.sin(p*Math.PI*2)*follow*style.bank*.04;
  const lift=(style.rise*follow+style.rise*.37*wind)*power+.068*hop+Math.abs(pulse)*step*.008;
  return {
    x:dx*drive-dy*lateral,y:dy*drive+dx*lateral,z:lift,
    roll:face*(style.lean*(follow-wind*.42)*power)+Math.cos(actor.dodgeAngle??0)*hop*.36+pulse*.045*step,
    yaw:(dx*.36+dy*style.bank)*(follow+wind*.54),
    bend:face*(follow*.20-wind*.12)*power,
    drag:face*(Math.sin(p*Math.PI)*follow*.19-wind*.045),
    wide:1+wind*.13+hop*.08,tall:1-wind*.20+follow*.13+hop*.05+Math.sin(clock*3.4)*.013,
    fade:actor.member.trajectory?.kind==='blink' ? .47*follow : 0,
    face
  };
}

export function walkPose(actor,clock,large) {
  const gait=clamp((actor.step ?? 0)*12,0,1);
  const slot=actor.slot??0;
  const beat=clock*(large?9:15)+slot*1.4;
  const step=Math.sin(beat)*gait;
  const hover=actor.hover ? .036+Math.sin(clock*3.4+slot)*.016 : 0;
  return { x:0,y:0,z:hover+Math.abs(step)*(large?.011:.036),roll:step*.13,yaw:step*.20,bend:step*.074,
    wide:1-step*.047,tall:1+step*.054 };
}
