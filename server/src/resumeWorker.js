import { PDFParse } from "pdf-parse";
// Isolate untrusted PDFs from the API process; no URL or external content is requested.
const chunks=[];let size=0;
for await(const chunk of process.stdin){size+=chunk.length;if(size>5*1024*1024)process.exit(2);chunks.push(chunk);}
let parser;
try {
  parser=new PDFParse({data:new Uint8Array(Buffer.concat(chunks)),isEvalSupported:false,verbosity:0});
  const result=await parser.getText({first:10});
  process.stdout.write((result.pages?.map(p=>p.text).join("\n")||result.text||"").replace(/^\s*--\s*\d+ of \d+\s*--\s*$/gm,"").slice(0,120000));
} catch {process.exitCode=2;} finally {if(parser) await parser.destroy().catch(()=>{});}
