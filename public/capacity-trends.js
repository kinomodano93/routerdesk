(() => {
  const panel=document.createElement('section');
  panel.className='card';
  panel.style.marginTop='18px';
  panel.innerHTML='<h2>Uplink capacity trends</h2><p class="tool-note">Uses the router and interface selected above. Enter the link capacity to calculate peak utilization per direction.</p><form class="tool-controls"><label>Link capacity (Mbps)<input name="speed" type="number" min="1" max="1000000" step="any" placeholder="Optional"></label><label>Busy threshold (%)<input name="threshold" type="number" min="1" max="100" value="80"></label><button type="submit" class="btn">Load capacity trends</button></form><p role="status"></p><div data-results></div>';
  $('history-section').append(panel);
  const form=panel.querySelector('form'),status=panel.querySelector('[role="status"]'),results=panel.querySelector('[data-results]');
  const button=form.querySelector('button');
  const hour=3600000;
  let report=null,busy=false;
  const selection=()=>JSON.stringify([firebaseUser?.uid,workspaceId,$('history-device').value,$('history-interface').value]);
  function forecast(capacity,threshold){
    if(!(capacity>0&&threshold>=1&&threshold<=100))return 'Enter link capacity and a busy threshold to calculate a forecast.';
    const days=[];
    for(let day=0;day<7;day++){
      const end=report.end-(6-day)*24*hour;
      const points=report.points.filter(p=>p.time>=end-24*hour&&p.time<end&&Number.isFinite(p.rx)&&Number.isFinite(p.tx));
      if(points.length>=12)days.push({day,util:Math.max(...points.map(p=>Math.max(p.rx,p.tx)))/capacity*100});
    }
    const coverage=days.length+'/7 days with at least 12 saved hours.';
    if(days.length<5)return 'Insufficient history. '+coverage;
    const mean=key=>days.reduce((total,row)=>total+row[key],0)/days.length;
    const x=mean('day'),y=mean('util');
    const slope=days.reduce((sum,row)=>sum+(row.day-x)*(row.util-y),0)/days.reduce((sum,row)=>sum+(row.day-x)**2,0);
    const current=y+slope*(6-x),delay=(threshold-current)/slope;
    const detail=' '+coverage+' Trend: '+slope.toFixed(2)+' percentage points per day.';
    if(days.at(-1).util>=threshold)return 'The latest qualifying day already reached the threshold.'+detail;
    if(slope<=0||delay>30)return 'No threshold crossing projected in the next 30 days.'+detail;
    return 'The trend reaches '+threshold+'% '+(delay<=0?'around now':'in about '+Math.ceil(delay)+' day(s)')+'.'+detail;
  }
  function draw(){
    if(!report)return;
    const capacity=form.elements.speed.valueAsNumber;
    const rate=(value)=>Number.isFinite(value)?formatTrafficRate(value)+(capacity>0?' · '+(value/capacity*100).toFixed(1)+'%':''):'Unknown';
    const threshold=form.elements.threshold.valueAsNumber;
    const percentile=(points,field)=>{
      const values=points.map(point=>point[field]).filter(Number.isFinite).sort((a,b)=>a-b);
      return values.length?values[Math.ceil(values.length*.95)-1]:null;
    };
    const rows=[[24,'Last 24 completed hours'],[168,'Last 7 days of completed hours']].map(([hours,label])=>{
      const points=report.points.filter(p=>p.time>=report.end-hours*hour&&p.time<report.end);
      const measured=points.filter(p=>Number.isFinite(p.rxPeak)&&Number.isFinite(p.txPeak));
      const peak=field=>measured.length?Math.max(...measured.map(p=>p[field])):null;
      const known=points.filter(p=>Number.isFinite(p.rx)&&Number.isFinite(p.tx));
      const busy=capacity>0&&threshold>0&&threshold<=100&&known.length
        ?known.filter(p=>Math.max(p.rx,p.tx)/capacity*100>=threshold).length+'/'+known.length:'—';
      return [esc(label),esc(rate(peak('rxPeak'))),esc(rate(peak('txPeak'))),
        esc(rate(percentile(known,'rx'))),esc(rate(percentile(known,'tx'))),esc(busy),
        esc(measured.length+'/'+hours+' hours with peak readings')];
    });
    results.innerHTML=toolsTable(['Period','Peak RX','Peak TX','P95 RX (hourly avg)','P95 TX (hourly avg)','Hours at threshold','Coverage'],rows);
    const daily=Array.from({length:7},(_,i)=>{
      const end=report.end-(6-i)*24*hour,start=end-24*hour;
      const points=report.points.filter(point=>point.time>=start&&point.time<end);
      const peak=field=>{
        const values=points.map(point=>point[field]).filter(Number.isFinite);
        return values.length?Math.max(...values):null;
      };
      return [esc(formatWorkspaceDateTime(end)),esc(rate(peak('rxPeak'))),esc(rate(peak('txPeak')))];
    });
    results.insertAdjacentHTML('beforeend','<h3>Daily peaks over the past week</h3>'+
      toolsTable(['24-hour period ending','Peak RX','Peak TX'],daily));
    const estimate=document.createElement('p');
    estimate.textContent=forecast(capacity,threshold)+' Estimate uses the busiest recorded hourly average in each 24-hour period.';
    results.insertAdjacentHTML('beforeend','<h3>Uplink capacity forecast</h3>');
    results.append(estimate);
    status.textContent=report.label+' · Through '+formatWorkspaceDateTime(report.end)+
      '. Coverage counts hours with recorded peaks. P95 and threshold counts use hourly averages.';
  }
  form.elements.speed.oninput=draw;
  form.elements.threshold.oninput=draw;
  for(const id of ['history-device','history-interface']){
    $(id).addEventListener('change',()=>{report=null;results.replaceChildren();status.textContent='Load trends for the selected interface.';form.elements.speed.value=''});
  }
  form.onsubmit=async event=>{
    event.preventDefault();
    if(busy||!firebaseUser)return;
    const scope=selection(),deviceId=$('history-device').value,iface=$('history-interface').value;
    if(!deviceId||!iface){status.textContent='Select a router and interface above.';return}
    const label=$('history-device').selectedOptions[0].textContent+' · '+iface;
    busy=true;button.disabled=true;report=null;results.replaceChildren();status.textContent='Loading saved peaks…';
    try{
      const data=await api('automation',{action:'history',deviceId,interfaces:[iface],range:'capacity-week'},AbortSignal.timeout(20000));
      if(scope!==selection()||page!=='History')return;
      if(data.completedHours!==true||data.duration!==168*hour||!Array.isArray(data.current)){
        throw Error('Deploy the matching Functions update to load capacity trends.');
      }
      report={label,end:data.end,points:data.current};
      draw();
    }catch(error){if(scope===selection()&&page==='History')status.textContent=error.message}
    finally{busy=false;button.disabled=false}
  };
})();
