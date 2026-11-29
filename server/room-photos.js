const sharp = require('sharp');
const fail = (status, code) => Object.assign(new Error(code), {status, code});
const uploadName = /^uploads\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.webp$/i;
const localName = /^[a-z0-9][a-z0-9._-]*\.(png|jpe?g|webp|avif)$/i;
function validRoomPhoto(value) {
  return typeof value === 'string' && value.length <= 200 && (localName.test(value) || uploadName.test(value));
}
async function saveRoomPhoto(db, id, bytes) {
  if (!Buffer.isBuffer(bytes) || !bytes.length) throw fail(400, 'INVALID_PHOTO');
  let photo;
  try {
    const image = sharp(bytes, {limitInputPixels:25000000, failOn:'warning'});
    const info = await image.metadata();
    if (!['jpeg','png','webp','heif'].includes(info.format) || (info.pages || 1) > 1) throw Error('Unsupported image');
    // Re-encode actual image data, strip metadata and keep the original aspect ratio.
    photo = await image.rotate().resize({width:2560,height:2560,fit:'inside',withoutEnlargement:true})
      .webp({quality:90,effort:4}).toBuffer();
  } catch { throw fail(400, 'INVALID_PHOTO'); }
  if (photo.length > 5 * 1024 * 1024) throw fail(413, 'PHOTO_TOO_LARGE');
  const {error} = await db.storage.from('room-photos').upload(id + '.webp', photo, {
    contentType:'image/webp', cacheControl:'31536000', upsert:true
  });
  if (error) {
    if (['NoSuchBucket','BucketNotFound'].includes(error.code) || /bucket.*not found/i.test(error.message || '')) throw fail(503, 'PHOTO_STORAGE_NOT_CONFIGURED');
    if (Number(error.statusCode) === 403 || /row.level security|permission/i.test(error.message || '')) throw fail(403, 'PHOTO_STORAGE_DENIED');
    throw fail(503, 'PHOTO_UPLOAD_FAILED');
  }
  return {image_file:'uploads/' + id + '.webp'};
}
module.exports = {validRoomPhoto, saveRoomPhoto};
