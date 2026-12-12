import * as THREE from "three";

import { createWorld, createQuestNavLine, createTopRightMinimap } from "./world.js";
import { createPlayer } from "./player.js";
import { createControls } from "./controls.js";
import { createCombat } from "./combat.js";
import { createUI } from "./ui.js";
import { createDungeonSystem, CAVE_ORIGIN, BOSS_SPAWN_Z } from "./dungeons.js";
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
const updateMinimap = createTopRightMinimap(world);

const player = createPlayer(camera, world);
let dungeonsRef = null;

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
    ...doorSystem.getColliders(),
    ...(dungeonsRef?.getCaveColliders?.() || [])
]);

const controls = createControls(camera);

const combat = createCombat(scene, player, world);

// --------------------------------------------------
// SOLO LEVELING: ARISE (SHADOW EXTRACTION) SYSTEM
// --------------------------------------------------

const ARISE_MANA_COST = 35;
const ARISE_COOLDOWN = 4.0;
const MAX_SHADOW_SOLDIERS = 6;
let ariseCooldownTimer = 0;
let lastDefeatedSoul = null;
const shadowSoldiers = [];

const shadowBodyMat = new THREE.MeshStandardMaterial({
    color: 0x0c071a,
    emissive: 0x5b21b6,
    emissiveIntensity: 1.4,
    roughness: 0.35,
    metalness: 0.7
});

const shadowEyeMat = new THREE.MeshBasicMaterial({
    color: 0xc084fc
});

function createShadowSoldierMesh(scale = 1) {
    const group = new THREE.Group();

    const body = new THREE.Mesh(
        new THREE.CapsuleGeometry(0.45, 0.85, 4, 8),
        shadowBodyMat
    );
    body.position.y = 1.0;
    group.add(body);

    const head = new THREE.Mesh(
        new THREE.SphereGeometry(0.32, 12, 10),
        shadowBodyMat
    );
    head.position.y = 1.82;
    group.add(head);

    for (const side of [-1, 1]) {
        const eye = new THREE.Mesh(
            new THREE.SphereGeometry(0.055, 8, 8),
            shadowEyeMat
        );
        // Eyes face +Z to match atan2(dx, dz) forward facing
        eye.position.set(side * 0.12, 1.86, 0.28);
        group.add(eye);
    }

    group.scale.setScalar(scale);
    return group;
}

function clampToArenaBounds(x, z, inCave) {
    if (inCave) {
        const dx = x - CAVE_ORIGIN.x;
        const dz = z - CAVE_ORIGIN.z;
        const r = Math.hypot(dx, dz);
        const maxR = 34;
        if (r > maxR && r > 0.0001) {
            return {
                x: CAVE_ORIGIN.x + (dx / r) * maxR,
                z: CAVE_ORIGIN.z + (dz / r) * maxR
            };
        }
        return { x, z };
    }

    const limit = (world?.worldRadius || 490) - 3;
    const dist = Math.hypot(x, z);
    if (dist > limit && dist > 0.0001) {
        return {
            x: (x / dist) * limit,
            z: (z / dist) * limit
        };
    }
    return { x, z };
}

function clearShadowSoldiers() {
    for (const soldier of shadowSoldiers) {
        if (soldier?.mesh) {
            scene.remove(soldier.mesh);
        }
    }
    shadowSoldiers.length = 0;
}

function triggerArise() {
    if (ariseCooldownTimer > 0) {
        ui.showMessage(`ARISE on cooldown (${ariseCooldownTimer.toFixed(1)}s).`);
        return;
    }

    if (!lastDefeatedSoul) {
        ui.showMessage("No defeated monster shadow available nearby to extract.");
        return;
    }

    if (shadowSoldiers.length >= MAX_SHADOW_SOLDIERS) {
        ui.showMessage(`Shadow Army cap reached (${MAX_SHADOW_SOLDIERS} shadows).`);
        return;
    }

    if (typeof player.useMana === "function" && !player.useMana(ARISE_MANA_COST)) {
        ui.showMessage(`Not enough mana for ARISE (${ARISE_MANA_COST} MP required).`);
        return;
    }

    const pPos = player.getPosition();
    const inCave = Boolean(dungeonsRef?.getActiveDungeon?.());
    const clamped = clampToArenaBounds(pPos.x + 2, pPos.z + 2, inCave);
    const scale = lastDefeatedSoul.isBoss ? 1.65 : 1.05;
    const mesh = createShadowSoldierMesh(scale);
    const groundY = inCave
        ? CAVE_ORIGIN.y + 0.5
        : (world.getHeight ? world.getHeight(clamped.x, clamped.z) : pPos.y - 2);
    mesh.position.set(clamped.x, groundY, clamped.z);
    scene.add(mesh);

    shadowSoldiers.push({
        name: `Shadow ${lastDefeatedSoul.name}`,
        mesh,
        attackDamage: Math.max(18, Math.round(player.getAttackPower() * (lastDefeatedSoul.isBoss ? 1.4 : 0.85))),
        attackCooldown: 1.2,
        attackTimer: 0,
        scale
    });

    ariseCooldownTimer = ARISE_COOLDOWN;
    const extractedName = lastDefeatedSoul.name;
    lastDefeatedSoul = null;
    ui.showMessage(`ARISE! Extracted Shadow ${extractedName} (${shadowSoldiers.length}/${MAX_SHADOW_SOLDIERS} active).`);
}

function updateShadowSoldiers(deltaTime) {
    ariseCooldownTimer = Math.max(0, ariseCooldownTimer - deltaTime);
    if (shadowSoldiers.length === 0) return;

    const pPos = player.getPosition();
    const inCave = Boolean(dungeonsRef?.getActiveDungeon?.());
    const aliveMonsters = monsterSystem.getAliveMonsters?.() || [];

    shadowSoldiers.forEach((soldier, idx) => {
        soldier.attackTimer = Math.max(0, soldier.attackTimer - deltaTime);

        let target = null;
        let bestDist = 22;
        for (const m of aliveMonsters) {
            const dx = m.mesh.position.x - soldier.mesh.position.x;
            const dz = m.mesh.position.z - soldier.mesh.position.z;
            const d = Math.hypot(dx, dz);
            if (d < bestDist) {
                bestDist = d;
                target = m;
            }
        }

        let goalX;
        let goalZ;
        if (target) {
            goalX = target.mesh.position.x;
            goalZ = target.mesh.position.z;
        } else {
            const angle = (idx / Math.max(1, shadowSoldiers.length)) * Math.PI * 2 + performance.now() * 0.0006;
            goalX = pPos.x + Math.cos(angle) * 3.5;
            goalZ = pPos.z + Math.sin(angle) * 3.5;
        }

        const boundedGoal = clampToArenaBounds(goalX, goalZ, inCave);
        const dx = boundedGoal.x - soldier.mesh.position.x;
        const dz = boundedGoal.z - soldier.mesh.position.z;
        const dist = Math.hypot(dx, dz);

        if (dist > 2.2) {
            const speed = 15;
            soldier.mesh.position.x += (dx / dist) * speed * deltaTime;
            soldier.mesh.position.z += (dz / dist) * speed * deltaTime;
            soldier.mesh.rotation.y = Math.atan2(dx, dz);
        } else if (target && soldier.attackTimer <= 0) {
            monsterSystem.damageMonster(target, soldier.attackDamage);
            soldier.attackTimer = soldier.attackCooldown;
        }

        const boundedPos = clampToArenaBounds(soldier.mesh.position.x, soldier.mesh.position.z, inCave);
        soldier.mesh.position.x = boundedPos.x;
        soldier.mesh.position.z = boundedPos.z;
        soldier.mesh.position.y = inCave
            ? CAVE_ORIGIN.y + 0.5
            : (world.getHeight ? world.getHeight(boundedPos.x, boundedPos.z) : pPos.y - 2);
    });
}

// MULTIPLAYER SYSTEM
const multiplayer = createMultiplayer(scene, player);
const inventory = createInventory(player);

const hunterProgression = {
    rank: "E",
    kills: 0,
    teamId: null,
    teammateId: null
};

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

const monsterPlayer = {
    getPosition: () => player.getPosition(),
    takeDamage: amount => player.takeDamage(amount),
    gainExperience: amount => player.gainExperience(amount),
    addGold: amount => inventory.addGold(amount),
    world
};

// Give quests access to inventory gold rewards.
const questPlayer = {
    gainExperience: amount => player.gainExperience(amount),
    addGold: amount => inventory.addGold(amount)
};

const quests = createQuestSystem(questPlayer);

const monsterSystem = createMonsterSystem(scene, monsterPlayer, {
    onMonsterDefeated: (monster) => {
        hunterProgression.kills += 1;
        lastDefeatedSoul = {
            name: monster.name || "Monster",
            isBoss: Boolean(monster.isBoss)
        };

        const killKind = monster.isBoss ? "boss" : monster.elite ? "elite" : "normal";
        quests.recordMonsterKill(killKind);

        const activeDungeon = dungeonsRef?.getActiveDungeon?.();
        if (activeDungeon) {
            const remainingHallMonsters = dungeonMonsters.filter(m => m.alive);
            if (remainingHallMonsters.length === 0 && !dungeonsRef.isBossRoomUnlocked?.()) {
                dungeonsRef.unlockBossRoom?.();
                ui.showMessage("All hall monsters defeated! Approach the Boss Door and press [G] to unlock/open.");
            }

            if (monster.isBoss) {
                dungeonsRef.markBossDefeated();
            }
        }
    }
});
combat.setMonsterSystem(monsterSystem);

function spawnDungeonWave(dungeon) {
    clearDungeonMonsters();

    const monsterTypes = {
        goblin: ["goblin", "goblin", "wolf"],
        spider: ["ant", "wolf", "demon"],
        demon: ["demon", "ant", "shadow"],
        ice: ["ice", "ice", "shadow"],
        shadow: ["shadow", "ant", "demon"]
    };

    const types = monsterTypes[dungeon.type] || ["goblin"];
    const caveY = CAVE_ORIGIN.y + 0.5;

    const offsets = [
        [-12, -8],
        [12, -8],
        [-10, 6],
        [10, 6]
    ];

    for (let i = 0; i < types.length; i++) {
        const [ox, oz] = offsets[i];
        const monster = monsterSystem.spawnMonster(
            types[i],
            CAVE_ORIGIN.x + ox,
            CAVE_ORIGIN.z + oz,
            { y: caveY }
        );

        if (monster) {
            dungeonMonsters.push(monster);
        }
    }

    currentDungeonBoss = monsterSystem.spawnBoss(
        CAVE_ORIGIN.x,
        BOSS_SPAWN_Z,
        dungeon.boss,
        { y: caveY }
    );

    console.log(`${dungeon.name}: cave monsters and ${dungeon.boss} spawned.`);
}

function updateDungeonProgress() {
    const dungeon = dungeons.getActiveDungeon();
    if (!dungeon) return;

    const pState = player.getState?.();
    if (pState && pState.hp <= 0) {
        clearShadowSoldiers();
        clearDungeonMonsters();
        dungeons.exitDungeon({ force: true });
        if (typeof player.heal === "function") {
            player.heal(pState.maxHp || 100);
        }
        ui.showMessage("You fell in the dungeon cave! Returned to the overworld.");
        return;
    }

    if (currentDungeonBoss && !currentDungeonBoss.alive) {
        dungeons.markBossDefeated();
        clearShadowSoldiers();
        clearDungeonMonsters();
        dungeons.exitDungeon({ force: true });
        ui.showMessage(`${dungeon.boss} defeated! Teleported back from the cave.`);
    }
}

const dungeonPlayer = {
    camera,
    getPosition: () => player.getPosition(),
    setPosition: (xOrPos, y, z) => {
        if (typeof xOrPos === "number" && Number.isFinite(xOrPos)) {
            return player.setPosition(xOrPos, y, z);
        }
        if (xOrPos instanceof THREE.Vector3) {
            return player.setPosition(xOrPos.x, xOrPos.y, xOrPos.z);
        }
        if (xOrPos && typeof xOrPos === "object") {
            return player.setPosition(xOrPos.x, xOrPos.y, xOrPos.z);
        }
        return false;
    }
};

const dungeons = createDungeonSystem(scene, dungeonPlayer);
dungeonsRef = dungeons;

const saveSystem = createSaveSystem();

const ui = createUI();

// --------------------------------------------------
// ADVENTURE CLUB, HUNTERS ASSOCIATION & CO-OP TEAM
// --------------------------------------------------

function syncHunterRank() {
    const pRank = player.getState?.()?.rank;
    if (pRank && RANK_ORDER.indexOf(pRank) > RANK_ORDER.indexOf(hunterProgression.rank)) {
        hunterProgression.rank = pRank;
    }
}

function assignWaiterQuest() {
    syncHunterRank();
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
    syncHunterRank();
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

    if (typeof window.getHunterCustomization === "function" && typeof player.setAppearance === "function") {
        player.setAppearance(window.getHunterCustomization());
    }

    gameStarted = true;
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

renderer.domElement.addEventListener("contextmenu", (event) => {
    event.preventDefault();
});

// --------------------------------------------------
// SAVE GAME
// --------------------------------------------------

function saveCurrentGame() {
    const pState = player.getState();
    const saveResult = saveSystem.saveGame({
        player: {
            ...pState,
            appearance: pState.appearance || player.getAppearance?.(),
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

    // E: Co-op team near another player, or enter dungeon cave (exit only on boss kill or death)
    if (key === "e") {
        const activeDungeon = dungeons.getActiveDungeon();

        if (activeDungeon) {
            ui.showMessage(`Defeat ${activeDungeon.boss} to escape the cave!`);
        } else if (!tryFormNearbyTeam()) {
            const nearbyDungeon = dungeons.getNearbyDungeon();

            if (nearbyDungeon) {
                const entered = dungeons.enterDungeon(nearbyDungeon);

                if (entered) {
                    quests.recordDungeonExplored();
                    spawnDungeonWave(nearbyDungeon);
                    ui.showMessage(
                        `Teleported into ${nearbyDungeon.name}! Defeat ${nearbyDungeon.boss} to return.`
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

    // G: Toggle dungeon boss door or nearby door/gate
    if (key === "g") {
        if (dungeons.getActiveDungeon() && dungeons.isNearBossDoor()) {
            const res = dungeons.toggleBossDoor();
            if (res?.handled && res.message) {
                ui.showMessage(res.message);
            }
            return;
        }

        const nearest = doorSystem.getNearestDoor(camera.position);

        if (doorSystem.interact()) {
            ui.showMessage(nearest?.isOpen ? "Door closed." : "Door opened.");
        }
    }

    // M: Toggle map
    if (key === "m") {
        ui.toggleMap();
    }

    // R: Solo Leveling - ARISE (Shadow Extraction)
    if (key === "r") {
        triggerArise();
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

    if (!dungeons.getActiveDungeon()) {
        world.update(deltaTime, camera.position);
    }

    combat.update(deltaTime);
    updateShadowSoldiers(deltaTime);
    monsterSystem.update(deltaTime);
    updateDungeonProgress();
    multiplayer.update(deltaTime);
    dungeons.update(deltaTime);
    doorSystem.update(deltaTime);

    updateNavLine(player.getPosition(), quests.getTrackedQuest(), world.getHeight);
    updateMinimap(player.getPosition(), camera.rotation.y);

    const pState = player.getState();
    syncHunterRank();
    ui.update(pState);

    if (typeof window.updatePowerHotbar === "function") {
        const cooldowns = combat.getCooldowns?.() || { normal: 0, mana: 0 };

        window.updatePowerHotbar({
            normalCooldown: cooldowns.normal,
            manaCooldown: cooldowns.mana,
            ariseCooldown: ariseCooldownTimer,
            shadowCount: shadowSoldiers.length,
            mana: pState.mana,
            manaCost: 25,
            ariseManaCost: ARISE_MANA_COST
        });
    }

    const activeDungeon = dungeons.getActiveDungeon();
    const regionName = activeDungeon
        ? `${activeDungeon.name} (Cave)`
        : world.getRegionName(camera.position);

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
        const pState = player.getState();
        saveSystem.saveGame({
            player: {
                ...pState,
                appearance: pState.appearance || player.getAppearance?.(),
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