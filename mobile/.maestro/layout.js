// Prints where every text and button sits on the phone's screen, from `maestro hierarchy`.
let raw = '';
process.stdin.on('data', (d) => (raw += d)).on('end', () => {
  const seen = new Set();
  const walk = (node) => {
    const a = node.attributes ?? {};
    const [l, t, r, b] = (a.bounds?.match(/-?\d+/g) ?? []).map(Number);
    const words = a.text || a.accessibilityText || '';
    const id = (a['resource-id'] ?? '').split('/').pop();
    const line = `LAYOUT ${process.argv[2]} | ${id || '-'} | ${words.replace(/\s+/g, ' ').slice(0, 60) || '-'} | ${l},${t} ${r - l}x${b - t}`;
    const phone = /^(status|notif|battery|wifi|mobile|clock|system_icons|cutout|action_bar_root|content$)/i.test(id);
    if ((words || id) && !phone && r > l && b > t && !seen.has(line)) { seen.add(line); console.log(line); }
    (node.children ?? []).forEach(walk);
  };
  walk(JSON.parse(raw.slice(raw.indexOf('{'))));
});
