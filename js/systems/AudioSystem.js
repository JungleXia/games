const themes = [
  [196,.11],[247,.14],[294,.12],[330,.12],[392,.16],[440,.10],[220,.17],[261,.17],
  [523,.2],[622,.16],[784,.18],[146,.26],[109,.3],[82,.22],[659,.23],[349,.18],
  [587,.13],[1047,.23],[73,.36],[450,.33]
];
const cues = {
  click:0, sword:1, evade:2, potion:3, flag:4, beast:5, stones:6, recruit:7, reward:8, clear:9,
  choice:10, strike:11, boss:12, danger:13, realm:14, shield:15, heal:16, ultimate:17, thunder:18, defeat:19
};
const melody = [196,247,294,330,294,247,220,196,220,247,294,392,330,294,247,220];
const attackPitches = { single:622, radius:278, chain:422, line:513, fan:344, field:188 };
const stormPitches = { jade:142, tide:112, violet:89, eclipse:62 };

export class AudioSystem {
  constructor(engine) {
    this.engine = engine;
    this.context = null;
    this.next = 2;
    this.note = 0;
    this.swordWait = 0;
    this.artReady = 0;
    this.monsterReady = 0;
    engine.events.on('giftEffect', id => this.play(id));
    engine.events.on('lightning', beat => this.playStorm(beat));
    engine.events.on('defeat', unit => this.play(unit.drop === 'boss' ? 'clear' : 'defeat', .23));
    engine.events.on('skillOffer', () => this.play('choice'));
    engine.events.on('evade', () => this.play('evade', .16));
    engine.events.on('dangerBurst', () => this.play('danger', .36));
    engine.events.on('artCast', ({ art }) => this.playArt(art));
    engine.events.on('monsterImpact', cast => this.playMonster(cast));
    engine.events.on('sword', ({ art }) => {
      if (this.swordWait > 0) return;
      this.swordWait = .44;
      if (art) this.playArt(art,.45);
      else this.play('sword', .21);
    });
  }

  unlock() {
    const Constructor = window.AudioContext ?? window.webkitAudioContext;
    if (!Constructor) return;
    if (!this.context) this.context = new Constructor();
    if (this.context.state !== 'running') this.context.resume().catch(() => {});
  }

  tone(freq, duration, volume, kind, offset = 0, fall = .97) {
    if (!this.context || this.context.state !== 'running') return;
    const audio = this.context;
    const start = audio.currentTime + offset;
    const oscillator = audio.createOscillator();
    const gain = audio.createGain();
    oscillator.frequency.setValueAtTime(freq, start);
    oscillator.frequency.exponentialRampToValueAtTime(Math.max(20,freq*fall),start+duration);
    oscillator.type = kind;
    gain.gain.setValueAtTime(.0001,start);
    gain.gain.exponentialRampToValueAtTime(volume,start+.025);
    gain.gain.exponentialRampToValueAtTime(.0001,start+duration);
    oscillator.connect(gain);
    gain.connect(audio.destination);
    oscillator.start(start);
    oscillator.stop(start+duration+.03);
  }

  play(name, intensity = 1) {
    if (!this.context || !this.engine.state.settings.sound || document.hidden) return;
    const index = cues[name] ?? 0;
    const [freq,duration] = themes[index];
    const low = index > 10 && index < 14 || index === 18;
    this.tone(freq,duration,.05 * intensity,low ? 'triangle' : 'sine',0,low ? .43 : .84);
    this.tone(freq * (low ? 1.11 : 1.5),duration*.77,.017 * intensity,'sine',.026,low ? .5 : .98);
  }

  playArt(art, intensity = 1) {
    if (!this.context || this.context.currentTime < this.artReady || !this.engine.state.settings.sound || document.hidden) return;
    this.artReady = this.context.currentTime + .12;
    const pitch = attackPitches[art.geometry] + art.motifs*9;
    const warm = art.burn || art.style.includes('bolt') || art.style.includes('thunder');
    this.tone(pitch,.14,.027*intensity,warm ? 'triangle' : 'sine',0,art.drain ? .43 : .73);
    this.tone(pitch*(art.guard ? 1.51 : 1.25),.14,.011*intensity,'sine',.054,.94);
    if (art.geometry === 'chain') this.tone(pitch*1.64,.10,.012*intensity,'triangle',.13,.72);
  }

  playStorm(beat) {
    if (!this.context || !this.engine.state.settings.sound || document.hidden) return;
    const pitch=stormPitches[beat.theme];
    const length=beat.final?.52:.30;
    const strength=beat.final?1:beat.surge?.76:.58;
    this.tone(pitch,length,.055*strength,'triangle',0,.42);
    this.tone(pitch*(beat.guarded?3.2:1.43),length*.64,.018*strength,'sine',.045,.78);
  }

  playMonster(cast) {
    if (!this.context || this.context.currentTime < this.monsterReady || !this.engine.state.settings.sound || document.hidden) return;
    this.monsterReady = this.context.currentTime+.12;
    const pitch = ({ lane:194, fan:228, fork:303, circle:150, scatter:251, annulus:112 })[cast.profile.shape];
    const intensity = cast.pulse ? .33 : cast.empowered ? .87 : .53;
    const type = cast.profile.pierce ? 'sawtooth' : 'triangle';
    this.tone(pitch,.17,.028*intensity,type,0,cast.profile.windup>.75 ? .37 : .58);
    if (cast.profile.after) this.tone(pitch*1.25,.12,.013*intensity,'sine',.06,.72);
  }

  update(dt) {
    this.swordWait -= dt;
    if (!this.engine.state.settings.music || document.hidden) return;
    this.next -= dt;
    if (this.next > 0) return;
    const pitch = melody[this.note++ % melody.length];
    this.next = this.note % 4 === 0 ? 1.65 : .86;
    this.tone(pitch,1.08,.045,'triangle');
    this.tone(pitch * 2, .48, .011, 'sine', .015);
    if (this.note % 4 === 1) this.tone(98, 2.3, .016, 'sine');
  }
}
