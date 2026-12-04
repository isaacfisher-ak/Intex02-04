// Site content is stored in one JSON file. The write queue makes concurrent
// CMS updates read-modify-write in a predictable, serialized order.
const fs = require('fs/promises');
const path = require('path');
const { randomBytes } = require('crypto');

const filePath = path.join(__dirname, 'data', 'site-content.json');

let writeQueue = Promise.resolve();

async function readSiteContent() {
  // Fail early if an older or partially written file is missing core CMS sections.
  const content = JSON.parse(await fs.readFile(filePath, 'utf8'));
  if (!content.live || !content.drafts || !content.hasDraft || !content.versionHistory) {
    throw new Error('The site content file is missing required data.');
  }
  return content;
}

async function writeSiteContent(content) {
  // A unique temporary file plus rename avoids exposing a partially formatted JSON
  // document if the process is interrupted while writing.
  const tempPath = `${filePath}.${process.pid}.${randomBytes(8).toString('hex')}.tmp`;
  try {
    await fs.writeFile(tempPath, `${JSON.stringify(content, null, 2)}\n`, {
      encoding: 'utf8',
      flag: 'wx',
    });
    await fs.rename(tempPath, filePath);
  } catch (error) {
    try {
      await fs.unlink(tempPath);
    } catch (cleanupError) {
      if (cleanupError.code !== 'ENOENT') {
        console.error('Could not remove temporary site content file:', cleanupError.message);
      }
    }
    throw error;
  }
}

function updateSiteContent(update) {
  const operation = writeQueue.then(async () => {
    const content = await readSiteContent();
    const result = update(content);
    await writeSiteContent(content);
    return result;
  });

  writeQueue = operation.catch(() => {});
  return operation;
}

module.exports = {
  pageKeys: [
    'home',
    'about',
    'work',
    'map',
    'businesses',
    'accountability',
    'involved',
    'contact',
  ],
  readSiteContent,
  updateSiteContent,
};
