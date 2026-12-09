import test from "node:test";
import assert from "node:assert/strict";
import {existsSync,readFileSync} from "node:fs";
import {lateEncounterArt,regionalArt,campaignItems} from "../js/world/CampaignArt.js";
import {mangcangAtlases} from "../js/world/MangcangAtlases.js";

const root=new URL("../",import.meta.url);
const atlasRoot=new URL("js/world/MangcangAtlases.js",root);

test("后段具名关卡逐项对应到独立的四姿势图",()=>{
  const baseline=JSON.parse(readFileSync(new URL("docs/千关策划数据基线.json",root),"utf8"));
  assert.deepEqual(Object.keys(lateEncounterArt).map(Number),baseline.artWorkPackages.map(a=>a.floor));
  const names=new Set();
  for(const {name,widths} of Object.values(lateEncounterArt)){
    names.add(name);
    assert.equal(mangcangAtlases[name]?.poses.length,4,name);
    assert.ok(widths.length===4 && widths.every(w=>w>0),name);
  }
  assert.equal(names.size,baseline.artWorkPackages.length);
  assert.deepEqual(Object.keys(regionalArt).map(Number),[2,3,4,5,6,7]);
});

test("需要加载的姿势图与图鉴图集都随本地游戏交付",()=>{
  for(const {file,poses} of Object.values(mangcangAtlases)){
    assert.ok(existsSync(new URL(file,atlasRoot)),file);
    assert.ok(poses.every(([x,y,w,h])=>x>=0&&y>=0&&w>0&&h>0),file);
  }
  for(const [name,icons] of Object.entries(campaignItems)){
    assert.ok(existsSync(new URL("assets/production/web/"+name+".webp",root)),name);
    assert.ok(Object.values(icons).every(([x,y,w,h])=>x>=0&&y>=0&&w>0&&h>0),name);
  }
});
