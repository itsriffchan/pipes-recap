(() => {
  'use strict';
  const get = selector => document.querySelector(selector);
  const format = new Intl.NumberFormat('en-US');
  const dateFormat = new Intl.DateTimeFormat('en-GB', { dateStyle: 'medium', timeZone: 'UTC' });
  const escape = value => window.RecapExport.escapeXml(value);
  const allTabs = [...document.querySelectorAll('[role="tab"]')];
  const fileInput = get('#history-file');
  const shareDialog = get('#share-dialog');
  const previous = get('#previous-insight');
  const next = get('#next-insight');
  let pending = null;
  let metrics = null;
  let cards = [];
  let index = 0;
  let selectedYear = null;
  let generation = 0;
  let sqlPromise;
  const downloadUrls = new Set();

  function message(text) {
    get('#import-message').hidden = !text;
    get('#import-message').textContent = text;
  }
  function clearData({ focus = false } = {}) {
    generation++;
    pending = null;
    metrics = null;
    cards = [];
    index = 0;
    selectedYear = null;
    fileInput.value = '';
    get('#recap').hidden = true;
    get('#sample-label').hidden = true;
    get('#sample-summary').hidden = true;
    get('#file-actions').hidden = true;
    get('#dropzone').hidden = false;
    get('#import-limit').hidden = false;
    get('#sample-action').hidden = false;
    get('#choose-file').disabled = false;
    get('#generate-recap').disabled = false;
    get('#main').setAttribute('aria-busy', 'false');
    get('#empty-state').hidden = false;
    get('#empty-description').textContent = 'Choose a backup or load sample data to begin.';
    get('#metric-details').open = false;
    get('#import-warnings').hidden = true;
    for (const id of ['insight-content', 'metric-explanation', 'share-preview', 'warning-list']) get(`#${id}`).replaceChildren();
    for (const id of ['history-source', 'history-kind', 'review-videos', 'review-plays', 'review-dates', 'download-status']) get(`#${id}`).textContent = '';
    shareDialog.close();
    for (const url of downloadUrls) URL.revokeObjectURL(url);
    downloadUrls.clear();
    message('');
    if (focus) get('#choose-file').focus();
  }

  function stageImport(result) {
    pending = result;
    metrics = window.RecapAnalytics.analyze(result.items);
    get('#dropzone').hidden = true;
    get('#import-limit').hidden = true;
    get('#sample-action').hidden = true;
    get('#sample-summary').hidden = false;
    get('#file-actions').hidden = false;
    get('#import-review').hidden = false;
    get('#history-source').textContent = result.source;
    get('#history-kind').textContent = result.sample ? 'Fictional sample data' : `Read locally · ${format.format(result.rowCount)} history rows`;
    get('#review-videos').textContent = format.format(metrics.uniqueVideos);
    get('#review-plays').textContent = format.format(metrics.plays);
    get('#review-dates').textContent = metrics.earliest === null ? 'Unknown' : `${dateFormat.format(metrics.earliest)} – ${dateFormat.format(metrics.latest)}`;
    get('#warning-list').replaceChildren();
    for (const warning of result.warnings) {
      const row = document.createElement('li');
      row.textContent = warning.message;
      get('#warning-list').append(row);
    }
    get('#warning-count').textContent = `Import notes (${result.warnings.length})`;
    get('#import-warnings').hidden = !result.warnings.length;
    get('#import-warnings').open = false;
    get('#empty-description').textContent = 'Review your import on the left, then generate the recap.';
    message(metrics.uniqueVideos ? 'Import ready to review.' : 'No eligible YouTube videos with positive play counts were found. Review the import notes.');
    get('#generate-recap').focus();
  }

  async function readFile(file) {
    clearData();
    const request = generation;
    get('#file-actions').hidden = false;
    get('#main').setAttribute('aria-busy', 'true');
    get('#choose-file').disabled = true;
    message('Reading your backup locally…');
    try {
      if (!Number.isSafeInteger(file.size) || file.size === 0) throw new window.RecapImport.DataError('empty-file', 'The selected file is empty. Choose a NewPipe or PipePipe ZIP backup or extracted database.');
      if (file.size > window.RecapImport.LIMITS.fileBytes) {
        message('This file exceeds the 32 MiB input limit. Choose a smaller backup.');
        return;
      }
      const buffer = await file.arrayBuffer();
      if (request !== generation) return;
      if (typeof window.initSqlJs !== 'function') throw new Error('reader-unavailable');
      sqlPromise ||= window.initSqlJs({ print: () => {}, printErr: () => {} });
      const SQL = await sqlPromise;
      if (request !== generation) return;
      const result = window.RecapImport.importBackup(new Uint8Array(buffer), SQL);
      if (request !== generation) return;
      stageImport(result);
    } catch (error) {
      if (request !== generation) return;
      // Never display or log dependency errors: they can contain source values.
      clearData();
      message(error instanceof window.RecapImport.DataError ? error.message : 'The file could not be read locally. Check that it is accessible and use a modern browser with WebAssembly enabled.');
    } finally {
      if (request === generation) {
        get('#main').setAttribute('aria-busy', 'false');
        get('#choose-file').disabled = false;
      }
    }
  }

  const definitions = {
    overview: {
      markup: () => `<p class="insight-eyebrow">All retained YouTube history</p><div class="big-number">${format.format(metrics.plays)}</div><h3 class="insight-title">Recorded plays</h3><p class="insight-note">Accumulated counts in valid retained rows. Not an annual total.</p><dl class="overview-facts"><div><dt>Unique videos</dt><dd>${format.format(metrics.uniqueVideos)}</dd></div><div><dt>Channel groups</dt><dd>${format.format(metrics.channelCount)}</dd></div></dl>`,
      explanation: () => `<p>Sum positive repeat_count values across valid YouTube history rows. Unique videos use source stream URLs. Zero-play marked-only rows and invalid rows are excluded and reported. Multiple retained rows for a video are summed, matching the source apps’ statistics queries. These counts do not establish full plays, watch time, or views within a particular year.</p>${pending.warnings.length ? '<p>See Import notes for excluded rows or incomplete metadata. Totals describe the usable retained records only.</p>' : ''}`
    },
    activity: {
      markup: () => {
        const year = metrics.years.find(item => item.year === selectedYear);
        const maximum = Math.max(1, ...year.months);
        const names = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
        return `<p class="insight-eyebrow">Latest retained dates · UTC</p><div class="activity-title-row"><h3 class="activity-heading">Videos last seen</h3><label class="year-picker">Year <select id="activity-year">${metrics.years.map(item => `<option value="${item.year}"${item.year === selectedYear ? ' selected' : ''}>${item.year}</option>`).join('')}</select></label></div><div class="activity-chart" role="img" aria-label="Videos grouped by their latest retained access month in ${selectedYear}. This is not monthly watch activity. Exact counts are in the details.">${year.months.map((count, month) => `<div class="chart-column" style="--item-index:${month}" title="${names[month]}: ${count} videos"><div class="chart-bar${count && count === maximum ? ' peak' : ''}" style="--bar-height:${count / maximum * 85}%"></div><span>${names[month]}</span></div>`).join('')}</div><p class="chart-caption"><span>Videos, not views per month</span><strong>${format.format(year.months.reduce((a, b) => a + b, 0))} last seen in ${selectedYear}</strong></p>`;
      },
      explanation: () => {
        const year = metrics.years.find(item => item.year === selectedYear);
        return `<p>Each eligible video contributes once at its latest retained access date, using UTC epoch milliseconds. Earlier playback timestamps are not retained. Empty months mean no videos have a retained latest date in that month; they do not mean no watching occurred. ${metrics.undatedVideos} videos have unknown dates and are omitted from this chart.</p><table><caption>Videos last seen in ${selectedYear} · UTC</caption><thead><tr><th scope="col">Month</th><th scope="col">Videos</th></tr></thead><tbody>${year.months.map((count, month) => `<tr><th scope="row">${month + 1}</th><td>${count}</td></tr>`).join('')}</tbody></table>`;
      }
    },
    channels: {
      markup: () => {
        const maximum = metrics.channels[0].plays;
        return `<p class="insight-eyebrow">Top channel groups · retained plays</p><ol class="channel-list">${metrics.channels.slice(0, 5).map((channel, order) => `<li class="channel-row" style="--item-index:${order}"><span class="channel-rank" aria-hidden="true">${String(order + 1).padStart(2, '0')}</span><span class="channel-info"><span class="channel-name">${escape(channel.name)}</span><span class="channel-meter" style="--channel-width:${channel.plays / maximum * 100}%" aria-hidden="true"></span></span><span class="channel-count">${format.format(channel.plays)}<small>plays</small></span></li>`).join('')}</ol><p class="insight-note">${metrics.unknownChannelPlays ? `${format.format(metrics.unknownChannelPlays)} additional plays have unknown channel identity.` : 'Ranked across all retained history.'}</p>`;
      },
      explanation: () => '<p>Group by uploader URL when available, otherwise by trimmed, normalized, case-insensitive uploader name. Names can overlap; these are channel groups, not a guaranteed count of unique creators. Unknown channel plays are included in the overall total but not the ranking. Bars are relative to the top channel, not shares of all views.</p>'
    },
    repeats: {
      markup: () => `<p class="insight-eyebrow">Repeat watches · retained history</p><div class="big-number">${format.format(metrics.repeatVideos)}</div><h3 class="insight-title">Videos with more than one recorded play</h3>${metrics.repeats.length ? `<ol class="repeat-list">${metrics.repeats.slice(0, 3).map(item => `<li><span>${escape(item.title || 'Untitled video')}</span><strong>${format.format(item.plays)} plays</strong></li>`).join('')}</ol>` : '<p class="repeat-description">No repeat-watch videos appear in the usable records.</p>'}`,
      explanation: () => '<p>Count distinct video URLs whose summed retained play count exceeds one. A video with three plays contributes one repeat-watch video. This is not a count of extra plays, completed views, or replays within a particular year.</p>'
    }
  };

  function render() {
    const name = cards[index];
    get('#insight-content').innerHTML = definitions[name].markup();
    get('#metric-explanation').innerHTML = definitions[name].explanation();
    get('#metric-details').open = false;
    get('#insight-panel').setAttribute('aria-labelledby', `tab-${name}`);
    for (const tab of allTabs) {
      const selected = tab.id === `tab-${name}`;
      tab.setAttribute('aria-selected', String(selected));
      tab.tabIndex = selected ? 0 : -1;
    }
    if (index === 0 && document.activeElement === previous) next.focus();
    if (index === cards.length - 1 && document.activeElement === next) previous.focus();
    previous.disabled = index === 0;
    next.disabled = index === cards.length - 1;
    get('#insight-position').textContent = `${index + 1} of ${cards.length}`;
    get('#activity-year')?.addEventListener('change', event => {
      selectedYear = Number(event.target.value);
      render();
      get('#activity-year').focus();
    });
  }
  function selectCard(destination) {
    if (!pending || destination < 0 || destination >= cards.length) return;
    index = destination;
    render();
  }
  get('#generate-recap').addEventListener('click', () => {
    if (!pending || !metrics) return;
    cards = ['overview', ...(metrics.years.length ? ['activity'] : []), ...(metrics.channels.length ? ['channels'] : []), 'repeats'];
    selectedYear = metrics.years[0]?.year ?? null;
    index = 0;
    for (const tab of allTabs) tab.hidden = !cards.includes(tab.id.replace('tab-', ''));
    get('#empty-state').hidden = true;
    get('#recap').hidden = false;
    get('#sample-label').hidden = false;
    get('#sample-label').textContent = pending.sample ? 'Sample · retained history' : 'Retained history';
    get('#import-review').hidden = true;
    message('');
    render();
    get('#tab-overview').focus();
  });
  allTabs.forEach(tab => {
    tab.addEventListener('click', () => selectCard(cards.indexOf(tab.id.replace('tab-', ''))));
    tab.addEventListener('keydown', event => {
      if (!cards.length) return;
      const current = cards.indexOf(tab.id.replace('tab-', ''));
      const destinations = { ArrowRight: (current + 1) % cards.length, ArrowLeft: (current + cards.length - 1) % cards.length, Home: 0, End: cards.length - 1 };
      if (!(event.key in destinations)) return;
      event.preventDefault();
      selectCard(destinations[event.key]);
      get(`#tab-${cards[index]}`).focus();
    });
  });
  previous.addEventListener('click', () => selectCard(index - 1));
  next.addEventListener('click', () => selectCard(index + 1));

  get('#choose-file').addEventListener('click', () => fileInput.click());
  get('#replace-history').addEventListener('click', () => { clearData(); fileInput.click(); });
  get('#clear-sample').addEventListener('click', () => clearData({ focus: true }));
  get('#load-sample').addEventListener('click', () => { clearData(); stageImport(window.RecapSample.createSample()); });
  fileInput.addEventListener('change', () => {
    const file = fileInput.files[0];
    if (file) void readFile(file);
    fileInput.value = '';
  });
  document.addEventListener('dragover', event => event.preventDefault());
  document.addEventListener('drop', event => event.preventDefault());
  const dropzone = get('#dropzone');
  dropzone.addEventListener('dragover', event => { event.preventDefault(); dropzone.classList.add('drag-over'); });
  dropzone.addEventListener('dragleave', event => { if (!dropzone.contains(event.relatedTarget)) dropzone.classList.remove('drag-over'); });
  dropzone.addEventListener('drop', event => {
    event.preventDefault();
    dropzone.classList.remove('drag-over');
    const files = event.dataTransfer?.files;
    if (files?.length === 1) void readFile(files[0]);
    else { clearData(); message('Choose one NewPipe or PipePipe ZIP backup or database file at a time.'); }
  });

  get('#theme-toggle').addEventListener('click', () => {
    const dark = document.documentElement.getAttribute('data-theme') !== 'dark';
    document.documentElement.setAttribute('data-theme', dark ? 'dark' : 'light');
    get('#theme-toggle').setAttribute('aria-pressed', String(dark));
    get('#theme-toggle').setAttribute('title', `Switch to ${dark ? 'light' : 'dark'} mode`);
    get('#theme-color').setAttribute('content', dark ? '#862f38' : '#faf7f5');
    get('#brand-mark').setAttribute('src', dark ? 'assets/mark-inverse.svg' : 'assets/mark.svg');
    if (shareDialog.open) updatePreview();
  });
  get('#about-button').addEventListener('click', () => get('#about-dialog').showModal());
  document.querySelectorAll('dialog').forEach(dialog => {
    dialog.querySelectorAll('.close-dialog').forEach(button => button.addEventListener('click', () => dialog.close()));
    dialog.addEventListener('click', event => {
      if (event.target !== dialog) return;
      const bounds = dialog.getBoundingClientRect();
      if (event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom) dialog.close();
    });
  });

  function cardSvg() {
    if (!metrics || !pending) return '';
    return window.RecapExport.createCard({ metrics, selected: [...shareDialog.querySelectorAll('input:checked')].map(input => input.value), dark: document.documentElement.getAttribute('data-theme') === 'dark', sample: pending.sample });
  }
  function updatePreview() {
    const svg = cardSvg();
    get('#share-preview').innerHTML = svg;
    get('#download-card').disabled = !svg;
    get('#download-status').textContent = svg ? '' : 'Select at least one highlight to save.';
  }
  get('#share-button').addEventListener('click', () => { if (pending && cards.length) { updatePreview(); shareDialog.showModal(); } });
  shareDialog.querySelectorAll('input').forEach(input => input.addEventListener('change', updatePreview));
  get('#download-card').addEventListener('click', () => {
    const svg = cardSvg();
    if (!svg) return;
    let url;
    let link;
    try {
      url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml;charset=utf-8' }));
      downloadUrls.add(url);
      link = document.createElement('a');
      link.href = url;
      link.download = pending.sample ? '___pipe-recap-sample.svg' : '___pipe-recap.svg';
      document.body.append(link);
      link.click();
      get('#download-status').textContent = 'Your card is ready. Check your browser’s downloads.';
    } catch { get('#download-status').textContent = 'The card could not be saved. Try a browser that allows local downloads.'; }
    finally {
      link?.remove();
      if (url) setTimeout(() => { URL.revokeObjectURL(url); downloadUrls.delete(url); }, 10000);
    }
  });
})();
