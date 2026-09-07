import { readFile, copyFile, chmod, writeFile } from 'node:fs/promises';
import { constants } from 'node:fs';
import { createHash } from 'node:crypto';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

export async function prepareReadingCopy(source,destination) {
 if(resolve(source)===resolve(destination)||!destination.toLowerCase().endsWith('.pdf'))throw new Error('Choose a new versioned PDF archive path.');
 const bytes=await readFile(source);
 if(bytes.subarray(0,5).toString()!=='%PDF-')throw new Error('The reading copy must be a PDF.');
 await copyFile(source,destination,constants.COPYFILE_EXCL);
 const copied=await readFile(destination),sha256=createHash('sha256').update(copied).digest('hex');
 if(!bytes.equals(copied))throw new Error('Archive copy differs from the source.');
 await chmod(destination,0o444);
 const manifest={file:resolve(destination),sha256,size:copied.length,visibility:'public',preparedAt:new Date().toISOString(),note:'Local read-only archive; public hosting and remote access permissions still require verification.'};
 await writeFile(destination+'.manifest.json',JSON.stringify(manifest,null,2),{flag:'wx'});
 return manifest;
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href){
 try{const [source,destination]=process.argv.slice(2);if(!source||!destination)throw new Error('Usage: node scripts/prepare-reading-copy.js SOURCE.pdf NEW_VERSION.pdf');const record=await prepareReadingCopy(source,destination);console.log(`SHA-256: ${record.sha256}\nVerified bytes: ${record.size}\nArchive and manifest prepared; public hosting is still required.`);}
 catch(e){console.error(e.message);process.exitCode=1;}
}
