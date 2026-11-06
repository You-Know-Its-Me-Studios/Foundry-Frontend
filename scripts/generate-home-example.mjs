import { writeFileSync } from 'node:fs';
// Authored synthetic audio for the explicitly labelled homepage illustration.
// No recording, sample library, or user contribution is represented by this file.
const rate=16000,seconds=8,count=rate*seconds,samples=new Float32Array(count);let seed=318171;
for(let i=0;i<count;i++){seed=(Math.imul(seed,1664525)+1013904223)>>>0;const time=i/rate,noise=(seed/4294967296*2-1),fade=Math.min(1,time/.2,(seconds-time)/.25),tick=Math.exp(-(((time%1.7)-.13)**2)/.00008);samples[i]=(noise*.025+Math.sin(time*Math.PI*2*78)*.018+Math.sin(time*Math.PI*2*117)*.007+tick*.11)*Math.max(0,fade);}
const wav=Buffer.alloc(44+count*2);wav.write('RIFF');wav.writeUInt32LE(wav.length-8,4);wav.write('WAVEfmt ',8);wav.writeUInt32LE(16,16);wav.writeUInt16LE(1,20);wav.writeUInt16LE(1,22);wav.writeUInt32LE(rate,24);wav.writeUInt32LE(rate*2,28);wav.writeUInt16LE(2,32);wav.writeUInt16LE(16,34);wav.write('data',36);wav.writeUInt32LE(count*2,40);for(let i=0;i<count;i++)wav.writeInt16LE(Math.round(samples[i]*32767),44+i*2);
writeFileSync('public/media/foundry-example-ambience.wav',wav);
const peaks=Array.from({length:80},(_,index)=>{const start=Math.floor(index*count/80),end=Math.floor((index+1)*count/80);let peak=0;for(let i=start;i<end;i++)peak=Math.max(peak,Math.abs(samples[i]));return Math.round(peak/.16*100)/100;});writeFileSync('src/home/example-waveform.json',JSON.stringify(peaks)+'\n');
console.log('Created authored 8-second example audio and measured waveform.');
