import {shankuiSwordTime} from "./ShankuiPerformance.js";

const musicTracks=["valley-loop","ciyun-loop","river-loop","poison-loop","ocean-loop","cave-loop","palace-loop","north-loop"];



const soundRoot = new URL("../../assets/production/audio/", import.meta.url);

export class ChapterAudio {
  enabled = false;
  clips = new Map();
  music = null;
  musicName = "";
  lastAttack = null;
  lastImpact = null;
  shankuiSwordHit = false;

  clip(name) {
    if (!this.clips.has(name)) {
      const audio = new Audio(new URL(name + ".wav", soundRoot).href);
      audio.preload = "none";
      this.clips.set(name, audio);
    }
    return this.clips.get(name);
  }

  play(name, volume = .45) {
    if (!this.enabled || document.hidden) return;
    const audio = this.clip(name);
    audio.volume = volume;
    audio.currentTime = 0;
    audio.play().catch(() => {});
  }

  toggle(realm) {
    this.enabled = !this.enabled;
    if (!this.enabled) {
      for (const audio of this.clips.values()) audio.pause();
    }
    this.syncMusic(realm);
    return this.enabled;
  }

  syncMusic(realm) {
    if (!this.enabled || document.hidden) {
      this.music?.pause();
      return;
    }

    const name=musicTracks[realm] ?? musicTracks[0];
    if (this.musicName !== name || !this.music) {
      this.music?.pause();
      this.music = this.clip(name);
      this.musicName = name;
      this.music.loop = true;
      this.music.volume = .24;
    }
    if (this.music.paused) this.music.play().catch(() => {});
  }

  battle(game, phase, strikes) {
    if (!this.enabled) return;
    const shot = game.shots[0];
    if (shot && shot !== this.lastAttack) {
      this.lastAttack = shot;
      this.play(game.time < game.focusUntil ? "focus-sword" : "single-sword", .27);
    }
    if(game.wardTrial?.state==="lit" && game.wardTrial!==this.lastWardTrial){
      this.lastWardTrial=game.wardTrial;
      this.play("shield-block",.34);
    }
    if (game.enemyImpact && game.enemyImpact !== this.lastImpact) {
      this.lastImpact = game.enemyImpact;
      const forestCounter=game.enemyImpact.kind==="counter" &&
        (game.index===24 || (game.index<24 && game.stage.foe?.name?.includes("木魃")));
      const coldCounter=game.coldDrake && game.enemyImpact.kind==="counter";
      if(forestCounter || coldCounter)this.play("focus-sword",.42);
      else if (game.enemyImpact.kind === "counter" || game.enemyImpact.shielded) {
        const stopped = game.enemyImpact.kind === "counter" || game.enemyImpact.hpLost === 0;
        this.play(stopped || game.shield > 0 ? "shield-block" : "shield-break");
      } else if(game.index===2){
        this.play("shankui-ground", .4);
      }
    }
    if(game.coldDrake && game.finisher && this.lastColdFinish!==game.coldDrake){
      this.lastColdFinish=game.coldDrake;
      this.play("focus-sword",.45);
    }
    if(!game.finisher || game.index!==2)this.shankuiSwordHit=false;
    else if(!this.shankuiSwordHit && game.time-(game.finisher-1.6)>=shankuiSwordTime){
      this.shankuiSwordHit=true;
      this.play("shankui-sword", .42);
    }
    if (phase === "trial" && (strikes !== game.strikes || phase !== game.phase)) {
      if (game.phase === "promoting") this.play("trial-clear");
      else if (game.phase === "failed") this.play("trial-fail");
      else this.play("trial-strike");
    }
  }
}
