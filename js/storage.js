const SAVE_KEY = "encres-gravitaires-save-v1";
export const SAVE_VERSION = 1;
export const LEVEL_COUNT = 12;

export const SKINS = [
  { id:"splash", icon:"●", name:"Goutte d'origine", desc:"L'esprit cyan qui a découvert la peinture gravitationnelle.", cost:0, color:"#25d9ff", trail:"#25d9ff" },
  { id:"violet", icon:"◆", name:"Prisme violet", desc:"Un esprit angulaire qui laisse une traînée de violette.", cost:6, color:"#a66bff", trail:"#c59aff" },
  { id:"coral", icon:"♥", name:"Cœur corail", desc:"Chaleureux, courageux et impossible à perdre de vue.", cost:12, color:"#ff5c7a", trail:"#ff9db0" },
  { id:"sun", icon:"★", name:"Étoile solaire", desc:"Une petite étoile tombée dans l'atelier.", cost:20, color:"#ffc94d", trail:"#ffe29a" },
  { id:"mint", icon:"✿", name:"Fleur de menthe", desc:"Elle parfume même les chutes les plus vertigineuses.", cost:28, color:"#52ffb8", trail:"#a7ffd9" },
  { id:"void", icon:"☾", name:"Lune d'encre", desc:"Le skin légendaire des maîtres de la gravité.", cost:36, color:"#f4f0ff", trail:"#a66bff" }
];

export const ACHIEVEMENTS = [
  { id:"firstLevel", icon:"🎨", name:"Premier coup de pinceau", desc:"Terminer le premier niveau.", test:s=>s.stats.levelsCompleted>=1 },
  { id:"world1", icon:"🌊", name:"Atelier maîtrisé", desc:"Terminer les 4 premiers niveaux.", test:s=>s.unlockedLevel>=5 },
  { id:"world2", icon:"🌀", name:"Gravité apprivoisée", desc:"Terminer les 8 premiers niveaux.", test:s=>s.unlockedLevel>=9 },
  { id:"finishGame", icon:"🏆", name:"Maître des encres", desc:"Terminer les 12 niveaux.", test:s=>s.stats.levelsCompleted>=12 },
  { id:"stars18", icon:"★", name:"Collectionneur d'étoiles", desc:"Obtenir 18 étoiles.", test:s=>totalStars(s)>=18 },
  { id:"stars36", icon:"🌟", name:"Perfection absolue", desc:"Obtenir les 36 étoiles.", test:s=>totalStars(s)>=36 },
  { id:"painter", icon:"🖌️", name:"Peintre infatigable", desc:"Donner 250 coups de pinceau.", test:s=>s.stats.brushStrokes>=250 },
  { id:"challenge", icon:"⏱️", name:"Contre la montre", desc:"Terminer un niveau en mode Défi.", test:s=>s.stats.challengeWins>=1 }
];

export function defaultSave() {
  return {
    version: SAVE_VERSION,
    unlockedLevel: 1,
    currentLevel: 1,
    selectedSkin: "splash",
    ownedSkins: ["splash"],
    levels: {},
    settings: { music:40, sfx:70, vibration:true, reduceParticles:false },
    stats: {
      levelsCompleted:0, deaths:0, brushStrokes:0, inkUsed:0,
      starsCollected:0, playTime:0, challengeWins:0, bestChallengeTime:0
    },
    achievements: []
  };
}

function num(value, fallback=0, min=0, max=Number.MAX_SAFE_INTEGER) {
  const n = Number(value);
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : fallback;
}

export function totalStars(save) {
  return Object.values(save.levels || {}).reduce((sum, level)=>sum + num(level?.stars,0,0,3), 0);
}

export function validateSave(raw) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const base = defaultSave();
  const save = defaultSave();

  save.unlockedLevel = Math.floor(num(raw.unlockedLevel, 1, 1, LEVEL_COUNT));
  save.currentLevel = Math.floor(num(raw.currentLevel, 1, 1, save.unlockedLevel));

  const skinIds = new Set(SKINS.map(s=>s.id));
  save.ownedSkins = Array.isArray(raw.ownedSkins)
    ? [...new Set(raw.ownedSkins.filter(id=>skinIds.has(id)))]
    : ["splash"];
  if (!save.ownedSkins.includes("splash")) save.ownedSkins.unshift("splash");
  save.selectedSkin = save.ownedSkins.includes(raw.selectedSkin) ? raw.selectedSkin : "splash";

  if (raw.levels && typeof raw.levels === "object" && !Array.isArray(raw.levels)) {
    for (let i=1;i<=LEVEL_COUNT;i++) {
      const level = raw.levels[i] || raw.levels[String(i)];
      if (!level || typeof level !== "object") continue;
      save.levels[i] = {
        completed: level.completed === true,
        stars: Math.floor(num(level.stars,0,0,3)),
        bestTime: num(level.bestTime,0),
        bestStrokes: Math.floor(num(level.bestStrokes,0))
      };
    }
  }

  save.settings.music = num(raw.settings?.music, base.settings.music, 0, 100);
  save.settings.sfx = num(raw.settings?.sfx, base.settings.sfx, 0, 100);
  save.settings.vibration = raw.settings?.vibration !== false;
  save.settings.reduceParticles = raw.settings?.reduceParticles === true;

  for (const key of Object.keys(base.stats)) save.stats[key] = num(raw.stats?.[key],0);

  const achievementIds = new Set(ACHIEVEMENTS.map(a=>a.id));
  save.achievements = Array.isArray(raw.achievements)
    ? [...new Set(raw.achievements.filter(id=>achievementIds.has(id)))]
    : [];

  return save;
}

export function loadSave() {
  try {
    const text = localStorage.getItem(SAVE_KEY);
    return text ? (validateSave(JSON.parse(text)) || defaultSave()) : defaultSave();
  } catch {
    return defaultSave();
  }
}

export function persistSave(save) {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(validateSave(save) || defaultSave()));
    return true;
  } catch {
    return false;
  }
}

export function resetSave() {
  try { localStorage.removeItem(SAVE_KEY); } catch {}
  return defaultSave();
}

export function refreshAchievements(save) {
  const unlocked = [];
  for (const achievement of ACHIEVEMENTS) {
    if (!save.achievements.includes(achievement.id) && achievement.test(save)) {
      save.achievements.push(achievement.id);
      unlocked.push(achievement);
    }
  }
  return unlocked;
}

export function downloadSave(save) {
  const blob = new Blob([JSON.stringify(validateSave(save),null,2)],{type:"application/json"});
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "encres-gravitaires-sauvegarde.json";
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(()=>URL.revokeObjectURL(url),1000);
}

export async function readImportedSave(file) {
  if (!file || file.size > 1024*1024) throw new Error("Fichier invalide ou trop volumineux.");
  const save = validateSave(JSON.parse(await file.text()));
  if (!save) throw new Error("Cette sauvegarde n'est pas reconnue.");
  return save;
}
