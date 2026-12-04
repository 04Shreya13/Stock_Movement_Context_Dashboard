/* The analyst brief for one stock on one day, and its source records.

   Layout follows Haley's `build_analyst_brief` and `analyst_markdown` (from her
   Streamlit app), rewritten in JavaScript. Every number is passed in by app.js,
   which takes it from web/data.js (written by the tested Python backend), so the
   brief always says exactly what the page shows. This file only arranges text. */
(function (root) {

  const TABLE_URL = 'https://github.com/04Shreya13/Stock_Movement_Context_Dashboard/blob/main/data/cleaned/';

  /* Haley's research-lead themes: a topic, the words that signal it, and the
     question an analyst should ask. They suggest what to check; they claim nothing. */
  const THEMES = [
    { topic: 'Trade & tariffs', rx: /tariff|trade policy|import|export restriction/i,
      question: "Was there a new trade-policy announcement before the price move, and how does it relate to the company's disclosed exposure?" },
    { topic: 'Earnings & guidance', rx: /earnings (?:release|report|results|beat|miss)|quarterly results|financial results|revenue (?:grew|increased|decreased|guidance)|(?:raised|lowered|updated|revised) (?:its )?guidance/i,
      question: 'Was this a newly released earnings or guidance update, rather than a recap of older results? Verify the original release and its time.' },
    { topic: 'AI & product developments', rx: /artificial intelligence|\bAI\b|chip|Blackwell|product launch/i,
      question: 'Did the product or AI-related development come before the move, and did it add information beyond earlier disclosures?' },
    { topic: 'Regulation & litigation', rx: /regulat|antitrust|litigation|lawsuit/i,
      question: 'Was a new regulatory or legal action announced, or was the reporting describing a previously disclosed risk?' },
    { topic: 'Supply chain & demand', rx: /supply chain|manufactur|demand|consumer spending/i,
      question: 'Did fresh supply or demand information change the outlook compared with what management had already disclosed?' },
  ];

  /* The best short sentence in `text` that mentions the theme (Haley's analyst_evidence). */
  function evidenceSentence(text, rx) {
    let best = null;
    let bestScore = -Infinity;
    String(text || '').split(/\n\s*\n/).forEach(function (paragraph) {
      const flat = paragraph.replace(/\s+/g, ' ').trim().replace(/U\.S\./g, 'U<DOT>S<DOT>').replace(/U\.K\./g, 'U<DOT>K<DOT>');
      flat.split(/(?<=[.!?])\s+(?=[A-Z])/).forEach(function (raw) {
        const sentence = raw.replace(/<DOT>/g, '.').replace(/^[-•\s]+/, '');
        const words = sentence.split(/\s+/).length;
        if (words < 8 || words > 65 || !/[.!?]$/.test(sentence) || !rx.test(sentence)) return;
        if (/forward.looking|following table|incorporated by reference/i.test(sentence)) return;
        let score = (sentence.match(new RegExp(rx.source, 'gi')) || []).length;
        if (/\d|\$|€|billion|million/.test(sentence)) score += 2;
        if (/announc|raised|lowered|increased|decreased|pause|launched|changed/i.test(sentence)) score += 2;
        if (/the collection of|across the articles|key themes|the narrative/i.test(sentence)) score -= 4;
        if (score > bestScore) { best = sentence; bestScore = score; }
      });
    });
    return best;
  }

  /* Source records: one line per record the brief uses (Haley's P1, H1, P0, C1, N#, F1, F2). */
  function sourceRecords(input) {
    const day = input.day;
    const records = [
      { ref: 'P1', kind: 'Selected price', date: day.date, row: day.price_id, field: 'open, high, low, close', table: 'prices' },
      { ref: 'H1', kind: 'Price history used for the flag cutoff', date: input.history.first + ' to ' + input.history.last,
        row: 'all ' + input.history.count + ' rows for ' + input.symbol, field: 'high, low, close; daily ranges', table: 'prices' },
    ];
    if (input.previousDay) {
      records.push({ ref: 'P0', kind: 'Previous close', date: input.previousDay.date, row: input.previousDay.price_id, field: 'adjusted close', table: 'prices' });
    }
    records.push({ ref: 'C1', kind: 'Same-day prices, all eight stocks', date: day.date,
      row: input.peers.map(function (peer) { return peer.price_id; }).join(', '), field: 'daily ranges and flags', table: 'prices' });
    input.news.forEach(function (item, index) {
      records.push({ ref: 'N' + (index + 1), kind: 'AI-written news summary', date: item.date, row: item.id, field: 'highlights', table: 'news' });
    });
    if (input.filing) {
      records.push({ ref: 'F1', kind: input.filing.document_type + ' filing', date: input.filing.date, row: input.filing.id, field: 'mda_content, risk_content', table: 'filings' });
    }
    if (input.annual) {
      records.push({ ref: 'F2', kind: 'Latest annual risk context (10-K)', date: input.annual.date, row: input.annual.id, field: 'risk_content', table: 'filings' });
    }
    records.forEach(function (record) { record.url = TABLE_URL + record.table + '.parquet'; });
    return records;
  }

  function quote(sentence) {
    if (!sentence) return '> No concise excerpt available.';
    return '> ' + sentence.text + (sentence.sourceWording ? ' *(Source\'s wording, not a conclusion of this dashboard.)*' : '');
  }

  /* The brief as Markdown text, ready to download. */
  function markdown(input) {
    const f = input.format;
    const day = input.day;
    const flaggedPeers = input.peers.filter(function (peer) { return peer.is_flagged; }).map(function (peer) { return peer.symbol; });
    const lines = [];

    lines.push('# Analyst brief — ' + input.company + ' (' + input.symbol + ') · ' + day.date);
    lines.push('Calculated facts and selected excerpts from the historical dataset. Research leads are unverified; no causal conclusions are established. Prepared for human follow-up, not trading decisions.');

    lines.push('## What moved');
    lines.push('- Close: ' + f.money(day.close) + '; high: ' + f.money(day.high) + '; low: ' + f.money(day.low) + '. [P1]');
    const change = day.close_change === null
      ? 'No previous close is available in the data.'
      : 'Change vs previous close: ' + f.signedPercent(day.close_change) + ' (adjusted close). [P1] [P0]';
    lines.push('- Daily range: ' + f.percent(day.daily_range_pct) + ' (' + f.money(day.range_dollars) + ' between high and low). ' + change);
    lines.push('- Flag cutoff for ' + input.symbol + ': ' + f.percent(input.cutoff) + ' (95th percentile of its daily range, ' +
      input.history.first + ' to ' + input.history.last + '). This day ' + (day.is_flagged ? 'is' : 'is not') +
      ' flagged. The cutoff uses the full history, including later days, so this is a look back, not a real-time signal. [H1]');
    lines.push('- Stocks flagged that day: ' + day.co_flag_count + ' of 8' + (flaggedPeers.length ? ' (' + flaggedPeers.join(', ') + ')' : '') + '. [C1]');

    lines.push('## What was reported — source excerpts');
    if (input.news.length === 0) {
      lines.push('No news summaries are available for the selected day and the 7 calendar days before it.');
    } else {
      if (input.news[0].date !== day.date) lines.push('No summary is dated on the selected day; these are earlier summaries in the window.');
      input.news.forEach(function (item, index) {
        lines.push('- News summary dated ' + item.date + ' [N' + (index + 1) + ']' + (item.highlights_low_info ? ' (limited information)' : '') + ':');
        lines.push(quote(input.pick(item.highlights)));
      });
    }
    if (day.news_window_partial) lines.push('News data starts on 2024-12-01, so this window is only partly covered.');

    lines.push('## What management disclosed — background excerpts');
    if (input.filing) {
      lines.push(input.filing.document_type + ' dated ' + input.filing.date + ' (' + input.filingAge + '). [F1]');
      lines.push('Performance & financial position:');
      lines.push(quote(input.pick(input.filing.mda_content)));
      lines.push('Risks management reported:');
      lines.push(quote(input.pick(input.filing.risk_content)));
      if (input.annual) {
        lines.push('The quarterly risk section refers to the annual report. Latest annual risk context, 10-K filed ' + input.annual.date + '. [F2]');
        lines.push(quote(input.pick(input.annual.risk_content)));
      }
    } else {
      lines.push('No 10-K or 10-Q filing dated on or before this day is available.');
    }

    lines.push('## Research leads — unverified');
    const leads = [];
    THEMES.forEach(function (theme) {
      if (leads.length === 2) return;
      for (let index = 0; index < input.news.length; index++) {
        const item = input.news[index];
        if (item.highlights_low_info) continue;
        const evidence = evidenceSentence(item.highlights, theme.rx);
        if (!evidence) continue;
        let filingEvidence = null;
        let filingRef = '';
        [[input.filing, 'F1'], [input.annual, 'F2']].forEach(function (pair) {
          if (filingEvidence || !pair[0]) return;
          const text = (pair[0].mda_content || '') + '\n\n' + (pair[0].risk_content || '');
          filingEvidence = evidenceSentence(text, theme.rx);
          if (filingEvidence) filingRef = pair[1];
        });
        leads.push({ theme: theme, ref: 'N' + (index + 1), evidence: evidence, filingEvidence: filingEvidence, filingRef: filingRef });
        break;
      }
    });
    if (leads.length === 0) {
      lines.push('Not enough concise news evidence to suggest a topic. Review the full records.');
    }
    leads.forEach(function (lead) {
      lines.push('### ' + lead.theme.topic);
      lines.push(lead.theme.question + ' [' + lead.ref + ']' + (lead.filingRef ? ' [' + lead.filingRef + ']' : ''));
      lines.push('News evidence:');
      lines.push(quote({ text: lead.evidence, sourceWording: input.isSourceWording(lead.evidence) }));
      if (lead.filingEvidence) {
        lines.push('Related filing evidence:');
        lines.push(quote({ text: lead.filingEvidence, sourceWording: input.isSourceWording(lead.filingEvidence) }));
      }
    });

    lines.push('## What to verify next');
    lines.push('- Verify the original reporting, event date and publication time; the dataset summary date is not a publication time.');
    if (day.co_flag_count >= 4) {
      lines.push('- ' + day.co_flag_count + ' of 8 stocks were flagged that day. Check index, sector and macro news before linking the move to this company.');
    } else {
      lines.push('- Check index, sector and macro moves too; few stocks flagged does not establish a company-specific cause.');
    }
    if (input.filing && day.filed_same_day) {
      lines.push("- Check the same-day filing's release time; it may have been published after trading.");
    } else if (input.filing) {
      lines.push('- Treat the filing (' + input.filingAge + ') as background exposure, and check for a new announcement nearer the move.');
    } else {
      lines.push('- No filing is available here. Obtain contemporaneous disclosures before drawing a connection.');
    }

    lines.push('## Sources & limits');
    lines.push('Links point to the dataset tables, not to original news articles or complete SEC documents. Each reference gives the date, row ID and fields. The brief shows at most two of the available daily news summaries. AI-written summaries may contain errors; news dates are aggregation dates; filing times are unknown; there is no market index. No external verification was performed.');
    sourceRecords(input).forEach(function (record) {
      lines.push('- **' + record.ref + '** · ' + record.kind + ' · ' + record.date + ' · row ' + record.row + ' · ' + record.field + ' · [dataset table](' + record.url + ')');
    });
    lines.push('Data: TheFinAI / Herculean (CC BY 4.0), via the team\'s cleaned tables. Historical research only; not a prediction or investment recommendation.');
    return lines.join('\n\n') + '\n';
  }

  root.Brief = { sourceRecords: sourceRecords, markdown: markdown };
})(typeof window === 'undefined' ? globalThis : window);
