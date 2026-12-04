/* Draws the two SVG charts, styled after Haley's Plotly charts. It only draws
   what it is given: it knows nothing about the page and does no analysis.
   app.js calls Charts.drawFocus and Charts.drawCompare. */
(function () {
  const TEAL = '#16816f';
  const PAD = { left: 64, right: 18, top: 14, bottom: 30 };

  /* Pick round numbers for the y-axis, for example 180, 200, 220. */
  function niceTicks(min, max, wanted) {
    const rough = (max - min) / (wanted || 4) || 1;
    const power = Math.pow(10, Math.floor(Math.log10(rough)));
    const scaled = rough / power;
    let step = 10 * power;
    if (scaled <= 1) step = power;
    else if (scaled <= 2) step = 2 * power;
    else if (scaled <= 2.5) step = 2.5 * power;
    else if (scaled <= 5) step = 5 * power;
    const ticks = [];
    for (let value = Math.ceil(min / step) * step; value <= max + step / 1000; value += step) ticks.push(value);
    return ticks;
  }

  const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

  /* "Jan 25" for long spans (Haley's %b %y), "Apr 9" for short ones. */
  function axisLabel(dateText, isShortSpan) {
    const month = MONTHS[Number(dateText.slice(5, 7)) - 1];
    return isShortSpan ? month + ' ' + Number(dateText.slice(8, 10)) : month + ' ' + dateText.slice(2, 4);
  }

  /* The usable width inside the chart box, leaving out its side padding. */
  function innerWidth(container) {
    const style = window.getComputedStyle(container);
    const padding = parseFloat(style.paddingLeft) + parseFloat(style.paddingRight);
    return Math.max(260, container.clientWidth - padding);
  }

  function scalesFor(width, height, count, min, max) {
    const plotWidth = width - PAD.left - PAD.right;
    const plotHeight = height - PAD.top - PAD.bottom;
    return {
      x: function (index) { return PAD.left + (count === 1 ? plotWidth / 2 : (index / (count - 1)) * plotWidth); },
      y: function (value) { return height - PAD.bottom - ((value - min) / (max - min)) * plotHeight; },
    };
  }

  function axes(width, height, ticks, scales, dates, formatTick, title) {
    let svg = '';
    ticks.forEach(function (tick) {
      const y = scales.y(tick);
      svg += '<line class="grid" x1="' + PAD.left + '" x2="' + (width - PAD.right) + '" y1="' + y + '" y2="' + y + '"/>';
      svg += '<text x="' + (PAD.left - 8) + '" y="' + (y + 3) + '" text-anchor="end">' + formatTick(tick) + '</text>';
    });
    // Five date labels (Haley's nticks=5), fewer on narrow screens
    const labelCount = Math.min(width < 560 ? 3 : 5, dates.length);
    const isShortSpan = dates.length <= 90;
    for (let i = 0; i < labelCount; i++) {
      const index = labelCount === 1 ? 0 : Math.round((i / (labelCount - 1)) * (dates.length - 1));
      svg += '<text x="' + scales.x(index) + '" y="' + (height - 8) + '" text-anchor="middle">' + axisLabel(dates[index], isShortSpan) + '</text>';
    }
    const middle = PAD.top + (height - PAD.top - PAD.bottom) / 2;
    svg += '<text class="axis-title" x="14" y="' + middle + '" text-anchor="middle" transform="rotate(-90 14 ' + middle + ')">' + title + '</text>';
    return svg;
  }

  function linePath(values, scales) {
    return values.map(function (value, index) {
      return (index === 0 ? 'M' : 'L') + scales.x(index).toFixed(1) + ',' + scales.y(value).toFixed(1);
    }).join(' ');
  }

  /* Tooltip rows are built with textContent, so data text can never become HTML. */
  function showTooltip(event, title, rows) {
    const tooltip = document.getElementById('chartTooltip');
    tooltip.textContent = '';
    const heading = document.createElement('div');
    heading.className = 'tip-title';
    heading.textContent = title;
    tooltip.appendChild(heading);
    rows.forEach(function (row) {
      const line = document.createElement('div');
      line.className = 'tip-row';
      if (row.color) {
        const key = document.createElement('i');
        key.style.background = row.color;
        line.appendChild(key);
      }
      const value = document.createElement('b');
      value.textContent = row.value;
      line.appendChild(value);
      const label = document.createElement('span');
      label.textContent = row.label;
      line.appendChild(label);
      tooltip.appendChild(line);
    });
    tooltip.hidden = false;
    const box = tooltip.getBoundingClientRect();
    let left = event.clientX + 14;
    if (left + box.width > window.innerWidth - 8) left = event.clientX - box.width - 14;
    let top = event.clientY + 14;
    if (top + box.height > window.innerHeight - 8) top = window.innerHeight - box.height - 8;
    tooltip.style.left = Math.max(8, left) + 'px';
    tooltip.style.top = Math.max(8, top) + 'px';
  }

  function hideTooltip() {
    document.getElementById('chartTooltip').hidden = true;
  }

  /* Index of the data point nearest the pointer; also moves the crosshair. */
  function nearestIndex(event, container, scales, count) {
    const box = container.querySelector('svg').getBoundingClientRect();
    const pointerX = event.clientX - box.left;
    let best = 0;
    for (let i = 1; i < count; i++) {
      if (Math.abs(scales.x(i) - pointerX) < Math.abs(scales.x(best) - pointerX)) best = i;
    }
    const crosshair = container.querySelector('.crosshair');
    crosshair.setAttribute('x1', scales.x(best));
    crosshair.setAttribute('x2', scales.x(best));
    crosshair.style.display = 'block';
    return best;
  }

  /* Haley's focus chart for one stock.
     mode 'band':    close line with markers and a shaded high-low band
     mode 'candles': one candle per day (open, high, low, close)
     mode 'range':   daily range % line with markers */
  function drawFocus(container, options) {
    const rows = options.rows;
    const height = options.height || 320;
    if (rows.length === 0) {
      container.innerHTML = '<div class="empty">No price records in this period.</div>';
      return;
    }
    const mode = options.mode;
    const isRange = mode === 'range';
    const valueOf = function (row) { return isRange ? row.daily_range_pct * 100 : row.close; };
    const values = rows.map(valueOf);
    // The y-axis must fit the band or candles, not only the closes
    const lows = isRange ? values : rows.map(function (row) { return row.low; });
    const highs = isRange ? values : rows.map(function (row) { return row.high; });
    let min = Math.min.apply(null, lows);
    let max = Math.max.apply(null, highs);
    const gap = (max - min) * 0.08 || 1;
    min = isRange ? Math.max(0, min - gap) : min - gap;
    max += gap;

    const width = innerWidth(container);
    const dates = rows.map(function (row) { return row.date; });
    const scales = scalesFor(width, height, rows.length, min, max);
    const title = isRange ? 'Daily range (%)' : 'Unadjusted price (USD)';

    let svg = '<svg width="' + width + '" height="' + height + '" role="img" aria-label="' + options.label + '">';
    svg += axes(width, height, niceTicks(min, max, 4), scales, dates, function (tick) { return tick.toFixed(0); }, title);

    if (mode === 'band') {
      const top = rows.map(function (row, i) { return scales.x(i).toFixed(1) + ',' + scales.y(row.high).toFixed(1); });
      const bottom = rows.map(function (row, i) { return scales.x(i).toFixed(1) + ',' + scales.y(row.low).toFixed(1); }).reverse();
      svg += '<path class="range-band" d="M' + top.join(' L') + ' L' + bottom.join(' L') + ' Z"/>';
    }
    if (mode === 'candles') {
      // Candle body width: most of the gap between days, at least 1 pixel
      const step = rows.length > 1 ? (scales.x(1) - scales.x(0)) : 20;
      const bodyWidth = Math.max(1, step * 0.6);
      rows.forEach(function (row, i) {
        const x = scales.x(i);
        const rising = row.close >= row.open;
        const color = rising ? TEAL : '#bd6671';
        const top = scales.y(Math.max(row.open, row.close));
        const bottom = scales.y(Math.min(row.open, row.close));
        svg += '<line x1="' + x + '" x2="' + x + '" y1="' + scales.y(row.high) + '" y2="' + scales.y(row.low) + '" stroke="' + color + '"/>';
        svg += '<rect x="' + (x - bodyWidth / 2) + '" y="' + top + '" width="' + bodyWidth + '" height="' + Math.max(1, bottom - top) + '" fill="' + color + '"/>';
      });
    } else {
      svg += '<path d="' + linePath(values, scales) + '" stroke="' + TEAL + '" fill="none" stroke-width="2" stroke-linejoin="round"/>';
      // Haley's "lines+markers": a small marker on every trading day
      values.forEach(function (value, i) {
        svg += '<circle class="day-dot" cx="' + scales.x(i) + '" cy="' + scales.y(value) + '" r="2"/>';
      });
    }

    const selectedIndex = dates.indexOf(options.selected);
    if (selectedIndex >= 0) {
      svg += '<line class="selected-line" x1="' + scales.x(selectedIndex) + '" x2="' + scales.x(selectedIndex) + '" y1="' + PAD.top + '" y2="' + (height - PAD.bottom) + '"/>';
    }
    rows.forEach(function (row, i) {
      if (row.is_flagged) {
        svg += '<circle class="flag-dot" data-day="' + row.date + '" cx="' + scales.x(i) + '" cy="' + scales.y(values[i]) + '" r="5.5" tabindex="0" role="button" aria-label="Flagged day ' + row.date + '"/>';
      }
    });
    if (selectedIndex >= 0) {
      svg += '<circle class="selected-dot" cx="' + scales.x(selectedIndex) + '" cy="' + scales.y(values[selectedIndex]) + '" r="6.5"/>';
    }
    svg += '<line class="crosshair" y1="' + PAD.top + '" y2="' + (height - PAD.bottom) + '" style="display:none"/>';
    svg += '</svg>';
    container.innerHTML = svg;

    const plot = container.querySelector('svg');
    plot.addEventListener('pointermove', function (event) {
      const row = rows[nearestIndex(event, container, scales, rows.length)];
      showTooltip(event, options.formatDate(row.date), options.tooltipRows(row));
    });
    plot.addEventListener('pointerleave', function () {
      container.querySelector('.crosshair').style.display = 'none';
      hideTooltip();
    });
    plot.addEventListener('click', function (event) {
      options.onSelect(rows[nearestIndex(event, container, scales, rows.length)].date);
    });
    plot.addEventListener('keydown', function (event) {
      const day = event.target.getAttribute('data-day');
      if (day && (event.key === 'Enter' || event.key === ' ')) {
        event.preventDefault();
        options.onSelect(day);
      }
    });
  }

  /* Haley's comparison chart: the chosen companies, each indexed to 100. */
  function drawCompare(container, options) {
    const symbols = options.symbols;
    if (symbols.length === 0) {
      container.innerHTML = '<div class="st-info">Choose at least one company to compare.</div>';
      return;
    }
    const height = 376;
    let min = Infinity;
    let max = -Infinity;
    symbols.forEach(function (symbol) {
      options.series[symbol].indexed.forEach(function (value) {
        if (value < min) min = value;
        if (value > max) max = value;
      });
    });
    const gap = (max - min) * 0.06 || 1;
    min = Math.min(min - gap, 99);
    max = Math.max(max + gap, 101);
    const width = innerWidth(container);
    const dates = options.dates;
    const scales = scalesFor(width, height, dates.length, min, max);

    // Legend across the top, as in Plotly's horizontal legend
    let legend = '<div class="compare-legend">';
    symbols.forEach(function (symbol) {
      legend += '<span><i style="background:' + options.colors[symbol] + '"></i>' + symbol + '</span>';
    });
    legend += '</div>';

    let svg = '<svg width="' + width + '" height="' + height + '" role="img" aria-label="Indexed price performance of ' + symbols.join(', ') + '">';
    svg += axes(width, height, niceTicks(min, max, 5), scales, dates, function (tick) { return tick.toFixed(0); }, 'First available close = 100');
    svg += '<line class="base-line" x1="' + PAD.left + '" x2="' + (width - PAD.right) + '" y1="' + scales.y(100) + '" y2="' + scales.y(100) + '"/>';
    symbols.forEach(function (symbol) {
      svg += '<path d="' + linePath(options.series[symbol].indexed, scales) + '" stroke="' + options.colors[symbol] + '" fill="none" stroke-width="2.5" stroke-linejoin="round"/>';
    });
    svg += '<line class="crosshair" y1="' + PAD.top + '" y2="' + (height - PAD.bottom) + '" style="display:none"/>';
    svg += '</svg>';
    container.innerHTML = legend + svg;

    // "x unified" hover: every chosen company's value on that date
    const plot = container.querySelector('svg');
    plot.addEventListener('pointermove', function (event) {
      const index = nearestIndex(event, container, scales, dates.length);
      const tipRows = symbols.map(function (symbol) {
        return { value: options.series[symbol].indexed[index].toFixed(2), label: symbol, color: options.colors[symbol] };
      });
      showTooltip(event, options.formatDate(dates[index]), tipRows);
    });
    plot.addEventListener('pointerleave', function () {
      container.querySelector('.crosshair').style.display = 'none';
      hideTooltip();
    });
  }

  window.Charts = { drawFocus: drawFocus, drawCompare: drawCompare, hideTooltip: hideTooltip };
})();
