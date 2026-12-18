const REGIONS = [
  { code: "Z0", act: "Prologue", name: "Cradle Isle", gate: "Start Isle", collectables: "5 Grace | 110 Relics | 10 Lights", loop: "Onboarding gauntlet covering double-jump sea-stacks, crouch tunnels, ledge grabs, all 3 Grace Wells, and a Bronze Time-Trial Sprint.", lore: "Offshore Firstborn sanctum overlooking the distant mainland Cloud Spire — last quiet training ground before giants raid The First Vale." },
  { code: "H1", act: "Act I", name: "The First Vale", gate: "Hub 1", collectables: "3 Grace | 90 Relics | 7 Lights", loop: "Home sanctuary with Standing Stones, Relic-trading villagers, Sun-Archway vista, and the Sanctuary Warp Ring.", lore: "Peaceful pastoral hollow where Oldest Elder, Vale Herbalist, and The Scribe-Prophet shelter the surviving Firstborn bloodline." },
  { code: "B1", act: "Act I", name: "Sunlit Shore", gate: "Free", collectables: "6 Grace | 120 Relics | 7 Lights", loop: "Wide-open sandy cove featuring Swift Grace sprints up headland dunes, coastal sea-stack pillars, and climbable cliffs.", lore: "Former Watcher landing bay scarred cleanly by carved bronze grips left above rising pre-Flood tides." },
  { code: "B2", act: "Act I", name: "Giant Cedar Woods", gate: "Free", collectables: "6 Grace | 120 Relics | 7 Lights", loop: "Colossal ancient cedars wrapped in spiral bark ramps, high canopy bridges, and bounce-fern vertical shortcuts.", lore: "First-Age old-growth valley where Watcher timber crews felled giant trees for floating citadel struts." },
  { code: "B3", act: "Act I", name: "Verdant Gorge (+Boss 1)", gate: "Free", collectables: "6 Grace | 120 Relics | 7 Lights", loop: "Moss-stone aqueducts and vine plinths leading to Boss 1: Root-Blight Colossus (3 phases — shockwave ring dodge & weakpoint punish).", lore: "Corrupted canyon blocking the northern pass where giants hauled the Hero's younger brother away." },
  { code: "M1", act: "Act I", name: "Redrock Canyon (Mount 1)", gate: "15 Grace Gate", collectables: "5 Grace | 100 Relics | 7 Lights", loop: "High-speed Sun-Skimmer Hover-Skiff run across crimson magma beds, threading cyan Cooling Rings and Start/Finish Time-Trial arches.", lore: "Magic-Tech carved basalt aqueduct repurposed into an atmospheric canyon causeway linking lowland vales to Stonehearth." },
  { code: "H2", act: "Act II", name: "Stonehearth Crossing", gate: "Hub 2", collectables: "3 Grace | 90 Relics | 7 Lights", loop: "Four-way stone crossroads connecting Sunken Basin (West), Reed Marshes (East), Sunken Sanctum (North), and Basalt Conduit (NE).", lore: "Elevated Watcher masonry junction guarded by Master Mason's Hearth Braziers." },
  { code: "B4", act: "Act II", name: "The Sunken Basin", gate: "Free", collectables: "7 Grace | 140 Relics | 7 Lights", loop: "Wide-open Hover-Skiff dune bowl built for banked arcs, ring chains, and ramp launches onto the central sandstone mesa.", lore: "Dried pre-Flood reservoir echoing with remnant cooling beacons." },
  { code: "B5", act: "Act II", name: "The Reed Marshes", gate: "Free", collectables: "7 Grace | 140 Relics | 7 Lights", loop: "Bog-skimming High-Strider mount course leaping between crumbling piers, mossy mounds, and stone torii arches.", lore: "Flooded cedar lowlands revealing early signs of rising waters across the First Age." },
  { code: "B6", act: "Act II", name: "The Sunken Sanctum", gate: "Free", collectables: "7 Grace | 140 Relics | 7 Lights", loop: "Timing vault packed with retracting bronze floor spikes, updraft bounce shafts, and ranged Defiler Idol casters.", lore: "Subterranean bronze chamber honoring false-angelic Watcher idols." },
  { code: "M2", act: "Act II", name: "Basalt Conduit (Mount 2)", gate: "35 Grace Gate", collectables: "5 Grace | 100 Relics | 7 Lights", loop: "Steeper diagonal magma conduit demanding timed spike-row weaves aboard the Sun-Skimmer.", lore: "Geothermal leyline feeding raw heat upward into Highwatch Caldera." },
  { code: "H3", act: "Act III", name: "Highwatch Refuge", gate: "Hub 3", collectables: "3 Grace | 90 Relics | 7 Lights", loop: "Alpine stone terrace overlooking the Cloud Spire; connects Ember Crags (East), Frost Ridge (West), and Barrow Caverns (SE).", lore: "Last highland outpost braced above mountain fog under Vanguard Scout vigilance." },
  { code: "B7", act: "Act III", name: "The Ember Crags (+Boss 2)", gate: "Free", collectables: "8 Grace | 160 Relics | 7 Lights", loop: "Kiln chimneys, crumbling basalt bridges, Might/Radiant Wells, and Boss 2: Ogor the Basalt-Hurler (airborne boulder snipe).", lore: "Volcanic foundry forging giant war-plate and corrupted bronze suits." },
  { code: "B8", act: "Act III", name: "Watcher's Frost Ridge (+Boss 3)", gate: "Free", collectables: "8 Grace | 160 Relics | 7 Lights", loop: "Sweeping alpine glacier slopes and Windup/Dodge duel against Boss 3: Captain Korah atop the snow plateau.", lore: "Icy highland parapet where the disciplined giant warlord tests every Firstborn challenger." },
  { code: "B9", act: "Act III", name: "The Barrow Caverns", gate: "Free", collectables: "8 Grace | 160 Relics | 7 Lights", loop: "Spiral crystal descent guarded by 3-hit Nephilim Brutes, ending in a massive central bounce-pad launch skyward.", lore: "Hollowed Nephilim quarry lined with ancient luminous crystal veins." },
  { code: "M3", act: "Act III", name: "Stormcrest Pass (Mount 3)", gate: "60 Grace Gate", collectables: "4 Grace | 90 Relics | 7 Lights", loop: "Dramatic frozen spine climb threading glacial arches to the sky-launch bounce pad.", lore: "Thin-air approach suspended beneath the Cloud Spire stormfront." },
  { code: "E1", act: "Act IV", name: "The Cloud Spire (+Boss 4)", gate: "80 Grace Gate", collectables: "4 Grace | 70 Relics | Finale", loop: "Tri-Grace Citadel gauntlet uniting Swift, Might, and Radiant Wells around the 4-phase finale vs. Arvad & The Grace-Siphon.", lore: "Floating marble-and-bronze Watcher citadel holding the Younger Brother and the truth behind the coming Flood." }
];

const listEl = document.getElementById("zone-list");
const detailEl = document.getElementById("atlas-detail");
const filterBtns = document.querySelectorAll(".filter-btn");
let activeAct = "All";
let activeCode = "H1";

function renderDetail(region) {
  detailEl.innerHTML = `
    <span class="tag">${region.act} • ${region.code}</span>
    <h3>${region.name}</h3>
    <div class="atlas-meta">
      <span class="pill">Gate: ${region.gate}</span>
      <span class="pill">${region.collectables}</span>
    </div>
    <p><strong>Gameplay & Flow:</strong> ${region.loop}</p>
    <p style="margin-top:0.75rem"><strong>First-Age Lore:</strong> ${region.lore}</p>
  `;
}

function renderList() {
  const filtered = activeAct === "All" ? REGIONS : REGIONS.filter(r => r.act === activeAct);
  if (!filtered.some(r => r.code === activeCode) && filtered.length > 0) {
    activeCode = filtered[0].code;
  }
  listEl.innerHTML = "";
  filtered.forEach(region => {
    const btn = document.createElement("button");
    btn.className = "zone-item" + (region.code === activeCode ? " active" : "");
    btn.innerHTML = `<small>${region.code} • ${region.act}</small><strong>${region.name}</strong><span>${region.gate}</span>`;
    btn.addEventListener("click", () => {
      activeCode = region.code;
      renderList();
      renderDetail(region);
    });
    listEl.appendChild(btn);
  });
  const current = filtered.find(r => r.code === activeCode) || REGIONS[0];
  renderDetail(current);
}

filterBtns.forEach(btn => {
  btn.addEventListener("click", () => {
    filterBtns.forEach(b => b.classList.remove("active"));
    btn.classList.add("active");
    activeAct = btn.dataset.act;
    renderList();
  });
});

renderList();
