import sharp from "sharp";
import { readdirSync } from "fs";
const dir = process.argv[2], out = process.argv[3];
const files = readdirSync(dir).filter(f=>f.endsWith(".jpg")).sort();
const W=300,H=300,cols=5,rows=Math.ceil(files.length/cols);
const comps=[];
for (let i=0;i<files.length;i++){
  const buf=await sharp(`${dir}/${files[i]}`).resize(W,H-30,{fit:"contain",background:"#222"}).toBuffer();
  const label=Buffer.from(`<svg width="${W}" height="30"><rect width="100%" height="100%" fill="#000"/><text x="6" y="21" font-size="16" fill="#fff" font-family="Arial">${files[i]}</text></svg>`);
  comps.push({input:buf,left:(i%cols)*W,top:Math.floor(i/cols)*H},{input:label,left:(i%cols)*W,top:Math.floor(i/cols)*H+H-30});
}
await sharp({create:{width:W*cols,height:H*rows,channels:3,background:"#111"}}).composite(comps).jpeg().toFile(out);
