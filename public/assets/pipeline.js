(function () {
  var canvas = document.getElementById('pipeline-canvas');
  var ctx = canvas.getContext('2d');
  var dpr = Math.min(window.devicePixelRatio || 1, 2);
  var cssW, cssH;

  function getVar(name) {
    return getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  }

  function resize() {
    cssW = canvas.clientWidth;
    cssH = canvas.clientHeight;
    canvas.width = cssW * dpr;
    canvas.height = cssH * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  window.addEventListener('resize', resize);
  resize();

  var stages = ['TRIGGER', 'WORKFLOW', 'AGENT', 'TOOL', 'HUMAN GATE', 'OUTPUT'];
  var reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // total cycle in ms: travel between 5 gaps + a hold at the gate + a hold at the end
  var travelSeg = 900;
  var gateHold = 700;
  var endHold = 900;
  var nSeg = stages.length - 1;
  var cycle = nSeg * travelSeg + gateHold + endHold;

  function nodeX(i) {
    var margin = 60;
    var w = cssW - margin * 2;
    return margin + (w * i) / (stages.length - 1);
  }
  var nodeY;

  function draw(t) {
    nodeY = cssH * 0.42;
    ctx.clearRect(0, 0, cssW, cssH);

    var line = getVar('--line');
    var muted = getVar('--muted');
    var accent = getVar('--accent');
    var approve = getVar('--approve');
    var paperRaised = getVar('--paper-raised');
    var ink = getVar('--ink');

    // base line
    ctx.strokeStyle = line;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(nodeX(0), nodeY);
    ctx.lineTo(nodeX(stages.length - 1), nodeY);
    ctx.stroke();

    // figure out pulse position within cycle
    var tm = reduced ? 0 : (t % cycle);
    var holding = null;
    var pulseX = nodeX(0), pulseColor = accent, litUpTo = 0;
    if (tm < nSeg * travelSeg) {
      var idx = Math.floor(tm / travelSeg);
      var frac = (tm % travelSeg) / travelSeg;
      // ease
      frac = frac < 0.5 ? 2*frac*frac : 1 - Math.pow(-2*frac+2, 2)/2;
      pulseX = nodeX(idx) + (nodeX(idx+1) - nodeX(idx)) * frac;
      litUpTo = idx;
      // segment index 3 = travelling INTO node 4 (HUMAN GATE)
      pulseColor = (idx === 3) ? approve : accent;
    } else if (tm < nSeg * travelSeg + gateHold) {
      pulseX = nodeX(4); litUpTo = 4; pulseColor = approve; holding = 'gate';
    } else {
      pulseX = nodeX(5); litUpTo = 5; pulseColor = accent; holding = 'end';
    }

    // lit segment underneath (progress so far), teal up to gate, amber glow at gate
    ctx.strokeStyle = accent;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(nodeX(0), nodeY);
    ctx.lineTo(Math.min(pulseX, nodeX(4)), nodeY);
    ctx.stroke();
    if (pulseX > nodeX(4)) {
      ctx.strokeStyle = approve;
      ctx.beginPath();
      ctx.moveTo(nodeX(4), nodeY);
      ctx.lineTo(pulseX, nodeY);
      ctx.stroke();
    }

    // nodes
    for (var n = 0; n < stages.length; n++) {
      var x = nodeX(n);
      var isGate = (n === 4);
      var lit = n <= litUpTo;
      var r = isGate ? 8 : 6;
      ctx.beginPath();
      ctx.arc(x, nodeY, r, 0, Math.PI * 2);
      ctx.fillStyle = paperRaised;
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = lit ? (isGate ? approve : accent) : line;
      ctx.stroke();
      if (lit) {
        ctx.beginPath();
        ctx.arc(x, nodeY, r - 3, 0, Math.PI * 2);
        ctx.fillStyle = isGate ? approve : accent;
        ctx.fill();
      }

      // gate glow while holding
      if (isGate && holding === 'gate') {
        var pulseScale = 1 + 0.5 * Math.sin((tm - nSeg*travelSeg) / gateHold * Math.PI);
        ctx.beginPath();
        ctx.arc(x, nodeY, r + 6 * pulseScale, 0, Math.PI * 2);
        ctx.strokeStyle = approve;
        ctx.globalAlpha = 0.35;
        ctx.lineWidth = 1.5;
        ctx.stroke();
        ctx.globalAlpha = 1;
      }

      // travelling pulse glow
      if (!reduced && Math.abs(x - pulseX) < 0.5 && !holding) {
        ctx.beginPath();
        ctx.arc(x, nodeY, r + 5, 0, Math.PI * 2);
        ctx.strokeStyle = pulseColor;
        ctx.globalAlpha = 0.5;
        ctx.stroke();
        ctx.globalAlpha = 1;
      }

      // label
      ctx.font = '600 10px "JB Mono", monospace';
      ctx.fillStyle = lit ? ink : muted;
      ctx.textAlign = 'center';
      ctx.fillText(stages[n], x, nodeY + 30);
    }

    // travelling pulse dot itself
    if (!holding && !reduced) {
      ctx.beginPath();
      ctx.arc(pulseX, nodeY, 5, 0, Math.PI * 2);
      ctx.fillStyle = pulseColor;
      ctx.fill();
    }
  }

  if (reduced) {
    draw(nSeg * travelSeg + gateHold);
  } else {
    function loop(ts) {
      draw(ts);
      requestAnimationFrame(loop);
    }
    requestAnimationFrame(loop);
  }
})();