// Full form/CRUD flow with mocked API. Never changes the live hotel database.
const {JSDOM}=require('jsdom');
const fs=require('node:fs');
const path=require('node:path');
const assert=require('node:assert/strict');
const root=path.join(__dirname,'..');
const read=f=>fs.readFileSync(path.join(root,f),'utf8');
const settle=async()=>{for(let i=0;i<8;i++)await new Promise(setImmediate);};
async function setup(){
  const dom=new JSDOM(read('admin.html'),{url:'https://example.test/kurs-federico/admin.html',runScripts:'outside-only'});
  const w=dom.window,d=w.document;
  const state={rooms:[],writes:[],uploads:[],deleted:[],revoked:[],saveError:null,uploadError:null,deleteError:null,readError:false,gate:null,user:{id:'admin',email:'admin@example.test'}};
  w.HTMLDialogElement.prototype.showModal=function(){this.open=true;};
  w.HTMLDialogElement.prototype.close=function(){if(this.open){this.open=false;this.dispatchEvent(new w.Event('close'));}};
  w.URL.createObjectURL=()=> 'blob:test-preview';w.URL.revokeObjectURL=url=>state.revoked.push(url);
  w.hotelRoot=new URL('https://example.test/kurs-federico/');
  w.eval('const SUPABASE_URL="https://hotel.supabase.co";\n'+read('assets/js/images.js'));
  w.eval(read('assets/js/admin-api.js'));
  w.requireHotelAdmin=async()=>{if(!state.user)throw Error('SIGN_IN_REQUIRED');return state.user;};
  w.readAdminRooms=async()=>{if(state.readError)throw Error('offline');return [...state.rooms];};
  w.saveAdminRoom=async(id,values,existing)=>{state.writes.push({id,values:{...values},existing});if(state.saveError)throw state.saveError;
    const record={id,...values};state.rooms=existing?state.rooms.map(r=>r.id===id?record:r):[...state.rooms,record];return record;};
  w.uploadAdminPhoto=async(file,id)=>{state.uploads.push({file,id});if(state.gate)await state.gate;if(state.uploadError)throw state.uploadError;return {image_file:'uploads/'+id+'.webp'};};
  w.deleteAdminRoom=async id=>{if(state.deleteError)throw state.deleteError;state.deleted.push(id);state.rooms=state.rooms.filter(r=>r.id!==id);};
  w.eval(read('assets/js/dialogs.js')+'\n'+read('assets/js/admin.js'));
  await settle();
  const el=id=>d.getElementById(id);
  return {w,d,state,el,close:()=>w.close(),
    click:async id=>{el(id).click();await settle();},
    fill:(id,value)=>{el(id).value=value;el(id).dispatchEvent(new w.Event('input',{bubbles:true}));},
    choose:(name='room.jpg',size=20)=>{const file=new w.File([new Uint8Array(size)],name,{type:'image/jpeg'});Object.defineProperty(el('edit-upload'),'files',{value:[file],configurable:true});el('edit-upload').dispatchEvent(new w.Event('change'));return file;},
    submit:async()=>{el('room-form').dispatchEvent(new w.Event('submit',{bubbles:true,cancelable:true}));await settle();}
  };
}
(async()=>{
  const p=await setup(),{el,state,w}=p;
  assert.equal(el('admin-content').hidden,false);
  await p.click('add-room');assert(el('room-editor').open);
  assert.match(el('edit-slug').value,/^room-[a-f0-9]{12}$/);
  await p.submit();assert.equal(state.writes.length,0,'empty required fields blocked');
  p.fill('edit-name','Новий номер');p.fill('edit-price','2500');
  await p.submit();assert.equal(state.rooms.length,1,'name and price suffice with default photo');
  assert.equal(state.writes[0].values.description,'');assert.equal(el('room-editor').open,false);
  el('room-rows').querySelector('button').click();
  assert.equal(el('edit-slug').disabled,true);p.fill('edit-name','Оновлений номер');p.fill('edit-price','3200');el('edit-active').checked=false;
  el('edit-image').value='';
  const file=p.choose();assert.equal(el('image-preview').getAttribute('src'),'blob:test-preview');
  assert.equal(el('room-form').checkValidity(),true,'upload does not require a library selection');
  assert.equal(el('edit-upload').type,'file');assert.equal(el('clear-upload').hidden,false);
  state.saveError={code:'23505'};
  await p.submit();assert.equal(state.uploads.length,1);assert.equal(state.uploads[0].file,file);assert(el('room-editor').open);
  const firstUpload=state.writes.at(-1).values.image_file;assert.match(firstUpload,/^uploads\//);
  state.saveError=null;await p.submit();assert.equal(state.uploads.length,1,'retry uses uploaded image');
  assert.equal(state.rooms[0].price_per_night,3200);assert.equal(state.rooms[0].is_active,false);assert(state.revoked.length);
  el('room-rows').querySelector('button').click();assert.equal(el('edit-image').value,firstUpload);
  assert.equal(el('image-preview').src,'https://hotel.supabase.co/storage/v1/object/public/room-photos/'+firstUpload.slice(8));
  p.choose('bad.svg');assert.equal(el('edit-upload').checkValidity(),false);const count=state.writes.length;await p.submit();assert.equal(state.writes.length,count);
  await p.click('clear-upload');assert.equal(el('edit-upload').checkValidity(),true);
  p.choose('too-big.jpg',8*1024*1024+1);assert.equal(el('edit-upload').checkValidity(),false);
  p.choose('new.jpg');state.uploadError={code:'PHOTO_STORAGE_NOT_CONFIGURED'};
  await p.submit();assert.match(el('editor-status').textContent,/005_room_photos/);assert.equal(state.writes.length,count);
  state.uploadError=null;await p.click('cancel-editor');await p.click('add-room');assert.equal(el('clear-upload').hidden,true);
  await p.click('cancel-editor');el('room-rows').querySelectorAll('button')[1].click();
  state.deleteError={code:'23503'};await p.click('confirm-delete');assert(el('delete-dialog').open);assert.match(el('delete-status').textContent,/has bookings/);
  state.deleteError=null;await p.click('confirm-delete');assert.equal(state.rooms.length,0);assert.equal(el('empty-rooms').hidden,false);
  await p.click('add-room');p.fill('edit-name','Race');p.fill('edit-price','100');p.choose();
  let release;state.gate=new Promise(r=>release=r);await p.submit();assert.equal(el('save-room').disabled,true);
  const before=state.writes.length;await p.submit();assert.equal(state.writes.length,before);
  state.user=null;w.document.dispatchEvent(new w.CustomEvent('hotel-auth-change',{detail:{event:'SIGNED_OUT'}}));
  release();await settle();assert.equal(state.writes.length,before,'session change during upload blocks room save');assert.equal(el('admin-content').hidden,true);
  p.close();
  console.log('PASS: required fields, automatic address, create/read/update/delete, uploaded preview, retries, image preservation, validation, failed upload, FK protection, busy state and session-change guard. API mocked.');
})().catch(e=>{console.error(e);process.exitCode=1;});
