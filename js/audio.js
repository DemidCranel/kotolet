'use strict';

// Две шины громкости. Создание контекста разрешено только после действия игрока.
class GameAudio {
  constructor(profile) {
    this.profile=profile;
    this.ctx=null;
    this.playing=false;
    this.step=0;
    this.next=0;
  }
  unlock() {
    if (!this.profile.sound || !window.AudioContext) return;
    try {
      if (!this.ctx) {
        this.ctx=new AudioContext();
        this.master=this.ctx.createGain();
        this.master.connect(this.ctx.destination);
        this.effects=this.ctx.createGain();
        this.music=this.ctx.createGain();
        this.effects.connect(this.master);
        this.music.connect(this.master);
        this.mix();
      }
      if (this.ctx.state==='suspended' || this.ctx.state==='interrupted') this.ctx.resume().catch(()=>{});
    } catch {
      this.ctx=null;
    }
  }
  mix() {
    if (!this.ctx) return;
    const now=this.ctx.currentTime;
    // Короткий линейный переход гасит щелчки и даёт точный ноль при Mute.
    function fade(bus,value) {
      const gain=bus.gain;
      gain.cancelScheduledValues(now);
      gain.setValueAtTime(gain.value,now);
      gain.linearRampToValueAtTime(value,now+.015);
    }
    fade(this.master,this.profile.sound?1:0);
    fade(this.music,this.playing?this.profile.musicVolume/100:0);
    fade(this.effects,this.profile.effectVolume/100);
  }
  setPlaying(enabled, restart=false) {
    this.playing=enabled;
    if (restart) this.step=0;
    this.next=0;
    this.mix();
  }
  note(bus,frequency,start,length,wave,level) {
    const tone=this.ctx.createOscillator();
    const envelope=this.ctx.createGain();
    tone.type=wave;
    tone.frequency.value=frequency;
    envelope.gain.setValueAtTime(0,start);
    envelope.gain.linearRampToValueAtTime(level,start+.008);
    envelope.gain.exponentialRampToValueAtTime(.0001,start+length);
    tone.connect(envelope).connect(bus);
    tone.start(start);
    tone.stop(start+length+.01);
  }
  effect(notes,wave='square',length=.075) {
    if (!this.profile.sound || !this.ctx || !this.profile.effectVolume) return;
    const now=this.ctx.currentTime;
    notes.forEach((hz,i)=>this.note(this.effects,hz,now+i*length,length*1.9,wave,.068));
  }
  // Время нот задаёт AudioContext. Короткий запас сглаживает неровный FPS.
  schedule() {
    if (!this.ctx || !this.playing || !this.profile.sound || !this.profile.musicVolume) return;
    const now=this.ctx.currentTime;
    if (this.next<now) this.next=now+.012;
    const beat=60/112/2;
    const hz=midi=>440*2**((midi-69)/12);
    while (this.next<now+.14) {
      const bar=Math.floor(this.step/8)%8, i=this.step%8;
      const chord=GameAudio.chords[bar], lead=GameAudio.melody[bar][i];
      if (lead) this.note(this.music,hz(lead),this.next,beat*1.8,'triangle',.115);
      if (i%2===0) this.note(this.music,hz(chord[i===6?2:0]-12),this.next,beat*2.8,'sine',.108);
      this.note(this.music,hz(chord[[0,1,2,3,1,3,2,1][i]]),this.next,beat*1.5,'square',.017);
      this.step++;
      this.next+=beat;
    }
  }
}

// Восемь тактов. Ноль в партии мелодии обозначает паузу.
GameAudio.chords=[
  [50,54,57,61],[49,53,57,59],[47,50,54,57],[43,47,50,54],
  [50,54,57,64],[45,49,52,59],[43,47,50,57],[45,49,52,55]
];
GameAudio.melody=[
  [66,0,69,73,76,0,73,0],[69,0,64,0,61,64,69,0],
  [71,0,74,0,78,76,74,0],[71,0,69,66,62,0,0,0],
  [66,69,74,0,76,78,81,0],[76,0,73,0,71,69,64,0],
  [67,0,71,74,78,0,76,74],[73,0,71,69,64,0,0,0]
];
