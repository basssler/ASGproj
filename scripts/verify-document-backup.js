import { createHash } from 'node:crypto';
import { readFile, realpath, stat } from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

function within(root, candidate) {
  const relative = path.relative(root, candidate);
  return relative !== '' && relative !== '..' && !relative.startsWith(`..${path.sep}`) && !path.isAbsolute(relative);
}

function validUrl(value) {
  try {
    const parsed = new URL(value);
    return ['https:', 'http:'].includes(parsed.protocol) && !parsed.username && !parsed.password;
  } catch { return false; }
}

/** Offline verification only: never fetches links or changes the archive. */
export async function verifyDocumentBackup(directory) {
  const root = await realpath(directory);
  const manifestPath = await realpath(path.join(root, 'documents-manifest.json'));
  if (!within(root, manifestPath)) throw new Error('Manifest must remain inside the backup directory.');
  const manifest = JSON.parse(await readFile(manifestPath, 'utf8'));
  if (manifest.version !== 1 || !Array.isArray(manifest.documents)) throw new Error('Expected a version 1 documents manifest.');
  if (!Number.isInteger(manifest.expectedDocumentCount) || manifest.expectedDocumentCount < 0 || manifest.expectedDocumentCount !== manifest.documents.length) {
    throw new Error('Document count does not match the checkpoint inventory.');
  }
  const ids = new Set();
  const archivePaths = new Set();
  let totalBytes = 0;
  for (const item of manifest.documents) {
    const label = typeof item.recordId === 'string' ? item.recordId : '(missing record ID)';
    if (!item.recordId?.trim() || ids.has(item.recordId)) throw new Error(`Missing or duplicate record ID: ${label}`);
    ids.add(item.recordId);
    if (!validUrl(item.originalUrl)) throw new Error(`Invalid original URL: ${label}`);
    if (!['private', 'accepted-public'].includes(item.visibility)) throw new Error(`Invalid visibility: ${label}`);
    if (item.visibility === 'private' && item.acceptedPublicUrl) throw new Error(`Private document has a public URL: ${label}`);
    if (item.visibility === 'accepted-public' && !validUrl(item.acceptedPublicUrl)) throw new Error(`Accepted public URL required: ${label}`);
    if (!item.custodian?.trim() || !Number.isFinite(Date.parse(item.archivedAt))) throw new Error(`Custodian and archive time required: ${label}`);
    if (typeof item.archivePath !== 'string' || !item.archivePath || path.isAbsolute(item.archivePath) || /[\\:]/.test(item.archivePath)) {
      throw new Error(`Use a relative forward-slash archive path: ${label}`);
    }
    const candidate = path.resolve(root, item.archivePath);
    if (!within(root, candidate)) throw new Error(`Archive path escapes the backup: ${label}`);
    const resolved = await realpath(candidate);
    if (!within(root, resolved)) throw new Error(`Archive link escapes the backup: ${label}`);
    const normalized = process.platform === 'win32' ? resolved.toLowerCase() : resolved;
    if (archivePaths.has(normalized)) throw new Error(`Each document needs its own archive path: ${label}`);
    archivePaths.add(normalized);
    const info = await stat(resolved);
    if (!info.isFile() || !Number.isSafeInteger(item.sizeBytes) || item.sizeBytes < 0 || info.size !== item.sizeBytes) {
      throw new Error(`Archived byte size differs: ${label}`);
    }
    if (!/^[a-f0-9]{64}$/.test(item.sha256)) throw new Error(`SHA-256 required: ${label}`);
    const bytes = await readFile(resolved);
    if (createHash('sha256').update(bytes).digest('hex') !== item.sha256) throw new Error(`Archived checksum differs: ${label}`);
    totalBytes += info.size;
  }
  return { documents: manifest.documents.length, totalBytes };
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  try {
    if (process.argv.length !== 3) throw new Error('Usage: node scripts/verify-document-backup.js <backup-directory>');
    const result = await verifyDocumentBackup(process.argv[2]);
    console.log(`Document backup verified: ${result.documents} files, ${result.totalBytes} bytes. Reconcile the inventory with the database checkpoint separately.`);
  } catch (error) {
    console.error(`Document backup verification failed: ${error.message}`);
    process.exitCode = 1;
  }
}
