/*
Légende des cartes :
# mur          . vide         P départ       G portail
* étoile       X pics         C caisse       S interrupteur
D porte        K clé          L porte à clé  E ennemi
F fontaine     1 gravité bas pré-peinte
2 gravité haut pré-peinte     3 gravité gauche pré-peinte
4 gravité droite pré-peinte
*/

export const TILE = 48;

export const WORLDS = [
  { name:"MONDE 1 — L'ATELIER", levels:[1,2,3,4] },
  { name:"MONDE 2 — LES GALERIES INVERSES", levels:[5,6,7,8] },
  { name:"MONDE 3 — LE CŒUR DU PRISME", levels:[9,10,11,12] }
];

export const LEVELS = [
  {
    id:1, name:"Premier trait", goal:"Peins le plafond en violet pour traverser le gouffre",
    ink:100, parTime:35, parStrokes:3,
    map:[
      "####################",
      "#..................#",
      "#..*..........*....#",
      "#..................#",
      "#..................#",
      "#..................#",
      "#.P.............G..#",
      "######..........####",
      "#....#....**...#...#",
      "#....#.........#...#",
      "#....###########...#",
      "####################"
    ]
  },
  {
    id:2, name:"Marcher au plafond", goal:"Inverse la gravité, puis redescends près du portail",
    ink:100, parTime:40, parStrokes:4,
    map:[
      "####################",
      "#.*......*......*..#",
      "#..................#",
      "#....##########....#",
      "#..................#",
      "#..................#",
      "#.P..............G.#",
      "#####....XXXX....###",
      "#..................#",
      "#..................#",
      "#..................#",
      "####################"
    ]
  },
  {
    id:3, name:"La caisse curieuse", goal:"Fais tomber la caisse sur l'interrupteur",
    ink:110, parTime:50, parStrokes:4,
    map:[
      "####################",
      "#..................#",
      "#....*........*....#",
      "#....#####.........#",
      "#........C.........#",
      "#........#.........#",
      "#.P......#....D..G.#",
      "#####....#....D.####",
      "#........#....D....#",
      "#....*...S....D....#",
      "#........######....#",
      "####################"
    ]
  },
  {
    id:4, name:"Couloir de vent", goal:"Peins un couloir doré pour voler vers la droite",
    ink:110, parTime:45, parStrokes:4,
    map:[
      "####################",
      "#..................#",
      "#..*....####...*...#",
      "#.......#..........#",
      "#.P.....#..........#",
      "#####...#....####..#",
      "#.......#..........#",
      "#..*....#.......G..#",
      "#.......#####..#####",
      "#..................#",
      "#....XXXXXXXXXX....#",
      "####################"
    ]
  },
  {
    id:5, name:"La clé renversée", goal:"Récupère la clé au plafond",
    ink:120, parTime:60, parStrokes:5,
    map:[
      "####################",
      "#..K....*.....#....#",
      "#.............#.*..#",
      "#....#####....#....#",
      "#.............#....#",
      "#.P...........L..G.#",
      "#####....#....L.####",
      "#........#....L....#",
      "#...*....#.........#",
      "#........#####.....#",
      "#..................#",
      "####################"
    ]
  },
  {
    id:6, name:"Fontaine d'encre", goal:"Recharge ton encre à la fontaine",
    ink:65, parTime:65, parStrokes:6,
    map:[
      "####################",
      "#.*..........*.....#",
      "#..................#",
      "#....#########.....#",
      "#..................#",
      "#.P......F.......G.#",
      "#####....#.....#####",
      "#........#.........#",
      "#...*....#....X....#",
      "#........#...XXX...#",
      "#........###########",
      "####################"
    ]
  },
  {
    id:7, name:"Le gardien distrait", goal:"Envoie le gardien ailleurs avec ta peinture",
    ink:120, parTime:60, parStrokes:5,
    map:[
      "####################",
      "#..................#",
      "#...*.....##...*...#",
      "#.........##.......#",
      "#.P....E..........G#",
      "################.###",
      "#..................#",
      "#....*....C........#",
      "#.........#####....#",
      "#..................#",
      "#....XXXXXXXX......#",
      "####################"
    ]
  },
  {
    id:8, name:"Double chute", goal:"Deux caisses, deux interrupteurs, une seule porte",
    ink:140, parTime:80, parStrokes:7,
    map:[
      "####################",
      "#....C......C......#",
      "#....#......#...*..#",
      "#.*..#......#......#",
      "#.P..#......#...D.G#",
      "#####....#..#...D###",
      "#........#..#...D..#",
      "#....S...#..S...D..#",
      "#....#####..#####..#",
      "#..................#",
      "#..................#",
      "####################"
    ]
  },
  {
    id:9, name:"Escalier impossible", goal:"Alterne gravité horizontale et verticale",
    ink:140, parTime:75, parStrokes:7,
    map:[
      "####################",
      "#...............*G.#",
      "#.............######",
      "#..........*.......#",
      "#.........#####....#",
      "#..................#",
      "#......#####.......#",
      "#.*................#",
      "#....#####.........#",
      "#..................#",
      "#.P......XXXX......#",
      "####################"
    ]
  },
  {
    id:10, name:"Prison de verre", goal:"Sors de la cage sans gaspiller ton encre",
    ink:90, parTime:80, parStrokes:6,
    map:[
      "####################",
      "#.*.....#......*...#",
      "#.......#..........#",
      "#...#####....##....#",
      "#...#P..#....##..G.#",
      "#...#...#..........#",
      "#...#####....#######",
      "#.......#..........#",
      "#..F....#....E.....#",
      "#.......######.#####",
      "#..*...............#",
      "####################"
    ]
  },
  {
    id:11, name:"La grande inversion", goal:"Tout le niveau veut te faire tomber à l'envers",
    ink:150, parTime:90, parStrokes:8,
    map:[
      "####################",
      "#222222222222222222#",
      "#..................#",
      "#..*....####....*..#",
      "#.......#..#.......#",
      "#.P.....#..#....K..#",
      "#####...#..#...#####",
      "#.......#..#.......#",
      "#...E...####...L.G.#",
      "#..............L.###",
      "#..*...........L...#",
      "####################"
    ]
  },
  {
    id:12, name:"Le Cœur du Prisme", goal:"Utilise les quatre encres et atteins le cœur",
    ink:180, parTime:120, parStrokes:10,
    map:[
      "####################",
      "#..*....#....*..#G.#",
      "#.......#.......#..#",
      "#..C....#...E...L..#",
      "#..#....#####...####",
      "#.P.....#..........#",
      "#####...#....F.....#",
      "#.......#####..#####",
      "#..*........#......#",
      "#.....S.....#..K...#",
      "#.....#####.########",
      "####################"
    ]
  }
];

export function getLevel(id) {
  return LEVELS.find(level => level.id === Number(id)) || LEVELS[0];
}

export function parseLevel(level) {
  const height = level.map.length;
  const width = Math.max(...level.map.map(row => row.length));
  const data = {
    width, height,
    walls:new Set(), spikes:new Set(), prePaint:new Map(),
    player:{x:2*TILE,y:2*TILE}, goal:{x:0,y:0},
    stars:[], crates:[], switches:[], doors:[], lockedDoors:[],
    keys:[], enemies:[], fountains:[]
  };

  const center = (x,y)=>({x:x*TILE+TILE/2,y:y*TILE+TILE/2,tx:x,ty:y});

  level.map.forEach((row,y)=>{
    [...row.padEnd(width,"#")].forEach((char,x)=>{
      const key = `${x},${y}`;
      const pos = center(x,y);
      switch(char) {
        case "#": data.walls.add(key); break;
        case "X": data.spikes.add(key); break;
        case "P": data.player = pos; break;
        case "G": data.goal = pos; break;
        case "*": data.stars.push({...pos,taken:false}); break;
        case "C": data.crates.push({...pos,vx:0,vy:0,gravity:"down",size:38}); break;
        case "S": data.switches.push({...pos,pressed:false}); break;
        case "D": data.doors.push({...pos,open:false}); break;
        case "L": data.lockedDoors.push({...pos,open:false}); break;
        case "K": data.keys.push({...pos,taken:false}); break;
        case "E": data.enemies.push({...pos,vx:0,vy:0,gravity:"down",dir:1,size:36,alive:true}); break;
        case "F": data.fountains.push(pos); break;
        case "1": data.prePaint.set(key,"down"); break;
        case "2": data.prePaint.set(key,"up"); break;
        case "3": data.prePaint.set(key,"left"); break;
        case "4": data.prePaint.set(key,"right"); break;
      }
    });
  });

  return data;
}
