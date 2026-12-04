// S3 photo storage is isolated behind filename-validation helpers so database
// routes cannot pass arbitrary object keys or file types to AWS.
require('dotenv').config();

const path = require('path');
const {
  DeleteObjectCommand,
  GetObjectCommand,
  PutObjectCommand,
  S3Client,
} = require('@aws-sdk/client-s3');

const ALLOWED_CONTENT_TYPES = {
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.avif': 'image/avif',
  '.gif': 'image/gif',
};

let s3Client;

function getPhotoBucket() {
  // Throw a service-level error instead of allowing uploads to an empty bucket.
  const bucket = String(process.env.PHOTO_S3_BUCKET || '').trim();
  if (!bucket) {
    const error = new Error('Photo storage is not configured. Set PHOTO_S3_BUCKET.');
    error.statusCode = 503;
    throw error;
  }
  return bucket;
}

function getS3Client() {
  // Reuse the SDK client for connection and credential efficiency.
  if (s3Client) return s3Client;
  const region = process.env.PHOTO_S3_REGION || process.env.AWS_REGION ||
    process.env.AWS_DEFAULT_REGION || process.env.COGNITO_REGION;
  if (!region) {
    const error = new Error('Photo storage is not configured. Set PHOTO_S3_REGION.');
    error.statusCode = 503;
    throw error;
  }
  s3Client = new S3Client({ region });
  return s3Client;
}

function keyForFileName(fileName) {
  // Cross-platform basename checks prevent path separators and traversal paths.
  const name = String(fileName || '').trim();
  if (!name || name === '.' || name === '..' || path.posix.basename(name) !== name ||
      path.win32.basename(name) !== name || !ALLOWED_CONTENT_TYPES[path.extname(name).toLowerCase()]) {
    return null;
  }
  const extension = path.extname(name);
  const nameWithoutExtension = name.slice(0, -extension.length);
  return `sample-photos/${nameWithoutExtension}${extension.toLowerCase()}`;
}

function keyFromDatabaseName(photoName) {
  if (typeof photoName !== 'string') return null;
  const match = /^\/sample-photos\/([^/\\]+)$/.exec(photoName.trim());
  return match ? keyForFileName(match[1]) : null;
}

function databaseNameForFileName(fileName) {
  return keyForFileName(fileName) ? `/sample-photos/${fileName}` : null;
}

function contentTypeForFileName(fileName) {
  return ALLOWED_CONTENT_TYPES[path.extname(fileName).toLowerCase()];
}

async function putPhoto(fileName, contents) {
  const key = keyForFileName(fileName);
  if (!key) throw new Error('Photo filename is invalid.');
  const bucket = getPhotoBucket();
  await getS3Client().send(new PutObjectCommand({
    Bucket: bucket,
    Key: key,
    Body: contents,
    ContentLength: contents.length,
    ContentType: contentTypeForFileName(fileName),
  }));
  return key;
}

async function putPhotoFile(fileName, body, contentLength) {
  const key = keyForFileName(fileName);
  if (!key) throw new Error(`Photo filename is invalid: ${fileName}`);
  const bucket = getPhotoBucket();
  await getS3Client().send(new PutObjectCommand({
    Bucket: bucket,
    Key: key,
    Body: body,
    ContentLength: contentLength,
    ContentType: contentTypeForFileName(fileName),
  }));
  return key;
}

async function getPhoto(photoName) {
  const key = keyFromDatabaseName(photoName);
  if (!key) return null;
  try {
    const result = await getS3Client().send(new GetObjectCommand({
      Bucket: getPhotoBucket(),
      Key: key,
    }));
    return {
      body: result.Body,
      contentType: result.ContentType || contentTypeForFileName(path.posix.basename(key)),
      contentLength: result.ContentLength,
    };
  } catch (error) {
    // NotFound is represented as a normal missing photo, while other AWS failures
    // continue to the route-level error handler.
    if (error.name === 'NoSuchKey' || error.name === 'NotFound' || error.$metadata?.httpStatusCode === 404) {
      return null;
    }
    throw error;
  }
}

async function deletePhotoByKey(key) {
  if (!/^sample-photos\/[A-Za-z0-9 _().-]+\.(?:jpe?g|png|webp|avif|gif)$/i.test(String(key || ''))) return;
  await getS3Client().send(new DeleteObjectCommand({ Bucket: getPhotoBucket(), Key: key }));
}

async function deletePhoto(photoName) {
  const key = keyFromDatabaseName(photoName);
  if (key) await deletePhotoByKey(key);
}

module.exports = {
  databaseNameForFileName,
  deletePhoto,
  deletePhotoByKey,
  getPhoto,
  keyFromDatabaseName,
  keyForFileName,
  putPhoto,
  putPhotoFile,
};
