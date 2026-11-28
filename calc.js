// Gramwise price-per-gram calculator. Runs entirely in the browser; nothing is sent anywhere.
(function () {
  "use strict";

  var TYPES = {
    creatine: {
      label: "Creatine",
      mode: "active",
      activeLabel: "Creatine per serve (g)",
      serveDefault: 5,
      refGrams: 5,
      refText: "per 5 g of creatine",
      unitText: "per gram of creatine",
      hint: "Unflavoured creatine is usually 100% creatine, so leave “creatine per serve” empty. For flavoured tubs, copy the creatine per serve from the label.",
      examples: [
        { name: "Tub A (unflavoured)", price: 45, size: 1000, serve: 5, active: "", delivery: 0 },
        { name: "Tub B (flavoured)", price: 39, size: 500, serve: 6, active: 5, delivery: 9.95 }
      ]
    },
    protein: {
      label: "Protein powder",
      mode: "active",
      activeLabel: "Protein per serve (g)",
      serveDefault: 30,
      refGrams: 25,
      refText: "per 25 g of protein",
      unitText: "per gram of protein",
      hint: "Compare by grams of protein, not kilos of powder. Copy the serve size and protein per serve from the nutrition panel.",
      examples: [
        { name: "WPC 2kg", price: 89, size: 2000, serve: 30, active: 23, delivery: 0 },
        { name: "WPI 1kg", price: 65, size: 1000, serve: 30, active: 27, delivery: 0 }
      ]
    },
    preworkout: {
      label: "Pre-workout",
      mode: "serves",
      refText: "per serve",
      hint: "Pre-workouts vary a lot in dose, so compare cost per serve. Check the serves per tub on the label (some count a “half scoop” as a serve).",
      examples: [
        { name: "Pre-workout A", price: 59.95, serves: 40, delivery: 0 },
        { name: "Pre-workout B", price: 49.95, serves: 25, delivery: 0 }
      ]
    },
    electrolytes: {
      label: "Electrolytes",
      mode: "serves",
      refText: "per serve",
      hint: "Compare cost per serve (per sachet, tablet or scoop).",
      examples: [
        { name: "Sachets x20", price: 29.95, serves: 20, delivery: 0 },
        { name: "Tub 60 serves", price: 54.95, serves: 60, delivery: 0 }
      ]
    }
  };

  var STORE_KEY = "gramwise-calc-v1";
  var root = document.getElementById("calc");
  if (!root) return;

  var picker = root.querySelector(".type-picker");
  var hintEl = root.querySelector(".hint");
  var thead = root.querySelector("thead");
  var tbody = root.querySelector("tbody");
  var summary = root.querySelector(".result-summary");

  var state = load();

  function load() {
    try {
      var s = JSON.parse(localStorage.getItem(STORE_KEY));
      if (s && s.type && TYPES[s.type] && s.rows) return s;
    } catch (e) {}
    var rows = {};
    Object.keys(TYPES).forEach(function (k) { rows[k] = TYPES[k].examples.map(clone); });
    return { type: "creatine", rows: rows };
  }
  function save() {
    try { localStorage.setItem(STORE_KEY, JSON.stringify(state)); } catch (e) {}
  }
  function clone(o) { return JSON.parse(JSON.stringify(o)); }
  function num(v) { var n = parseFloat(String(v === undefined ? "" : v).replace(/[^0-9.]/g, "")); return isFinite(n) && n >= 0 ? n : null; }
  function money(n) { return "$" + n.toFixed(2); }
  function cents(n) { return (n * 100).toFixed(1) + "¢"; }
  function esc(s) {
    return String(s).replace(/[&<>"]/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c];
    });
  }

  // Returns {unit, ref} costs for a row, or null if the row is incomplete.
  function compute(type, r) {
    var t = TYPES[type];
    var price = num(r.price);
    var delivery = num(r.delivery) || 0;
    if (price === null) return null;
    var total = price + delivery;
    if (t.mode === "serves") {
      var serves = num(r.serves);
      if (!serves) return null;
      return { ref: total / serves };
    }
    var size = num(r.size), serve = num(r.serve), active = num(r.active);
    if (!size) return null;
    var ratio = 1;
    if (active !== null && active > 0) {
      if (!serve) return null;
      ratio = Math.min(active / serve, 1);
    }
    var activeGrams = size * ratio;
    var perGram = total / activeGrams;
    return { unit: perGram, ref: perGram * t.refGrams };
  }

  function renderPicker() {
    picker.innerHTML = Object.keys(TYPES).map(function (k) {
      return '<button type="button" data-type="' + k + '" aria-pressed="' + (k === state.type) + '">' + TYPES[k].label + "</button>";
    }).join("");
  }

  function renderHead() {
    var t = TYPES[state.type];
    var cols = ['<th class="name">Product</th>', '<th>Price ($)</th>'];
    if (t.mode === "serves") {
      cols.push("<th>Serves per tub</th>");
    } else {
      cols.push("<th>Tub size (g)</th>", "<th>Serve size (g)</th>", "<th>" + t.activeLabel + "</th>");
    }
    cols.push("<th>Delivery ($)</th>", "<th>Cost</th>", '<th aria-label="Remove"></th>');
    thead.innerHTML = "<tr>" + cols.join("") + "</tr>";
  }

  function field(i, key, value, label, placeholder) {
    return '<td data-label="' + esc(label) + '"><input inputmode="decimal" type="text" autocomplete="off" aria-label="' + esc(label) + '" data-i="' + i + '" data-k="' + key + '" value="' + esc(value === undefined ? "" : value) + '"' + (placeholder ? ' placeholder="' + placeholder + '"' : "") + "></td>";
  }

  function renderBody() {
    var t = TYPES[state.type];
    var rows = state.rows[state.type];
    tbody.innerHTML = rows.map(function (r, i) {
      var cells = ['<td class="name" data-label="Product"><input type="text" aria-label="Product name" data-i="' + i + '" data-k="name" value="' + esc(r.name || "") + '" placeholder="e.g. Brand X 1kg"></td>'];
      cells.push(field(i, "price", r.price, "Price ($)"));
      if (t.mode === "serves") {
        cells.push(field(i, "serves", r.serves, "Serves per tub"));
      } else {
        cells.push(field(i, "size", r.size, "Tub size (g)"));
        cells.push(field(i, "serve", r.serve, "Serve size (g)", t.serveDefault));
        cells.push(field(i, "active", r.active, t.activeLabel, state.type === "creatine" ? "optional" : ""));
      }
      cells.push(field(i, "delivery", r.delivery, "Delivery ($)", "0"));
      cells.push('<td class="num" data-label="Cost" data-out="' + i + '">–</td>');
      cells.push('<td><button type="button" class="remove" data-remove="' + i + '" aria-label="Remove row">×</button></td>');
      return "<tr>" + cells.join("") + "</tr>";
    }).join("");
    updateResults();
  }

  function updateResults() {
    var t = TYPES[state.type];
    var rows = state.rows[state.type];
    var results = rows.map(function (r) { return compute(state.type, r); });
    var bestIdx = -1;
    results.forEach(function (res, i) {
      if (res && (bestIdx === -1 || res.ref < results[bestIdx].ref)) bestIdx = i;
    });
    var trs = tbody.querySelectorAll("tr");
    results.forEach(function (res, i) {
      var cell = tbody.querySelector('[data-out="' + i + '"]');
      if (!cell) return;
      if (!res) { cell.innerHTML = "–"; }
      else if (t.mode === "serves") {
        cell.innerHTML = money(res.ref) + "<small>" + t.refText + "</small>";
      } else {
        cell.innerHTML = cents(res.unit) + "<small>" + t.unitText + "</small><small>" + money(res.ref) + " " + t.refText + "</small>";
      }
      if (i === bestIdx && rows.length > 1) {
        trs[i].classList.add("best");
        cell.innerHTML = '<span class="badge">Cheapest</span><br>' + cell.innerHTML;
      } else {
        trs[i].classList.remove("best");
      }
    });

    var valid = results.filter(Boolean).map(function (r) { return r.ref; }).sort(function (a, b) { return a - b; });
    if (valid.length >= 2) {
      var saving = valid[valid.length - 1] - valid[0];
      var pct = Math.round((saving / valid[valid.length - 1]) * 100);
      summary.innerHTML = "The cheapest option saves <strong>" + money(saving) + " " + t.refText + "</strong> (" + pct + "% less) compared with the most expensive one.";
    } else {
      summary.textContent = "Add at least two products to compare.";
    }
  }

  function renderAll() {
    renderPicker();
    hintEl.textContent = TYPES[state.type].hint;
    renderHead();
    renderBody();
  }

  picker.addEventListener("click", function (e) {
    var b = e.target.closest("button[data-type]");
    if (!b) return;
    state.type = b.getAttribute("data-type");
    save();
    renderAll();
  });

  tbody.addEventListener("input", function (e) {
    var el = e.target;
    var i = el.getAttribute("data-i"), k = el.getAttribute("data-k");
    if (i === null || !k) return;
    state.rows[state.type][+i][k] = el.value;
    save();
    updateResults();
  });

  tbody.addEventListener("click", function (e) {
    var b = e.target.closest("button[data-remove]");
    if (!b) return;
    state.rows[state.type].splice(+b.getAttribute("data-remove"), 1);
    save();
    renderBody();
  });

  root.querySelector("[data-add]").addEventListener("click", function () {
    var t = TYPES[state.type];
    state.rows[state.type].push(t.mode === "serves" ? { name: "", price: "", serves: "", delivery: "" } : { name: "", price: "", size: "", serve: t.serveDefault, active: "", delivery: "" });
    save();
    renderBody();
    var inputs = tbody.querySelectorAll('input[data-k="name"]');
    if (inputs.length) inputs[inputs.length - 1].focus();
  });

  root.querySelector("[data-reset]").addEventListener("click", function () {
    state.rows[state.type] = TYPES[state.type].examples.map(clone);
    save();
    renderBody();
  });

  renderAll();
})();
