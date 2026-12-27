function mapReachable(start, links, eligible) {
    const visited = new Set([start]);
    const queue = [start];
    for (const router of queue) {
      for (const link of links) {
        if (link.from !== router || visited.has(link.to) || !eligible(link)) continue;
        visited.add(link.to);
        queue.push(link.to);
      }
    }
    return visited;
  }

function mapOutageImpact(core, links) {
  if (!core) return [];
  const mapped = mapReachable(core, links, () => true);
  const working = mapReachable(core, links, link => link.tone === 'up');
  const possible = mapReachable(core, links, link => link.tone !== 'down');
  const affected = new Set();
  for (const link of links) {
    if (link.tone !== 'down' || !mapped.has(link.from)) continue;
    for (const router of mapReachable(link.to, links, edge => edge.to !== core)) {
      if (router !== core) affected.add(router);
    }
  }
  return [...affected].map(id => ({
    id,
    state: working.has(id) ? 'alternate' : possible.has(id) ? 'unknown' : 'affected'
  }));
}

function validateMappedLinks(core, links, routerIds) {
  const usable = links.filter(link => routerIds.has(link.from) && routerIds.has(link.to));
  const mapped = routerIds.has(core) ? mapReachable(core, usable, () => true) : null;
  return {
    missingRouters: links.filter(link => !usable.includes(link)),
    missingInterfaces: usable.filter(link => link.issue === 'missing-interface'),
    unverified: usable.filter(link => link.tone === 'unknown' && link.issue !== 'missing-interface'),
    disconnected: mapped ? [...routerIds].filter(id => !mapped.has(id)) : []
  };
}

function diagnosticPath(core, destination, links) {
  if(!core||!destination)return null;
  // Prefer a fully reporting path, then one without a reported failure.
  for(const eligible of [link=>link.tone==='up',link=>link.tone!=='down',()=>true]){
    const paths=new Map([[core,[]]]),queue=[core];
    for(const router of queue){
      if(router===destination)return paths.get(router);
      for(const link of links){
        if(link.from!==router||paths.has(link.to)||!eligible(link))continue;
        paths.set(link.to,[...paths.get(router),link]);
        queue.push(link.to);
      }
    }
  }
  return null;
}
