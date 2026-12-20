// Pure data (JSON-compatible) — transfers 1-to-1 to Godot JSON files.
// Each arena includes multiple authentic Highland moods/weather variants rolled fresh each fight!
window.FightGame = window.FightGame || {};
window.FightGame.DATA = window.FightGame.DATA || {};

window.FightGame.DATA.STAGES = [
  {
    id: "bonk",
    name: "BONK & CO.",
    subtitle: "The Stove Showroom",
    background: "assets/stages/bonk.jpeg",
    floorY: 662,
    stageWidth: 1280,
    ambientTint: "rgba(25, 14, 8, 0.06)",
    groundColor: "#2a211b",
    groundEdgeColor: "#5c4636",
    skyTop: "#14100d",
    skyBottom: "#2e2219",
    moonColor: "#ff9b42",
    particles: "embers",
    moods: [
      { id: "firelight", label: "ROARING FIRELIGHT", setting: "Inside the roaring Bonk & Co. stove showroom,", tint: "rgba(45, 16, 4, 0.14)", weather: "embers", accent: "#ff7a1a" },
      { id: "after_hours", label: "AFTER-HOURS SHOWROOM", setting: "Inside a dimly lit after-hours Bonk & Co. showroom,", tint: "rgba(8, 18, 42, 0.24)", weather: "spotlights", accent: "#60a5fa" },
      { id: "saturday_sun", label: "SUNNY SATURDAY RUSH", setting: "With afternoon sunlight pouring through the showroom windows,", tint: "rgba(48, 34, 12, 0.08)", weather: "dust", accent: "#fde047" }
    ]
  },
  {
    id: "bonk_front",
    name: "BONK & CO. FORECOURT",
    subtitle: "Highland Dusk Showdown",
    background: "assets/stages/bonk_front.jpeg",
    floorY: 664,
    stageWidth: 1280,
    ambientTint: "rgba(12, 16, 28, 0.06)",
    groundColor: "#262422",
    groundEdgeColor: "#524c46",
    skyTop: "#0e1526",
    skyBottom: "#2e242a",
    moonColor: "#f59e0b",
    particles: "mist",
    moods: [
      { id: "dusk", label: "CRISP HIGHLAND DUSK", setting: "Out on the Bonk & Co. tarmac at Highland dusk,", tint: "rgba(14, 18, 34, 0.10)", weather: "mist", accent: "#f59e0b" },
      { id: "snow", label: "INVERNESS SNOW FLURRIES", setting: "Through blowing Inverness snow flurries on the forecourt,", tint: "rgba(18, 36, 68, 0.20)", weather: "snow", accent: "#bae6fd" },
      { id: "rain", label: "HIGHLAND RAIN SHOWER", setting: "Through a driving Highland rain shower on the tarmac,", tint: "rgba(10, 20, 36, 0.25)", weather: "rain", accent: "#93c5fd" },
      { id: "sunset", label: "GOLDEN HOUR SUNSET", setting: "Under a blazing golden Highland sunset on the forecourt,", tint: "rgba(62, 26, 6, 0.16)", weather: "sunset", accent: "#fb923c" }
    ]
  },
  {
    id: "pub",
    name: "THE GELLIONS",
    subtitle: "Live Music Floor",
    background: "assets/stages/pub.jpeg",
    video: "assets/stages/gemini_generated_video_bf32df60.mp4",
    floorY: 662,
    stageWidth: 1280,
    ambientTint: "rgba(18, 10, 38, 0.08)",
    groundColor: "#1b1426",
    groundEdgeColor: "#4c3575",
    skyTop: "#0c0817",
    skyBottom: "#251445",
    moonColor: "#a855f7",
    particles: "mist",
    moods: [
      { id: "friday_live", label: "FRIDAY NIGHT LIVE", setting: "With the Friday-night live band blasting at The Gellions,", tint: "rgba(24, 10, 44, 0.12)", weather: "party", accent: "#c084fc" },
      { id: "lock_in", label: "LATE-NIGHT LOCK-IN", setting: "Through the smoky late-night lock-in haze at The Gellions,", tint: "rgba(42, 20, 8, 0.22)", weather: "smoky", accent: "#f59e0b" },
      { id: "match_day", label: "MATCH-DAY ATMOSPHERE", setting: "With a roaring match-day crowd packing The Gellions,", tint: "rgba(8, 24, 52, 0.16)", weather: "matchday", accent: "#38bdf8" }
    ]
  },
  {
    id: "hollywood_bowl",
    name: "HOLLYWOOD BOWL",
    subtitle: "Neon Lanes",
    background: "assets/stages/hollywood_bowl.jpeg",
    floorY: 662,
    stageWidth: 1280,
    ambientTint: "rgba(24, 8, 36, 0.06)",
    groundColor: "#2b1d14",
    groundEdgeColor: "#c084fc",
    skyTop: "#0f0720",
    skyBottom: "#2b0d38",
    moonColor: "#ec4899",
    particles: "mist",
    moods: [
      { id: "cosmic_uv", label: "COSMIC UV NEON", setting: "Under the glowing UV neon stars of Hollywood Bowl,", tint: "rgba(32, 8, 48, 0.16)", weather: "neon", accent: "#ec4899" },
      { id: "retro_outrun", label: "RETRO CYAN OUTRUN", setting: "Across the pulsing synthwave lanes of Hollywood Bowl,", tint: "rgba(8, 28, 46, 0.16)", weather: "outrun", accent: "#22d3ee" }
    ]
  },
  {
    id: "moy",
    name: "MOY GAME FAIR",
    subtitle: "Highland Exhibition Lawn",
    background: "assets/stages/moy.jpeg",
    floorY: 662,
    stageWidth: 1280,
    ambientTint: "rgba(18, 28, 12, 0.04)",
    groundColor: "#3b4228",
    groundEdgeColor: "#657044",
    skyTop: "#1d4ed8",
    skyBottom: "#60a5fa",
    moonColor: "#fde047",
    particles: "mist",
    moods: [
      { id: "scottish_mist", label: "SCOTTISH HIGHLAND MIST", setting: "Through drifting Highland mist at Moy Game Fair,", tint: "rgba(24, 34, 42, 0.18)", weather: "mist", accent: "#cbd5e1" },
      { id: "sunny_show", label: "SUNNY SHOW DAY", setting: "Under bright Highland sunshine at Moy Game Fair,", tint: "rgba(42, 36, 10, 0.08)", weather: "pollen", accent: "#fde047" },
      { id: "highland_squall", label: "WINDY HIGHLAND SQUALL", setting: "As a blustery Highland squall sweeps across Moy Game Fair,", tint: "rgba(16, 26, 36, 0.22)", weather: "squall", accent: "#93c5fd" }
    ]
  },
  {
    id: "warehouse",
    name: "BONK WAREHOUSE",
    subtitle: "Pallet Rack Loading Bay",
    background: "assets/stages/warehouse.jpeg",
    floorY: 664,
    stageWidth: 1280,
    ambientTint: "rgba(20, 16, 12, 0.07)",
    groundColor: "#2c2a28",
    groundEdgeColor: "#57534e",
    skyTop: "#18181b",
    skyBottom: "#27272a",
    moonColor: "#f97316",
    particles: "embers",
    moods: [
      { id: "morning_shift", label: "DUSTY MORNING SHIFT", setting: "With morning sunbeams cutting through the Bonk Warehouse,", tint: "rgba(32, 24, 14, 0.10)", weather: "dust", accent: "#f59e0b" },
      { id: "storm_flicker", label: "NIGHT SHIFT POWER FLICKER", setting: "Under flickering night-shift floodlights in the Bonk Warehouse,", tint: "rgba(10, 16, 28, 0.24)", weather: "flicker", accent: "#38bdf8" }
    ]
  }
];
