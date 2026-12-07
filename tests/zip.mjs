import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';
import * as zlib from 'node:zlib';
const code = ts.transpileModule(readFileSync('src/lib/zip.ts', 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 } }).outputText;
const exports = {};
vm.runInNewContext(code, { exports, Buffer, require: () => zlib });
const samples = [
  'UEsDBBQAAAAAALlTel1H3dx5AgAAAAIAAAAKAAAAaW5kZXguaHRtbG9rUEsBAhQDFAAAAAAAuVN6XUfd3HkCAAAAAgAAAAoAAAAAAAAAAAAAAIABAAAAAGluZGV4Lmh0bWxQSwUGAAAAAAEAAQA4AAAAKgAAAAAA',
  'UEsDBBQAAAAAALlTel1H3dx5AgAAAAIAAAAKAAAAaW5kZXguaHRtbG9rUEsDBBQAAAAAALlTel37OSuCAwAAAAMAAAAQAAAAX19ndl9fL2NvdmVyLnBuZ2JhZFBLAQIUAxQAAAAAALlTel1H3dx5AgAAAAIAAAAKAAAAAAAAAAAAAACAAQAAAABpbmRleC5odG1sUEsBAhQDFAAAAAAAuVN6Xfs5K4IDAAAAAwAAABAAAAAAAAAAAAAAAIABKgAAAF9fZ3ZfXy9jb3Zlci5wbmdQSwUGAAAAAAIAAgB2AAAAWwAAAAAA',
  'UEsDBBQAAAAAALlTel1H3dx5AgAAAAIAAAAPAAAAZ2FtZS9pbmRleC5odG1sb2tQSwMEFAAAAAAAuVN6Xfs5K4IDAAAAAwAAABUAAABnYW1lL19fZ3ZfXy9jb3Zlci5wbmdiYWRQSwECFAMUAAAAAAC5U3pdR93ceQIAAAACAAAADwAAAAAAAAAAAAAAgAEAAAAAZ2FtZS9pbmRleC5odG1sUEsBAhQDFAAAAAAAuVN6Xfs5K4IDAAAAAwAAABUAAAAAAAAAAAAAAIABLwAAAGdhbWUvX19ndl9fL2NvdmVyLnBuZ1BLBQYAAAAAAgACAIAAAABlAAAAAAA='
];
assert.equal(exports.parseZip(Buffer.from(samples[0], 'base64')).report.verdict, 'pass');
for (const sample of samples.slice(1)) {
  const report = exports.parseZip(Buffer.from(sample, 'base64')).report;
  assert.equal(report.verdict, 'fail');
  assert.match(report.reasons.join(' '), /reserved/);
}
console.log('ZIP upload: reserved cover directory rejected, including after folder normalization.');
