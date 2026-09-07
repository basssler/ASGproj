import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { cp, mkdtemp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { verifyDocumentBackup } from './verify-document-backup.js';

const root = await mkdtemp(path.join(os.tmpdir(), 'senate-document-restore-'));
try {
  const source = path.join(root, 'source');
  const restored = path.join(root, 'restored');
  await mkdir(path.join(source, 'documents'), { recursive: true });
  const originalBytes = Buffer.from('Fixture: accepted immutable Senate reading copy.\n');
  await writeFile(path.join(source, 'documents', 'revision-1.txt'), originalBytes);
  const document = {
    recordId: 'BillRevision:fixture-1', originalUrl: 'https://example.invalid/working/fixture-1',
    acceptedPublicUrl: 'https://example.invalid/archive/fixture-1', visibility: 'accepted-public',
    archivePath: 'documents/revision-1.txt', sizeBytes: originalBytes.length,
    sha256: createHash('sha256').update(originalBytes).digest('hex'),
    archivedAt: '2026-09-04T12:00:00Z', custodian: 'Development fixture',
  };
  const manifest = { version: 1, expectedDocumentCount: 1, documents: [document] };
  const save = (directory, data) => writeFile(path.join(directory, 'documents-manifest.json'), JSON.stringify(data, null, 2));
  await save(source, manifest);
  await cp(source, restored, { recursive: true, errorOnExist: true, force: false });
  assert.deepEqual(await verifyDocumentBackup(restored), { documents: 1, totalBytes: originalBytes.length });
  assert.deepEqual(await readFile(path.join(restored, 'documents', 'revision-1.txt')), originalBytes);

  // Same-size content corruption is caught by the digest, not just a length check.
  const changedBytes = Buffer.from(originalBytes);
  changedBytes[0] ^= 1;
  await writeFile(path.join(restored, 'documents', 'revision-1.txt'), changedBytes);
  await assert.rejects(verifyDocumentBackup(restored), /checksum differs/);
  await writeFile(path.join(restored, 'documents', 'revision-1.txt'), originalBytes);
  await save(restored, { ...manifest, expectedDocumentCount: 2 });
  await assert.rejects(verifyDocumentBackup(restored), /count does not match/);
  await save(restored, { ...manifest, documents: [{ ...document, visibility: 'private' }] });
  await assert.rejects(verifyDocumentBackup(restored), /Private document has a public URL/);
  await save(restored, { ...manifest, documents: [{ ...document, archivePath: '../source/documents/revision-1.txt' }] });
  await assert.rejects(verifyDocumentBackup(restored), /escapes/);
  await save(restored, { ...manifest, documents: [{ ...document, archivePath: 'documents/missing.txt' }] });
  await assert.rejects(verifyDocumentBackup(restored), /ENOENT/);
  await save(restored, manifest);
  assert.equal((await verifyDocumentBackup(restored)).documents, 1);
  console.log('Document backup validation passed: copied archive restores; tampering, missing files, inventory mismatch, private-public mix, and path escape fail.');
} finally {
  // Only the unique directory returned by mkdtemp is removed.
  await rm(root, { recursive: true, force: true });
}
