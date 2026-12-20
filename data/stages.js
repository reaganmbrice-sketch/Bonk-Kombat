// Pure data (JSON-compatible) — transfers 1-to-1 to Godot JSON files.
// To use your own background image for a stage:
//   Drop a PNG/JPG/WebP into assets/stages/ and point `background` to it.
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
    particles: "embers"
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
    particles: "mist"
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
    particles: "mist"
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
    particles: "mist"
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
    particles: "mist"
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
    particles: "embers"
  }
];
