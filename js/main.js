import * as THREE from "three";

import { createWorld, createQuestNavLine } from "./world.js";
import { createPlayer } from "./player.js";
import { createControls } from "./controls.js";
import { createCombat } from "./combat.js";
import { createUI } from "./ui.js";
import { createDungeonSystem } from "./dungeons.js";
import { createQuestSystem, RANK_ORDER } from "./quests.js";
import { createInventory } from "./inventory.js";
import { createSaveSystem } from "./saveSystem.js";
import { createMonsterSystem } from "./monsters.js";
import { createMultiplayer } from "./multiplayer.js";
import { createDoorSystem } from "./doors.js";

// --------------------------------------------------
// GAME CONFIGURATION
// --------------------------------------------------

const scene = new THREE.Scene();

scene.background = new THREE.Color(0x87a9c4);
scene.fog = new THREE.Fog(0x87a9c4, 150, 850);

const camera = new THREE.PerspectiveCamera(
    75,
    window.innerWidth / window.innerHeight,
    0.1,
    1500
);

camera.position.set(0, 3, 10);

const renderer = new THREE.WebGLRenderer({
    antialias: true
});

renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

document.getElementById("gameContainer").appendChild(
    renderer.domElement
);

// --------------------------------------------------
// LIGHTING
// --------------------------------------------------

const ambientLight = new THREE.AmbientLight(0xffffff, 0.7);
scene.add(ambientLight);

const sun = new THREE.DirectionalLight(0xffffff, 1.4);

sun.position.set(150, 250, 100);
sun.castShadow = true;

sun.shadow.mapSize.set(2048, 2048);
sun.shadow.camera.left = -350;
sun.shadow.camera.right = 350;
sun.shadow.camera.top = 350;
sun.shadow.camera.bottom = -350;

scene.add(sun);

// --------------------------------------------------
// GAME SYSTEMS
// --------------------------------------------------

const world = createWorld(scene);
const updateNavLine = createQuestNavLine(scene);

const player = createPlayer(camera, world);
const doorSystem = createDoorSystem(scene, {
    getPlayerPos: () => player.getPosition(),
    onPromptChange: (promptText) => {
        if (typeof ui.setPrompt === "function") {
            ui.setPrompt(promptText);
        }
    }
});

for (const cfg of world.getDoorConfigs?.() || []) {
    doorSystem.addDoor(cfg);
}

player.setObstacleProvider(() => [
    ...(world.getStaticObstacles?.() || []),
    ...doorSystem.getColliders()
]);

const controls = createControls(camera);

const combat = createCombat(scene, player, world);
// MULTIPLAYER SYSTEM
const multiplayer = createMultiplayer(scene, player);
const inventory = createInventory(player);

const hunterProgression = {
    rank: "E",
    kills: 0,
    teamId: null,
    teammateId: null
};

const monsterPlayer = {
    getPosition: () => player.getPosition(),
    takeDamage: amount => player.takeDamage(amount),
    gainExperience: amount => player.gainExperience(amount),
    addGold: amount => inventory.addGold(amount),
    world
};

const monsterSystem = createMonsterSystem(scene, monsterPlayer);
combat.setMonsterSystem(monsterSystem);

// DUNGEON MONSTER MANAGEMENT
let dungeonMonsters = [];
let currentDungeonBoss = null;

function clearDungeonMonsters() {
    for (const monster of dungeonMonsters) {
        monsterSystem.removeMonster(monster);
    }

    if (currentDungeonBoss) {
        monsterSystem.removeMonster(currentDungeonBoss);
    }

    dungeonMonsters = [];
    currentDungeonBoss = null;
}

function spawnDungeonWave(dungeon) {
    clearDungeonMonsters();

    const monsterTypes = {
        goblin: ["goblin", "goblin", "wolf"],
        spider: ["wolf", "wolf", "demon"],
        demon: ["demon", "demon", "shadow"],
        ice: ["ice", "ice", "shadow"],
        shadow: ["shadow", "shadow", "demon"]
    };

    const types = monsterTypes[dungeon.type] || ["goblin"];

    const positions = [
        [-15, -12],
        [15, -12],
        [-12, 15],
        [12, 15]
    ];

    for (let i = 0; i < types.length; i++) {
        const [x, z] = positions[i];

        const monster = monsterSystem.spawnMonster(
            types[i],
            x,
            z
        );

        if (monster) {
            dungeonMonsters.push(monster);
        }
    }

    console.log(`${dungeon.name}: dungeon enemies spawned.`);
}

// Spawn boss after all normal monsters are defeated
function updateDungeonProgress() {
    const dungeon = dungeons.getActiveDungeon();

    if (!dungeon || currentDungeonBoss) {
        return;
    }

    const remainingMonsters = dungeonMonsters.filter(
        monster => monster.alive
    ).length;

    if (remainingMonsters === 0) {
        currentDungeonBoss = monsterSystem.spawnBoss(
            0,
            -25,
            dungeon.boss
        );

        if (currentDungeonBoss) {
            ui.showMessage(
                `${dungeon.boss} has appeared!`
            );
        }
    }
}

// Give quests access to inventory gold rewards.
const questPlayer = {
    gainExperience: amount => player.gainExperience(amount),
    addGold: amount => inventory.addGold(amount)
};

const quests = createQuestSystem(questPlayer);

const dungeonPlayer = {
    camera,
    getPosition: () => player.getPosition(),
    setPosition: position => {
        if (position instanceof THREE.Vector3) {
            return player.setPosition(position.x, position.y, position.z);
        }
        if (position && typeof position === "object") {
            return player.setPosition(position.x, position.y, position.z);
        }
        return false;
    }
};

const dungeons = createDungeonSystem(scene, dungeonPlayer);

const saveSystem = createSaveSystem();

const ui = createUI();

// --------------------------------------------------
// ADVENTURE CLUB, HUNTERS ASSOCIATION & CO-OP TEAM
// --------------------------------------------------

function assignWaiterQuest() {
    const available = quests.getAvailableQuestsForRank(hunterProgression.rank);
    if (!available.length) {
        ui.showMessage(`Waiter: No new ${hunterProgression.rank}-Rank quests available.`);
        return;
    }

    const current = quests.getTrackedQuest();
    const nextQuest =
        available.find(q => current && q.id !== current.id && !q.completed) ||
        available.find(q => !q.completed) ||
        available[0];

    quests.setTrackedQuest(nextQuest.id);
    ui.showMessage(
        `Waiter gave [${nextQuest.rank}-Rank] "${nextQuest.title}" — follow the navigation line!`
    );
}

function assessHunterRank() {
    const rankIndex = RANK_ORDER.indexOf(hunterProgression.rank);
    const nextRank = RANK_ORDER[rankIndex + 1];
    const completedCount = quests.getCompletedQuests().length;
    const neededKills = (rankIndex + 1) * 3;
    const neededQuests = Math.max(1, rankIndex + 1);

    if (!nextRank) {
        ui.showMessage(`Hunters Association: You are already ${hunterProgression.rank}-Rank!`);
        return;
    }

    if (hunterProgression.kills >= neededKills || completedCount >= neededQuests) {
        hunterProgression.rank = nextRank;
        ui.showMessage(`Rank Assessment Passed! You are now a ${nextRank}-Rank Hunter.`);
    } else {
        ui.showMessage(
            `Rank ${hunterProgression.rank}: Defeat ${neededKills} monsters or complete ${neededQuests} quest(s) for ${nextRank}-Rank.`
        );
    }
}

function getNearbyRemotePlayerId(maxDist = 6) {
    const myPos = player.getPosition();
    const remoteMap = multiplayer.remotePlayers || multiplayer.players || {};

    for (const [peerId, peer] of Object.entries(remoteMap)) {
        const peerPos = peer?.position || peer?.pos || peer?.mesh?.position;
        if (!peerPos) continue;

        const dist = Math.hypot(peerPos.x - myPos.x, peerPos.z - myPos.z);
        if (dist <= maxDist) {
            return peerId;
        }
    }
    return null;
}

function tryFormNearbyTeam() {
    const peerId = getNearbyRemotePlayerId(6);
    if (!peerId) return false;

    const localId = multiplayer.playerId || multiplayer.id || "local";
    hunterProgression.teamId = `team_${[localId, peerId].sort().join("_")}`;
    hunterProgression.teammateId = peerId;

    if (typeof multiplayer.send === "function") {
        multiplayer.send({
            type: "team_link",
            from: localId,
            to: peerId,
            teamId: hunterProgression.teamId
        });
    }

    ui.showMessage(`Team formed with player ${peerId}! Quests will progress together.`);
    return true;
}

// --------------------------------------------------
// GAME STATE
// --------------------------------------------------

let gameStarted = false;
let previousTime = performance.now();

const startScreen = document.getElementById("startScreen");
const startButton = document.getElementById("startBtn");

// --------------------------------------------------
// START GAME
// --------------------------------------------------

function startGame() {
    if (gameStarted) return;

    gameStarted = true;
    // Connect to multiplayer server
    multiplayer.connect("wss://solo-leveling-adventures.onrender.com/ws");

    if (startScreen) {
        startScreen.style.display = "none";
    }

    const hud = document.getElementById("hud");

    if (hud) {
        hud.style.display = "block";
    }

    renderer.domElement.requestPointerLock();
}

startButton?.addEventListener("click", startGame);

// Prevent right-click browser menu
renderer.domElement.addEventListener("contextmenu", (event) => {
    event.preventDefault();
});

// --------------------------------------------------
// SAVE GAME
// --------------------------------------------------

function saveCurrentGame() {
    const saveResult = saveSystem.saveGame({
        player: {
            ...player.getState(),
            position: {
                x: camera.position.x,
                y: camera.position.y,
                z: camera.position.z
            }
        },

        inventory: inventory.getState(),

        quests: quests.getQuests(),

        world: {
            activeDungeon: dungeons.getActiveDungeon()?.name || null
        }
    });

    ui.showMessage(
        saveResult.success
            ? "Game saved successfully!"
            : saveResult.message
    );
}

// --------------------------------------------------
// KEYBOARD ACTIONS
// --------------------------------------------------

window.addEventListener("keydown", event => {
    if (!gameStarted) return;

    if (event.repeat) return;

    const activeTag = document.activeElement?.tagName;
    if (activeTag === "INPUT" || activeTag === "TEXTAREA") return;

    const key = event.key.toLowerCase();

    // E: Co-op team near another player, or enter/exit a dungeon
    if (key === "e") {
        const activeDungeon = dungeons.getActiveDungeon();

        if (activeDungeon) {
            clearDungeonMonsters();

            dungeons.exitDungeon();

            ui.showMessage("You left the dungeon.");
        } else if (!tryFormNearbyTeam()) {
            const nearbyDungeon = dungeons.getNearbyDungeon();

            if (nearbyDungeon) {
                const entered = dungeons.enterDungeon(nearbyDungeon);

                if (entered) {
                    spawnDungeonWave(nearbyDungeon);

                    ui.showMessage(
                        `Entered ${nearbyDungeon.name}!`
                    );
                }
            } else {
                ui.showMessage("No nearby player or dungeon.");
            }
        }
    }

    // P: Create multiplayer room
    if (key === "p") {
        const name = prompt("Enter your hunter name:");

        if (name) {
            multiplayer.createRoom(name);
            ui.showMessage("Creating multiplayer room...");
        }
    }

    // O: Join a multiplayer room
    if (key === "o") {
        const roomCode = prompt("Enter your friend's room code:");
        const name = prompt("Enter your hunter name:");

        if (roomCode && name) {
            multiplayer.joinRoom(roomCode, name);
            ui.showMessage("Joining multiplayer room...");
        }
    }

    // L: Leave multiplayer room
    if (key === "l") {
        multiplayer.leaveRoom();
        ui.showMessage("Leaving multiplayer room...");
    }

    // F: Talk to Adventure Club Waiter, assess rank at Hunters Association, or save game
    if (key === "f") {
        const pos = player.getPosition();
        const clubPos = world.landmarks?.adventureClub?.waiterPos || world.landmarks?.adventureClub?.pos;
        const assocPos = world.landmarks?.huntersAssociation?.pos;

        if (clubPos && pos.distanceTo(clubPos) <= 9) {
            assignWaiterQuest();
        } else if (assocPos && pos.distanceTo(assocPos) <= 9) {
            assessHunterRank();
        } else {
            saveCurrentGame();
        }
    }

    // I: Display inventory information
    if (key === "i") {
        const state = inventory.getState();

        ui.showMessage(
            `Inventory: ${state.usedSlots}/${state.capacity} slots | Gold: ${state.gold}`
        );
    }

    // G: Open or close nearby door
    if (key === "g") {
        const nearest = doorSystem.getNearestDoor(camera.position);
        if (doorSystem.interact()) {
            ui.showMessage(nearest?.isOpen ? "Door closed." : "Door opened.");
        }
    }

    // M: Toggle map
    if (key === "m") {
        ui.toggleMap();
    }
});

// --------------------------------------------------
// COMBAT
// --------------------------------------------------

window.addEventListener("mousedown", event => {
    if (!gameStarted || document.pointerLockElement !== renderer.domElement) {
        return;
    }

    if (event.button === 0) {
        combat.attack();
    }

    if (event.button === 2) {
        event.preventDefault();
        combat.manaSlash();
    }
});

window.addEventListener("contextmenu", event => {
    event.preventDefault();
});

// --------------------------------------------------
// GAME UPDATE
// --------------------------------------------------

function updateGame(deltaTime) {
    if (!gameStarted) return;

    const input = controls.getInput();

    player.update(deltaTime, input);

    world.update(deltaTime, camera.position);

    combat.update(deltaTime);

    monsterSystem.update(deltaTime);

    updateDungeonProgress();

    multiplayer.update(deltaTime);

    dungeons.update(deltaTime);

    doorSystem.update(deltaTime);

    updateNavLine(player.getPosition(), quests.getTrackedQuest(), world.getHeight);

    ui.update(player.getState());

    const regionName = world.getRegionName(camera.position);

    const locationElement = document.getElementById("location");

    if (locationElement) {
        locationElement.textContent = regionName;
    }
}

// --------------------------------------------------
// GAME LOOP
// --------------------------------------------------

function animate() {
    requestAnimationFrame(animate);

    const currentTime = performance.now();

    const deltaTime = Math.min(
        (currentTime - previousTime) / 1000,
        0.05
    );

    previousTime = currentTime;

    updateGame(deltaTime);

    renderer.render(scene, camera);
}

animate();

// --------------------------------------------------
// WINDOW RESIZE
// --------------------------------------------------

window.addEventListener("resize", () => {
    camera.aspect = window.innerWidth / window.innerHeight;

    camera.updateProjectionMatrix();

    renderer.setSize(
        window.innerWidth,
        window.innerHeight
    );

    renderer.setPixelRatio(
        Math.min(window.devicePixelRatio, 2)
    );
});

// --------------------------------------------------
// CLEANUP
// --------------------------------------------------

window.addEventListener("beforeunload", () => {
    if (gameStarted) {
        saveSystem.saveGame({
            player: {
                ...player.getState(),
                position: {
                    x: camera.position.x,
                    y: camera.position.y,
                    z: camera.position.z
                }
            },
            inventory: inventory.getState(),
            quests: quests.getQuests(),
            world: {}
        });
    }
});

console.log("SOLO LEVELING GAME INITIALIZED");
console.log("World:", world);
console.log("Player:", player);
console.log("Combat:", combat);
console.log("Inventory:", inventory);
console.log("Quests:", quests);
console.log("Dungeons:", dungeons);