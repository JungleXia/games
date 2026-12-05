import { circlePath } from './BattleSpace.js';

export function drawContactShadow(ctx,ground,radius,lift,alpha=1) {
  const spread=1+lift*2.5;
  ctx.save();
  ctx.translate(ground.x,ground.y+2);
  ctx.scale(radius*spread,radius*.27*spread);
  ctx.globalAlpha*=alpha/(1+lift*7);
  const shade=ctx.createRadialGradient(0,0,.12,0,0,1);
  shade.addColorStop(0,'#071516d9');
  shade.addColorStop(.56,'#0b1c21a2');
  shade.addColorStop(1,'#0b1c2100');
  ctx.fillStyle=shade;
  ctx.fillRect(-1,-1,2,2);
  ctx.restore();
}

export function drawBillboard(ctx,image,point,width,height,pose,flip=false) {
  if (!image?.width || !image.height) return;
  const fit=Math.min(width/image.width,height/image.height);
  const w=image.width*fit,h=image.height*fit;
  ctx.save();
  ctx.translate(point.x,point.y);
  ctx.rotate(pose.roll*.78);
  ctx.transform((flip?-1:1)*pose.wide*Math.cos(pose.yaw),0,Math.sin(pose.yaw)*.24,pose.tall,0,0);
  const bend=(flip?-1:1)*(pose.bend??0),drag=(flip?-1:1)*(pose.drag??0);
  if (Math.abs(bend)+Math.abs(drag)<.034) ctx.drawImage(image,-w/2,-h,w,h);
  else {
    // Animate folded sleeves and the upper body in bands anchored to the feet.
    const shift=t=>w*(bend*t*t+drag*Math.sin(Math.PI*t));
    const strip=h/3,sourceStrip=image.height/3;
    for (let i=0;i<3;i++) {
      const top=-h+strip*i,sy=sourceStrip*i;
      const a=shift(1-i/3),b=shift(1-(i+1)/3);
      const shear=(b-a)/strip;
      const overlap=i<2 ? .45 : 0;
      ctx.save();
      ctx.transform(1,0,shear,1,a-top*shear,0);
      ctx.drawImage(image,0,sy,image.width,sourceStrip+overlap/fit,-w/2,top,w,strip+overlap);
      ctx.restore();
    }
  }
  ctx.restore();
}

export function drawPlatform(ctx,camera,center,radius,trial,detail) {
  const { project }=camera;
  const front=project({x:center.x,y:center.y+radius});
  const back=project({x:center.x,y:center.y-radius});
  ctx.save();
  ctx.beginPath();
  circlePath(ctx,project,center.x,center.y,radius*1.04,{z:-.047});
  ctx.fillStyle='#102328a5';
  ctx.fill();
  if (detail) {
    for (const z of [-.037,-.023,-.011]) {
      ctx.beginPath();
      circlePath(ctx,project,center.x,center.y,radius*1.025,{start:0,end:Math.PI,z,closed:false});
      ctx.strokeStyle=z===-.023 ? '#82928790' : '#2a4344';
      ctx.lineWidth=2;
      ctx.stroke();
    }
  }
  ctx.beginPath();
  circlePath(ctx,project,center.x,center.y,radius);
  const fill=ctx.createLinearGradient(0,back.y,0,front.y);
  fill.addColorStop(0,trial?'#363752d9':'#324b48c9');
  fill.addColorStop(.48,trial?'#354251d4':'#253d3dc9');
  fill.addColorStop(1,'#132b31ed');
  ctx.fillStyle=fill;
  ctx.fill();
  ctx.lineWidth=1.15;
  ctx.strokeStyle='#b4bd9f6b';
  ctx.stroke();
  if (detail) {
    ctx.beginPath();
    circlePath(ctx,project,center.x,center.y,radius*.93);
    ctx.strokeStyle='#c6ca9e33';
    ctx.stroke();
    for (let i=0;i<12;i++) {
      const a=i*Math.PI/6;
      const near=project({x:center.x+Math.cos(a)*radius*.87,y:center.y+Math.sin(a)*radius*.87});
      const far=project({x:center.x+Math.cos(a)*radius*.98,y:center.y+Math.sin(a)*radius*.98});
      ctx.beginPath();
      ctx.moveTo(near.x,near.y);
      ctx.lineTo(far.x,far.y);
      ctx.stroke();
    }
  }
  ctx.restore();
}
