const fs = require('fs');
const path = require('path');
const photoStorage = require('../photo-storage');

async function main() {
  const dryRun = process.argv.includes('--dry-run');
  const photoDirectory = path.resolve(__dirname, '..', 'public', 'sample-photos');
  const entries = await fs.promises.readdir(photoDirectory, { withFileTypes: true });
  const files = entries.filter((entry) => entry.isFile() && photoStorage.keyForFileName(entry.name));
  if (!files.length) {
    console.log(`No supported photo files found in ${photoDirectory}.`);
    return;
  }

  if (dryRun) {
    console.log(`Would upload ${files.length} photos to ${process.env.PHOTO_S3_BUCKET || '[PHOTO_S3_BUCKET]'}:`);
    files.forEach((file) => console.log(`  ${photoStorage.keyForFileName(file.name)}`));
    return;
  }

  for (const file of files) {
    const filePath = path.join(photoDirectory, file.name);
    const stat = await fs.promises.stat(filePath);
    await photoStorage.putPhotoFile(file.name, fs.createReadStream(filePath), stat.size);
    console.log(`Uploaded ${photoStorage.keyForFileName(file.name)}`);
  }
  console.log(`Uploaded ${files.length} photos. Existing database photo_name values remain unchanged.`);
}

main().catch((error) => {
  console.error(`Photo migration failed: ${error.message}`);
  process.exitCode = 1;
});
