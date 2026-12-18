(() => {
  "use strict";

  const state = {
    data: {
      meta: {},
      characters: [],
      story_beats: [],
      world: [],
      lore: [],
    },
    activeTab: "characters",
    selectedId: {
      characters: "char_hero",
      storybook: "beat_g1_01",
      world: "zone_cradle_isle",
      lore: "lore_fading_grace",
      relationships: "char_hero",
      threads: null,
    },
    editing: false,
    showTurnaround: false,
    search: "",
    gameFilter: "All",
    statusFilter: "All",
    offline: false,
    readOnly: false,
  };

  const els = {
    offlineBanner: document.getElementById("offline-banner"),
    codexTitle: document.getElementById("codex-title"),
    codexSubtitle: document.getElementById("codex-subtitle"),
    worldBlurb: document.getElementById("world-setting-blurb"),
    searchInput: document.getElementById("search-input"),
    statusFilter: document.getElementById("status-filter"),
    saveIndicator: document.getElementById("save-indicator"),
    browserPane: document.getElementById("browser-pane"),
    detailPane: document.getElementById("detail-pane"),
    btnNewEntry: document.getElementById("btn-new-entry"),
    btnExportMd: document.getElementById("btn-export-md"),
    modalBackdrop: document.getElementById("modal-backdrop"),
    modalClose: document.getElementById("modal-close"),
    newEntryForm: document.getElementById("new-entry-form"),
  };

  const CHARACTER_GROUPS = [
    "Core Duo",
    "The First Vale",
    "Mentors & Prophets",
    "Antagonists",
    "Trilogy",
  ];

  function esc(val) {
    return String(val ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function initials(name) {
    return String(name || "?")
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((w) => w[0].toUpperCase())
      .join("");
  }

  function statusBadge(status) {
    const s = (status || "Draft").toLowerCase();
    const cls = s === "locked" ? "badge-locked" : s === "proposal" ? "badge-proposal" : "badge-draft";
    return `<span class="badge ${cls}">${esc(status || "Draft")}</span>`;
  }

  function avatarClass(charObj) {
    if (charObj.group === "Antagonists") return "avatar antagonist";
    if (charObj.group === "The First Vale") return "avatar vale";
    return "avatar";
  }

  function byId(collection, id) {
    return (state.data[collection] || []).find((x) => x.id === id) || null;
  }

  function resolveUnlockChip(unlockId) {
    const c = byId("characters", unlockId);
    if (c) return { type: "characters", id: c.id, label: c.name };
    const z = byId("world", unlockId);
    if (z) return { type: "world", id: z.id, label: z.name };
    const l = byId("lore", unlockId);
    if (l) return { type: "lore", id: l.id, label: l.title };
    return { type: null, id: unlockId, label: unlockId };
  }

  function setSaveStatus(text, mode = "ok") {
    els.saveIndicator.textContent = text;
    els.saveIndicator.className = "save-indicator" + (mode === "saving" ? " saving" : mode === "error" ? " error" : "");
  }

  async function saveCollection(collection) {
    if (state.offline) {
      setSaveStatus("Read-only (file://)", "error");
      alert("Start Open_Codex.cmd to save edits directly to JSON.");
      return false;
    }
    setSaveStatus("Saving...", "saving");
    try {
      const res = await fetch(`/api/codex/${collection}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(state.data[collection]),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || `HTTP ${res.status}`);
      }
      setSaveStatus("Saved to JSON");
      return true;
    } catch (err) {
      console.error(err);
      setSaveStatus("Save failed", "error");
      alert(`Could not save ${collection}: ${err.message}`);
      return false;
    }
  }

  function editBtnHtml() {
    return state.readOnly ? "" : '<button class="btn btn-bronze" data-action="start-edit">Edit</button>';
  }

  function resolveArtPath(p) {
    if (!p) return "";
    if (state.readOnly && p.startsWith("/art/")) {
      return p.slice(1);
    }
    return p;
  }

  function applyReadOnlyUi() {
    if (els.btnNewEntry) {
      els.btnNewEntry.style.display = state.readOnly ? "none" : "";
    }
  }

  function buildMarkdownExport() {
    const meta = state.data.meta || {};
    const characters = state.data.characters || [];
    const beats = [...(state.data.story_beats || [])].sort((a, b) => (a.order ?? 999) - (b.order ?? 999));
    const world = [...(state.data.world || [])].sort((a, b) => (a.order ?? 999) - (b.order ?? 999));
    const lore = state.data.lore || [];

    const charById = Object.fromEntries(characters.map((c) => [c.id, c]));
    const zoneById = Object.fromEntries(world.map((z) => [z.id, z]));
    const beatById = Object.fromEntries(beats.map((b) => [b.id, b]));

    const lines = [
      `# ${meta.title || "Project Forgotten Testament — Lore Codex & Storybook"}`,
      "",
      `*${meta.subtitle || ""}*  `,
      `**Version:** ${meta.version || ""} | **Last Updated:** ${meta.lastUpdated || ""}`,
      "",
      `> ${meta.worldSetting || ""}`,
      "",
      "---",
      "",
      "## 1. Cast & Character Profiles",
      "",
    ];

    for (const c of characters) {
      const shortlist = (c.shortlistNames || []).join(", ");
      lines.push(`### ${c.name} — *${c.workingTitle || ""}*`);
      lines.push(`- **Group:** ${c.group || ""} | **Archetype:** ${c.archetype || ""} | **Status:** ${c.status || ""}`);
      if (shortlist) lines.push(`- **Name Shortlist:** ${shortlist}`);
      if (c.unlockBeat && beatById[c.unlockBeat]) {
        lines.push(`- **Introduced:** ${beatById[c.unlockBeat].title}`);
      }
      lines.push(`- **Tagline:** ${c.tagline || ""}`);
      lines.push("");
      lines.push(c.summary || "");
      lines.push("");
      lines.push(`- **Visual Hooks:** ${c.visualHooks || ""}`);
      lines.push(`- **Personality:** ${c.personality || ""}`);
      lines.push(`- **Core Want:** ${c.coreWant || ""}`);
      lines.push(`- **Tension / Flaw:** ${c.flawOrTension || ""}`);
      lines.push(`- **Gameplay Role:** ${c.gameplayRole || ""}`);
      const vp = c.voiceProfile || {};
      if (Object.keys(vp).length) {
        lines.push("- **Voice & Performance:**");
        lines.push(`  - *Vocal Type:* ${vp.vocalType || ""}`);
        lines.push(`  - *Cadence & Tone:* ${vp.cadenceAndTone || ""}`);
        lines.push(`  - *Sound Palette:* ${vp.soundPalette || ""}`);
        lines.push(`  - *Acting Notes:* ${vp.actingNotes || ""}`);
      }
      if ((c.sampleLines || []).length) {
        const isMute = String(vp.vocalType || "").startsWith("Mute");
        lines.push(isMute ? "- **Silent Acting Beats:**" : "- **Sample Voice / Banter:**");
        for (const quote of c.sampleLines) {
          lines.push(isMute ? `  - ${quote}` : `  - "${quote}"`);
        }
      }
      const arc = c.trilogyArc || {};
      if (Object.keys(arc).length) {
        lines.push(`- **Game 1 Arc:** ${arc.game1 || ""}`);
        lines.push(`- **Game 2 Arc:** ${arc.game2 || ""}`);
        lines.push(`- **Game 3 Arc:** ${arc.game3 || ""}`);
      }
      if ((c.relationships || []).length) {
        lines.push("- **Key Relationships:**");
        for (const rel of c.relationships) {
          const targetName = (charById[rel.targetId] || {}).name || rel.targetId;
          lines.push(`  - **${targetName}** (*${rel.label || ""}*): ${rel.detail || ""}`);
        }
      }
      lines.push("");
    }

    lines.push("---", "", "## 2. Storybook & Beat Sheet", "");
    let currentAct = null;
    for (const b of beats) {
      if ((b.act || "") !== currentAct) {
        currentAct = b.act || "";
        lines.push(`### ${currentAct}`, "");
      }
      const zoneName = (zoneById[b.biomeId] || {}).name || b.biomeId || "TBD";
      const castNames = (b.characters || []).map((cid) => (charById[cid] || {}).name || cid).join(", ");
      lines.push(`#### ${b.order ?? ""}. ${b.title} (${b.game || ""} — ${zoneName})`);
      lines.push(`- **Status:** ${b.status || ""} | **Cast:** ${castNames}`);
      lines.push("", b.summary || "", "");
      lines.push(`- **Emotional Turn:** ${b.emotionalTurn || ""}`);
      lines.push(`- **Gameplay Hook:** ${b.gameplayHook || ""}`);
      lines.push(`- **Setups & Payoffs:** ${b.setupsAndPayoffs || ""}`, "");
    }

    lines.push("---", "", "## 3. World & Open Corridors", "");
    for (const z of world) {
      lines.push(`### ${z.name} (${z.biomeType || ""})`);
      lines.push(z.summary || "");
      lines.push(`- **Sightlines:** ${z.sightlines || ""}`);
      lines.push(`- **Gameplay Focus:** ${z.gameplayFocus || ""}`);
      lines.push(`- **Residents / Threats:** ${z.residentsOrThreats || ""}`, "");
    }

    lines.push("---", "", "## 4. Lore & Creatures", "");
    for (const entry of lore) {
      lines.push(`### ${entry.title} (*${entry.category || ""}*)`);
      lines.push(`> ${entry.summary || ""}`, "", entry.body || "", "");
    }

    lines.push("---", "", "## 5. Naming Rules & Open Threads", "");
    for (const rule of meta.namingRules || []) {
      lines.push(`- ${rule}`);
    }
    lines.push("");
    for (const q of meta.openQuestions || []) {
      lines.push(`- **${q.topic || ""}** (${q.priority || ""}): ${q.question || ""} — *${q.notes || ""}*`);
    }

    return lines.join("\n") + "\n";
  }

  async function loadStaticCodex() {
    const collections = ["meta", "characters", "story_beats", "world", "lore"];
    const entries = await Promise.all(
      collections.map(async (name) => {
        const res = await fetch(`data/${name}.json`, { cache: "no-store" });
        if (!res.ok) throw new Error(`HTTP ${res.status} for data/${name}.json`);
        return [name, await res.json()];
      })
    );
    state.data = Object.fromEntries(entries);
    state.readOnly = true;
    els.offlineBanner.classList.add("hidden");
    setSaveStatus("Web Codex");
    applyReadOnlyUi();
  }

  async function loadCodex() {
    if (window.location.protocol === "file:") {
      state.offline = true;
      state.readOnly = true;
      els.offlineBanner.classList.remove("hidden");
      setSaveStatus("Offline mode", "error");
      applyReadOnlyUi();
    } else {
      const isLocalServer =
        window.location.hostname === "127.0.0.1" || window.location.hostname === "localhost";
      let loadedLive = false;
      if (isLocalServer) {
        try {
          const res = await fetch("/api/codex", { cache: "no-store" });
          if (res.ok) {
            state.data = await res.json();
            state.readOnly = false;
            applyReadOnlyUi();
            loadedLive = true;
          }
        } catch (err) {
          console.warn("Local API unavailable, falling back to static JSON:", err);
        }
      }
      if (!loadedLive) {
        try {
          await loadStaticCodex();
        } catch (err) {
          els.offlineBanner.classList.remove("hidden");
          setSaveStatus("Server unreachable", "error");
          console.error("Failed to load Codex data:", err);
        }
      }
    }
    syncHeaderMeta();
    renderAll();
  }

  function syncHeaderMeta() {
    const m = state.data.meta || {};
    if (m.title) els.codexTitle.textContent = m.title;
    if (m.subtitle) els.codexSubtitle.textContent = `${m.subtitle} • v${m.version || "0.9"}`;
    if (m.worldSetting) els.worldBlurb.textContent = m.worldSetting;
  }

  function updateCounts() {
    document.getElementById("count-characters").textContent = state.data.characters.length;
    document.getElementById("count-storybook").textContent = state.data.story_beats.length;
    document.getElementById("count-world").textContent = state.data.world.length;
    document.getElementById("count-lore").textContent = state.data.lore.length;
    const relTotal = state.data.characters.reduce((acc, c) => acc + (c.relationships || []).length, 0);
    document.getElementById("count-relationships").textContent = relTotal;
    document.getElementById("count-threads").textContent = (state.data.meta.openQuestions || []).length;
  }

  function matchesFilters(item, { textFields = [], gameField = null } = {}) {
    if (state.statusFilter !== "All" && (item.status || "Draft") !== state.statusFilter) {
      return false;
    }
    if (state.gameFilter !== "All" && gameField) {
      const val = item[gameField];
      if (val && val !== state.gameFilter) return false;
    }
    const q = state.search.trim().toLowerCase();
    if (!q) return true;
    return textFields.some((v) => String(v || "").toLowerCase().includes(q));
  }

  function jumpTo(tab, id) {
    state.activeTab = tab;
    state.editing = false;
    state.showTurnaround = false;
    if (id) state.selectedId[tab] = id;
    document.querySelectorAll(".nav-item").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.tab === tab);
    });
    renderAll();
  }

  function renderAll() {
    updateCounts();
    renderBrowser();
    renderDetail();
  }

  /* ---------------- BROWSER PANE ---------------- */

  function renderBrowser() {
    const tab = state.activeTab;
    if (tab === "characters") return renderCharactersBrowser();
    if (tab === "storybook") return renderStorybookBrowser();
    if (tab === "world") return renderWorldBrowser();
    if (tab === "lore") return renderLoreBrowser();
    if (tab === "relationships") return renderRelationshipWeb();
    if (tab === "threads") return renderThreadsBrowser();
  }

  function renderCharactersBrowser() {
    const filtered = state.data.characters.filter((c) => {
      const gameArcText = c.trilogyArc ? `${c.trilogyArc.game1} ${c.trilogyArc.game2} ${c.trilogyArc.game3}` : "";
      const matchSearchAndStatus = matchesFilters(c, {
        textFields: [
          c.name,
          c.workingTitle,
          c.archetype,
          c.tagline,
          c.summary,
          c.personality,
          (c.shortlistNames || []).join(" "),
          (c.tags || []).join(" "),
          (c.sampleLines || []).join(" "),
          gameArcText,
        ],
      });
      if (!matchSearchAndStatus) return false;
      if (state.gameFilter === "Game 1") return c.group !== "Trilogy" || (c.tags || []).includes("Game 1");
      if (state.gameFilter === "Game 2") return Boolean(c.trilogyArc && c.trilogyArc.game2);
      if (state.gameFilter === "Game 3") return Boolean(c.trilogyArc && c.trilogyArc.game3);
      return true;
    });

    const groupsPresent = [...new Set([...CHARACTER_GROUPS, ...filtered.map((c) => c.group || "Other")])];
    let html = `
      <div class="section-header">
        <h2>Characters &amp; Cast</h2>
        <span>${filtered.length} of ${state.data.characters.length} shown</span>
      </div>
    `;

    for (const grp of groupsPresent) {
      const items = filtered.filter((c) => (c.group || "Other") === grp);
      if (!items.length) continue;
      html += `<div class="group-block"><h3 class="group-title">${esc(grp)}</h3><div class="card-grid">`;
      for (const c of items) {
        const selected = state.selectedId.characters === c.id ? "selected" : "";
        const avatarInner = c.portrait
          ? `<img src="${esc(resolveArtPath(c.portrait))}" alt="${esc(c.name)} portrait" />`
          : esc(initials(c.name));
        html += `
          <article class="char-card ${selected}" data-select="characters:${esc(c.id)}">
            <div class="${avatarClass(c)}">${avatarInner}</div>
            <div class="char-card-meta">
              <div class="char-card-top">
                <h4>${esc(c.name)}</h4>
                ${statusBadge(c.status)}
              </div>
              <div class="char-role">${esc(c.archetype)}</div>
              <p class="char-tagline">${esc(c.tagline)}</p>
            </div>
          </article>
        `;
      }
      html += `</div></div>`;
    }

    if (!filtered.length) {
      html += `<p class="detail-subtitle">No characters match the current filters.</p>`;
    }
    els.browserPane.innerHTML = html;
  }

  function renderStorybookBrowser() {
    const beats = [...state.data.story_beats]
      .sort((a, b) => (a.order ?? 999) - (b.order ?? 999))
      .filter((b) =>
        matchesFilters(b, {
          gameField: "game",
          textFields: [b.title, b.act, b.summary, b.emotionalTurn, b.gameplayHook, b.setupsAndPayoffs],
        })
      );

    let html = `
      <div class="section-header">
        <h2>Storybook &amp; Beat Board</h2>
        <span>${beats.length} story beats</span>
      </div>
    `;

    let currentAct = null;
    for (const b of beats) {
      if (b.act !== currentAct) {
        if (currentAct !== null) html += `</div></div>`;
        currentAct = b.act;
        html += `<div class="group-block"><h3 class="group-title">${esc(currentAct)}</h3><div class="stack-list">`;
      }
      const selected = state.selectedId.storybook === b.id ? "selected" : "";
      const zone = byId("world", b.biomeId);
      const castChips = (b.characters || [])
        .map((cid) => {
          const ch = byId("characters", cid);
          return ch ? `<span class="chip">${esc(ch.name)}</span>` : "";
        })
        .join("");
      html += `
        <article class="list-card ${selected}" data-select="storybook:${esc(b.id)}">
          <div class="list-card-head">
            <h4 class="list-card-title">${esc(b.order)}. ${esc(b.title)}</h4>
            ${statusBadge(b.status)}
          </div>
          <div class="list-card-sub">${esc(b.game)} • ${esc(zone ? zone.name : b.biomeId || "TBD")}</div>
          <p>${esc(b.summary)}</p>
          <div class="chip-row">${castChips}</div>
        </article>
      `;
    }
    if (currentAct !== null) html += `</div></div>`;
    if (!beats.length) html += `<p class="detail-subtitle">No story beats match the current filters.</p>`;
    els.browserPane.innerHTML = html;
  }

  function renderWorldBrowser() {
    const zones = [...state.data.world]
      .sort((a, b) => (a.order ?? 999) - (b.order ?? 999))
      .filter((z) =>
        matchesFilters(z, {
          textFields: [z.name, z.biomeType, z.summary, z.sightlines, z.gameplayFocus, z.residentsOrThreats],
        })
      );

    let html = `
      <div class="section-header">
        <h2>World &amp; Open Corridors</h2>
        <span>${zones.length} regions (Cradle Isle &rarr; Cloud Spire)</span>
      </div>
      <div class="stack-list">
    `;

    for (const z of zones) {
      const selected = state.selectedId.world === z.id ? "selected" : "";
      const beat = byId("story_beats", z.unlockBeat);
      html += `
        <article class="list-card ${selected}" data-select="world:${esc(z.id)}">
          <div class="list-card-head">
            <h4 class="list-card-title">${esc(z.order)}. ${esc(z.name)}</h4>
            ${statusBadge(z.status)}
          </div>
          <div class="list-card-sub">${esc(z.biomeType)}${beat ? ` • Unlocks at Beat ${esc(beat.order)}: ${esc(beat.title)}` : ""}</div>
          <p>${esc(z.summary)}</p>
        </article>
      `;
    }
    html += `</div>`;
    els.browserPane.innerHTML = html;
  }

  function renderLoreBrowser() {
    const entries = state.data.lore.filter((l) =>
      matchesFilters(l, {
        textFields: [l.title, l.category, l.summary, l.body],
      })
    );

    const cats = [...new Set(entries.map((e) => e.category || "General"))];
    let html = `
      <div class="section-header">
        <h2>Lore &amp; Creatures</h2>
        <span>${entries.length} knowledge entries</span>
      </div>
    `;
    for (const cat of cats) {
      html += `<div class="group-block"><h3 class="group-title">${esc(cat)}</h3><div class="stack-list">`;
      for (const l of entries.filter((e) => (e.category || "General") === cat)) {
        const selected = state.selectedId.lore === l.id ? "selected" : "";
        html += `
          <article class="list-card ${selected}" data-select="lore:${esc(l.id)}">
            <div class="list-card-head">
              <h4 class="list-card-title">${esc(l.title)}</h4>
              ${statusBadge(l.status)}
            </div>
            <p>${esc(l.summary)}</p>
          </article>
        `;
      }
      html += `</div></div>`;
    }
    if (!entries.length) html += `<p class="detail-subtitle">No lore entries match the current filters.</p>`;
    els.browserPane.innerHTML = html;
  }

  function renderRelationshipWeb() {
    const chars = state.data.characters;
    const positions = {
      char_hero: [340, 250],
      char_sidekick: [220, 175],
      char_brother: [460, 165],
      char_love_interest: [195, 340],
      char_oldest_elder: [105, 255],
      char_scribe_prophet: [340, 80],
      char_fallen_watcher_g1: [535, 275],
      char_arvad: [575, 145],
      char_village_scout: [110, 425],
      char_relic_trader: [275, 455],
      char_ark_builder: [470, 430],
      char_forge_herald: [565, 375],
      char_loyal_fairy_lead: [145, 130],
    };

    const fallbackCircle = (idx, total) => {
      const ang = (idx / Math.max(total, 1)) * Math.PI * 2;
      return [340 + Math.cos(ang) * 210, 270 + Math.sin(ang) * 185];
    };

    const nodePos = {};
    chars.forEach((c, i) => {
      nodePos[c.id] = positions[c.id] || fallbackCircle(i, chars.length);
    });

    const activeId = state.selectedId.relationships || "char_hero";
    let edgesSvg = "";

    chars.forEach((c) => {
      const [x1, y1] = nodePos[c.id];
      (c.relationships || []).forEach((rel) => {
        if (!nodePos[rel.targetId]) return;
        const [x2, y2] = nodePos[rel.targetId];
        const isHighlighted = c.id === activeId || rel.targetId === activeId;
        const isAntagonistEdge = c.group === "Antagonists" || byId("characters", rel.targetId)?.group === "Antagonists";
        const stroke = isHighlighted
          ? isAntagonistEdge
            ? "#a774f2"
            : "#4fd1c5"
          : "rgba(200, 155, 84, 0.22)";
        const width = isHighlighted ? 2.6 : 1.2;
        const opacity = isHighlighted ? 0.92 : 0.45;
        edgesSvg += `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${stroke}" stroke-width="${width}" stroke-opacity="${opacity}" />`;
      });
    });

    let nodesSvg = "";
    chars.forEach((c) => {
      const [x, y] = nodePos[c.id];
      const isSelected = c.id === activeId;
      let fill = "#2b2638";
      let stroke = "#c89b54";
      if (c.group === "Core Duo") {
        fill = "#193336";
        stroke = "#4fd1c5";
      } else if (c.group === "Antagonists") {
        fill = "#2d1d3d";
        stroke = "#a774f2";
      } else if (c.group === "The First Vale") {
        fill = "#1e2e24";
        stroke = "#7bb686";
      }
      const r = isSelected ? 26 : 21;
      nodesSvg += `
        <g class="web-node" data-web-node="${esc(c.id)}">
          <circle cx="${x}" cy="${y}" r="${r}" fill="${fill}" stroke="${isSelected ? "#ffffff" : stroke}" stroke-width="${isSelected ? 3 : 2}" />
          <text x="${x}" y="${y + 4}" text-anchor="middle" fill="#f3ede2" font-size="11" font-weight="700">${esc(initials(c.name))}</text>
          <text x="${x}" y="${y + r + 15}" text-anchor="middle" fill="#e5c17b" font-size="11" font-weight="600">${esc(c.name)}</text>
        </g>
      `;
    });

    els.browserPane.innerHTML = `
      <div class="section-header">
        <h2>Character Relationship Web</h2>
        <span>Click any character node to inspect bonds</span>
      </div>
      <div class="web-canvas-wrap">
        <svg class="web-svg" viewBox="0 0 680 520" role="img" aria-label="Character relationship graph">
          ${edgesSvg}
          ${nodesSvg}
        </svg>
        <div class="web-legend">
          <span><i class="legend-dot" style="background:#4fd1c5"></i>Core Duo &amp; Allies</span>
          <span><i class="legend-dot" style="background:#7bb686"></i>The First Vale</span>
          <span><i class="legend-dot" style="background:#c89b54"></i>Mentors &amp; Trilogy</span>
          <span><i class="legend-dot" style="background:#a774f2"></i>Antagonists</span>
        </div>
      </div>
    `;
  }

  function renderThreadsBrowser() {
    const meta = state.data.meta || {};
    const rulesHtml = (meta.namingRules || []).map((r) => `<li>${esc(r)}</li>`).join("");
    const shortlists = meta.shortlists || {};
    const questions = meta.openQuestions || [];

    let html = `
      <div class="section-header">
        <h2>Naming Shortlist &amp; Open Threads</h2>
        <span>${questions.length} open items</span>
      </div>

      <div class="detail-block">
        <h3>Joshua's Naming Rules</h3>
        <ul style="margin:0;padding-left:18px;color:var(--text-main);font-size:0.9rem;">${rulesHtml}</ul>
        <div class="kv-grid" style="margin-top:12px;">
          <div class="kv-item"><h4>Hero Shortlist (1 Syllable)</h4><p>${esc((shortlists.hero || []).join(", "))}</p></div>
          <div class="kv-item"><h4>Sidekick (2 Syllables)</h4><p>${esc((shortlists.sidekick || []).join(", "))}</p></div>
          <div class="kv-item"><h4>Working Titles</h4><p>${esc((shortlists.titles || []).join(" | "))}</p></div>
        </div>
      </div>

      <div class="stack-list">
    `;

    questions.forEach((q) => {
      const selected = state.selectedId.threads === q.id ? "selected" : "";
      html += `
        <article class="list-card ${selected}" data-select="threads:${esc(q.id)}">
          <div class="list-card-head">
            <h4 class="list-card-title">${esc(q.topic)}</h4>
            <span class="badge badge-draft">${esc(q.priority || "Open")}</span>
          </div>
          <p>${esc(q.question)}</p>
        </article>
      `;
    });
    html += `</div>`;
    els.browserPane.innerHTML = html;
  }

  /* ---------------- DETAIL INSPECTOR ---------------- */

  function renderDetail() {
    const tab = state.activeTab;
    if (tab === "characters") return renderCharacterDetail(state.selectedId.characters);
    if (tab === "storybook") return renderBeatDetail(state.selectedId.storybook);
    if (tab === "world") return renderWorldDetail(state.selectedId.world);
    if (tab === "lore") return renderLoreDetail(state.selectedId.lore);
    if (tab === "relationships") return renderRelationshipInspector(state.selectedId.relationships);
    if (tab === "threads") return renderThreadInspector();
  }

  function renderCharacterDetail(id) {
    const c = byId("characters", id) || state.data.characters[0];
    if (!c) {
      els.detailPane.innerHTML = `<p class="detail-subtitle">No character selected.</p>`;
      return;
    }
    state.selectedId.characters = c.id;
    if (state.editing) return renderCharacterEditor(c);

    const beat = byId("story_beats", c.unlockBeat);
    const activeImg = resolveArtPath(state.showTurnaround && c.turnaround ? c.turnaround : c.portrait);

    const mediaBlock = activeImg
      ? `<div class="showcase-img-box"><img src="${esc(activeImg)}" alt="${esc(c.name)} art" /></div>`
      : `<div class="showcase-placeholder"><strong>${esc(initials(c.name))}</strong><span>Concept Art Pending<br/>${esc(c.promptRef || "")}</span></div>`;

    const turnaroundBtn = c.turnaround
      ? `<button class="btn btn-grace" data-action="toggle-turnaround">${state.showTurnaround ? "Show Portrait" : "View 4-View Turnaround"}</button>`
      : "";

    const shortlistChips = (c.shortlistNames || []).length
      ? `<div class="chip-row">${c.shortlistNames.map((n) => `<span class="chip grace">Shortlist: ${esc(n)}</span>`).join("")}</div>`
      : "";

    const vp = c.voiceProfile || null;
    const isMute = vp && String(vp.vocalType || "").trim().startsWith("Mute");
    const sampleHeading = isMute ? "Silent Acting Beats" : "Sample Voice &amp; Banter";

    const voiceBlock = vp
      ? `
      <div class="detail-block">
        <h3>Voice &amp; Performance Direction</h3>
        <div class="kv-grid">
          <div class="kv-item"><h4>Vocal Type</h4><p>${esc(vp.vocalType || "TBD")}</p></div>
          <div class="kv-item"><h4>Cadence &amp; Tone</h4><p>${esc(vp.cadenceAndTone || "TBD")}</p></div>
          <div class="kv-item"><h4>Sound Palette</h4><p>${esc(vp.soundPalette || "TBD")}</p></div>
          <div class="kv-item"><h4>Acting Notes</h4><p>${esc(vp.actingNotes || "TBD")}</p></div>
        </div>
      </div>`
      : "";

    const sampleQuotes = (c.sampleLines || [])
      .map((line) => `<blockquote class="quote-item">${isMute ? esc(line) : `"${esc(line)}"`}</blockquote>`)
      .join("");

    const relCards = (c.relationships || [])
      .map((r) => {
        const target = byId("characters", r.targetId);
        return `
          <div class="rel-card" data-jump="characters:${esc(r.targetId)}">
            <div class="rel-card-head">
              <strong>&rarr; ${esc(target ? target.name : r.targetId)}</strong>
              <span>${esc(r.label)}</span>
            </div>
            <p>${esc(r.detail)}</p>
          </div>
        `;
      })
      .join("");

    const arc = c.trilogyArc || {};
    const appearBeats = state.data.story_beats
      .filter((b) => (b.characters || []).includes(c.id))
      .map((b) => `<span class="chip clickable" data-jump="storybook:${esc(b.id)}">Beat ${esc(b.order)}: ${esc(b.title)}</span>`)
      .join("");

    els.detailPane.innerHTML = `
      <div class="detail-header">
        <div class="detail-title-wrap">
          <div class="chip-row" style="margin-top:0;margin-bottom:6px;">
            ${statusBadge(c.status)}
            <span class="chip">${esc(c.group)}</span>
            ${beat ? `<span class="chip clickable" data-jump="storybook:${esc(beat.id)}">Unlocks: ${esc(beat.title)}</span>` : ""}
          </div>
          <h2>${esc(c.name)}</h2>
          <p class="detail-subtitle">${esc(c.workingTitle || c.archetype)}</p>
          ${shortlistChips}
        </div>
        <div class="detail-actions">
          ${turnaroundBtn}
          ${editBtnHtml()}
        </div>
      </div>

      <div class="hero-showcase ${state.showTurnaround && c.turnaround ? "full-turnaround" : ""}">
        ${mediaBlock}
        <div>
          <p style="margin-top:0;color:var(--bronze-bright);font-weight:600;">${esc(c.tagline)}</p>
          <p style="font-size:0.9rem;color:var(--text-main);">${esc(c.summary)}</p>
          <div class="chip-row">${(c.tags || []).map((t) => `<span class="chip">${esc(t)}</span>`).join("")}</div>
        </div>
      </div>

      <div class="detail-block">
        <div class="kv-grid">
          <div class="kv-item"><h4>Archetype</h4><p>${esc(c.archetype)}</p></div>
          <div class="kv-item"><h4>Core Want</h4><p>${esc(c.coreWant)}</p></div>
          <div class="kv-item"><h4>Tension / Flaw</h4><p>${esc(c.flawOrTension)}</p></div>
          <div class="kv-item"><h4>Personality</h4><p>${esc(c.personality)}</p></div>
        </div>
      </div>

      <div class="detail-block">
        <h3>Visual Hooks &amp; Art Pipeline</h3>
        <p>${esc(c.visualHooks)}</p>
        <p style="margin-top:8px;font-size:0.82rem;color:var(--bronze);"><strong>Prompt / Asset Ref:</strong> ${esc(c.promptRef)}</p>
      </div>

      <div class="detail-block">
        <h3>Gameplay Role</h3>
        <p>${esc(c.gameplayRole)}</p>
      </div>

      ${voiceBlock}

      ${sampleQuotes ? `<div class="detail-block"><h3>${sampleHeading}</h3><div class="quote-list">${sampleQuotes}</div></div>` : ""}

      <div class="detail-block">
        <h3>Trilogy Arc</h3>
        <div class="trilogy-grid">
          <div class="trilogy-col"><h4>Game 1</h4><p>${esc(arc.game1 || "TBD")}</p></div>
          <div class="trilogy-col"><h4>Game 2</h4><p>${esc(arc.game2 || "TBD")}</p></div>
          <div class="trilogy-col"><h4>Game 3</h4><p>${esc(arc.game3 || "TBD")}</p></div>
        </div>
      </div>

      <div class="detail-block">
        <h3>Relationships (${(c.relationships || []).length})</h3>
        ${relCards || `<p class="detail-subtitle">No relationships mapped yet.</p>`}
      </div>

      <div class="detail-block">
        <h3>Storybook Appearances</h3>
        <div class="chip-row">${appearBeats || `<span class="detail-subtitle">Not attached to a beat yet.</span>`}</div>
      </div>
    `;
  }

  function renderCharacterEditor(c) {
    const arc = c.trilogyArc || {};
    const charOptions = state.data.characters
      .filter((other) => other.id !== c.id)
      .map((other) => `<option value="${esc(other.id)}">${esc(other.name)}</option>`)
      .join("");
    const beatOptions = state.data.story_beats
      .map((b) => `<option value="${esc(b.id)}" ${b.id === c.unlockBeat ? "selected" : ""}>${esc(b.order)}. ${esc(b.title)}</option>`)
      .join("");

    const relRows = (c.relationships || [])
      .map(
        (r, idx) => `
        <div class="rel-editor-row" data-rel-index="${idx}">
          <select class="rel-target">${state.data.characters
            .filter((o) => o.id !== c.id)
            .map((o) => `<option value="${esc(o.id)}" ${o.id === r.targetId ? "selected" : ""}>${esc(o.name)}</option>`)
            .join("")}</select>
          <input type="text" class="rel-label" value="${esc(r.label)}" placeholder="Bond label" />
          <input type="text" class="rel-detail" value="${esc(r.detail)}" placeholder="Detail" />
          <button type="button" class="btn btn-danger" data-remove-rel="${idx}">&times;</button>
        </div>
      `
      )
      .join("");

    els.detailPane.innerHTML = `
      <div class="detail-header">
        <div class="detail-title-wrap">
          <h2>Edit Character: ${esc(c.name)}</h2>
          <p class="detail-subtitle">Saves directly to <code>codex/data/characters.json</code></p>
        </div>
        <div class="detail-actions">
          <button class="btn btn-ghost" data-action="cancel-edit">Cancel</button>
        </div>
      </div>

      <form id="character-edit-form" class="editor-form">
        <div class="field-row">
          <div class="field"><label>Name</label><input name="name" value="${esc(c.name)}" required /></div>
          <div class="field"><label>Working Title</label><input name="workingTitle" value="${esc(c.workingTitle)}" /></div>
        </div>
        <div class="field-row">
          <div class="field"><label>Group</label>
            <select name="group">${CHARACTER_GROUPS.map((g) => `<option ${g === c.group ? "selected" : ""}>${esc(g)}</option>`).join("")}</select>
          </div>
          <div class="field"><label>Status</label>
            <select name="status">${["Locked", "Draft", "Proposal"].map((s) => `<option ${s === c.status ? "selected" : ""}>${s}</option>`).join("")}</select>
          </div>
        </div>
        <div class="field-row">
          <div class="field"><label>Archetype</label><input name="archetype" value="${esc(c.archetype)}" /></div>
          <div class="field"><label>Unlock Beat</label><select name="unlockBeat">${beatOptions}</select></div>
        </div>
        <div class="field-row">
          <div class="field"><label>Name Shortlist (comma separated)</label><input name="shortlistNames" value="${esc((c.shortlistNames || []).join(", "))}" /></div>
          <div class="field"><label>Tags (comma separated)</label><input name="tags" value="${esc((c.tags || []).join(", "))}" /></div>
        </div>
        <div class="field"><label>Tagline</label><input name="tagline" value="${esc(c.tagline)}" /></div>
        <div class="field"><label>Summary</label><textarea name="summary">${esc(c.summary)}</textarea></div>
        <div class="field"><label>Visual Hooks</label><textarea name="visualHooks">${esc(c.visualHooks)}</textarea></div>
        <div class="field"><label>Prompt / Asset Reference</label><input name="promptRef" value="${esc(c.promptRef)}" /></div>
        <div class="field-row">
          <div class="field"><label>Core Want</label><textarea name="coreWant">${esc(c.coreWant)}</textarea></div>
          <div class="field"><label>Tension / Flaw</label><textarea name="flawOrTension">${esc(c.flawOrTension)}</textarea></div>
        </div>
        <div class="field"><label>Personality</label><textarea name="personality">${esc(c.personality)}</textarea></div>
        <div class="field"><label>Gameplay Role</label><textarea name="gameplayRole">${esc(c.gameplayRole)}</textarea></div>
        <div class="detail-block">
          <h3 style="margin-top:0;">Voice &amp; Sound Direction</h3>
          <div class="field-row">
            <div class="field"><label>Vocal Type</label><input name="vocalType" value="${esc((c.voiceProfile || {}).vocalType || "")}" /></div>
            <div class="field"><label>Cadence &amp; Tone</label><input name="cadenceAndTone" value="${esc((c.voiceProfile || {}).cadenceAndTone || "")}" /></div>
          </div>
          <div class="field-row" style="margin-top:10px;">
            <div class="field"><label>Sound Palette</label><input name="soundPalette" value="${esc((c.voiceProfile || {}).soundPalette || "")}" /></div>
            <div class="field"><label>Acting Notes</label><input name="actingNotes" value="${esc((c.voiceProfile || {}).actingNotes || "")}" /></div>
          </div>
        </div>
        <div class="field"><label>Sample Lines / Acting Beats (one per line)</label><textarea name="sampleLines">${esc((c.sampleLines || []).join("\n"))}</textarea></div>
        <div class="field"><label>Game 1 Arc</label><textarea name="game1">${esc(arc.game1 || "")}</textarea></div>
        <div class="field-row">
          <div class="field"><label>Game 2 Arc</label><textarea name="game2">${esc(arc.game2 || "")}</textarea></div>
          <div class="field"><label>Game 3 Arc</label><textarea name="game3">${esc(arc.game3 || "")}</textarea></div>
        </div>

        <div class="detail-block">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">
            <h3 style="margin:0;">Relationships</h3>
            <button type="button" class="btn btn-grace" id="btn-add-rel" data-char-options="${esc(charOptions)}">+ Add Bond</button>
          </div>
          <div id="rel-editor-list">${relRows}</div>
        </div>

        <div class="detail-actions">
          <button type="submit" class="btn btn-bronze">Save to Disk</button>
          <button type="button" class="btn btn-ghost" data-action="cancel-edit">Cancel</button>
        </div>
      </form>
    `;
  }

  function renderBeatDetail(id) {
    const b = byId("story_beats", id) || state.data.story_beats[0];
    if (!b) {
      els.detailPane.innerHTML = `<p class="detail-subtitle">No beat selected.</p>`;
      return;
    }
    state.selectedId.storybook = b.id;
    if (state.editing) return renderBeatEditor(b);

    const zone = byId("world", b.biomeId);
    const castChips = (b.characters || [])
      .map((cid) => {
        const c = byId("characters", cid);
        return c ? `<span class="chip clickable" data-jump="characters:${esc(c.id)}">${esc(c.name)}</span>` : "";
      })
      .join("");
    const unlockChips = (b.unlocks || [])
      .map((uid) => {
        const u = resolveUnlockChip(uid);
        return u.type
          ? `<span class="chip grace clickable" data-jump="${esc(u.type)}:${esc(u.id)}">${esc(u.label)}</span>`
          : `<span class="chip">${esc(u.label)}</span>`;
      })
      .join("");

    els.detailPane.innerHTML = `
      <div class="detail-header">
        <div class="detail-title-wrap">
          <div class="chip-row" style="margin-top:0;margin-bottom:6px;">
            ${statusBadge(b.status)}
            <span class="chip">${esc(b.game)}</span>
            <span class="chip">${esc(b.act)}</span>
          </div>
          <h2>Beat ${esc(b.order)}: ${esc(b.title)}</h2>
          <p class="detail-subtitle">
            Location: ${zone ? `<span class="chip clickable" data-jump="world:${esc(zone.id)}">${esc(zone.name)}</span>` : esc(b.biomeId || "TBD")}
          </p>
        </div>
        <div class="detail-actions">
          ${editBtnHtml()}
        </div>
      </div>

      <div class="detail-block">
        <h3>Story Summary</h3>
        <p>${esc(b.summary)}</p>
      </div>

      <div class="detail-block">
        <div class="kv-grid">
          <div class="kv-item"><h4>Emotional Turn</h4><p>${esc(b.emotionalTurn)}</p></div>
          <div class="kv-item"><h4>Setups &amp; Payoffs</h4><p>${esc(b.setupsAndPayoffs)}</p></div>
        </div>
      </div>

      <div class="detail-block">
        <h3>Gameplay Hook</h3>
        <p>${esc(b.gameplayHook)}</p>
      </div>

      <div class="detail-block">
        <h3>Cast in This Beat</h3>
        <div class="chip-row">${castChips || `<span class="detail-subtitle">None listed</span>`}</div>
      </div>

      <div class="detail-block">
        <h3>Unlocks in Codex</h3>
        <div class="chip-row">${unlockChips || `<span class="detail-subtitle">No new unlocks flagged</span>`}</div>
      </div>
    `;
  }

  function renderBeatEditor(b) {
    const zoneOpts = state.data.world
      .map((z) => `<option value="${esc(z.id)}" ${z.id === b.biomeId ? "selected" : ""}>${esc(z.name)}</option>`)
      .join("");
    const charChecks = state.data.characters
      .map(
        (c) => `
        <label style="display:inline-flex;align-items:center;gap:5px;margin-right:10px;text-transform:none;font-weight:400;color:var(--text-main);">
          <input type="checkbox" name="beatChars" value="${esc(c.id)}" ${(b.characters || []).includes(c.id) ? "checked" : ""} />
          ${esc(c.name)}
        </label>
      `
      )
      .join("");

    els.detailPane.innerHTML = `
      <div class="detail-header">
        <div class="detail-title-wrap">
          <h2>Edit Beat: ${esc(b.title)}</h2>
          <p class="detail-subtitle">Saves directly to <code>codex/data/story_beats.json</code></p>
        </div>
        <button class="btn btn-ghost" data-action="cancel-edit">Cancel</button>
      </div>
      <form id="beat-edit-form" class="editor-form">
        <div class="field-row">
          <div class="field"><label>Title</label><input name="title" value="${esc(b.title)}" required /></div>
          <div class="field"><label>Act</label><input name="act" value="${esc(b.act)}" /></div>
        </div>
        <div class="field-row">
          <div class="field"><label>Game</label>
            <select name="game">${["Game 1", "Game 2", "Game 3"].map((g) => `<option ${g === b.game ? "selected" : ""}>${g}</option>`).join("")}</select>
          </div>
          <div class="field"><label>Order</label><input type="number" name="order" value="${esc(b.order)}" /></div>
        </div>
        <div class="field-row">
          <div class="field"><label>Biome / Zone</label><select name="biomeId">${zoneOpts}</select></div>
          <div class="field"><label>Status</label>
            <select name="status">${["Locked", "Draft", "Proposal"].map((s) => `<option ${s === b.status ? "selected" : ""}>${s}</option>`).join("")}</select>
          </div>
        </div>
        <div class="field"><label>Story Summary</label><textarea name="summary">${esc(b.summary)}</textarea></div>
        <div class="field"><label>Emotional Turn</label><textarea name="emotionalTurn">${esc(b.emotionalTurn)}</textarea></div>
        <div class="field"><label>Gameplay Hook</label><textarea name="gameplayHook">${esc(b.gameplayHook)}</textarea></div>
        <div class="field"><label>Setups &amp; Payoffs</label><textarea name="setupsAndPayoffs">${esc(b.setupsAndPayoffs)}</textarea></div>
        <div class="field"><label>Participating Characters</label><div>${charChecks}</div></div>
        <div class="field"><label>Unlocks IDs (comma separated)</label><input name="unlocks" value="${esc((b.unlocks || []).join(", "))}" /></div>
        <div class="detail-actions">
          <button type="submit" class="btn btn-bronze">Save to Disk</button>
          <button type="button" class="btn btn-ghost" data-action="cancel-edit">Cancel</button>
        </div>
      </form>
    `;
  }

  function renderWorldDetail(id) {
    const z = byId("world", id) || state.data.world[0];
    if (!z) {
      els.detailPane.innerHTML = `<p class="detail-subtitle">No region selected.</p>`;
      return;
    }
    state.selectedId.world = z.id;
    if (state.editing) return renderWorldEditor(z);

    const beat = byId("story_beats", z.unlockBeat);
    const linkedBeats = state.data.story_beats
      .filter((b) => b.biomeId === z.id)
      .map((b) => `<span class="chip clickable" data-jump="storybook:${esc(b.id)}">Beat ${esc(b.order)}: ${esc(b.title)}</span>`)
      .join("");

    els.detailPane.innerHTML = `
      <div class="detail-header">
        <div class="detail-title-wrap">
          <div class="chip-row" style="margin-top:0;margin-bottom:6px;">
            ${statusBadge(z.status)}
            <span class="chip">${esc(z.biomeType)}</span>
            ${beat ? `<span class="chip grace clickable" data-jump="storybook:${esc(beat.id)}">Unlocks: Beat ${esc(beat.order)}</span>` : ""}
          </div>
          <h2>${esc(z.order)}. ${esc(z.name)}</h2>
          <p class="detail-subtitle">${esc(z.biomeType)}</p>
        </div>
        ${editBtnHtml()}
      </div>

      <div class="detail-block"><h3>Overview</h3><p>${esc(z.summary)}</p></div>
      <div class="detail-block"><h3>Horizon &amp; Sightlines</h3><p>${esc(z.sightlines)}</p></div>
      <div class="detail-block"><h3>Gameplay &amp; PCG Corridor Focus</h3><p>${esc(z.gameplayFocus)}</p></div>
      <div class="detail-block"><h3>Residents &amp; Threats</h3><p>${esc(z.residentsOrThreats)}</p></div>
      <div class="detail-block"><h3>Story Beats Here</h3><div class="chip-row">${linkedBeats || `<span class="detail-subtitle">None linked yet.</span>`}</div></div>
    `;
  }

  function renderWorldEditor(z) {
    const beatOpts = state.data.story_beats
      .map((b) => `<option value="${esc(b.id)}" ${b.id === z.unlockBeat ? "selected" : ""}>${esc(b.order)}. ${esc(b.title)}</option>`)
      .join("");
    els.detailPane.innerHTML = `
      <div class="detail-header">
        <div class="detail-title-wrap"><h2>Edit Region: ${esc(z.name)}</h2></div>
        <button class="btn btn-ghost" data-action="cancel-edit">Cancel</button>
      </div>
      <form id="world-edit-form" class="editor-form">
        <div class="field-row">
          <div class="field"><label>Name</label><input name="name" value="${esc(z.name)}" required /></div>
          <div class="field"><label>Biome Type</label><input name="biomeType" value="${esc(z.biomeType)}" /></div>
        </div>
        <div class="field-row">
          <div class="field"><label>Order</label><input type="number" name="order" value="${esc(z.order)}" /></div>
          <div class="field"><label>Status</label>
            <select name="status">${["Locked", "Draft", "Proposal"].map((s) => `<option ${s === z.status ? "selected" : ""}>${s}</option>`).join("")}</select>
          </div>
        </div>
        <div class="field"><label>Unlock Beat</label><select name="unlockBeat">${beatOpts}</select></div>
        <div class="field"><label>Summary</label><textarea name="summary">${esc(z.summary)}</textarea></div>
        <div class="field"><label>Sightlines</label><textarea name="sightlines">${esc(z.sightlines)}</textarea></div>
        <div class="field"><label>Gameplay Focus</label><textarea name="gameplayFocus">${esc(z.gameplayFocus)}</textarea></div>
        <div class="field"><label>Residents &amp; Threats</label><textarea name="residentsOrThreats">${esc(z.residentsOrThreats)}</textarea></div>
        <div class="detail-actions">
          <button type="submit" class="btn btn-bronze">Save to Disk</button>
          <button type="button" class="btn btn-ghost" data-action="cancel-edit">Cancel</button>
        </div>
      </form>
    `;
  }

  function renderLoreDetail(id) {
    const l = byId("lore", id) || state.data.lore[0];
    if (!l) {
      els.detailPane.innerHTML = `<p class="detail-subtitle">No lore entry selected.</p>`;
      return;
    }
    state.selectedId.lore = l.id;
    if (state.editing) return renderLoreEditor(l);

    const beat = byId("story_beats", l.unlockBeat);
    const charChips = (l.relatedCharacters || [])
      .map((cid) => {
        const c = byId("characters", cid);
        return c ? `<span class="chip clickable" data-jump="characters:${esc(c.id)}">${esc(c.name)}</span>` : "";
      })
      .join("");

    els.detailPane.innerHTML = `
      <div class="detail-header">
        <div class="detail-title-wrap">
          <div class="chip-row" style="margin-top:0;margin-bottom:6px;">
            ${statusBadge(l.status)}
            <span class="chip">${esc(l.category)}</span>
            ${beat ? `<span class="chip grace clickable" data-jump="storybook:${esc(beat.id)}">Unlocks: ${esc(beat.title)}</span>` : ""}
          </div>
          <h2>${esc(l.title)}</h2>
          <p class="detail-subtitle">${esc(l.summary)}</p>
        </div>
        ${editBtnHtml()}
      </div>

      <div class="detail-block">
        <h3>Knowledge Entry</h3>
        <p style="white-space:pre-line;">${esc(l.body)}</p>
      </div>

      <div class="detail-block">
        <h3>Related Cast</h3>
        <div class="chip-row">${charChips || `<span class="detail-subtitle">None linked</span>`}</div>
      </div>
    `;
  }

  function renderLoreEditor(l) {
    const beatOpts = state.data.story_beats
      .map((b) => `<option value="${esc(b.id)}" ${b.id === l.unlockBeat ? "selected" : ""}>${esc(b.order)}. ${esc(b.title)}</option>`)
      .join("");
    const charChecks = state.data.characters
      .map(
        (c) => `
        <label style="display:inline-flex;align-items:center;gap:5px;margin-right:10px;text-transform:none;font-weight:400;color:var(--text-main);">
          <input type="checkbox" name="loreChars" value="${esc(c.id)}" ${(l.relatedCharacters || []).includes(c.id) ? "checked" : ""} />
          ${esc(c.name)}
        </label>
      `
      )
      .join("");

    els.detailPane.innerHTML = `
      <div class="detail-header">
        <div class="detail-title-wrap"><h2>Edit Lore: ${esc(l.title)}</h2></div>
        <button class="btn btn-ghost" data-action="cancel-edit">Cancel</button>
      </div>
      <form id="lore-edit-form" class="editor-form">
        <div class="field-row">
          <div class="field"><label>Title</label><input name="title" value="${esc(l.title)}" required /></div>
          <div class="field"><label>Category</label><input name="category" value="${esc(l.category)}" /></div>
        </div>
        <div class="field-row">
          <div class="field"><label>Unlock Beat</label><select name="unlockBeat">${beatOpts}</select></div>
          <div class="field"><label>Status</label>
            <select name="status">${["Locked", "Draft", "Proposal"].map((s) => `<option ${s === l.status ? "selected" : ""}>${s}</option>`).join("")}</select>
          </div>
        </div>
        <div class="field"><label>Summary</label><input name="summary" value="${esc(l.summary)}" /></div>
        <div class="field"><label>Lore Body</label><textarea style="min-height:150px;" name="body">${esc(l.body)}</textarea></div>
        <div class="field"><label>Related Characters</label><div>${charChecks}</div></div>
        <div class="detail-actions">
          <button type="submit" class="btn btn-bronze">Save to Disk</button>
          <button type="button" class="btn btn-ghost" data-action="cancel-edit">Cancel</button>
        </div>
      </form>
    `;
  }

  function renderRelationshipInspector(id) {
    const c = byId("characters", id) || state.data.characters[0];
    if (!c) return;
    state.selectedId.relationships = c.id;

    const outgoing = (c.relationships || [])
      .map((r) => {
        const t = byId("characters", r.targetId);
        return `
          <div class="rel-card" data-web-node="${esc(r.targetId)}">
            <div class="rel-card-head"><strong>${esc(c.name)} &rarr; ${esc(t ? t.name : r.targetId)}</strong><span>${esc(r.label)}</span></div>
            <p>${esc(r.detail)}</p>
          </div>
        `;
      })
      .join("");

    const incoming = [];
    state.data.characters.forEach((other) => {
      if (other.id === c.id) return;
      (other.relationships || []).forEach((r) => {
        if (r.targetId === c.id) {
          incoming.push({ from: other, rel: r });
        }
      });
    });

    const incomingHtml = incoming
      .map(
        ({ from, rel }) => `
        <div class="rel-card" data-web-node="${esc(from.id)}">
          <div class="rel-card-head"><strong>${esc(from.name)} &rarr; ${esc(c.name)}</strong><span>${esc(rel.label)}</span></div>
          <p>${esc(rel.detail)}</p>
        </div>
      `
      )
      .join("");

    els.detailPane.innerHTML = `
      <div class="detail-header">
        <div class="detail-title-wrap">
          <h2>${esc(c.name)} — Bond Explorer</h2>
          <p class="detail-subtitle">${esc(c.archetype)}</p>
        </div>
        <button class="btn btn-bronze" data-jump="characters:${esc(c.id)}">Open Character Sheet</button>
      </div>
      <div class="detail-block">
        <h3>Outgoing Bonds (${(c.relationships || []).length})</h3>
        ${outgoing || `<p class="detail-subtitle">None listed.</p>`}
      </div>
      <div class="detail-block">
        <h3>Incoming Views (${incoming.length})</h3>
        ${incomingHtml || `<p class="detail-subtitle">No other characters reference this one yet.</p>`}
      </div>
    `;
  }

  function renderThreadInspector() {
    const questions = state.data.meta.openQuestions || [];
    const q = questions.find((x) => x.id === state.selectedId.threads) || questions[0];
    if (!q) {
      els.detailPane.innerHTML = `<p class="detail-subtitle">No open questions.</p>`;
      return;
    }
    state.selectedId.threads = q.id;
    if (state.readOnly) {
      els.detailPane.innerHTML = `
        <div class="detail-header">
          <div class="detail-title-wrap">
            <div class="chip-row" style="margin-top:0;margin-bottom:6px;">
              <span class="chip">${esc(q.priority || "Open")}</span>
            </div>
            <h2>${esc(q.topic)}</h2>
            <p class="detail-subtitle">Open Design Thread (Read-only Web Codex)</p>
          </div>
        </div>
        <div class="detail-block"><h3>Question</h3><p>${esc(q.question)}</p></div>
        <div class="detail-block"><h3>Notes</h3><p>${esc(q.notes || "No notes yet.")}</p></div>
      `;
      return;
    }
    els.detailPane.innerHTML = `
      <div class="detail-header">
        <div class="detail-title-wrap">
          <h2>Edit Open Thread: ${esc(q.topic)}</h2>
          <p class="detail-subtitle">Update or resolve directly in <code>codex/data/meta.json</code></p>
        </div>
      </div>
      <form id="thread-edit-form" class="editor-form">
        <div class="field-row">
          <div class="field"><label>Topic</label><input name="topic" value="${esc(q.topic)}" required /></div>
          <div class="field"><label>Priority</label>
            <select name="priority">${["High", "Medium", "Low", "Resolved"].map((p) => `<option ${p === q.priority ? "selected" : ""}>${p}</option>`).join("")}</select>
          </div>
        </div>
        <div class="field"><label>Question</label><textarea name="question">${esc(q.question)}</textarea></div>
        <div class="field"><label>Notes</label><textarea name="notes">${esc(q.notes)}</textarea></div>
        <div class="detail-actions">
          <button type="submit" class="btn btn-bronze">Save Thread</button>
        </div>
      </form>
    `;
  }

  /* ---------------- MODAL: + NEW ENTRY ---------------- */

  function openNewEntryModal() {
    if (state.readOnly) return;
    const zoneOpts = state.data.world.map((z) => `<option value="${esc(z.id)}">${esc(z.name)}</option>`).join("");
    const beatOpts = state.data.story_beats.map((b) => `<option value="${esc(b.id)}">${esc(b.order)}. ${esc(b.title)}</option>`).join("");

    els.newEntryForm.innerHTML = `
      <div class="field">
        <label>Entry Type</label>
        <select id="new-entry-type" name="entryType">
          <option value="character">Character</option>
          <option value="beat">Story Beat</option>
          <option value="world">World Region</option>
          <option value="lore">Lore / Creature Entry</option>
        </select>
      </div>
      <div id="new-entry-fields"></div>
      <div class="detail-actions">
        <button type="submit" class="btn btn-bronze">Create &amp; Save</button>
        <button type="button" id="modal-cancel" class="btn btn-ghost">Cancel</button>
      </div>
    `;

    const renderDynamicFields = (kind) => {
      const box = document.getElementById("new-entry-fields");
      if (kind === "character") {
        box.innerHTML = `
          <div class="field-row">
            <div class="field"><label>Name</label><input name="name" required placeholder="e.g. Village Blacksmith" /></div>
            <div class="field"><label>Group</label><select name="group">${CHARACTER_GROUPS.map((g) => `<option>${esc(g)}</option>`).join("")}</select></div>
          </div>
          <div class="field"><label>Archetype</label><input name="archetype" placeholder="e.g. Grizzled Mentor / Comic Foil" /></div>
          <div class="field"><label>Tagline</label><input name="tagline" placeholder="One punchy sentence" /></div>
          <div class="field"><label>Summary</label><textarea name="summary" placeholder="Who they are and why they matter"></textarea></div>
          <div class="field"><label>Unlock Beat</label><select name="unlockBeat">${beatOpts}</select></div>
        `;
      } else if (kind === "beat") {
        box.innerHTML = `
          <div class="field-row">
            <div class="field"><label>Beat Title</label><input name="title" required placeholder="e.g. Bridge Ambush at Dusk" /></div>
            <div class="field"><label>Game</label><select name="game"><option>Game 1</option><option>Game 2</option><option>Game 3</option></select></div>
          </div>
          <div class="field-row">
            <div class="field"><label>Act</label><input name="act" value="Act II — Crossing the Threshold" /></div>
            <div class="field"><label>Biome</label><select name="biomeId">${zoneOpts}</select></div>
          </div>
          <div class="field"><label>Summary</label><textarea name="summary"></textarea></div>
          <div class="field"><label>Gameplay Hook</label><input name="gameplayHook" /></div>
        `;
      } else if (kind === "world") {
        box.innerHTML = `
          <div class="field-row">
            <div class="field"><label>Region Name</label><input name="name" required placeholder="e.g. Whispering Reeds" /></div>
            <div class="field"><label>Biome Type</label><input name="biomeType" placeholder="e.g. Marsh Open Corridor" /></div>
          </div>
          <div class="field"><label>Summary</label><textarea name="summary"></textarea></div>
          <div class="field"><label>Gameplay Focus</label><input name="gameplayFocus" /></div>
        `;
      } else {
        box.innerHTML = `
          <div class="field-row">
            <div class="field"><label>Lore Title</label><input name="title" required placeholder="e.g. Standing Stones" /></div>
            <div class="field"><label>Category</label><input name="category" value="Core Mythos" /></div>
          </div>
          <div class="field"><label>Short Summary</label><input name="summary" /></div>
          <div class="field"><label>Lore Body</label><textarea name="body"></textarea></div>
        `;
      }
    };

    renderDynamicFields("character");
    document.getElementById("new-entry-type").addEventListener("change", (e) => renderDynamicFields(e.target.value));
    document.getElementById("modal-cancel").addEventListener("click", closeNewEntryModal);
    els.modalBackdrop.classList.remove("hidden");
  }

  function closeNewEntryModal() {
    els.modalBackdrop.classList.add("hidden");
  }

  function slugId(prefix, title) {
    const clean = String(title || "entry")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "_")
      .replace(/^_+|_+$/g, "")
      .slice(0, 32);
    return `${prefix}_${clean || "new"}_${Date.now().toString(36).slice(-4)}`;
  }

  /* ---------------- EVENT WIRING ---------------- */

  document.querySelectorAll(".nav-item").forEach((btn) => {
    btn.addEventListener("click", () => {
      jumpTo(btn.dataset.tab, null);
    });
  });

  document.querySelectorAll("[data-game-filter]").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.gameFilter = btn.dataset.gameFilter;
      document.querySelectorAll("[data-game-filter]").forEach((b) => b.classList.toggle("active", b === btn));
      renderAll();
    });
  });

  els.statusFilter.addEventListener("change", (e) => {
    state.statusFilter = e.target.value;
    renderAll();
  });

  els.searchInput.addEventListener("input", (e) => {
    state.search = e.target.value;
    renderBrowser();
  });

  els.btnNewEntry.addEventListener("click", openNewEntryModal);
  if (els.btnExportMd) {
    els.btnExportMd.addEventListener("click", (e) => {
      if (!state.readOnly) return;
      e.preventDefault();
      const md = buildMarkdownExport();
      const blob = new Blob([md], { type: "text/markdown;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "Forgotten_Testament_Storybook.md";
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    });
  }
  els.modalClose.addEventListener("click", closeNewEntryModal);
  els.modalBackdrop.addEventListener("click", (e) => {
    if (e.target === els.modalBackdrop) closeNewEntryModal();
  });

  els.newEntryForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    const kind = fd.get("entryType");

    if (kind === "character") {
      const name = String(fd.get("name") || "").trim();
      const entry = {
        id: slugId("char", name),
        name,
        workingTitle: name,
        shortlistNames: [],
        group: String(fd.get("group") || "The First Vale"),
        archetype: String(fd.get("archetype") || "Supporting Cast"),
        status: "Draft",
        portrait: null,
        turnaround: null,
        promptRef: "Needs Nano Banana Pro 3 prompt",
        unlockBeat: String(fd.get("unlockBeat") || "beat_g1_02"),
        tagline: String(fd.get("tagline") || ""),
        summary: String(fd.get("summary") || ""),
        visualHooks: "5-head stylized pseudo-human proportions, swept elf-like ears, open-toed strapped leather sandals.",
        personality: "",
        coreWant: "",
        flawOrTension: "",
        gameplayRole: "",
        sampleLines: [],
        trilogyArc: { game1: "", game2: "", game3: "" },
        relationships: [],
        tags: ["New"],
      };
      state.data.characters.push(entry);
      await saveCollection("characters");
      closeNewEntryModal();
      jumpTo("characters", entry.id);
    } else if (kind === "beat") {
      const title = String(fd.get("title") || "").trim();
      const nextOrder = state.data.story_beats.reduce((m, b) => Math.max(m, Number(b.order) || 0), 0) + 1;
      const entry = {
        id: slugId("beat", title),
        game: String(fd.get("game") || "Game 1"),
        act: String(fd.get("act") || "Act II"),
        order: nextOrder,
        title,
        biomeId: String(fd.get("biomeId") || "zone_first_vale"),
        characters: [],
        summary: String(fd.get("summary") || ""),
        emotionalTurn: "",
        gameplayHook: String(fd.get("gameplayHook") || ""),
        setupsAndPayoffs: "",
        unlocks: [],
        status: "Draft",
      };
      state.data.story_beats.push(entry);
      await saveCollection("story_beats");
      closeNewEntryModal();
      jumpTo("storybook", entry.id);
    } else if (kind === "world") {
      const name = String(fd.get("name") || "").trim();
      const nextOrder = state.data.world.reduce((m, z) => Math.max(m, Number(z.order) || 0), 0) + 1;
      const entry = {
        id: slugId("zone", name),
        order: nextOrder,
        name,
        biomeType: String(fd.get("biomeType") || "Open Corridor"),
        unlockBeat: "beat_g1_03",
        sightlines: "",
        summary: String(fd.get("summary") || ""),
        gameplayFocus: String(fd.get("gameplayFocus") || ""),
        residentsOrThreats: "",
        status: "Draft",
      };
      state.data.world.push(entry);
      await saveCollection("world");
      closeNewEntryModal();
      jumpTo("world", entry.id);
    } else {
      const title = String(fd.get("title") || "").trim();
      const entry = {
        id: slugId("lore", title),
        title,
        category: String(fd.get("category") || "Core Mythos"),
        unlockBeat: "beat_g1_02",
        relatedCharacters: [],
        summary: String(fd.get("summary") || ""),
        body: String(fd.get("body") || ""),
        status: "Draft",
      };
      state.data.lore.push(entry);
      await saveCollection("lore");
      closeNewEntryModal();
      jumpTo("lore", entry.id);
    }
  });

  document.addEventListener("click", (e) => {
    const selectTarget = e.target.closest("[data-select]");
    if (selectTarget) {
      const [tab, id] = selectTarget.dataset.select.split(":");
      state.selectedId[tab] = id;
      state.editing = false;
      state.showTurnaround = false;
      renderAll();
      return;
    }

    const webNode = e.target.closest("[data-web-node]");
    if (webNode) {
      state.selectedId.relationships = webNode.dataset.webNode;
      renderAll();
      return;
    }

    const jumpTarget = e.target.closest("[data-jump]");
    if (jumpTarget) {
      e.stopPropagation();
      const [tab, id] = jumpTarget.dataset.jump.split(":");
      jumpTo(tab, id);
      return;
    }

    const actionEl = e.target.closest("[data-action]");
    if (actionEl) {
      const act = actionEl.dataset.action;
      if (act === "start-edit") {
        if (state.readOnly) return;
        state.editing = true;
        renderDetail();
      } else if (act === "cancel-edit") {
        state.editing = false;
        renderDetail();
      } else if (act === "toggle-turnaround") {
        state.showTurnaround = !state.showTurnaround;
        renderDetail();
      }
      return;
    }

    if (e.target.id === "btn-add-rel") {
      const list = document.getElementById("rel-editor-list");
      const currentChar = byId("characters", state.selectedId.characters);
      const opts = state.data.characters
        .filter((o) => o.id !== currentChar?.id)
        .map((o) => `<option value="${esc(o.id)}">${esc(o.name)}</option>`)
        .join("");
      const row = document.createElement("div");
      row.className = "rel-editor-row";
      row.innerHTML = `
        <select class="rel-target">${opts}</select>
        <input type="text" class="rel-label" placeholder="Bond label" />
        <input type="text" class="rel-detail" placeholder="Detail" />
        <button type="button" class="btn btn-danger" data-remove-rel="new">&times;</button>
      `;
      list.appendChild(row);
      return;
    }

    const removeRel = e.target.closest("[data-remove-rel]");
    if (removeRel) {
      removeRel.closest(".rel-editor-row").remove();
    }
  });

  els.detailPane.addEventListener("submit", async (e) => {
    e.preventDefault();
    const form = e.target;
    const fd = new FormData(form);

    if (form.id === "character-edit-form") {
      const c = byId("characters", state.selectedId.characters);
      if (!c) return;
      c.name = String(fd.get("name") || "").trim();
      c.workingTitle = String(fd.get("workingTitle") || "").trim();
      c.group = String(fd.get("group") || "Core Duo");
      c.status = String(fd.get("status") || "Draft");
      c.archetype = String(fd.get("archetype") || "").trim();
      c.unlockBeat = String(fd.get("unlockBeat") || "");
      c.shortlistNames = String(fd.get("shortlistNames") || "")
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);
      c.tags = String(fd.get("tags") || "")
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);
      c.tagline = String(fd.get("tagline") || "").trim();
      c.summary = String(fd.get("summary") || "").trim();
      c.visualHooks = String(fd.get("visualHooks") || "").trim();
      c.promptRef = String(fd.get("promptRef") || "").trim();
      c.coreWant = String(fd.get("coreWant") || "").trim();
      c.flawOrTension = String(fd.get("flawOrTension") || "").trim();
      c.personality = String(fd.get("personality") || "").trim();
      c.gameplayRole = String(fd.get("gameplayRole") || "").trim();
      c.voiceProfile = {
        vocalType: String(fd.get("vocalType") || "").trim(),
        cadenceAndTone: String(fd.get("cadenceAndTone") || "").trim(),
        soundPalette: String(fd.get("soundPalette") || "").trim(),
        actingNotes: String(fd.get("actingNotes") || "").trim(),
      };
      c.sampleLines = String(fd.get("sampleLines") || "")
        .split(/\r?\n/)
        .map((s) => s.trim())
        .filter(Boolean);
      c.trilogyArc = {
        game1: String(fd.get("game1") || "").trim(),
        game2: String(fd.get("game2") || "").trim(),
        game3: String(fd.get("game3") || "").trim(),
      };
      c.relationships = Array.from(form.querySelectorAll(".rel-editor-row"))
        .map((row) => ({
          targetId: row.querySelector(".rel-target").value,
          label: row.querySelector(".rel-label").value.trim(),
          detail: row.querySelector(".rel-detail").value.trim(),
        }))
        .filter((r) => r.targetId && (r.label || r.detail));

      if (await saveCollection("characters")) {
        state.editing = false;
        renderAll();
      }
    } else if (form.id === "beat-edit-form") {
      const b = byId("story_beats", state.selectedId.storybook);
      if (!b) return;
      b.title = String(fd.get("title") || "").trim();
      b.act = String(fd.get("act") || "").trim();
      b.game = String(fd.get("game") || "Game 1");
      b.order = Number(fd.get("order") || b.order);
      b.biomeId = String(fd.get("biomeId") || "");
      b.status = String(fd.get("status") || "Draft");
      b.summary = String(fd.get("summary") || "").trim();
      b.emotionalTurn = String(fd.get("emotionalTurn") || "").trim();
      b.gameplayHook = String(fd.get("gameplayHook") || "").trim();
      b.setupsAndPayoffs = String(fd.get("setupsAndPayoffs") || "").trim();
      b.characters = fd.getAll("beatChars").map(String);
      b.unlocks = String(fd.get("unlocks") || "")
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);

      if (await saveCollection("story_beats")) {
        state.editing = false;
        renderAll();
      }
    } else if (form.id === "world-edit-form") {
      const z = byId("world", state.selectedId.world);
      if (!z) return;
      z.name = String(fd.get("name") || "").trim();
      z.biomeType = String(fd.get("biomeType") || "").trim();
      z.order = Number(fd.get("order") || z.order);
      z.status = String(fd.get("status") || "Draft");
      z.unlockBeat = String(fd.get("unlockBeat") || "");
      z.summary = String(fd.get("summary") || "").trim();
      z.sightlines = String(fd.get("sightlines") || "").trim();
      z.gameplayFocus = String(fd.get("gameplayFocus") || "").trim();
      z.residentsOrThreats = String(fd.get("residentsOrThreats") || "").trim();

      if (await saveCollection("world")) {
        state.editing = false;
        renderAll();
      }
    } else if (form.id === "lore-edit-form") {
      const l = byId("lore", state.selectedId.lore);
      if (!l) return;
      l.title = String(fd.get("title") || "").trim();
      l.category = String(fd.get("category") || "").trim();
      l.unlockBeat = String(fd.get("unlockBeat") || "");
      l.status = String(fd.get("status") || "Draft");
      l.summary = String(fd.get("summary") || "").trim();
      l.body = String(fd.get("body") || "").trim();
      l.relatedCharacters = fd.getAll("loreChars").map(String);

      if (await saveCollection("lore")) {
        state.editing = false;
        renderAll();
      }
    } else if (form.id === "thread-edit-form") {
      const q = (state.data.meta.openQuestions || []).find((x) => x.id === state.selectedId.threads);
      if (!q) return;
      q.topic = String(fd.get("topic") || "").trim();
      q.priority = String(fd.get("priority") || "Low");
      q.question = String(fd.get("question") || "").trim();
      q.notes = String(fd.get("notes") || "").trim();

      if (await saveCollection("meta")) {
        renderAll();
      }
    }
  });

  loadCodex();
})();
