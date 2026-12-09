# 山魈回扑 · 三视图与动效样稿

资源参考键 MC-SHANKUI，第3关莽苍山。双击 [动效预览](preview.html) 即可在浏览器本地运行，支持播放、重播、拖动进度和护法。左右移动和距离缩放沿地面轨迹，离地高度单独控制，投影留在地面。落地叠加尘屑和短促震动，护法成功时显示浅青护盾。预览使用现有 [青绿山水背景](../../backgrounds/bg_mountain_001.webp)。

- [三视图与战斗视角](turnaround.png) 为 2172×724 PNG，依次为正面、侧面、背面和斜俯视。
- [动作图集](pounce-poses.png) 为 1199×1312 RGBA PNG，依次为待机、蓄势、腾空与落地。取图区与落地锚点记录在预览的 frames 配置。正式制作时同一套造型可增补姿势或拆分骨骼层。
- 动效使用四张关键姿势，位移、高度、缩放和反馈在帧时钟内连续计算。样稿使用本地按钮，供审查手机构图及动作节奏。

## ImageGen 提示词

### 三视图

```text
Use case: stylized-concept. Create a production concept sheet for the original mountain yaoguai “山魈”, the floor 3 boss of the user's Chinese xianxia H5 game 万剑仙劫. Use supplied project images purely as style references: the rocky monster image for weighty, hewn forms and granular stone pigment, the dark wolf for wind-swept ink fur and fierce eyes, the teal and gold mountain landscape for mineral pigment palette. Original design, a wild ancient forest ape demon, gorilla mass with a Chinese mountain spirit silhouette: huge high shrugged shoulders, long thick arms ending below knees, relatively short bent legs and bare heavy feet, hunched neck, broad skull, small warm amber eyes, pair of short blunt upward lower canines, unarmored black-gray brush-painted shaggy fur with cool green stone plates and small moss seams on upper shoulders and spine, a consistent single warm ochre scar over its right eyebrow, underside faded blue gray. Even silhouette and no exaggeration to caricature. No crown, no outfit, no objects, no big elemental glow. Painted Chinese blue-green shanshui mineral-pigment influence and tactile gouache lighting, stylized hand-painted game asset with convincing 3D volume and crisp readable silhouette at phone size.

Wide landscape sheet, four side-by-side evenly spaced panels of equal width. Four full-body views EXACTLY the same creature, all feet at same horizontal baseline, similar size and matching proportions. Door-like neutral standing combat-ready pose with arms relaxed but outer edges distinct. From left to right: unambiguous orthographic FRONT looking straight at viewer with both sides equally visible; true orthographic SIDE profile facing right at 90 degrees, only one eye visible, no front perspective; orthographic BACK turned exactly 180 degrees with both shoulders and heels visible, face completely hidden; distinct gameplay view at 45 degrees horizontal azimuth and approximately 30 degrees top-down elevation, look down on shoulders and feet, subtle ground contact ellipse only in fourth panel. The three orthographic designs have matching height, paws, tuft edge rhythm and symmetrical shoulder stone group structure. Large clean empty gaps between subjects. Plain neutral warm light gray backdrop, monochromatic paper, no mountain scene. Final only art, no lettering, no panel labels, no texture swatches or guides, no graphic frames, no clipped anatomy.
```

### 透明动作图集

```text
Use case: stylized-concept, game sprite animation atlas. Based exactly on the mountain demon turnaround reference, especially its far-right 3/4 gameplay view. High quality 2x2 atlas of FOUR separated full-body animation keys of that same original charcoal shaggy gorilla yaoguai with muted blue-gray chest, celadon jade boulder clusters on shoulders and back, ochre moss seams and narrow amber eyes. Preserve reference character markings and style, original brushy mineral painting and matte lighting. Use the SAME camera in every image, from above at 30 degrees, 3/4 angle viewing its front and left flank, it faces toward bottom-left screen throughout. No scenery, no background color, genuine transparent alpha, no contact shadows, no effects, no text or grid lines. Exactly 2 columns and 2 rows with equal cells and thick empty gutters. Separately centered each cell, complete silhouettes with room around all extremities. Neutral same size and shared foot anchor at the lower part of each cell. TOP LEFT idle forward knuckle lean standing low, eyes facing left foreground. TOP RIGHT coiled anticipation before pounce, head and hips low, shoulders pulled BACK, hands braced, bent knees digging into ground. BOTTOM LEFT airborne stretched pounce toward lower left, BOTH long arms reaching forward and down, curled rear legs trailing behind, weight in flying torso, look toward impact, show all parts including trailing feet. BOTTOM RIGHT distinct forceful landing on both massive knuckles, knees bent deep and chest lifted half way, crouching and starting to recover upright. Clear low-to-high-to-low key poses while still within each quadrant. Do not add additional renderings or in-between frames.
```


## 2026-12-08 · 第3关实战精修

[补帧源图](return-poses.png) 有撑树蓄力、起跳过渡、转身露背和撑地回位四张透明姿势。沿用原有主视角动作与造型。WebP 运行版为 1312×1199，格位在 `MangcangAtlases.js` 中。

正式试玩现按回扑预警、实际伤害结算和紫郢收尾时刻驱动画面。最后约0.43秒从山魈站位扑向受击圈，落地后短暂稳住再回位。无护法有碎屑与闷响，部分减伤显示护盾和剩余扣血，全挡时保留青色护盾反馈。若18气血时回扑已起手，先显示护法，回扑结束后显示露背和集火。李英琼起手后发紫郢，剑光到达才触发退场动画。原战斗窗口、伤害、掉落及收尾判定沿用既有规则。

### 补帧 ImageGen 提示词

```text
Make a supplemental 2x2 TRANSPARENT animation atlas of the EXACT SAME shankui stoneback gorilla yaoguai from the provided art. Fur charcoal and soft gray chest, pale slate celadon rock plates with small ochre mica/moss on shoulders and spine, one ochre scratch over eyebrow if visible, two small blunt ivory canines, huge humanoid gorilla hands. Same scale and face, Chinese mineral pigment and textured brush matte game art exactly like references. All four poses fixed slanted top-down 30-degree camera, 3/4 as appropriate to facing. Layout exactly 2x2 equally sized cells, broad empty margins on all sides of each sprite, fully inside cell with no clipping whatsoever, genuine RGBA transparent alpha. Top left: compressed pre-pounce crouch, shoulders twisted, near left hand braced far out to image left as if pressed to a trunk OUT OF FRAME, body leg load low. DO NOT draw the tree or any prop; forepaw and silhouette separated. Top right: gather-to-launch in-between, body immediately starts to spring and shoulders high, forearms extended but elbows noticeably bent, rear feet still near body, towards lower left like reference. Bottom left: REAR three-quarter view, shown from behind at upper-right angle with NO visible face at all, twisted away with back facing camera, clear iconic central line of jade rock plates and broad left shoulder, knuckles grounded low, legs planted. Bottom right: crouched recovery from hard landing, right foreknuckles planted visibly on ground, head focused forward slightly to bottom-left, compressed elbows to abdomen, fur and rock plates swing forward but remain recognizable. No environment, platforms, text, ghosts, smoke, floor shadows, ground texture, canvas backgrounds, lines or lights. Render only the four figures with ample completely clear transparent gutters.
```
