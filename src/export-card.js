(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.RecapExport = api;
})(typeof globalThis === 'object' ? globalThis : this, function () {
  'use strict';
  const escapeXml = value => String(value).replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' })[char]);
  function createCard({ metrics, selected, dark, sample }) {
    const palette = dark ? { page: '#862f38', surface: '#70232e', ink: '#fff7f0', accent: '#fff7f0', muted: '#f0d5d0', line: '#ce8c90' } : { page: '#faf7f5', surface: '#fff', ink: '#302727', accent: '#b64e4e', muted: '#776c69', line: '#d7b5ad' };
    const format = new Intl.NumberFormat('en-US');
    const highlights = [
      { key: 'views', value: format.format(metrics.plays), label: 'Recorded plays · retained history' },
      { key: 'channels', value: format.format(metrics.channelCount), label: 'Channel groups' },
      { key: 'repeat', value: format.format(metrics.repeatVideos), label: 'Repeat-watch videos' }
    ].filter(highlight => selected.includes(highlight.key));
    if (!highlights.length) return '';
    const description = highlights.map(item => `${item.value} ${item.label}`).join('. ');
    const rows = highlights.map((item, index) => `<g transform="translate(38 ${220 + index * 105})"><text font-family="Georgia, serif" font-style="italic" font-size="60" letter-spacing="-2" fill="${palette.accent}">${escapeXml(item.value)}</text><text y="27" font-size="14" fill="${palette.muted}">${escapeXml(item.label)}</text></g>`).join('');
    return `<svg xmlns="http://www.w3.org/2000/svg" width="480" height="640" viewBox="0 0 480 640" role="img" aria-labelledby="card-title card-desc"><title id="card-title">___pipe recap · retained history</title><desc id="card-desc">${sample ? 'Fictional sample data. ' : ''}${escapeXml(description)}</desc><rect width="480" height="640" fill="${palette.page}"/><rect x="18" y="108" width="444" height="421" rx="16" fill="${palette.surface}" stroke="${palette.line}"/><g fill="${palette.ink}" font-family="Arial, Helvetica, sans-serif"><text x="240" y="66" text-anchor="middle" font-size="32" font-weight="700" letter-spacing="-1.5">___pipe recap</text><path d="M38 95H442" stroke="${palette.line}"/><text x="38" y="141" font-size="13" fill="${palette.muted}">All retained YouTube history</text>${rows}<path d="M38 554H442" stroke="${palette.line}" stroke-dasharray="4 5"/><text x="38" y="586" font-size="11" fill="${palette.muted}">${sample ? 'Fictional sample data' : 'Local recap · not an annual total'}</text><text x="38" y="609" font-size="10" fill="${palette.muted}">Independent project</text></g></svg>`;
  }
  return { createCard, escapeXml };
});
