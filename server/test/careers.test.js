import test from "node:test";
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { mkdtemp, readFile as diskRead, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import PDFDocument from "pdfkit";
import { matchResume,extractResume,normalizedSkills } from "../src/ats.js";
import { encryptFile,decryptFile,storeFile,readFile,removeFile,checkUploadConfigured } from "../src/fileStorage.js";

async function pdf(text) {
  const doc=new PDFDocument(),chunks=[];
  const done=new Promise(resolve=>{doc.on("data",c=>chunks.push(c));doc.on("end",()=>resolve(Buffer.concat(chunks)));});
  if(text)doc.text(text);
  doc.end();return done;
}
test("weighted resume matching uses explicit skills and aliases",()=>{
  const result=matchResume("Experience with JavaScript, ReactJS, Node JS and Mongo DB",["React","Node.js","Java","JavaScript"],["MongoDB"]);
  assert.equal(result.score,80);assert.deepEqual(result.matchedRequired,["React","Node.js","JavaScript"]);
  assert.deepEqual(result.missingRequired,["Java"]);assert.deepEqual(result.matchedPreferred,["MongoDB"]);
  assert.deepEqual(normalizedSkills(["React"," react ","Node.js"]),["React","Node.js"]);
});
test("missing criteria and unextractable resume are not given zero-score decisions",()=>{
  assert.equal(matchResume("Experienced software developer",[],[]).status,"criteria_missing");
  const empty=matchResume("-- 1 of 1 --",["Java"],[]);
  assert.equal(empty.score,null);assert.equal(empty.status,"manual_review");
  assert.equal(matchResume("Software developer in JavaScript",["Java"]).score,0);
});
test("real PDF text extraction runs in isolated child process",async()=>{
  const text=await extractResume(await pdf("Built React and Node.js applications."));
  assert.match(text,/React/);assert.equal(matchResume(text,["React","Node.js","Java"]).score,67);
  assert.equal(matchResume(await extractResume(await pdf("")),["React"]).status,"manual_review");
});
test("AES-GCM encryption round-trip; tamper and swapped references fail",()=>{
  const key=randomBytes(32), data=Buffer.from("private resume data");
  const ciphertext=encryptFile(data,key,"file-a");
  assert.notDeepEqual(data,ciphertext);assert.deepEqual(decryptFile(ciphertext,key,"file-a"),data);
  assert.throws(()=>decryptFile(ciphertext,key,"file-b"));
  ciphertext[ciphertext.length-1]^=1;assert.throws(()=>decryptFile(ciphertext,key,"file-a"));
});
test("explicit development-only encrypted file store, download and deletion",async()=>{
  const folder=await mkdtemp(path.join(tmpdir(),"pf-store-"));
  const prev={...process.env};
  Object.assign(process.env,{NODE_ENV:"test",FILE_STORAGE_DRIVER:"local",FILE_ENCRYPTION_KEY:randomBytes(32).toString("base64"),DOCUMENT_STORAGE_DIR:folder});
  try{
    const data=Buffer.from("%PDF-synthetic-private-test");
    const key=await storeFile(data,"000000000000000000000001","resumes");
    assert.match(key,/^local:/);assert.notEqual((await diskRead(path.join(folder,key.slice(6)))).toString(),data.toString());
    assert.deepEqual(await readFile(key),data);
    await removeFile(key);await assert.rejects(readFile(key),/unavailable/);
    process.env.FILE_STORAGE_DRIVER="cloudinary";delete process.env.CLOUDINARY_API_KEY;assert.throws(checkUploadConfigured,/not configured/);
  }finally{for(const key of Object.keys(process.env))if(!(key in prev))delete process.env[key];Object.assign(process.env,prev);await rm(folder,{recursive:true,force:true});}
});
