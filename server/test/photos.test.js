const {test} = require('node:test');
const assert = require('node:assert/strict');
const sharp = require('sharp');
const {createApp} = require('../app');
const {validRoomPhoto} = require('../room-photos');
const id = '11111111-1111-4111-8111-111111111111';
test('photo endpoint checks role, decodes real images, optimizes and handles storage errors',async()=>{
  let storageError = null; const uploads=[];
  const app=createApp({url:'https://example.invalid',key:'public',origins:[],clientFactory:(url,key,options)=>{
    const token=options.global.headers.Authorization;
    return {auth:{getUser:async()=>({data:{user:{id:'user'}},error:null})},
      rpc:()=>({abortSignal:async()=>({data:token==='Bearer admin',error:null})}),
      storage:{from:bucket=>({upload:async(name,bytes,settings)=>{uploads.push({bucket,name,bytes,settings,token});return {error:storageError};}})}
    };
  }});
  const server=app.listen(0,'127.0.0.1');await new Promise(r=>server.once('listening',r));
  const url='http://127.0.0.1:'+server.address().port+'/api/admin/photos/'+id;
  const send=(body,token='admin',type='image/png')=>fetch(url,{method:'POST',headers:{'Content-Type':type,...(token?{Authorization:'Bearer '+token}:{})},body});
  const png=await sharp({create:{width:3000,height:1500,channels:3,background:'#abcdef'}}).png().toBuffer();
  try {
    assert.equal((await send(png,null)).status,401);
    assert.equal((await send(png,'member')).status,403);
    assert.equal(uploads.length,0);
    const response=await send(png);
    assert.equal(response.status,201);assert.deepEqual(await response.json(),{image_file:'uploads/'+id+'.webp'});
    const uploaded=uploads[0];assert.equal(uploaded.bucket,'room-photos');assert.equal(uploaded.token,'Bearer admin');
    assert.equal(uploaded.name,id+'.webp');assert.equal(uploaded.settings.contentType,'image/webp');
    const info=await sharp(uploaded.bytes).metadata();assert.equal(info.format,'webp');assert.equal(info.width,2560);assert.equal(info.height,1280);
    assert.equal((await send(Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="2" height="2"></svg>'))).status,400);
    assert.equal((await send(Buffer.from('not an image'))).status,400);
    const largePixels=await sharp({create:{width:6000,height:5000,channels:3,background:'white'}}).png().toBuffer();
    assert.equal((await send(largePixels)).status,400);
    assert.equal((await send(Buffer.alloc(8*1024*1024+1))).status,413);
    storageError={message:'Bucket not found',statusCode:'404'};
    assert.equal((await (await send(png)).json()).error.code,'PHOTO_STORAGE_NOT_CONFIGURED');
    storageError={message:'new row violates row-level security policy',statusCode:'403'};
    assert.equal((await (await send(png)).json()).error.code,'PHOTO_STORAGE_DENIED');
    storageError={message:'upstream timeout',statusCode:'500'};
    assert.equal((await (await send(png)).json()).error.code,'PHOTO_UPLOAD_FAILED');
    assert(validRoomPhoto('uploads/'+id+'.webp'));assert(validRoomPhoto('roomonemain.png'));
    for(const bad of ['uploads/../secret.webp','https://evil.test/a.png','../photo.jpg','uploads/foo.svg'])assert.equal(validRoomPhoto(bad),false);
  } finally {await new Promise(r=>server.close(r));}
});
