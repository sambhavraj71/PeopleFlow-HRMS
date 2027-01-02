import "dotenv/config";
import mongoose from "mongoose";
import { EmployeeDocument } from "./models.js";
import { readFile, storeFile, removeFile, storageDriver, checkUploadConfigured } from "./fileStorage.js";
import { timingSafeEqual } from "node:crypto";
// Run on an authorized database host with the former local document directory mounted.
// Copies and verifies before updating MongoDB; preserves the local original as a backup.
if(storageDriver()!=="cloudinary")throw Error("Migration requires FILE_STORAGE_DRIVER=cloudinary");
checkUploadConfigured();
await mongoose.connect(process.env.MONGO_URI || "mongodb://127.0.0.1:27017/peopleflow",process.env.MONGO_DB_NAME?{dbName:process.env.MONGO_DB_NAME}:{});
let migrated=0,failed=0,skipped=0;
try {
  for await(const doc of EmployeeDocument.collection.find({storageKey:{$not:/^cloudinary:/}},{projection:{storageKey:1,company:1}})){
    if(!doc.company||!doc.storageKey){skipped++;continue;}
    let key;
    try {
      const original=await readFile(doc.storageKey);
      key=await storeFile(original,String(doc.company),"employee-documents");
      const verified=await readFile(key);
      if(verified.length!==original.length||!timingSafeEqual(verified,original))throw Error("Verification failed");
      const update=await EmployeeDocument.collection.updateOne({_id:doc._id,company:doc.company,storageKey:doc.storageKey},{$set:{storageKey:key,updatedAt:new Date()}});
      if(!update.modifiedCount){await removeFile(key);skipped++;}else migrated++;
    }catch(e){
      if(key)await removeFile(key).catch(()=>{});
      failed++;console.error("Could not migrate document",String(doc._id),e.status||"error");
    }
  }
  console.log({migrated,failed,skipped});
  if(failed||skipped)process.exitCode=1;
}finally{await mongoose.disconnect();}
