import {sfpReadings} from './sfp.mjs';

const DAY = 86400000;
const MINUTE = 60000;
const fail = (message, status = 400) => Object.assign(Error(message), {status});
const bucket = (root, id, day) => root.collection('opticalDays').doc(id + '_' + day);

export async function opticalHistory({root, devices, uid, key, role, body, fetcher}) {
  const {deviceId, action} = body;
  if (!/^[\w-]{1,128}$/.test(deviceId || '')) throw fail('Select a device.');
  const device = await devices.doc(deviceId).get();
  if (!device.exists) throw fail('Device not found.', 404);
  const policy = device.data().opticalPolicy || null;
  if (action === 'save') {
    if (role !== 'owner') throw fail('Only the owner can configure optical monitoring.', 403);
    if (body.enabled !== undefined && typeof body.enabled !== 'boolean') throw fail('Invalid monitoring selection.');
    if (body.enabled === false) {
      const paused = await root.firestore.runTransaction(async tx => {
        const current = (await tx.get(device.ref)).data()?.opticalPolicy;
        if (!current) return null;
        if (body.interfaceName !== current.interfaceName) throw fail('Select the monitored port before pausing it.',409);
        const next = {...current,enabled:false,revision:Math.max(Date.now(),current.revision+1)};
        tx.update(device.ref,{opticalPolicy:next});
        return next;
      });
      return {status:200,data:{policy:paused}};
    }
    const {interfaceName, threshold} = body;
    if (threshold !== null && (!Number.isFinite(threshold) || threshold < -60 || threshold > 10)) {
      throw fail('Enter a threshold between -60 and 10 dBm, or leave it blank.');
    }
    const result = await sfpReadings({devices, uid, key, body: {deviceId, action:'get', interfaceName}, fetcher});
    if (!interfaceName || result.data.selected !== interfaceName) throw fail('Select an Ethernet port.');
    const next = {interfaceName, threshold, enabled:true, revision: Date.now()};
    await device.ref.update({opticalPolicy: next});
    return {status:200,data:{policy:next}};
  }
  if (action !== 'get') throw fail('Unsupported optical history action.');
  if (body.latest === true) {
    if (!policy) return {status:200,data:{policy:null,sample:null}};
    const state=(await root.collection('opticalStates').doc(deviceId).get()).data();
    const sample=state?.latest?.interfaceName===policy.interfaceName?state.latest:null;
    return {status:200,data:{policy:{interfaceName:policy.interfaceName,enabled:policy.enabled!==false},sample}};
  }
  const end = Date.now(), start = end - 7 * DAY;
  const days = policy ? await Promise.all(Array.from({length:8}, (_, i) =>
    bucket(root, deviceId, Math.floor(end / DAY) - i).get())) : [];
  const points = days.flatMap(doc => Object.values(doc.data()?.samples || {}))
    .filter(p => p.time >= start && p.time <= end && p.interfaceName === policy.interfaceName)
    .sort((a,b) => a.time - b.time);
  return {status:200,data:{policy,points,start,end}};
}

export async function collectOptics({root, uid, key, device, cycle, config, fetcher}) {
  const d = device.data(), policy = d.opticalPolicy;
  if (!policy || policy.enabled === false) return;
  let reading;
  try {
    const result = await sfpReadings({devices:root.collection('devices'), uid, key,
      body:{deviceId:device.id,action:'get',interfaceName:policy.interfaceName},fetcher});
    reading = result.data.reading;
  } catch {
    // An unavailable sample breaks the consecutive reading count.
  }
  const time = cycle * MINUTE;
  const stateRef = root.collection('opticalStates').doc(device.id);
  await root.firestore.runTransaction(async tx => {
    const [current, snapshot] = await Promise.all([tx.get(device.ref), tx.get(stateRef)]);
    if (current.data()?.opticalPolicy?.revision !== policy.revision) return;
    const saved = snapshot.data();
    const previous = saved?.revision === policy.revision ? saved : {};
    if (previous.cycle >= cycle) return;
    const signal = reading?.modulePresent !== false && typeof reading?.rxLoss === 'boolean'
      ? (reading.rxLoss ? 'loss' : 'present') : 'unknown';
    const link = reading?.linkStatus === 'link-ok' ? 'up'
      : reading?.linkStatus === 'no-link' ? 'down' : null;
    const adjacent = previous.cycle === cycle - 1;
    const lossCondition = previous.lossActive ? signal === 'present' : signal === 'loss';
    const lossCount = lossCondition ? (adjacent ? previous.lossCount || 0 : 0) + 1 : 0;
    const lossTransition = lossCount >= 2;
    const lossActive = lossTransition ? !previous.lossActive : !!previous.lossActive;
    const rx = reading?.rxPowerDbm;
    const valid = Number.isFinite(rx) && signal !== 'loss' && !previous.lossActive && reading.modulePresent !== false;
    const enabled = Number.isFinite(policy.threshold);
    const low = enabled && valid && rx < policy.threshold;
    const recovered = enabled && valid && rx >= policy.threshold + 1;
    const count = (previous.cycle === cycle - 1 ? previous.count : 0) + 1;
    const condition = previous.active ? recovered : low;
    const consecutive = condition ? count : 0;
    const transition = consecutive >= 3;
    const active = transition ? !previous.active : !!previous.active;
    const sample={time,interfaceName:policy.interfaceName,rxPowerDbm:rx ?? null,
      txPowerDbm:reading?.txPowerDbm ?? null,temperatureC:reading?.temperatureC ?? null,link,signal,
      status:signal==='loss'?'signal loss':reading?.reported?'reported':'unavailable'};
    tx.set(stateRef,{revision:policy.revision,cycle,active,notified:!!previous.notified,count:transition ? 0 : consecutive,
      lossActive,lossCount:lossTransition?0:lossCount,lossNotified:!!previous.lossNotified,latest:sample});
    tx.set(bucket(root,device.id,Math.floor(time / DAY)),{
      expiresAt:(Math.floor(time / DAY) + 8) * DAY,
      samples:{[cycle]:sample}
    },{merge:true});
    const maintenance = d.maintenance && time >= d.maintenance.startedAt && time < d.maintenance.until;
    if (maintenance || !config.notifications.telegram) return;
    const lossEvent = lossTransition && (lossActive || previous.lossNotified);
    const powerEvent = transition && (active || previous.notified);
    if (!lossEvent && !powerEvent) return;
    const opening = lossEvent ? lossActive : active;
    const type = lossEvent ? 'optical-signal-loss' : 'optical-power';
    const title = lossEvent
      ? (opening ? 'SFP RX signal lost' : 'SFP RX signal restored')
      : (opening ? 'Low SFP RX optical power' : 'SFP RX optical power recovered');
    const message = lossEvent ? policy.interfaceName + (opening ? ' · RX signal loss confirmed' : ' · RX signal detected again')
      : policy.interfaceName+' · '+rx+' dBm (threshold '+policy.threshold+' dBm)';
    const job = root.collection('notificationOutbox').doc('optical_' + device.id + '_' + cycle);
    tx.set(stateRef,lossEvent?{lossNotified:opening}:{notified:opening},{merge:true});
    tx.set(job,{createdAt:time,nextAttemptAt:time,expiresAt:time+30*DAY,status:'pending',attempts:0,
      targetChannels:['telegram'],event:{type,deviceId:device.id,opticalRevision:policy.revision,
      deviceName:d.name,deviceKey:JSON.stringify([d.host,Number(d.port||443)]),endpoint:d.host+':'+d.port,
      title,message,severity:lossEvent?'critical':'warning',status:opening?'active':'resolved',time}});
  });
}
