const sharp = require(process.argv[2] || 'sharp');
const fs = require('node:fs');
const path = require('node:path');
const root = __dirname;
const folder = path.join(root,'assets/img');
const output = path.join(folder,'optimized');
(async()=>{
  fs.mkdirSync(output,{recursive:true});
  const manifest={};let before=0,after=0;
  for(const file of fs.readdirSync(folder).filter(f=>/\.(png|jpe?g|webp)$/i.test(f))) {
    const source=path.join(folder,file),target=path.join(output,file+'.webp');
    const image=sharp(source).rotate();
    const info=await image.resize({width:2560,height:2560,fit:'inside',withoutEnlargement:true}).webp({quality:90,effort:5,smartSubsample:true}).toFile(target);
    before+=fs.statSync(source).size;after+=info.size;
    manifest[file]={file:'optimized/'+file+'.webp',width:info.width,height:info.height};
  }
  fs.writeFileSync(path.join(folder,'image-manifest.json'),JSON.stringify(manifest,null,2)+'\n');
  fs.writeFileSync(path.join(root,'assets/js/images.js'),`(() => {\n  const images = ${JSON.stringify(manifest)};\n  window.HotelImages = {\n    url(filename, base) {\n      if (/^uploads\\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\\.webp$/i.test(filename || '') && typeof SUPABASE_URL !== 'undefined') {\n        return new URL('/storage/v1/object/public/room-photos/' + filename.slice(8), SUPABASE_URL).href;\n      }\n      const safe = /^[a-z0-9][a-z0-9._-]*\\.(png|jpe?g|webp|avif)$/i.test(filename || '');\n      const name = safe ? filename : 'hero.png';\n      return new URL('assets/img/' + (images[name]?.file || name), base).href;\n    }\n  };\n})();\n`);
  console.log(`Photos: ${(before/1048576).toFixed(1)} MiB → ${(after/1048576).toFixed(1)} MiB (${Object.keys(manifest).length} photos). Original icons unchanged.`);
})().catch(error=>{console.error(error);process.exitCode=1;});
