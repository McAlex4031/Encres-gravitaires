import { Game } from "./game.js";
import { GameAudio } from "./audio.js";
import { LEVELS, WORLDS, getLevel } from "./levels.js";
import {
  SKINS, ACHIEVEMENTS, loadSave, persistSave, resetSave,
  totalStars, refreshAchievements, downloadSave, readImportedSave
} from "./storage.js";

const $ = selector => document.querySelector(selector);
const $$ = selector => [...document.querySelectorAll(selector)];

let save = loadSave();
const audio = new GameAudio(save.settings);
let toastTimer = null;
let currentChallenge = false;

const screens = {
  menu:$("#mainMenu"), levels:$("#levelsScreen"), how:$("#howScreen"),
  shop:$("#shopScreen"), stats:$("#statsScreen"), settings:$("#settingsScreen"),
  pause:$("#pauseScreen"), complete:$("#completeScreen")
};

function saveNow() {
  persistSave(save);
  game.setSave(save);
}

function formatTime(seconds) {
  seconds = Math.max(0, Math.floor(seconds || 0));
  return `${String(Math.floor(seconds/60)).padStart(2,"0")}:${String(seconds%60).padStart(2,"0")}`;
}

function toast(message) {
  const el = $("#toast");
  el.textContent = message;
  el.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(()=>el.classList.remove("show"), 2300);
}

function showScreen(name) {
  Object.values(screens).forEach(screen=>screen.classList.add("hidden"));
  if (name && screens[name]) screens[name].classList.remove("hidden");
  const inGame = !name || name === "pause" || name === "complete";
  $("#hud").classList.toggle("hidden", !inGame);
  $("#touchMove").classList.toggle("hidden", !(inGame && game.input.isTouch && name !== "pause" && name !== "complete"));
}

async function unlockAudio() {
  if (await audio.unlock()) audio.startMusic();
}
addEventListener("pointerdown", unlockAudio, { once:false });
addEventListener("keydown", unlockAudio);

function completedCount() {
  return Object.values(save.levels).filter(level=>level.completed).length;
}

function refreshMenu() {
  const stars = totalStars(save);
  const skin = SKINS.find(s=>s.id===save.selectedSkin) || SKINS[0];
  $("#menuStars").textContent = `★ ${stars}`;
  $("#menuLevels").textContent = `${completedCount()}/12`;
  $("#menuSkin").textContent = skin.icon;
  $("#menuSkin").style.color = skin.color;
  $("#continueButton").innerHTML = completedCount() === 12
    ? "↻ &nbsp;REJOUER LE NIVEAU 12"
    : `▶ &nbsp;CONTINUER : NIVEAU ${save.currentLevel}`;
  const challengeUnlocked = save.unlockedLevel >= 5;
  $("#challengeButton").textContent = challengeUnlocked
    ? "Mode Défi chronométré"
    : "🔒 Mode Défi : termine le monde 1";
}

function openMenu() {
  game.stop();
  refreshMenu();
  showScreen("menu");
}

function buildLevels() {
  const grid = $("#levelGrid");
  grid.innerHTML = "";
  for (const world of WORLDS) {
    const title = document.createElement("div");
    title.className = "world-title";
    title.textContent = world.name;
    grid.appendChild(title);

    for (const id of world.levels) {
      const level = getLevel(id);
      const result = save.levels[id];
      const locked = id > save.unlockedLevel;
      const button = document.createElement("button");
      button.type = "button";
      button.className = `level-card${locked ? " locked" : ""}`;
      button.disabled = locked;
      button.innerHTML = `
        <b>${locked ? "🔒" : id}</b>
        <strong>${level.name}</strong>
        <span>${locked ? "Termine le niveau précédent" : level.goal}</span>
        <span class="level-stars">${"★".repeat(result?.stars || 0)}${"☆".repeat(3-(result?.stars || 0))}</span>
        <span>${result?.bestTime ? `Record : ${formatTime(result.bestTime)}` : "Pas encore terminé"}</span>`;
      button.addEventListener("click", ()=>startGame(id,false));
      grid.appendChild(button);
    }
  }
}

function buildShop() {
  const stars = totalStars(save);
  $("#shopStars").textContent = `★ ${stars} étoiles obtenues. Les esprits se débloquent définitivement.`;
  const grid = $("#skinGrid");
  grid.innerHTML = "";

  for (const skin of SKINS) {
    const owned = save.ownedSkins.includes(skin.id);
    const selected = save.selectedSkin === skin.id;
    const card = document.createElement("article");
    card.className = "skin-card";
    card.innerHTML = `
      <div class="skin-preview" style="color:${skin.color}">${skin.icon}</div>
      <h3>${skin.name}</h3>
      <p>${skin.desc}</p>
      <button type="button" ${selected || (!owned && stars < skin.cost) ? "disabled" : ""}>
        ${selected ? "Esprit actuel" : owned ? "Choisir cet esprit" : `Débloquer : ★ ${skin.cost}`}
      </button>`;
    card.querySelector("button").addEventListener("click", async ()=>{
      await unlockAudio();
      if (!owned) {
        save.ownedSkins.push(skin.id);
        audio.unlock();
        toast(`${skin.name} débloqué !`);
      } else {
        audio.click();
      }
      save.selectedSkin = skin.id;
      saveNow();
      buildShop();
      refreshMenu();
    });
    grid.appendChild(card);
  }
}

function buildStats() {
  const stats = [
    [completedCount()+"/12","Niveaux terminés"],
    [`★ ${totalStars(save)}/36`,"Étoiles"],
    [formatTime(save.stats.playTime),"Temps de jeu"],
    [save.stats.deaths,"Chutes et défaites"],
    [save.stats.brushStrokes,"Coups de pinceau"],
    [Math.round(save.stats.inkUsed),"Encre utilisée"],
    [save.stats.challengeWins,"Défis réussis"],
    [save.stats.bestChallengeTime ? formatTime(save.stats.bestChallengeTime) : "-","Meilleur défi"],
    [`${save.achievements.length}/${ACHIEVEMENTS.length}`,"Succès"]
  ];
  $("#statsGrid").innerHTML = stats.map(([value,label])=>`<div><strong>${value}</strong><span>${label}</span></div>`).join("");
  $("#achievementList").innerHTML = ACHIEVEMENTS.map(a=>{
    const unlocked = save.achievements.includes(a.id);
    return `<div class="achievement ${unlocked ? "unlocked" : ""}">
      <span>${a.icon} <strong>${a.name}</strong><br><small>${a.desc}</small></span>
      <strong>${unlocked ? "✓" : "🔒"}</strong>
    </div>`;
  }).join("");
}

function syncSettings() {
  $("#musicRange").value = save.settings.music;
  $("#sfxRange").value = save.settings.sfx;
  $("#vibrationToggle").checked = save.settings.vibration;
  $("#particlesToggle").checked = save.settings.reduceParticles;
  audio.settings = save.settings;
  audio.applySettings();
}

function startGame(levelId, challenge=false) {
  currentChallenge = challenge;
  save.currentLevel = levelId;
  saveNow();
  showScreen(null);
  game.startLevel(levelId, challenge);
  toast(challenge ? "Défi : termine avant la fin du temps !" : getLevel(levelId).goal);
}

function pauseGame() {
  if (game.state === "playing") {
    game.pause();
    showScreen("pause");
  } else if (game.state === "paused") {
    game.resume();
    showScreen(null);
  }
}

function handleComplete(result) {
  const id = result.level.id;
  const previous = save.levels[id] || {};
  const firstCompletion = !previous.completed;

  save.levels[id] = {
    completed:true,
    stars:Math.max(previous.stars || 0, result.stars),
    bestTime:previous.bestTime ? Math.min(previous.bestTime,result.time) : result.time,
    bestStrokes:previous.bestStrokes ? Math.min(previous.bestStrokes,result.strokes) : result.strokes
  };
  save.unlockedLevel = Math.max(save.unlockedLevel, Math.min(12,id+1));
  save.currentLevel = Math.min(12,id+1);
  save.stats.levelsCompleted = completedCount();

  if (result.challenge) {
    save.stats.challengeWins++;
    if (!save.stats.bestChallengeTime || result.time < save.stats.bestChallengeTime) {
      save.stats.bestChallengeTime = result.time;
    }
  }

  const newAchievements = refreshAchievements(save);
  saveNow();

  $("#completeStars").textContent = "★".repeat(result.stars) + "☆".repeat(3-result.stars);
  $("#completeTitle").textContent = id === 12 ? "Tu as atteint le Cœur du Prisme !" : "Magnifique !";
  $("#completeStats").innerHTML = [
    [formatTime(result.time),"Temps"],
    [result.strokes,"Coups de pinceau"],
    [`${result.collected}/${result.totalStars}`,"Étoiles ramassées"],
    [result.deaths,"Défaites"],
    [`${result.inkLeft}`,"Encre restante"],
    [result.challenge ? "Défi réussi" : "Normal","Mode"]
  ].map(([value,label])=>`<div><strong>${value}</strong><span>${label}</span></div>`).join("");

  $("#nextLevelButton").textContent = id >= 12 ? "Retour aux niveaux" : "Niveau suivant →";
  showScreen("complete");

  if (firstCompletion && id < 12) setTimeout(()=>toast(`Niveau ${id+1} débloqué !`),500);
  newAchievements.forEach((achievement,index)=>{
    setTimeout(()=>toast(`Succès : ${achievement.icon} ${achievement.name}`),1100+index*1200);
  });
}

const game = new Game($("#gameCanvas"), save, audio, {
  onHud({level,time,remaining,ink,maxInk,stars,totalStars:levelStars,hasKey}) {
    $("#levelName").textContent = `Niveau ${level.id} : ${level.name}`;
    $("#levelGoal").textContent = hasKey ? "🗝️ Clé en poche" : level.goal;
    $("#timerText").textContent = remaining === null ? formatTime(time) : formatTime(remaining);
    $("#timerText").style.color = remaining !== null && remaining < 10 ? "#ff5c7a" : "";
    $("#starsText").textContent = `★ ${stars}/${levelStars}`;
    const percent = Math.round((ink/maxInk)*100);
    $("#inkText").textContent = `${percent}%`;
    $("#inkFill").style.width = `${percent}%`;
  },
  onToast:toast,
  onPause:pauseGame,
  onComplete:handleComplete,
  onGravityChange(gravity) {
    $$(".paint").forEach(button=>{
      const selected = button.dataset.gravity === gravity;
      button.classList.toggle("selected",selected);
      button.setAttribute("aria-checked",selected);
    });
  }
});

$$(".paint").forEach(button=>{
  button.addEventListener("click",async()=>{
    await unlockAudio();
    game.setGravity(button.dataset.gravity);
    audio.click();
  });
});

$("#continueButton").addEventListener("click",()=>startGame(save.currentLevel,false));
$("#levelsButton").addEventListener("click",()=>{ buildLevels(); showScreen("levels"); });
$("#howButton").addEventListener("click",()=>showScreen("how"));
$("#shopButton").addEventListener("click",()=>{ buildShop(); showScreen("shop"); });
$("#statsButton").addEventListener("click",()=>{ buildStats(); showScreen("stats"); });
$("#settingsButton").addEventListener("click",()=>{ syncSettings(); showScreen("settings"); });
$("#challengeButton").addEventListener("click",()=>{
  if (save.unlockedLevel < 5) {
    toast("Termine les 4 niveaux du monde 1 pour débloquer le Défi.");
    return;
  }
  startGame(save.currentLevel,true);
});

$$(".backButton").forEach(button=>button.addEventListener("click",openMenu));

$("#pauseButton").addEventListener("click",pauseGame);
$("#resumeButton").addEventListener("click",pauseGame);
$("#restartLevelButton").addEventListener("click",()=>game.restart());
$("#undoButton").addEventListener("click",()=>game.undo());
$("#pauseRestartButton").addEventListener("click",()=>{ showScreen(null); game.restart(); });
$("#pauseLevelsButton").addEventListener("click",()=>{ game.stop(); buildLevels(); showScreen("levels"); });
$("#quitButton").addEventListener("click",openMenu);

$("#nextLevelButton").addEventListener("click",()=>{
  const next = game.level.id + 1;
  if (next > 12) { buildLevels(); showScreen("levels"); }
  else startGame(next,currentChallenge);
});
$("#replayLevelButton").addEventListener("click",()=>startGame(game.level.id,currentChallenge));
$("#completeLevelsButton").addEventListener("click",()=>{ buildLevels(); showScreen("levels"); });

$("#musicRange").addEventListener("input",event=>{
  save.settings.music = Number(event.target.value);
  audio.settings = save.settings;
  audio.applySettings();
  saveNow();
});
$("#sfxRange").addEventListener("input",event=>{
  save.settings.sfx = Number(event.target.value);
  audio.settings = save.settings;
  audio.applySettings();
  saveNow();
});
$("#vibrationToggle").addEventListener("change",event=>{
  save.settings.vibration = event.target.checked;
  saveNow();
});
$("#particlesToggle").addEventListener("change",event=>{
  save.settings.reduceParticles = event.target.checked;
  saveNow();
});

$("#exportButton").addEventListener("click",()=>{
  downloadSave(save);
  $("#settingsMessage").textContent = "Sauvegarde exportée en JSON.";
});

$("#importInput").addEventListener("change",async event=>{
  const file = event.target.files[0];
  if (!file) return;
  try {
    save = await readImportedSave(file);
    audio.settings = save.settings;
    saveNow();
    syncSettings();
    refreshMenu();
    $("#settingsMessage").textContent = "Sauvegarde importée avec succès.";
    toast("Sauvegarde importée.");
  } catch (error) {
    $("#settingsMessage").textContent = error.message || "Import impossible.";
  } finally {
    event.target.value = "";
  }
});

$("#resetButton").addEventListener("click",()=>{
  if (!confirm("Supprimer définitivement la progression, les étoiles, les skins et les statistiques ?")) return;
  save = resetSave();
  audio.settings = save.settings;
  saveNow();
  syncSettings();
  refreshMenu();
  $("#settingsMessage").textContent = "Toutes les données ont été réinitialisées.";
});

document.addEventListener("visibilitychange",()=>{
  if (document.hidden && game.state === "playing") pauseGame();
  saveNow();
});
addEventListener("beforeunload",saveNow);

syncSettings();
refreshMenu();
showScreen("menu");
