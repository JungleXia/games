const tau = Math.PI * 2;
const eye = .705;

export function battleCamera(w,h,{ panX=0,panY=0,zoom=1 }={}) {
  const pitch=Math.min(.94,.72+Math.max(0,w/h-1)*.26);
  const floor=.67+(pitch-.72)*.11;
  function project({ x,y,z=0 }) {
    const scale=zoom/Math.max(.52,1+(eye-y)*.96-z*.24);
    return { x:(.5+(x-.5)*scale)*w+panX, y:(floor+((y-eye)*pitch-z)*scale)*h+panY, scale };
  }
  return { w,h,project };
}

export function travelPoint({ x,y,prevX=x,prevY=y },t) {
  return { x:prevX+(x-prevX)*t,y:prevY+(y-prevY)*t };
}

export function circlePath(ctx,project,x,y,r,{ start=0,end=tau,sector=false,z=0,closed=true }={}) {
  const steps=Math.max(5,Math.ceil(Math.abs(end-start)*5));
  for (let i=0;i<=steps;i++) {
    const a=start+(end-start)*i/steps;
    const p=project({ x:x+Math.cos(a)*r,y:y+Math.sin(a)*r,z });
    if (i===0) {
      if (sector) {
        const center=project({x,y,z});
        ctx.moveTo(center.x,center.y);
        ctx.lineTo(p.x,p.y);
      } else ctx.moveTo(p.x,p.y);
    } else ctx.lineTo(p.x,p.y);
  }
  if (closed) ctx.closePath();
}

export function bandPath(ctx,project,x,y,angle,near,far,radius) {
  const c=Math.cos(angle),s=Math.sin(angle);
  for (const [i,[along,side]] of [[near,-radius],[far,-radius],[far,radius],[near,radius]].entries()) {
    const p=project({ x:x+along*c-side*s,y:y+along*s+side*c });
    if (i===0) ctx.moveTo(p.x,p.y);
    else ctx.lineTo(p.x,p.y);
  }
  ctx.closePath();
}
