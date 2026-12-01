const norm = s => String(s ?? "").toLowerCase().trim();
const numeric = v => v !== "" && v !== null && Number.isFinite(Number(String(v).replace(/,/g,"")));
export function analyseDataset(rows){
  if(!rows?.length) return {rows:0,columns:[],numeric:[],categorical:[],date:null,amount:null,category:null,kind:"empty",summary:"No data loaded."};
  const columns=Object.keys(rows[0]);
  const numericCols=columns.filter(c=>rows.filter(r=>numeric(r[c])).length/rows.length>=.7);
  const date=columns.find(c=>/date|time|month|year/i.test(c) || rows.every(r=>!Number.isNaN(Date.parse(r[c]))));
  const category=columns.find(c=>/category|type|group|department|region|product/i.test(c)) || columns.find(c=>!numericCols.includes(c)&&c!==date);
  const amount=numericCols.find(c=>/amount|value|sales|revenue|price|cost|total|profit/i.test(c)) || numericCols[0];
  const categorical=columns.filter(c=>!numericCols.includes(c)&&c!==date);
  const kind=date&&amount?"time-series":category&&amount?"categorical-numeric":numericCols.length>=2?"multivariate":"categorical";
  return {rows:rows.length,columns,numeric:numericCols,categorical,date,amount,category,kind,summary:`${rows.length} records · ${columns.length} fields · ${numericCols.length} numeric fields · ${kind.replace("-"," ")}`};
}
export function aggregate(rows, dimension, measure, mode="sum"){
  const map=new Map();
  rows.forEach(r=>{const key=String(r[dimension] ?? "Unknown");const n=Number(String(r[measure] ?? 0).replace(/,/g,""));if(!Number.isFinite(n))return;const old=map.get(key)||{sum:0,count:0};old.sum+=n;old.count++;map.set(key,old);});
  return [...map.entries()].map(([label,v])=>({label,value:mode==="average"?v.sum/v.count:v.sum})).sort((a,b)=>b.value-a.value).slice(0,12);
}
