class SpeechWindow extends AudioWorkletProcessor {
  constructor(){super();this.samples=new Int16Array(96000);this.used=0;}
  process(inputs){
    const channel=inputs[0]?.[0];if(!channel)return true;
    for(let i=0;i<channel.length;i++){
      this.samples[this.used++]=Math.round(Math.max(-1,Math.min(1,channel[i]))*32767);
      if(this.used===this.samples.length){
        const batch=this.samples.slice();this.port.postMessage(batch.buffer,[batch.buffer]);
        this.samples.copyWithin(0,this.used-16000);this.used=16000;
      }
    }
    return true;
  }
}
registerProcessor('winch-speech-window',SpeechWindow);
