type Cell=string|number;
type Row=Cell[];
const encoder=new TextEncoder();
const xml=(value:string)=>value.replace(/[\x00-\x08\x0b\x0c\x0e-\x1f\ufffe\uffff]/g,'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[c]!));
const x='http://schemas.openxmlformats.org';
const shell='<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
const spreadsheet=x+'/spreadsheetml/2006/main';
const office=x+'/officeDocument/2006/relationships';
function crc32(data:Uint8Array){
 let crc=-1;
 for(const byte of data){crc^=byte;for(let i=0;i<8;i++)crc=(crc>>>1)^(0xedb88320&-(crc&1))}
 return (crc^-1)>>>0;
}
function zip(files:Record<string,string>){
 const parts:Uint8Array<ArrayBuffer>[]=[];
 const directory:Uint8Array<ArrayBuffer>[]=[];
 let offset=0, length=0;
 for(const [path,contents] of Object.entries(files)){
  const filename=encoder.encode(path), data=encoder.encode(contents), crc=crc32(data);
  const local=new Uint8Array(30+filename.length), header=new DataView(local.buffer);
  header.setUint32(0,0x04034b50,true);header.setUint16(4,20,true);header.setUint16(12,33,true);header.setUint32(14,crc,true);
  header.setUint32(18,data.length,true);header.setUint32(22,data.length,true);header.setUint16(26,filename.length,true);local.set(filename,30);
  const central=new Uint8Array(46+filename.length), index=new DataView(central.buffer);
  index.setUint32(0,0x02014b50,true);index.setUint16(4,20,true);index.setUint16(6,20,true);index.setUint16(14,33,true);index.setUint32(16,crc,true);
  index.setUint32(20,data.length,true);index.setUint32(24,data.length,true);index.setUint16(28,filename.length,true);index.setUint32(42,offset,true);central.set(filename,46);
  parts.push(local,data);directory.push(central);offset+=local.length+data.length;length+=central.length;
 }
 const end=new Uint8Array(22), record=new DataView(end.buffer);
 record.setUint32(0,0x06054b50,true);record.setUint16(8,directory.length,true);record.setUint16(10,directory.length,true);
 record.setUint32(12,length,true);record.setUint32(16,offset,true);
 return new Blob([...parts,...directory,end],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'});
}
const col=(index:number):string=>index<26?String.fromCharCode(65+index):col(Math.floor(index/26)-1)+col(index%26);
export function workbook(sheets:{name:string;rows:Row[]}[]){
 const info=sheets.map((sheet,index)=>({...sheet,id:index+1}));
 const filenames=Object.fromEntries(info.map(s=>['xl/worksheets/sheet'+s.id+'.xml',shell+'<worksheet xmlns="'+spreadsheet+'"><sheetData>'+
  s.rows.map((row,i)=>'<row r="'+(i+1)+'">'+row.map((value,j)=>{
   const address=col(j)+(i+1);
   return typeof value==='number'&&Number.isFinite(value)?'<c r="'+address+'"><v>'+value+'</v></c>':
    '<c r="'+address+'" t="inlineStr"><is><t xml:space="preserve">'+xml(String(value))+'</t></is></c>';
  }).join('')+'</row>').join('')+'</sheetData></worksheet>']));
 return zip({
  '[Content_Types].xml':shell+'<Types xmlns="'+x+'/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>'+info.map(s=>'<Override PartName="/xl/worksheets/sheet'+s.id+'.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>').join('')+'</Types>',
  '_rels/.rels':shell+'<Relationships xmlns="'+x+'/package/2006/relationships"><Relationship Id="rId1" Type="'+office+'/officeDocument" Target="xl/workbook.xml"/></Relationships>',
  'xl/workbook.xml':shell+'<workbook xmlns="'+spreadsheet+'" xmlns:r="'+office+'"><sheets>'+info.map(s=>'<sheet name="'+xml(s.name)+'" sheetId="'+s.id+'" r:id="rId'+s.id+'"/>').join('')+'</sheets></workbook>',
  'xl/_rels/workbook.xml.rels':shell+'<Relationships xmlns="'+x+'/package/2006/relationships">'+info.map(s=>'<Relationship Id="rId'+s.id+'" Type="'+office+'/worksheet" Target="worksheets/sheet'+s.id+'.xml"/>').join('')+'</Relationships>',
  ...filenames
 });
}
export function downloadBlob(blob:Blob,filename:string){
 const url=URL.createObjectURL(blob), link=document.createElement('a');
 link.href=url;link.download=filename;link.click();
 setTimeout(()=>URL.revokeObjectURL(url),1000);
}
