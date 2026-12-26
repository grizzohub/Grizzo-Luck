"use strict";
/* Grizzo Luck v1.1.0 — roleta, dados, moeda, número e lista.
   Sem service worker (padrão Grizzo's Hub): atualização é só subir os arquivos. */

/* ---------- Lógica pura (testável isolada) ---------- */
function pickIndex(length, rand) {
  if (!Number.isInteger(length) || length <= 0) throw new Error("length");
  var r = (rand || Math.random)();
  return Math.min(length - 1, Math.floor(r * length));
}
var DICE_TYPES = [4, 6, 8, 10, 12, 20, 100];
function rollDie(sides, rand) {
  if (DICE_TYPES.indexOf(sides) < 0) sides = 6;
  return pickIndex(sides, rand) + 1;
}
function flipCoin(rand) { return pickIndex(2, rand) === 0 ? "heads" : "tails"; }
function randomInt(min, max, rand) {
  min = Math.ceil(min); max = Math.floor(max);
  if (max < min) { var t = min; min = max; max = t; }
  return min + pickIndex(max - min + 1, rand);
}
/* Índice do segmento sob o ponteiro (topo = -90°) para uma rotação dada. */
function wheelWinnerAt(rotation, count) {
  var seg = (Math.PI * 2) / count;
  var angle = (-Math.PI / 2 - rotation) % (Math.PI * 2);
  if (angle < 0) angle += Math.PI * 2;
  return Math.floor(angle / seg) % count;
}
/* Rotação final para a roleta parar com `winner` sob o ponteiro,
   girando `spins` voltas a partir de `current`, com folga dentro do segmento. */
function wheelTargetRotation(current, winner, count, spins, jitterRand) {
  var seg = (Math.PI * 2) / count;
  var jitter = ((jitterRand || Math.random)() - 0.5) * seg * 0.6;
  var base = -Math.PI / 2 - (winner + 0.5) * seg + jitter;
  var delta = (base - current) % (Math.PI * 2);
  if (delta < 0) delta += Math.PI * 2;
  return current + spins * Math.PI * 2 + delta;
}
if (typeof module !== "undefined" && module.exports) {
  module.exports = { DICE_TYPES, pickIndex, rollDie, flipCoin, randomInt, wheelWinnerAt, wheelTargetRotation };
}

/* ---------- App ---------- */
if (typeof document !== "undefined") (function () {
  var I18N = {
    pt: {
      tagline: "Roleta, dados, moeda, número e lista — sorteie qualquer coisa em segundos.",
      tabWheel: "Roleta", tabDice: "Dados", tabCoin: "Moeda", tabNumber: "Número", tabList: "Lista",
      backMenu: "← Menu",
      descWheel: "Gire com as suas opções", descDice: "De D4 a D100, até 6 dados",
      descCoin: "Cara ou coroa", descNumber: "Um número no intervalo",
      descList: "Sorteie um nome da lista",
      spin: "GIRAR", spinning: "…", options: "Opções",
      optionsHint: "Edite à vontade: toque no × para remover e adicione as suas. Ficam salvas neste aparelho.",
      add: "Adicionar", addPlaceholder: "Nova opção…",
      shuffle: "Embaralhar", resetExamples: "Voltar aos exemplos",
      removeWinner: "Remover vencedora e girar de novo",
      winner: "Resultado", needTwo: "Adicione pelo menos 2 opções para girar.",
      howManyDice: "Quantos dados?", diceType: "Tipo de dado", roll: "Rolar dados", total: "Soma",
      heads: "CARA", tails: "COROA", flip: "Jogar moeda", coinResult: "Deu",
      min: "Mínimo", max: "Máximo", drawNumber: "Sortear número", numberResult: "Número sorteado",
      listTitle: "Nomes ou itens", listHint: "Um por linha. Fica salvo neste aparelho.",
      listPlaceholder: "Ana\nBruno\nCarla\nDiego",
      drawName: "Sortear um", removeDrawn: "Remover sorteado da lista",
      history: "Histórico da sessão", historyEmpty: "Nada sorteado ainda nesta sessão.",
      needList: "Escreva pelo menos um nome na lista.",
      otherGames: "Outros jogos e apps — Grizzo's Hub",
      soundOn: "Som: ligado", soundOff: "Som: desligado",
      remove: "Remover", examples: ["Pizza", "Hambúrguer", "Sushi", "Salada"]
    },
    en: {
      tagline: "Wheel, dice, coin, number and list — draw anything in seconds.",
      tabWheel: "Wheel", tabDice: "Dice", tabCoin: "Coin", tabNumber: "Number", tabList: "List",
      backMenu: "← Menu",
      descWheel: "Spin with your own options", descDice: "D4 to D100, up to 6 dice",
      descCoin: "Heads or tails", descNumber: "A number in your range",
      descList: "Draw a name from the list",
      spin: "SPIN", spinning: "…", options: "Options",
      optionsHint: "Edit freely: tap × to remove and add your own. They stay saved on this device.",
      add: "Add", addPlaceholder: "New option…",
      shuffle: "Shuffle", resetExamples: "Back to examples",
      removeWinner: "Remove winner and spin again",
      winner: "Result", needTwo: "Add at least 2 options to spin.",
      howManyDice: "How many dice?", diceType: "Dice type", roll: "Roll dice", total: "Total",
      heads: "HEADS", tails: "TAILS", flip: "Flip coin", coinResult: "It's",
      min: "Minimum", max: "Maximum", drawNumber: "Draw number", numberResult: "Drawn number",
      listTitle: "Names or items", listHint: "One per line. Saved on this device.",
      listPlaceholder: "Ana\nBruno\nCarla\nDiego",
      drawName: "Draw one", removeDrawn: "Remove drawn from list",
      history: "Session history", historyEmpty: "Nothing drawn yet this session.",
      needList: "Write at least one name in the list.",
      otherGames: "More games and apps — Grizzo's Hub",
      soundOn: "Sound: on", soundOff: "Sound: off",
      remove: "Remove", examples: ["Pizza", "Burger", "Sushi", "Salad"]
    }
  };
  var PALETTE = ["#7c3aed", "#2563eb", "#db2777", "#0891b2", "#9333ea", "#1d4ed8",
                 "#c026d3", "#0284c7", "#6d28d9", "#0369a1", "#a21caf", "#4338ca"];
  var store = {
    get: function (k, fallback) {
      try { var v = localStorage.getItem("grizzo-sorteio-" + k); return v === null ? fallback : JSON.parse(v); }
      catch (e) { return fallback; }
    },
    set: function (k, v) {
      try { localStorage.setItem("grizzo-sorteio-" + k, JSON.stringify(v)); } catch (e) {}
    }
  };
  var lang = store.get("lang", "pt") === "en" ? "en" : "pt";
  var sound = store.get("sound", true) !== false;
  function t(k) { return I18N[lang][k]; }
  function $(id) { return document.getElementById(id); }

  /* Som gerado (WebAudio, sem arquivo) */
  var audioCtx = null;
  function beep(freq, dur, type, gain) {
    if (!sound) return;
    try {
      audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
      if (audioCtx.state === "suspended") audioCtx.resume();
      var o = audioCtx.createOscillator(), g = audioCtx.createGain();
      o.type = type || "sine"; o.frequency.value = freq;
      g.gain.setValueAtTime(gain || 0.06, audioCtx.currentTime);
      g.gain.exponentialRampToValueAtTime(0.0001, audioCtx.currentTime + dur);
      o.connect(g); g.connect(audioCtx.destination);
      o.start(); o.stop(audioCtx.currentTime + dur);
    } catch (e) {}
  }
  function fanfare() { [523, 659, 784].forEach(function (f, i) {
    setTimeout(function () { beep(f, 0.22, "triangle", 0.08); }, i * 110); }); }
  function vibrate(ms) { if (navigator.vibrate) navigator.vibrate(ms); }

  function showResult(el, label, value) {
    el.innerHTML = "";
    var l = document.createElement("span"); l.className = "label"; l.textContent = label;
    var v = document.createElement("span"); v.className = "value"; v.textContent = value;
    el.appendChild(l); el.appendChild(v);
    el.classList.remove("pop"); void el.offsetWidth; el.classList.add("pop");
  }

  /* ---------- Tela inicial e navegação ---------- */
  function openTool(name) {
    $("panel-inicio").hidden = name !== "inicio";
    ["roleta", "dado", "moeda", "numero", "lista"].forEach(function (n) {
      $("panel-" + n).hidden = n !== name;
    });
    window.scrollTo(0, 0);
    if (name === "roleta") drawWheel();
  }
  document.querySelectorAll(".menu-card").forEach(function (b) {
    b.addEventListener("click", function () { openTool(b.dataset.tool); });
  });
  document.querySelectorAll("[data-back]").forEach(function (b) {
    b.addEventListener("click", function () { openTool("inicio"); });
  });
  $("brand-home").addEventListener("click", function (e) { e.preventDefault(); openTool("inicio"); });

  /* ---------- Roleta ---------- */
  var options = store.get("options", null);
  if (!Array.isArray(options) || !options.length) options = I18N[lang].examples.slice();
  var rotation = 0, spinning = false, lastWinner = -1;
  var canvas = $("wheel"), ctx = canvas.getContext("2d");

  function saveOptions() { store.set("options", options); }
  function drawWheel() {
    var size = canvas.width, c = size / 2, r = c - 6, n = options.length;
    ctx.clearRect(0, 0, size, size);
    if (!n) return;
    var seg = (Math.PI * 2) / n;
    for (var i = 0; i < n; i++) {
      var a0 = rotation + i * seg, a1 = a0 + seg;
      ctx.beginPath(); ctx.moveTo(c, c); ctx.arc(c, c, r, a0, a1); ctx.closePath();
      ctx.fillStyle = PALETTE[i % PALETTE.length]; ctx.fill();
      ctx.strokeStyle = "rgba(0,0,0,.55)"; ctx.lineWidth = 3; ctx.stroke();
      /* rótulo */
      ctx.save();
      ctx.translate(c, c); ctx.rotate(a0 + seg / 2);
      ctx.textAlign = "right"; ctx.fillStyle = "#fff";
      var label = options[i];
      var fontSize = n <= 6 ? 34 : n <= 10 ? 28 : 22;
      ctx.font = "800 " + fontSize + "px system-ui, sans-serif";
      while (ctx.measureText(label).width > r - 120 && label.length > 3) label = label.slice(0, -1);
      if (label !== options[i]) label += "…";
      ctx.shadowColor = "rgba(0,0,0,.6)"; ctx.shadowBlur = 4;
      ctx.fillText(label, r - 22, fontSize / 3);
      ctx.restore();
    }
    ctx.beginPath(); ctx.arc(c, c, r, 0, Math.PI * 2);
    ctx.strokeStyle = "rgba(255,255,255,.35)"; ctx.lineWidth = 4; ctx.stroke();
  }
  function renderOptions() {
    var ul = $("options-list"); ul.innerHTML = "";
    options.forEach(function (name, i) {
      var li = document.createElement("li");
      var dot = document.createElement("span"); dot.className = "dot";
      dot.style.background = PALETTE[i % PALETTE.length];
      var span = document.createElement("span"); span.className = "name"; span.textContent = name;
      var btn = document.createElement("button"); btn.className = "remove"; btn.type = "button";
      btn.textContent = "×"; btn.setAttribute("aria-label", t("remove") + " " + name);
      btn.addEventListener("click", function () {
        if (spinning) return;
        options.splice(i, 1); lastWinner = -1; $("remove-winner-btn").hidden = true;
        saveOptions(); renderOptions(); drawWheel();
      });
      li.appendChild(dot); li.appendChild(span); li.appendChild(btn); ul.appendChild(li);
    });
  }
  function spin() {
    if (spinning) return;
    if (options.length < 2) { showResult($("wheel-result"), "", t("needTwo")); return; }
    spinning = true; lastWinner = -1; $("remove-winner-btn").hidden = true;
    var btn = $("spin-btn"); btn.disabled = true; btn.textContent = t("spinning");
    $("wheel-result").innerHTML = "";
    var winner = pickIndex(options.length);
    var start = rotation;
    var target = wheelTargetRotation(start, winner, options.length, 5);
    var t0 = performance.now(), dur = 4600, lastTickSeg = -1;
    function frame(now) {
      var p = Math.min(1, (now - t0) / dur);
      var ease = 1 - Math.pow(1 - p, 5); /* desaceleração suave */
      rotation = start + (target - start) * ease;
      drawWheel();
      var segNow = wheelWinnerAt(rotation, options.length);
      if (segNow !== lastTickSeg) { lastTickSeg = segNow; if (p < 0.98) beep(880, 0.03, "square", 0.015); }
      if (p < 1) { requestAnimationFrame(frame); return; }
      spinning = false; btn.disabled = false; btn.textContent = t("spin");
      lastWinner = wheelWinnerAt(rotation, options.length);
      showResult($("wheel-result"), t("winner"), options[lastWinner]);
      $("remove-winner-btn").hidden = options.length <= 2;
      fanfare(); vibrate(60);
    }
    requestAnimationFrame(frame);
  }
  $("spin-btn").addEventListener("click", spin);
  $("remove-winner-btn").addEventListener("click", function () {
    if (spinning || lastWinner < 0) return;
    options.splice(lastWinner, 1); lastWinner = -1;
    saveOptions(); renderOptions(); drawWheel(); spin();
  });
  $("add-option-form").addEventListener("submit", function (e) {
    e.preventDefault();
    var v = $("new-option").value.trim();
    if (!v || spinning) return;
    options.push(v); $("new-option").value = "";
    saveOptions(); renderOptions(); drawWheel();
  });
  $("shuffle-btn").addEventListener("click", function () {
    if (spinning) return;
    for (var i = options.length - 1; i > 0; i--) {
      var j = pickIndex(i + 1), tmp = options[i]; options[i] = options[j]; options[j] = tmp;
    }
    saveOptions(); renderOptions(); drawWheel();
  });
  $("reset-options-btn").addEventListener("click", function () {
    if (spinning) return;
    options = t("examples").slice(); lastWinner = -1; $("remove-winner-btn").hidden = true;
    saveOptions(); renderOptions(); drawWheel();
  });

  /* ---------- Dados ---------- */
  var diceCount = Math.min(6, Math.max(1, store.get("dice", 2) || 2));
  var diceSides = store.get("diceType", 6);
  if (DICE_TYPES.indexOf(diceSides) < 0) diceSides = 6;
  var PIPS = { 1: [4], 2: [0, 8], 3: [0, 4, 8], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] };
  function renderDice(values, rolling) {
    var area = $("dice-area"); area.innerHTML = "";
    values.forEach(function (v) {
      var die = document.createElement("div");
      die.className = "die" + (rolling ? " rolling" : "");
      if (diceSides === 6) {
        for (var cell = 0; cell < 9; cell++) {
          var s = document.createElement("span");
          if (PIPS[v].indexOf(cell) >= 0) s.className = "pip";
          die.appendChild(s);
        }
      } else {
        die.classList.add("number-die");
        var val = document.createElement("span"); val.className = "die-value"; val.textContent = v;
        var typ = document.createElement("span"); typ.className = "die-type"; typ.textContent = "D" + diceSides;
        die.appendChild(val); die.appendChild(typ);
      }
      area.appendChild(die);
    });
  }
  function renderDiceCount() {
    var row = $("dice-count-row"); row.innerHTML = "";
    for (var i = 1; i <= 6; i++) (function (n) {
      var b = document.createElement("button");
      b.type = "button"; b.className = "count-btn" + (n === diceCount ? " active" : "");
      b.textContent = n;
      b.addEventListener("click", function () {
        diceCount = n; store.set("dice", n); renderDiceCount();
        renderDice(Array(n).fill(diceSides), false); $("dice-result").innerHTML = "";
      });
      row.appendChild(b);
    })(i);
  }
  function renderDiceTypes() {
    var row = $("dice-type-row"); row.innerHTML = "";
    DICE_TYPES.forEach(function (sides) {
      var b = document.createElement("button");
      b.type = "button"; b.className = "count-btn" + (sides === diceSides ? " active" : "");
      b.textContent = "D" + sides;
      b.addEventListener("click", function () {
        diceSides = sides; store.set("diceType", sides); renderDiceTypes();
        renderDice(Array(diceCount).fill(diceSides), false); $("dice-result").innerHTML = "";
      });
      row.appendChild(b);
    });
  }
  var rolling = false;
  $("roll-btn").addEventListener("click", function () {
    if (rolling) return; rolling = true;
    $("dice-result").innerHTML = "";
    var ticks = 0;
    var iv = setInterval(function () {
      renderDice(Array.from({ length: diceCount }, function () { return rollDie(diceSides); }), true);
      beep(300 + Math.random() * 300, 0.04, "square", 0.02);
      if (++ticks >= 12) {
        clearInterval(iv); rolling = false;
        var values = Array.from({ length: diceCount }, function () { return rollDie(diceSides); });
        renderDice(values, false);
        var sum = values.reduce(function (a, b) { return a + b; }, 0);
        showResult($("dice-result"), t("total"), String(sum));
        fanfare(); vibrate(40);
      }
    }, 70);
  });

  /* ---------- Moeda ---------- */
  var coinTurns = 0, flipping = false;
  $("flip-btn").addEventListener("click", function () {
    if (flipping) return; flipping = true;
    $("coin-result").innerHTML = "";
    var side = flipCoin();
    coinTurns += 5; /* voltas inteiras a cada jogada */
    var deg = coinTurns * 360 + (side === "tails" ? 180 : 0);
    var coin = $("coin");
    coin.style.transition = "transform 1.6s cubic-bezier(.15,.6,.25,1)";
    coin.style.transform = "rotateY(" + deg + "deg)";
    beep(1200, 0.08, "triangle", 0.05);
    setTimeout(function () {
      flipping = false;
      showResult($("coin-result"), t("coinResult"), side === "heads" ? t("heads") : t("tails"));
      fanfare(); vibrate(40);
    }, 1650);
  });

  /* ---------- Número ---------- */
  var counting = false;
  $("draw-number-btn").addEventListener("click", function () {
    if (counting) return;
    var min = parseInt($("num-min").value, 10), max = parseInt($("num-max").value, 10);
    if (isNaN(min)) min = 1;
    if (isNaN(max)) max = 100;
    if (max < min) { var tmp = min; min = max; max = tmp; $("num-min").value = min; $("num-max").value = max; }
    store.set("numMin", min); store.set("numMax", max);
    var target = randomInt(min, max);
    counting = true; $("number-result").innerHTML = "";
    var t0 = performance.now(), dur = 1100;
    function frame(now) {
      var p = Math.min(1, (now - t0) / dur);
      if (p < 1) {
        $("number-display").textContent = randomInt(min, max);
        if (Math.random() < 0.5) beep(600 + p * 600, 0.03, "square", 0.012);
        requestAnimationFrame(frame); return;
      }
      counting = false;
      $("number-display").textContent = target;
      showResult($("number-result"), t("numberResult"), String(target));
      fanfare(); vibrate(40);
    }
    requestAnimationFrame(frame);
  });

  /* ---------- Lista ---------- */
  var lastDrawn = null;
  var listInput = $("list-input");
  listInput.value = store.get("list", "");
  listInput.addEventListener("input", function () { store.set("list", listInput.value); });
  function listItems() {
    return listInput.value.split("\n").map(function (s) { return s.trim(); }).filter(Boolean);
  }
  $("draw-list-btn").addEventListener("click", function () {
    var items = listItems();
    if (!items.length) { showResult($("list-result"), "", t("needList")); return; }
    var flashes = 0;
    var iv = setInterval(function () {
      $("list-result").textContent = items[pickIndex(items.length)];
      beep(700, 0.03, "square", 0.012);
      if (++flashes >= 10) {
        clearInterval(iv);
        lastDrawn = items[pickIndex(items.length)];
        showResult($("list-result"), t("winner"), lastDrawn);
        $("remove-drawn-btn").hidden = items.length <= 1;
        var li = document.createElement("li");
        var name = document.createElement("span"); name.textContent = lastDrawn;
        var when = document.createElement("span"); when.className = "when";
        when.textContent = new Date().toLocaleTimeString(lang === "pt" ? "pt-BR" : "en-US",
          { hour: "2-digit", minute: "2-digit" });
        li.appendChild(name); li.appendChild(when);
        var hist = $("list-history");
        hist.insertBefore(li, hist.firstChild);
        $("history-empty").hidden = true;
        fanfare(); vibrate(40);
      }
    }, 80);
  });
  $("remove-drawn-btn").addEventListener("click", function () {
    if (!lastDrawn) return;
    var items = listItems(), idx = items.indexOf(lastDrawn);
    if (idx >= 0) items.splice(idx, 1);
    listInput.value = items.join("\n");
    store.set("list", listInput.value);
    lastDrawn = null; $("remove-drawn-btn").hidden = true;
  });

  /* ---------- Idioma e som ---------- */
  function applyLang() {
    document.documentElement.lang = lang === "pt" ? "pt-BR" : "en";
    document.querySelectorAll("[data-i18n]").forEach(function (el) {
      el.textContent = t(el.dataset.i18n);
    });
    $("lang-btn").textContent = lang === "pt" ? "EN" : "PT";
    $("new-option").placeholder = t("addPlaceholder");
    listInput.placeholder = t("listPlaceholder");
    $("spin-btn").textContent = spinning ? t("spinning") : t("spin");
    applySoundLabel();
    renderOptions(); drawWheel();
  }
  function applySoundLabel() {
    var b = $("sound-btn");
    b.textContent = sound ? "♪" : "♪̸";
    b.setAttribute("aria-label", sound ? t("soundOn") : t("soundOff"));
    b.setAttribute("aria-pressed", String(sound));
    b.title = sound ? t("soundOn") : t("soundOff");
  }
  $("lang-btn").addEventListener("click", function () {
    lang = lang === "pt" ? "en" : "pt"; store.set("lang", lang); applyLang();
  });
  $("sound-btn").addEventListener("click", function () {
    sound = !sound; store.set("sound", sound); applySoundLabel();
    if (sound) beep(880, 0.1, "triangle", 0.06);
  });

  /* ---------- Início ---------- */
  $("num-min").value = store.get("numMin", 1);
  $("num-max").value = store.get("numMax", 100);
  renderDiceTypes();
  renderDiceCount();
  renderDice(Array(diceCount).fill(diceSides), false);
  applyLang();
  openTool("inicio"); /* sempre abre na tela inicial */
})();
