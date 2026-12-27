export class GameAudio {
  constructor(settings) {
    this.settings = settings;
    this.ctx = null;
    this.musicGain = null;
    this.sfxGain = null;
    this.musicTimer = null;
    this.step = 0;
    this.lastPaint = 0;
  }

  async unlock() {
    if (!this.ctx) {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return false;
      this.ctx = new AudioContext();
      const master = this.ctx.createGain();
      master.gain.value = 0.9;
      master.connect(this.ctx.destination);
      this.musicGain = this.ctx.createGain();
      this.sfxGain = this.ctx.createGain();
      this.musicGain.connect(master);
      this.sfxGain.connect(master);
      this.applySettings();
    }
    if (this.ctx.state === "suspended") await this.ctx.resume();
    return true;
  }

  applySettings() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.musicGain.gain.setTargetAtTime((this.settings.music/100)*0.14,t,0.05);
    this.sfxGain.gain.setTargetAtTime((this.settings.sfx/100)*0.5,t,0.05);
  }

  tone({frequency=440,endFrequency=null,duration=0.18,type="sine",volume=0.16,delay=0,music=false}) {
    if (!this.ctx) return;
    const start = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(frequency,start);
    if (endFrequency) osc.frequency.exponentialRampToValueAtTime(Math.max(25,endFrequency),start+duration);
    gain.gain.setValueAtTime(0.0001,start);
    gain.gain.exponentialRampToValueAtTime(volume,start+0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001,start+duration);
    osc.connect(gain).connect(music ? this.musicGain : this.sfxGain);
    osc.start(start);
    osc.stop(start+duration+0.04);
  }

  noise(duration=0.25,volume=0.16,frequency=1200) {
    if (!this.ctx) return;
    const buffer = this.ctx.createBuffer(1,Math.floor(this.ctx.sampleRate*duration),this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i=0;i<data.length;i++) data[i]=(Math.random()*2-1)*(1-i/data.length);
    const source=this.ctx.createBufferSource();
    const filter=this.ctx.createBiquadFilter();
    const gain=this.ctx.createGain();
    source.buffer=buffer;
    filter.type="bandpass";
    filter.frequency.value=frequency;
    gain.gain.value=volume;
    source.connect(filter).connect(gain).connect(this.sfxGain);
    source.start();
  }

  startMusic() {
    if (!this.ctx || this.musicTimer) return;
    const chords = [
      [261.63,329.63,392],
      [220,261.63,329.63],
      [174.61,220,261.63],
      [196,246.94,293.66]
    ];
    const play = () => {
      const chord = chords[this.step % chords.length];
      chord.forEach((f,i)=>this.tone({frequency:f,duration:1.45,type:"triangle",volume:0.11-i*0.018,delay:i*0.07,music:true}));
      this.tone({frequency:chord[0]/2,duration:1.5,type:"sine",volume:0.22,music:true});
      this.tone({frequency:chord[2]*2,duration:0.45,type:"sine",volume:0.035,delay:0.72,music:true});
      this.step++;
    };
    play();
    this.musicTimer=setInterval(play,1500);
  }

  stopMusic() {
    if (this.musicTimer) clearInterval(this.musicTimer);
    this.musicTimer=null;
  }

  click(){this.tone({frequency:560,endFrequency:820,duration:0.09,type:"triangle",volume:0.1});}
  paint(gravity){
    const now=performance.now();
    if(now-this.lastPaint<90)return;
    this.lastPaint=now;
    const base={down:330,up:660,left:440,right:550,erase:240}[gravity]||440;
    this.noise(0.11,0.045,base*2.4);
    this.tone({frequency:base,endFrequency:base*1.25,duration:0.11,type:"sine",volume:0.035});
  }
  jump(){this.tone({frequency:330,endFrequency:660,duration:0.16,type:"triangle",volume:0.11});}
  land(){this.noise(0.09,0.07,520);}
  star(){[880,1174.66,1567.98].forEach((f,i)=>this.tone({frequency:f,duration:0.24,type:"sine",volume:0.11,delay:i*0.06}));}
  key(){this.tone({frequency:1046.5,endFrequency:1568,duration:0.28,type:"triangle",volume:0.14});}
  door(){this.noise(0.45,0.12,420);this.tone({frequency:130,endFrequency:260,duration:0.45,type:"sawtooth",volume:0.05});}
  switchOn(){this.tone({frequency:520,endFrequency:780,duration:0.16,type:"square",volume:0.07});}
  fountain(){[523.25,659.25,783.99].forEach((f,i)=>this.tone({frequency:f,duration:0.3,type:"sine",volume:0.09,delay:i*0.07}));}
  death(){this.noise(0.35,0.2,700);this.tone({frequency:320,endFrequency:55,duration:0.45,type:"sawtooth",volume:0.14});}
  win(){[523.25,659.25,783.99,1046.5].forEach((f,i)=>this.tone({frequency:f,duration:0.42,type:"triangle",volume:0.14,delay:i*0.11}));}
  unlock(){[659.25,880,1318.5].forEach((f,i)=>this.tone({frequency:f,duration:0.35,type:"sine",volume:0.12,delay:i*0.09}));}
}
