// Optional same-origin backend; no uploads are written to disk.
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { analyze } = require('./engine');
const assets = {'/usage-analytics.js':'usage-analytics.js','/adaptive-climate.js':'adaptive-climate.js','/design-weather.js':'design-weather.js','/CAN_BC_Vancouver.Harbour.CS.712010_TMYx.2011-2025.epw':'CAN_BC_Vancouver.Harbour.CS.712010_TMYx.2011-2025.epw','/':'index.html','/index.html':'index.html','/ace.html':'ace.html','/engine.js':'engine.js','/dashboard.js':'dashboard.js','/analysis-worker.js':'analysis-worker.js','/epw-upload.js':'epw-upload.js','/professional.css':'professional.css','/scientific-report.js':'scientific-report.js','/climate-study.js':'climate-study.js'};
for (const name of ["atlas.css","atlas-config.js","atlas-core.js","atlas-worker.js","atlas-ui.js","atlas-data/stations.json","remote-weather-zip.js","local-review.js","local-review-worker.js","engineering-feedback.js","newsletter-preferences.js","homepage-globe.js","homepage-video.js","klimakoiq-background.mp4","methodology-image-credits.html","newsletters/2.8.6/dallas_heatmap.png","newsletters/2.8.6/dallas_wind.png","newsletters/2.8.6/vancouver_loads.png"]) assets['/'+name]=name;
for (const name of ['workspace-auth.js','workspace-legacy.js','workspace.css']) assets['/'+name]=name;
const server = http.createServer(async (req,res)=>{
  res.setHeader('X-Content-Type-Options','nosniff');
  if (req.method==='POST' && req.url==='/api/analyze') {
    res.setHeader('Content-Type','application/json');
    res.setHeader('Cache-Control','no-store');
    try {
      const chunks=[]; let size=0;
      for await (const chunk of req) { size+=chunk.length; if(size>8*1024*1024) {res.writeHead(413);res.end('{"error":"EPW exceeds 8 MB"}');return;} chunks.push(chunk); }
      res.end(JSON.stringify(analyze(Buffer.concat(chunks).toString('utf8'))));
    } catch(error) {res.writeHead(400);res.end(JSON.stringify({error:error.message}));}
    return;
  }
  if (req.method==='GET' && req.url==='/api/health') {res.setHeader('Content-Type','application/json');res.end('{"status":"ok"}');return;}
  const pathname=new URL(req.url,'http://localhost').pathname;
  if (req.method==='GET' && Object.hasOwn(assets,pathname)) {
    const name=assets[pathname]; res.setHeader('Content-Type',name.endsWith('.js')?'text/javascript; charset=utf-8':name.endsWith('.css')?'text/css; charset=utf-8':name.endsWith('.epw')?'text/plain; charset=utf-8':name.endsWith('.json')?'application/json; charset=utf-8':name.endsWith('.png')?'image/png':name.endsWith('.mp4')?'video/mp4':'text/html; charset=utf-8');
    const stream=fs.createReadStream(path.join(__dirname,name));stream.on('error',()=>{if(!res.headersSent)res.writeHead(404);res.end('Asset not found');});stream.pipe(res);return;
  }
  res.writeHead(404);res.end('Not found');
});
if (require.main===module) server.listen(Number(process.env.PORT||8080),'127.0.0.1',()=>console.log('KlimaKoIQ: http://127.0.0.1:'+server.address().port));
module.exports=server;
