import { chromium } from 'playwright';
import { spawn, execFileSync } from 'node:child_process';
import { mkdir, readFile, stat, writeFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { once } from 'node:events';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const studio=path.dirname(fileURLToPath(import.meta.url));
const root=path.resolve(studio,'../..'),cache=path.join(studio,'.cache'),out=path.join(root,'docs/assets');
const stills=process.argv.includes('--stills');
const fps=30,duration=32;
const sources={
  world:'3d/r3f-scene-world',placement:'3d/guided-placement',
  reveal:'3d/reversible-build-reveal',glass:'3d/glass-over-webgl',
  calm:'app-ui/calm-focused-ui',pipeline:'agent-pipeline'
};
await mkdir(cache,{recursive:true});await mkdir(out,{recursive:true});
for(const [name,folder] of Object.entries(sources)){
  const file=path.join(root,'skills',folder,'assets',`${path.basename(folder)}.gif`);
  const target=path.join(cache,`${name}.mp4`);
  const fresh=await stat(target).catch(()=>null);
  if(!fresh||fresh.mtimeMs<(await stat(file)).mtimeMs){
    console.log(`Preparing ${name}…`);
    execFileSync('ffmpeg',['-v','error','-y','-i',file,'-vf','pad=ceil(iw/2)*2:ceil(ih/2)*2','-c:v','libx264','-crf','15','-pix_fmt','yuv420p','-movflags','+faststart',target]);
  }
}
const types={'.html':'text/html','.ttf':'font/ttf','.mp4':'video/mp4','.png':'image/png','.gif':'image/gif'};
const server=createServer(async(req,res)=>{
  try{
    const file=path.resolve(root,'.'+decodeURIComponent(new URL(req.url,'http://localhost').pathname));
    if(!file.startsWith(root+path.sep)){res.writeHead(403).end();return}
    const data=await readFile(file),range=req.headers.range;
    res.setHeader('Content-Type',types[path.extname(file)]||'application/octet-stream');
    if(range){const match=/bytes=(\d+)-(\d*)/.exec(range);if(!match){res.writeHead(416).end();return}
      const start=Number(match[1]),end=match[2]?Number(match[2]):data.length-1;
      res.writeHead(206,{'Accept-Ranges':'bytes','Content-Range':`bytes ${start}-${end}/${data.length}`,'Content-Length':end-start+1});res.end(data.subarray(start,end+1));
    }else{res.setHeader('Content-Length',data.length);res.end(data)}
  }catch{res.writeHead(404).end('Not found')}
});
server.listen(0,'127.0.0.1');await once(server,'listening');
let browser;
try{
  // Playwright's bundled browser by default; optionally use an installed Chrome.
  browser=await chromium.launch({headless:true,...(process.env.SHOWCASE_CHROME?{executablePath:process.env.SHOWCASE_CHROME}:{})});
  const page=await browser.newPage({viewport:{width:1920,height:1200},deviceScaleFactor:1});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto(`http://127.0.0.1:${server.address().port}/docs/showcase/index.html?render=1`);
  await page.evaluate(async()=>{window.__recording=true;await document.fonts.ready;await document.fonts.load('500 32px Space');await document.fonts.load('400 20px Plex')});
  const capture=async(t,type='jpeg')=>Buffer.from(await page.evaluate(async({t,type})=>{
    await window.renderFrame(t);return document.querySelector('canvas').toDataURL(`image/${type}`,.95).split(',')[1];
  },{t,type}),'base64');
  await writeFile(path.join(out,'showcase-poster.png'),await capture(2.4,'png'));
  const review=path.join(studio,'review');await mkdir(review,{recursive:true});
  for(const t of [0,2.4,3.8,4.4,6,8.5,10.5,13,16.5,18,20.5,23.5,26,28.4,30,31.96]){
    await writeFile(path.join(review,`${String(t).replace('.','-')}.jpg`),await capture(t));
  }
  if(errors.length)throw Error(errors.join('\n'));
  console.log('Poster and 16 review frames rendered; no browser errors.');
  if(stills)process.exitCode=0;
  else{
    const picture=path.join(cache,'picture.mp4');
    const ff=spawn('ffmpeg',['-v','error','-y','-f','image2pipe','-framerate',String(fps),'-i','pipe:0','-an','-c:v','libx264','-preset','medium','-crf','19','-pix_fmt','yuv420p',picture],{stdio:['pipe','inherit','inherit']});
    let encodeError;ff.on('error',e=>{encodeError=e});ff.stdin.on('error',e=>{encodeError=e});
    const encoded=once(ff,'close');
    for(let frame=0;frame<duration*fps;frame++){
      if(encodeError)throw encodeError;
      const bytes=await capture(frame/fps);
      if(!ff.stdin.write(bytes))await once(ff.stdin,'drain');
      if(frame%(fps*4)===0)console.log(`Rendering ${frame/fps}s / ${duration}s`);
    }
    ff.stdin.end();const [code]=await encoded;if(code!==0)throw Error(`ffmpeg exited ${code}`);
    execFileSync('python3',[path.join(studio,'soundtrack.py')]);
    execFileSync('ffmpeg',['-v','error','-y','-i',picture,'-i',path.join(cache,'soundtrack.wav'),'-c:v','copy','-af','volume=8dB','-c:a','aac','-b:a','160k','-movflags','+faststart','-shortest',path.join(out,'showcase.mp4')]);
    console.log('Creating README loop…');
    execFileSync('ffmpeg',['-v','error','-y','-i',path.join(out,'showcase.mp4'),'-filter_complex','fps=10,scale=800:-1:flags=lanczos,split[a][b];[a]palettegen=max_colors=96:stats_mode=diff[p];[b][p]paletteuse=dither=bayer:bayer_scale=4:diff_mode=rectangle','-loop','0',path.join(out,'showcase.gif')]);
    if(errors.length)throw Error(errors.join('\n'));
    console.log('Done: docs/assets/showcase.mp4 + showcase.gif + showcase-poster.png');
  }
}finally{if(browser)await browser.close();server.close()}
