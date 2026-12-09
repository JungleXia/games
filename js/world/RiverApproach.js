// The river story begins during 筑基, before the realm gate at floor 100.
const beats={
  76:{name:"江岸初到",ready:"荆棘：青牛先去探水眼了，跟我从浅滩找过去。",won:"青鳞怪退了。荆棘指向露出水面的踏石。"},
  77:{name:"试踏石",ready:"回水冲过踏石，青鳞怪正顺水上岸。",won:"踏石露出来了。前面的探路浮标还在。"},
  78:{name:"探路交接",ready:"浮标就在青鳞怪后面。清开岸边的路，去接应荆棘。",won:"荆棘：回撤走侧壁石隙，别往大水口走。"},
  79:{name:"水草岔口",ready:"背鳍扬起就是卷浪。装备「驭剑千里」，等提示发「集火」。",won:"水草散开，去横江口的踏石露了出来。"},
  80:{name:"横江拦路",ready:"鳞将守在水口。盯住它的背鳍，起浪时发「集火」。",won:"荆棘：前面那只七彩小虫就是青牛。"},
  81:{name:"虫身险行",ready:"青牛化成七彩水晶虫。清开青鳞怪，让它贴岸通过。",won:"青牛钻进浅水，荆棘沿岸接应。"},
  82:{name:"引水分流",ready:"水怪被外侧浮标引出来了。趁这时清出回路。",won:"岔水退去，侧壁的石隙已经看得见。"},
  83:{name:"石隙脱围",ready:"荆棘：大水口封死了。清掉追兵，护青牛钻进侧壁石隙。",won:"青牛已过安全线。荆棘带队从上游寻找另一处入口。"},
  84:{name:"退回上游",ready:"洞口封着一层霜。先打通通往上游的岸路。",won:"荆棘：从鬼风谷绕，能到炉洞侧门。"},
  85:{ready:"雅各达在谷口祭出紫金钵。要进炉洞，先过这一关。",won:"黄沙落定，通往炉洞的岸路打开。"},
  86:{name:"炉外探口",ready:"丹炉外是一片暖水，青鳞怪挤在炉边。",won:"炉里传来青牛的声音。侧盖还打不开。"},
  87:{name:"炉中读经",ready:"青牛在炉里读炼法。先挡住冲上来的水怪。",won:"青牛：能带走的炼法，我已经记下了。"},
  88:{name:"截断续炼",ready:"炉缝已经凝霜。先清掉守在炉口的青鳞怪。",won:"青牛从炉边脱身，让荆棘带上炉纹拓片。"},
  89:{name:"白骨岸栈",ready:"回炉岸栈狭窄。打退尾随来的青鳞怪。",won:"岸栈尽头就是白骨道，罗袅守在那里。"},
  90:{ready:"罗袅堵在回炉路上，白骨丧门箭已经搭起。",won:"白骨道解围，队伍沿岸回炉区。"},
  91:{name:"摆炉石坪",ready:"石坪足够架炉。先清走从水里上岸的青鳞怪。",won:"岸台空出来了。荆棘开始标炉位。"},
  92:{name:"左炉试火",ready:"左侧炉位靠近进水口。先打退这波冲岸的青鳞怪。",won:"左炉可以点火了。接着去看中炉和右炉。"},
  93:{name:"岸线试火",ready:"青鳞怪沿岸推浪，冲着中、右两座炉位来了。",won:"荆棘：炉位都看清了。下一场按左、中、右接力护炉。"},
  95:{name:"拦试炉队",ready:"鳞将带着青鳞怪追来。截去卷浪，护住试炉队的退路。",won:"鳞将退下，队伍继续去江心试阵。"},
  96:{name:"冷热试纹",ready:"冷热两股水碰在一起，青鳞怪顺流冲岸。",won:"水面暂时平了，可以查看试阵的刻线。"},
  97:{name:"收回炉渣",ready:"青鳞怪从背岸逼近。清路后把试阵材料带走。",won:"荆棘留了一份阵用寒光，下一场就在江心试障。"},
  99:{name:"封洞前夜",ready:"洞外还有最后一拨青鳞怪。清开入口，整备结丹。",won:"破境丹两份已入袋。前路要以结丹境迎战寒螭。"}
};

export const riverApproach=s=>s>=76 && s<=99;
export const riverBeat=s=>beats[s];
export const riverWave=(game,move=game.stage.foe)=>game.riverStage && move?.attack==="卷浪";

export function riverWaveFeedback(game){
  if(!riverWave(game) || game.phase!=="fight" || game.warning>0)return "";
  const impact=game.enemyImpact;
  if(!impact || game.time-impact.at>=.9)return "";
  if(impact.kind==="counter")return "驭剑千里截浪";
  return "卷浪拍阵"+(impact.hpLost?" · 防线受伤 "+impact.hpLost:" · 护盾挡住伤害");
}