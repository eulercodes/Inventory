const filterBg = document.getElementById("filter-bg");

function clearFilters() {
  view.filters = defaultView().filters;
  persist();
  render();
}

function activeFilterCount() {
  const f = view.filters;
  let n = 0;
  if (f.q) n++;
  if (f.min != null || f.max != null) n++;
  if (f.status.length) n++;
  if (f.categories.length) n++;
  if (!f.showDisabled) n++;
  return n;
}

function pinnedCount() {
  return state.items.filter(i => i.pinned).length +
         view.pinnedSections.filter(n => state.sections.indexOf(n) >= 0).length;
}

function chipHtml(text, off) {
  return '<span class="filter-chip' + (off ? " off" : "") + '">' + escapeHtml(text) + '</span>';
}

function updateFilterBar() {
  const btn = document.getElementById("filters-btn");
  const n = activeFilterCount();
  if (btn) btn.textContent = n ? "Filters & sorting (" + n + ")" : "Filters & sorting";

  const bar = document.getElementById("filter-bar");
  if (!bar) return;
  if (phase !== "ready") { bar.hidden = true; return; }
  bar.hidden = false;

  const arrow = scope => view[scope].sort === "manual" ? "" : (view[scope].dir === "asc" ? " ↑" : " ↓");
  const chips = [];
  chips.push(view.items.on
    ? chipHtml("Items: " + ITEM_SORT_LABELS[view.items.sort] + arrow("items"))
    : chipHtml("Items: left alone", true));
  chips.push(view.sections.on
    ? chipHtml("Sections: " + SECTION_SORT_LABELS[view.sections.sort] + arrow("sections"))
    : chipHtml("Sections: left alone", true));

  const f = view.filters;
  if (f.q) chips.push(chipHtml("Search: " + f.q));
  if (f.min != null || f.max != null) {
    chips.push(chipHtml("Price " + (f.min != null ? formatPrice(f.min) : "0") +
      " to " + (f.max != null ? formatPrice(f.max) : "any")));
  }
  if (f.status.length) chips.push(chipHtml(f.status.map(groupLabel).join(", ")));
  if (!f.showDisabled) chips.push(chipHtml("Switched off hidden"));
  chips.push(chipHtml(grouping ? "Grouped by status" : "Ungrouped", !grouping));
  const pins = pinnedCount();
  if (pins) chips.push(chipHtml(pins + " placed by hand"));

  bar.innerHTML = chips.join("") +
    '<button type="button" class="link-btn" id="filter-bar-edit">Change</button>' +
    (n ? '<button type="button" class="link-btn" id="filter-bar-clear" style="margin-left:0">Clear filters</button>' : "");
  bar.querySelector("#filter-bar-edit").addEventListener("click", openFilterModal);
  const clr = bar.querySelector("#filter-bar-clear");
  if (clr) clr.addEventListener("click", clearFilters);
}

function fillStatusChecks() {
  document.getElementById("f-status").innerHTML = STATUS_KEYS.map(k =>
    '<label class="check"><input type="checkbox" class="f-status-box" value="' + k + '"> ' +
    escapeHtml(groupLabel(k)) + '</label>').join("");
}

function syncFilterDisabled() {
  document.getElementById("fg-items").classList
    .toggle("off", !document.getElementById("f-items-on").checked);
  document.getElementById("fg-sections").classList
    .toggle("off", !document.getElementById("f-sections-on").checked);
}

function writeFilterModal(v, group) {
  document.getElementById("f-items-on").checked = !!v.items.on;
  document.getElementById("f-items-sort").value = v.items.sort;
  document.getElementById("f-items-dir").value = v.items.dir;
  document.getElementById("f-sections-on").checked = !!v.sections.on;
  document.getElementById("f-sections-sort").value = v.sections.sort;
  document.getElementById("f-sections-dir").value = v.sections.dir;
  document.getElementById("f-q").value = v.filters.q;
  document.getElementById("f-min").value = v.filters.min == null ? "" : v.filters.min;
  document.getElementById("f-max").value = v.filters.max == null ? "" : v.filters.max;
  document.querySelectorAll(".f-status-box").forEach(cb => {
    cb.checked = v.filters.status.indexOf(cb.value) >= 0;
  });
  document.getElementById("f-disabled").checked = !!v.filters.showDisabled;
  document.getElementById("f-group").checked = !!group;
  syncFilterDisabled();
}

function readFilterModal() {
  const num = id => {
    const raw = document.getElementById(id).value;
    return raw === "" ? null : Math.max(0, Number(raw) || 0);
  };
  const status = [];
  document.querySelectorAll(".f-status-box").forEach(cb => { if (cb.checked) status.push(cb.value); });
  return {
    items: {
      on: document.getElementById("f-items-on").checked,
      sort: document.getElementById("f-items-sort").value,
      dir: document.getElementById("f-items-dir").value
    },
    sections: {
      on: document.getElementById("f-sections-on").checked,
      sort: document.getElementById("f-sections-sort").value,
      dir: document.getElementById("f-sections-dir").value
    },
    filters: {
      q: document.getElementById("f-q").value.trim(),
      min: num("f-min"),
      max: num("f-max"),
      status: status,
      categories: view.filters.categories.slice(),
      showDisabled: document.getElementById("f-disabled").checked
    },
    grouping: document.getElementById("f-group").checked
  };
}

function openFilterModal() {
  if (needsList()) return;
  writeFilterModal(view, grouping);
  filterBg.classList.add("show");
}

function closeFilterModal() { filterBg.classList.remove("show"); }

function askReleasePins(items, sections) {
  return new Promise(resolve => {
    const bg = document.getElementById("pins-bg");
    const list = document.getElementById("pins-list");
    let html = "";
    if (items.length) {
      html += '<div class="pin-sub">Items</div>';
      items.forEach(i => {
        html += '<label class="check"><input type="checkbox" data-kind="item" value="' +
          escapeAttr(i.id) + '"><span>' + escapeHtml(i.nameEn || "(no name)") +
          ' <span style="color:var(--muted)">· ' + escapeHtml(i.category) + '</span></span></label>';
      });
    }
    if (sections.length) {
      html += '<div class="pin-sub">Sections</div>';
      sections.forEach(n => {
        html += '<label class="check"><input type="checkbox" data-kind="section" value="' +
          escapeAttr(n) + '"><span>' + escapeHtml(n) + '</span></label>';
      });
    }
    list.innerHTML = html;
    bg.classList.add("show");

    const ok = document.getElementById("pins-ok");
    const all = document.getElementById("pins-all");
    const none = document.getElementById("pins-none");

    function collect() {
      const res = { items: [], sections: [] };
      list.querySelectorAll("input:checked").forEach(cb => {
        if (cb.dataset.kind === "item") res.items.push(cb.value);
        else res.sections.push(cb.value);
      });
      return res;
    }
    function cleanup(res) {
      ok.removeEventListener("click", onOk);
      all.removeEventListener("click", onAll);
      none.removeEventListener("click", onNone);
      bg.classList.remove("show");
      bg.dataset.open = "";
      resolve(res);
    }
    function onOk() { cleanup(collect()); }
    function onNone() { cleanup({ items: [], sections: [] }); }
    function onAll() { list.querySelectorAll("input").forEach(cb => { cb.checked = true; }); }

    ok.addEventListener("click", onOk);
    all.addEventListener("click", onAll);
    none.addEventListener("click", onNone);
    bg.dataset.open = "1";
  });
}

async function applyFilterModal() {
  const next = readFilterModal();

  const itemSortChanged = next.items.on && next.items.sort !== "manual" &&
    (!view.items.on || next.items.sort !== view.items.sort || next.items.dir !== view.items.dir);
  const secSortChanged = next.sections.on && next.sections.sort !== "manual" &&
    (!view.sections.on || next.sections.sort !== view.sections.sort || next.sections.dir !== view.sections.dir);

  const pinnedItems = itemSortChanged ? state.items.filter(i => i.pinned) : [];
  const pinnedSecs = secSortChanged
    ? view.pinnedSections.filter(n => state.sections.indexOf(n) >= 0) : [];

  if (pinnedItems.length || pinnedSecs.length) {
    const choice = await askReleasePins(pinnedItems, pinnedSecs);
    choice.items.forEach(id => {
      const it = state.items.find(x => x.id === id);
      if (it) it.pinned = false;
    });
    if (choice.sections.length) {
      view.pinnedSections = view.pinnedSections.filter(n => choice.sections.indexOf(n) < 0);
    }
  }

  view.items = next.items;
  view.sections = next.sections;
  view.filters = next.filters;
  grouping = next.grouping;
  persist();
  closeFilterModal();
  render();
}

fillStatusChecks();
document.getElementById("filters-btn").addEventListener("click", openFilterModal);
document.getElementById("f-cancel").addEventListener("click", closeFilterModal);
document.getElementById("f-apply").addEventListener("click", applyFilterModal);
document.getElementById("f-reset").addEventListener("click", () => {
  writeFilterModal(defaultView(), true);
  applyFilterModal();
});
filterBg.addEventListener("click", (e) => { if (e.target === filterBg) closeFilterModal(); });
["f-items-on", "f-sections-on"].forEach(id =>
  document.getElementById(id).addEventListener("change", syncFilterDisabled));

document.getElementById("f-items-sort").addEventListener("change", (e) => {
  document.getElementById("f-items-dir").value = e.target.value === "name" ? "asc" : "desc";
});
document.getElementById("f-sections-sort").addEventListener("change", (e) => {
  document.getElementById("f-sections-dir").value = e.target.value === "name" ? "asc" : "desc";
});

function statsCoverageHtml() {
  const o = computeOverview();
  let html = "";
  ["weight", "volume"].forEach(kind => {
    const miss = o[kind].total.miss;
    if (!miss.length) return;
    html += '<details class="cover"><summary>' + miss.length + " active item" + (miss.length === 1 ? "" : "s") +
      " without a readable " + kind + "</summary><ul>" +
      miss.map(n => "<li>" + escapeHtml(n) + "</li>").join("") + "</ul></details>";
  });
  return html;
}

function buildStatsModal() {
  const groups = [];
  STAT_DEFS.forEach(d => { if (groups.indexOf(d.group) < 0) groups.push(d.group); });
  document.getElementById("stats-groups").innerHTML = groups.map(g =>
    '<div class="pin-sub">' + escapeHtml(g) + '</div><div class="opt-grid">' +
    STAT_DEFS.filter(d => d.group === g).map(d =>
      '<label class="check opt"><input type="checkbox" data-stat="' + d.key + '"' +
      (view.stats.visible.indexOf(d.key) >= 0 ? " checked" : "") + '><span><span class="opt-t">' +
      escapeHtml(d.label) + '</span><span class="opt-d">' + escapeHtml(d.desc) + "</span></span></label>").join("") +
    "</div>").join("");
  document.getElementById("stats-basis").value = view.stats.volumeBasis;
  document.getElementById("stats-coverage").innerHTML = statsCoverageHtml();
}

const settingsBg = document.getElementById("settings-bg");
function openSettingsModal() {
  if (needsList()) return;
  buildStatsModal();
  buildCollapseConfigOptions();
  settingsBg.classList.add("show");
  settingsBg.firstElementChild.scrollTop = 0;
  const firstBox = document.querySelector("#stats-groups input");
  if (firstBox) firstBox.focus({ preventScroll: true });
}
function closeSettingsModal() { settingsBg.classList.remove("show"); }

document.getElementById("collapse-cfg-btn").addEventListener("click", openSettingsModal);
document.getElementById("settings-close").addEventListener("click", closeSettingsModal);
settingsBg.addEventListener("click", (e) => { if (e.target === settingsBg) closeSettingsModal(); });
document.getElementById("stats-groups").addEventListener("change", (e) => {
  if (!e.target.matches("input[data-stat]")) return;
  const on = Array.from(document.querySelectorAll("#stats-groups input[data-stat]:checked")).map(cb => cb.dataset.stat);
  view.stats.visible = STAT_KEYS.filter(k => on.indexOf(k) >= 0);
  persist();
  updateTotals();
});
document.getElementById("stats-basis").addEventListener("change", (e) => {
  view.stats.volumeBasis = e.target.value === "unpacked" ? "unpacked" : "packed";
  persist();
  updateTotals();
  document.getElementById("stats-coverage").innerHTML = statsCoverageHtml();
});
document.getElementById("stats-reset").addEventListener("click", () => {
  view.stats = defaultView().stats;
  persist();
  updateTotals();
  buildStatsModal();
});
