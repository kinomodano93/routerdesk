// RouterOS v7 named rows and older single-object health layouts.
export function healthSensors(input,{available=true,checkedAt=Date.now()}={}){
 const sensors=[];let recognized=false;
 const add=(name,value,type='')=>{name=String(name||'').slice(0,80);const kind=/fan.*(?:speed|rpm)|^fan\d*$/i.test(name)||/rpm/i.test(type)?'fan':/temperature/i.test(name)||/temperature/i.test(type)?'temperature':/voltage/i.test(name)||/^V$/i.test(type)?'voltage':null;if(!kind)return;recognized=true;const match=/^\s*(-?\d+(?:\.\d+)?)\s*(?:rpm|C|°C|V)?\s*$/i.exec(String(value??''));const number=match?Number(match[1]):null;sensors.push({name,kind,value:Number.isFinite(number)&&(kind==='temperature'||number>=0)?number:null,unit:kind==='fan'?'RPM':kind==='temperature'?'°C':'V'})};
 if(available){for(const row of Array.isArray(input)?input:[input]){if(!row||typeof row!=='object')continue;if(typeof row.name==='string')add(row.name,row.value,row.type);else for(const [name,value] of Object.entries(row))add(name,value)}}
 return{status:!available?'unavailable':recognized?'reported':'not-supported',checkedAt,sensors:sensors.slice(0,40)};
}
