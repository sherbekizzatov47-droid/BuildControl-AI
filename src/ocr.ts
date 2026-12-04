import type {Data,Lang} from './model';

export async function recognizeImage(file:File,lang:Lang){
 if(file.size>8_000_000)throw new Error('TOO_LARGE');
 if(!['image/jpeg','image/png','image/webp'].includes(file.type))throw new Error('INVALID_IMAGE');
 const bitmap=await createImageBitmap(file);
 const pixels=bitmap.width*bitmap.height;
 bitmap.close();
 if(pixels>18_000_000)throw new Error('TOO_LARGE');
 const {createWorker}=await import('tesseract.js');
 const worker=await createWorker(({uz:'uzb',ru:'rus',en:'eng'})[lang],1,{
  workerPath:'/ocr/worker.min.js',corePath:'/ocr/core.js',langPath:location.origin+'/ocr',workerBlobURL:false,cacheMethod:'none'
 });
 try{return (await worker.recognize(file)).data.text}
 finally{await worker.terminate()}
}

export function extractReviewFields(kind:string,text:string):Data{
 if(kind==='blueprint'){
  const dimensions=text.match(/(\d+(?:[.,]\d+)?)\s*(?:m|м)?\s*[×xх]\s*(\d+(?:[.,]\d+)?)\s*[mм](?![\p{L}\d²])/iu);
  return dimensions?{length:Number(dimensions[1].replace(',','.')),width:Number(dimensions[2].replace(',','.'))}:{};
 }
 const total=text.match(/^\s*(?:jami|total|итого|к оплате)\s*[:=]?\s*(\d[\d \u00a0]*(?:[.,]\d{1,2})?)(?:\s*(?:UZS|so.m|сум))?\s*$/imu);
 const date=text.match(/\b(20\d{2}-\d{2}-\d{2})\b/);
 return {...(total?{amount:Number(total[1].replace(/[ \u00a0]/g,'').replace(',','.'))}:{}),...(date?{date:date[1]}:{})};
}
