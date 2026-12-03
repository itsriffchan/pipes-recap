(() => {
  'use strict';
  const demo = window.RECAP_DEMO;
  const format = new Intl.NumberFormat('en-US');
  const get = selector => document.querySelector(selector);
  const tabs = [...document.querySelectorAll('[role="tab"]')];
  const previousButton = get('#previous-insight');
  const nextButton = get('#next-insight');
  const shareDialog = get('#share-dialog');
  const fileInput = get('#history-file');
  let loaded = false;
  let insightIndex = 0;

  // Theme choice is kept in this page only; refreshing returns to the red demo.
  get('#theme-toggle').addEventListener('click', () => {
    const dark = document.documentElement.getAttribute('data-theme') !== 'dark';
    document.documentElement.setAttribute('data-theme', dark ? 'dark' : 'light');
    get('#theme-toggle').setAttribute('aria-pressed', String(dark));
    get('#theme-toggle').setAttribute('title', `Switch to ${dark ? 'light' : 'dark'} mode`);
    get('#theme-color').setAttribute('content', dark ? '#862f38' : '#faf7f5');
    get('#brand-mark').setAttribute('src', dark ? 'assets/mark-inverse.svg' : 'assets/mark.svg');
    if (shareDialog.open) updatePreview();
  });

  // All displayed figures are prepared synthetic aggregates, not imported analytics.
  const insights = [
    {
      name: 'overview',
      markup: () => `<p class="insight-eyebrow">2025 overview</p><div class="big-number">${format.format(demo.views)}</div><h3 class="insight-title">Recorded views</h3><p class="insight-note">Viewing events, including repeat watches.</p><dl class="overview-facts"><div><dt>Different channels</dt><dd>${demo.channelCount}</dd></div><div><dt>Repeat-watch videos</dt><dd>${demo.repeatVideos}</dd></div></dl>`,
      explanation: () => '<p>One recorded view represents one valid viewing event, including repeats. Channels count distinct channel identities; repeat-watch videos count distinct video IDs with at least two events in the period. These fictional totals are display examples, not calculated analytics. They do not measure watch time.</p>'
    },
    {
      name: 'activity',
      markup: () => {
        const maximum = Math.max(...demo.months.map(([, views]) => views));
        const columns = demo.months.map(([month, views], index) => `<div class="chart-column" style="--item-index:${index}" title="${month}: ${views} sample views"><div class="chart-bar${views === maximum ? ' peak' : ''}" style="--bar-height:${views / maximum * 85}%"></div><span>${month.slice(0, 3)}</span></div>`).join('');
        return `<p class="insight-eyebrow">Viewing activity</p><h3 class="activity-heading">Your year by month</h3><div class="activity-chart" role="img" aria-label="Fictional monthly recorded views. September has the most with 321. Exact counts are in the calculation details.">${columns}</div><p class="chart-caption"><span>Recorded views · UTC</span><strong>September: 321 views</strong></p>`;
      },
      explanation: () => `<p>Sample events grouped by UTC calendar month. The fictional sample covers Jan 1 – Dec 31, 2025. Missing coverage in a real export would remain unknown.</p><table><caption>Sample recorded views, 2025</caption><thead><tr><th scope="col">Month</th><th scope="col">Views</th></tr></thead><tbody>${demo.months.map(([month, views]) => `<tr><th scope="row">${month}</th><td>${views}</td></tr>`).join('')}</tbody></table>`
    },
    {
      name: 'channels',
      markup: () => {
        const maximum = Math.max(...demo.channels.map(channel => channel.views));
        return `<p class="insight-eyebrow">Top channels</p><ol class="channel-list">${demo.channels.map((channel, index) => `<li class="channel-row" style="--item-index:${index}"><span class="channel-rank" aria-hidden="true">${String(index + 1).padStart(2, '0')}</span><span class="channel-info"><span class="channel-name">${channel.name}</span><span class="channel-meter" style="--channel-width:${channel.views / maximum * 100}%" aria-hidden="true"></span></span><span class="channel-count">${channel.views}<small>views</small></span></li>`).join('')}</ol><p class="insight-note">All creators are fictional.</p>`;
      },
      explanation: () => '<p>Channels ranked by recorded views in the sample period, including repeat events. Bar lengths are relative to the top channel, not shares of all views. A real recap would group by normalized channel identity and keep unknown values separate. Names and counts here are fictional.</p>'
    },
    {
      name: 'repeats',
      markup: () => `<p class="insight-eyebrow">Repeat watches</p><div class="big-number">${demo.repeatVideos}</div><h3 class="insight-title">Videos watched more than once</h3><p class="repeat-description">Distinct videos with two or more recorded viewing events during 2025.</p><p class="insight-note">Sample count · not a count of extra views.</p>`,
      explanation: () => '<p>Count distinct stable video IDs with more than one valid event in the selected period. A video watched three times contributes one repeat-watch video. Without reliable IDs and repeated events, this metric would be omitted. This demo uses a fictional prepared total.</p>'
    }
  ];

  function renderInsight() {
    const insight = insights[insightIndex];
    get('#insight-content').innerHTML = insight.markup();
    get('#metric-explanation').innerHTML = insight.explanation();
    get('#metric-details').open = false;
    get('#insight-panel').setAttribute('aria-labelledby', `tab-${insight.name}`);
    tabs.forEach((tab, index) => {
      tab.setAttribute('aria-selected', String(index === insightIndex));
      tab.tabIndex = index === insightIndex ? 0 : -1;
    });
    // Avoid leaving focus on a button that is about to become disabled.
    if (insightIndex === 0 && document.activeElement === previousButton) nextButton.focus();
    if (insightIndex === insights.length - 1 && document.activeElement === nextButton) previousButton.focus();
    previousButton.disabled = insightIndex === 0;
    nextButton.disabled = insightIndex === insights.length - 1;
    get('#insight-position').textContent = `${insightIndex + 1} of ${insights.length}`;
  }

  function selectInsight(index) {
    if (!loaded || index < 0 || index >= insights.length) return;
    insightIndex = index;
    renderInsight();
  }
  tabs.forEach((tab, index) => {
    tab.addEventListener('click', () => selectInsight(index));
    tab.addEventListener('keydown', event => {
      const destinations = { ArrowRight: (index + 1) % tabs.length, ArrowLeft: (index + tabs.length - 1) % tabs.length, Home: 0, End: tabs.length - 1 };
      if (!(event.key in destinations)) return;
      event.preventDefault();
      const destination = destinations[event.key];
      selectInsight(destination);
      tabs[destination].focus();
    });
  });
  previousButton.addEventListener('click', () => selectInsight(insightIndex - 1));
  nextButton.addEventListener('click', () => selectInsight(insightIndex + 1));

  function setLoaded(value) {
    loaded = value;
    get('#recap').hidden = !value;
    get('#sample-summary').hidden = !value;
    get('#sample-label').hidden = !value;
    get('#empty-state').hidden = value;
    get('#dropzone').hidden = value;
    get('#import-limit').hidden = value;
    get('#load-sample').innerHTML = `${value ? 'Reload' : 'Load'} sample data <span aria-hidden="true">→</span>`;
    insightIndex = 0;
    if (value) renderInsight();
    else {
      get('#insight-content').replaceChildren();
      get('#metric-explanation').replaceChildren();
      get('#metric-details').open = false;
      shareDialog.close();
      get('#share-preview').replaceChildren();
    }
  }

  get('#load-sample').addEventListener('click', () => {
    get('#import-message').hidden = true;
    get('#import-message').textContent = '';
    setLoaded(true);
  });
  get('#clear-sample').addEventListener('click', () => {
    setLoaded(false);
    fileInput.value = '';
    get('#load-sample').focus();
  });
  get('#choose-file').addEventListener('click', () => fileInput.click());

  // File selection demonstrates the intended control only. Never read the file or
  // substitute sample results for it before an export format has been verified.
  function explainUnavailableImport() {
    setLoaded(false);
    fileInput.value = '';
    get('#import-message').hidden = false;
    get('#import-message').textContent = 'File importing is not implemented yet. Your file was not read. Select Load sample data to preview a fictional recap.';
  }
  fileInput.addEventListener('change', () => {
    if (fileInput.files.length) explainUnavailableImport();
  });
  const dropzone = get('#dropzone');
  // Prevent files dropped outside the container from navigating away from the demo.
  document.addEventListener('dragover', event => event.preventDefault());
  document.addEventListener('drop', event => event.preventDefault());
  dropzone.addEventListener('dragover', event => {
    event.preventDefault();
    dropzone.classList.add('drag-over');
  });
  dropzone.addEventListener('dragleave', event => {
    if (!dropzone.contains(event.relatedTarget)) dropzone.classList.remove('drag-over');
  });
  dropzone.addEventListener('drop', event => {
    event.preventDefault();
    dropzone.classList.remove('drag-over');
    if (event.dataTransfer?.files.length) explainUnavailableImport();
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

  function keepsakeSvg() {
    const palette = document.documentElement.getAttribute('data-theme') === 'dark'
      ? { page: '#862f38', surface: '#70232e', ink: '#fff7f0', accent: '#fff7f0', muted: '#f0d5d0', line: '#ce8c90' }
      : { page: '#faf7f5', surface: '#fff', ink: '#302727', accent: '#b64e4e', muted: '#776c69', line: '#d7b5ad' };
    const selected = [...shareDialog.querySelectorAll('input:checked')].map(input => input.value);
    const highlights = [
      { key: 'views', value: format.format(demo.views), label: 'Recorded views' },
      { key: 'channels', value: String(demo.channelCount), label: 'Different channels' },
      { key: 'repeat', value: String(demo.repeatVideos), label: 'Repeat-watch videos' }
    ].filter(highlight => selected.includes(highlight.key));
    const rows = highlights.map((highlight, index) => `<g transform="translate(38 ${220 + index * 105})"><text font-family="Georgia, 'Times New Roman', serif" font-style="italic" font-size="60" letter-spacing="-2" fill="${palette.accent}">${highlight.value}</text><text y="27" font-size="14" fill="${palette.muted}">${highlight.label}</text></g>`).join('');
    return `<svg xmlns="http://www.w3.org/2000/svg" width="480" height="640" viewBox="0 0 480 640" role="img" aria-labelledby="card-title card-desc"><title id="card-title">___pipe recap 2025 sample card</title><desc id="card-desc">Fictional sample data. ${highlights.map(highlight => `${highlight.value} ${highlight.label}`).join('. ')}.</desc><rect width="480" height="640" fill="${palette.page}"/><rect x="18" y="108" width="444" height="421" rx="16" fill="${palette.surface}" stroke="${palette.line}"/><g fill="${palette.ink}" font-family="Arial, Helvetica, sans-serif"><text x="240" y="66" text-anchor="middle" font-size="32" font-weight="700" letter-spacing="-1.5">___pipe recap</text><path d="M38 95H442" stroke="${palette.line}"/><text x="38" y="141" font-size="13" fill="${palette.muted}">2025 viewing recap</text>${rows}<path d="M38 554H442" stroke="${palette.line}" stroke-dasharray="4 5"/><text x="38" y="586" font-size="11" fill="${palette.muted}">Fictional sample data · UTC</text><text x="38" y="609" font-size="10" fill="${palette.muted}">Independent project</text></g></svg>`;
  }
  function updatePreview() {
    get('#share-preview').innerHTML = keepsakeSvg();
    const hasSelection = shareDialog.querySelectorAll('input:checked').length > 0;
    get('#download-card').disabled = !hasSelection;
    get('#download-status').textContent = hasSelection ? '' : 'Select at least one highlight to save.';
  }
  get('#share-button').addEventListener('click', () => {
    if (!loaded) return;
    updatePreview();
    shareDialog.showModal();
  });
  shareDialog.querySelectorAll('input').forEach(input => input.addEventListener('change', updatePreview));
  get('#download-card').addEventListener('click', () => {
    if (!loaded || !shareDialog.querySelectorAll('input:checked').length) return;
    let url;
    let link;
    try {
      url = URL.createObjectURL(new Blob([keepsakeSvg()], { type: 'image/svg+xml;charset=utf-8' }));
      link = document.createElement('a');
      link.href = url;
      link.download = '___pipe-recap-2025-sample.svg';
      document.body.append(link);
      link.click();
      get('#download-status').textContent = 'Your sample card is ready. Check your browser’s downloads.';
    } catch {
      get('#download-status').textContent = 'The card could not be saved. Try again in a browser that allows downloads.';
    } finally {
      link?.remove();
      if (url) setTimeout(() => URL.revokeObjectURL(url), 10000);
    }
  });
})();
