import { v2 as cloudinary } from "cloudinary";
import { createCipheriv, createDecipheriv, randomBytes, randomUUID } from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.dirname(fileURLToPath(import.meta.url));
export const MAX_FILE_BYTES = 5 * 1024 * 1024;
const legacyDir = () => path.resolve(root, process.env.DOCUMENT_STORAGE_DIR || "../private-documents");
const fail = (status,message) => Object.assign(new Error(message),{status});
export function storageDriver() {
  return process.env.FILE_STORAGE_DRIVER || "cloudinary";
}
function encryptionKey() {
  const value = process.env.FILE_ENCRYPTION_KEY || "";
  const key = Buffer.from(value,"base64");
  if (key.length !== 32 || key.toString("base64") !== value) throw fail(503,"Secure file storage is not configured. Contact the administrator.");
  return key;
}
function configureCloud() {
  const key = encryptionKey();
  const cloud_name = process.env.CLOUDINARY_CLOUD_NAME;
  const api_key = process.env.CLOUDINARY_API_KEY;
  const api_secret = process.env.CLOUDINARY_API_SECRET;
  if (!cloud_name || !api_key || !api_secret || !/^[a-zA-Z0-9_-]+$/.test(cloud_name)) throw fail(503,"Cloud file storage is not configured. Contact the administrator.");
  cloudinary.config({cloud_name,api_key,api_secret,secure:true});
  return key;
}
export function checkUploadConfigured() {
  if (storageDriver() === "cloudinary") { configureCloud(); return; }
  if (storageDriver() === "local" && process.env.NODE_ENV !== "production") { encryptionKey(); return; }
  throw fail(503,"Cloud file storage is not configured. Contact the administrator.");
}
// Versioned envelope; associated data binds ciphertext to its random storage key.
export function encryptFile(buffer, key, aad) {
  const nonce = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm",key,nonce);
  cipher.setAAD(Buffer.from(aad));
  const bytes = Buffer.concat([cipher.update(buffer),cipher.final()]);
  return Buffer.concat([Buffer.from("PF01"),nonce,cipher.getAuthTag(),bytes]);
}
export function decryptFile(buffer,key,aad) {
  if (buffer.length < 32 || buffer.subarray(0,4).toString() !== "PF01") throw fail(502,"Stored file format is invalid.");
  try {
    const d = createDecipheriv("aes-256-gcm",key,buffer.subarray(4,16));
    d.setAAD(Buffer.from(aad)); d.setAuthTag(buffer.subarray(16,32));
    return Buffer.concat([d.update(buffer.subarray(32)),d.final()]);
  } catch { throw fail(502,"Stored file could not be decrypted. Contact the administrator."); }
}
function cloudId(storageKey) {
  const id = storageKey.slice("cloudinary:".length);
  if (!/^peopleflow\/[a-f0-9]{24}\/(?:employee-documents|resumes)\/[a-f0-9-]{36}\.bin$/.test(id)) throw fail(500,"Invalid storage reference.");
  return id;
}
function localPath(storageKey) {
  const key = storageKey.startsWith("local:") ? storageKey.slice(6) : storageKey;
  if (!/^[a-f0-9-]{36}\.(?:bin|pdf|jpg|png)$/.test(key)) throw fail(500,"Invalid storage reference.");
  return path.join(legacyDir(),key);
}
export async function storeFile(buffer,company,category) {
  if (!Buffer.isBuffer(buffer) || !buffer.length || buffer.length > MAX_FILE_BYTES) throw fail(400,"File must be 5 MB or smaller.");
  if (!/^[a-f0-9]{24}$/.test(String(company)) || !["employee-documents","resumes"].includes(category)) throw fail(500,"Invalid storage context.");
  checkUploadConfigured();
  if (storageDriver() === "local") {
    const storageKey = "local:" + randomUUID() + ".bin";
    await fs.mkdir(legacyDir(),{recursive:true,mode:0o700});
    await fs.writeFile(localPath(storageKey),encryptFile(buffer,encryptionKey(),storageKey),{flag:"wx",mode:0o600});
    return storageKey;
  }
  const publicId = "peopleflow/"+company+"/"+category+"/"+randomUUID()+".bin";
  const storageKey = "cloudinary:"+publicId;
  const payload = encryptFile(buffer,configureCloud(),storageKey);
  try {
    const result = await new Promise((resolve,reject) => {
      const stream = cloudinary.uploader.upload_stream({resource_type:"raw",type:"authenticated",public_id:publicId,overwrite:false,use_filename:false,timeout:30000},(err,value)=>err?reject(err):resolve(value));
      stream.on("error",reject); stream.end(payload);
    });
    if (result?.public_id !== publicId || result?.type !== "authenticated" || result?.resource_type !== "raw") {
      // Never record an asset if its access settings were not honored.
      if (result?.public_id) await cloudinary.uploader.destroy(result.public_id,{resource_type:result.resource_type || "raw",type:result.type || "authenticated",invalidate:true}).catch(()=>{});
      throw Error("Storage verification failed");
    }
    return storageKey;
  } catch (error) {
      const message = String(error?.message || "");

      const reason =
        /Storage verification failed/i.test(message)
          ? "Storage verification failed"
          : /signature|api.key|unauthorized|authentication/i.test(message)
          ? "Cloudinary authentication failed"
          : /timeout|timed out/i.test(message)
          ? "Cloudinary connection timeout"
          : /public.id|resource.type/i.test(message)
          ? "Invalid storage parameters"
          : "Cloudinary request failed";

      console.error("Cloudinary upload error:", {
        reason,
        status: error?.http_code || error?.status || null
      });

      throw fail(
        502,
        "Cloud storage upload failed. Please try again or contact the administrator."
      );
    }
}
export async function readFile(storageKey) {
  if (storageKey.startsWith("cloudinary:")) {
    const key=configureCloud(), id=cloudId(storageKey);
    // Signed authenticated delivery is used only by the server. The browser never receives this URL.
    try {
      const url = cloudinary.url(id,{resource_type:"raw",type:"authenticated",sign_url:true,secure:true});
      const result = await fetch(url,{signal:AbortSignal.timeout(20000),redirect:"error"});
      if (!result.ok || !result.body) throw Error("Download failed");
      const chunks=[]; let length=0;
      for await (const chunk of result.body) {
        length+=chunk.length; if(length>MAX_FILE_BYTES+32) throw Error("Stored file too large");
        chunks.push(Buffer.from(chunk));
      }
      return decryptFile(Buffer.concat(chunks),key,storageKey);
    } catch(e) { if(e.status) throw e; throw fail(502,"Cloud file could not be downloaded."); }
  }
  try {
    const bytes=await fs.readFile(localPath(storageKey));
    if (bytes.length>MAX_FILE_BYTES+32) throw fail(502,"Stored file exceeds size limit.");
    return storageKey.startsWith("local:") ? decryptFile(bytes,encryptionKey(),storageKey) : bytes;
  } catch(e) { if(e.code==="ENOENT") throw fail(404,"Stored file is unavailable. Contact the administrator."); throw e; }
}
export async function removeFile(storageKey) {
  if (storageKey.startsWith("cloudinary:")) {
    const id = cloudId(storageKey); configureCloud();
    try {
      const result=await cloudinary.uploader.destroy(id,{resource_type:"raw",type:"authenticated",invalidate:true,timeout:20000});
      if (!["ok","not found"].includes(result?.result)) throw Error("Cloud deletion failed");
    } catch { throw fail(502,"Cloud file deletion failed. Please retry."); }
  } else {
    await fs.unlink(localPath(storageKey)).catch(e=>{if(e.code!=="ENOENT")throw e;});
  }
}
export function downloadFile(res,bytes,mime,name) {
  res.set({"Content-Type":mime,"Content-Length":bytes.length,"Cache-Control":"no-store","X-Content-Type-Options":"nosniff","Content-Security-Policy":"default-src 'none'; sandbox","Content-Disposition":'attachment; filename="'+name+'"'});
  res.send(bytes);
}
