// Live sync. Every message goes through two free public relays at once, so one going down doesn't stop the game.
// Only first names, scores and the question on screen are sent.
const RELAYS = ['wss://broker.emqx.io:8084/mqtt', 'wss://broker.hivemq.com:8884/mqtt'];
const uid = () => Array.from(crypto.getRandomValues(new Uint8Array(8)), b => b.toString(16).padStart(2, '0')).join('');

function openRoom(code, role, onMessage, onStatus) {
  const base = 'midnight-trivia-2027/' + code, seen = new Set();
  const listen = base + (role === 'tv' ? '/up' : '/state'), talk = base + (role === 'tv' ? '/state' : '/up');
  let last = 0;
  const status = () => onStatus(clients.some(c => c.connected));
  const clients = RELAYS.map(url => {
    const c = mqtt.connect(url, { clientId: 'mt' + uid(), clean: true, keepalive: 20, reconnectPeriod: 2500, connectTimeout: 9000 });
    c.on('connect', () => { c.subscribe(listen, { qos: 1 }); status(); });
    c.on('close', () => status());
    c.on('error', () => {});
    c.on('message', (_, buf) => {
      let m; try { m = JSON.parse(buf.toString()); } catch (e) { return; }
      if (!m || typeof m !== 'object') return;
      if (role === 'tv') {
        if (typeof m.mid !== 'string' || seen.has(m.mid)) return;
        seen.add(m.mid); if (seen.size > 3000) seen.clear();
      } else { if (!(m.seq > last)) return; last = m.seq; }
      onMessage(m);
    });
    return c;
  });
  return {
    send(m) {
      if (role !== 'tv') m.mid = uid();
      const s = JSON.stringify(m);
      // The TV repeats its state every few seconds, so there is no need to queue it while offline
      clients.forEach(c => { if (role !== 'tv' || c.connected) c.publish(talk, s, { qos: role === 'tv' ? 0 : 1, retain: role === 'tv' }); });
    },
    close() { clients.forEach(c => c.end(true)); }
  };
}
