(function (root, factory) {
  const api = factory(typeof module === 'object' && module.exports ? require('./normalize.js') : root.RecapNormalize);
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.RecapAnalytics = api;
})(typeof globalThis === 'object' ? globalThis : this, function (normalization) {
  'use strict';
  const { sum } = normalization;
  const compareText = (a, b) => a < b ? -1 : a > b ? 1 : 0;
  function analyze(items) {
    let plays = 0;
    let repeatVideos = 0;
    let unknownChannelPlays = 0;
    let undatedVideos = 0;
    let earliest = null;
    let latest = null;
    const channels = new Map();
    const years = new Map();
    for (const item of items) {
      plays = sum(plays, item.plays);
      if (item.plays > 1) repeatVideos++;
      if (item.channelKey) {
        const channel = channels.get(item.channelKey) || { key: item.channelKey, name: item.channelName || 'Unnamed channel', plays: 0 };
        channel.plays = sum(channel.plays, item.plays);
        channels.set(item.channelKey, channel);
      } else unknownChannelPlays = sum(unknownChannelPlays, item.plays);
      if (item.lastSeen === null) { undatedVideos++; continue; }
      earliest = earliest === null ? item.lastSeen : Math.min(earliest, item.lastSeen);
      latest = latest === null ? item.lastSeen : Math.max(latest, item.lastSeen);
      const date = new Date(item.lastSeen);
      const year = date.getUTCFullYear();
      const months = years.get(year) || Array(12).fill(0);
      months[date.getUTCMonth()]++;
      years.set(year, months);
    }
    const ranking = [...channels.values()].sort((a, b) => b.plays - a.plays || compareText(a.name, b.name) || compareText(a.key, b.key));
    const repeats = items.filter(item => item.plays > 1).sort((a, b) => b.plays - a.plays || compareText(a.title || '', b.title || '') || compareText(a.id, b.id));
    return { plays, uniqueVideos: items.length, channelCount: channels.size, repeatVideos, unknownChannelPlays, undatedVideos, earliest, latest, channels: ranking, repeats, years: [...years].sort((a, b) => b[0] - a[0]).map(([year, months]) => ({ year, months })) };
  }
  return { analyze };
});
