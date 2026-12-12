import * as THREE from "three";

export const CAVE_ORIGIN = { x: 0, y: -200, z: 0 };
export const BOSS_ROOM_DOOR_Z = CAVE_ORIGIN.z - 32;
export const BOSS_SPAWN_Z = CAVE_ORIGIN.z - 54;

export function createDungeonSystem(scene, player) {
    const dungeonGroup = new THREE.Group();
    dungeonGroup.name = "DungeonSystem";
    scene.add(dungeonGroup);

    const dungeonDefinitions = [
        {
            name: "Goblin Cave",
            type: "goblin",
            x: -180,
            z: -100,
            color: 0x42d66b,
            difficulty: "E",
            boss: "Goblin King",
            bossHealth: 1200
        },
        {
            name: "Spider Nest",
            type: "spider",
            x: -290,
            z: 70,
            color: 0x9d65dc,
            difficulty: "D",
            boss: "Giant Spider",
            bossHealth: 1800
        },
        {
            name: "Demon Castle",
            type: "demon",
            x: 300,
            z: -100,
            color: 0xe74c3c,
            difficulty: "B",
            boss: "Demon Commander",
            bossHealth: 3500
        },
        {
            name: "Frozen Dungeon",
            type: "ice",
            x: -100,
            z: 300,
            color: 0x55d9ff,
            difficulty: "A",
            boss: "Frost Monarch",
            bossHealth: 5000
        },
        {
            name: "Shadow Dungeon",
            type: "shadow",
            x: 310,
            z: 310,
            color: 0x8e44ad,
            difficulty: "S",
            boss: "Shadow Guardian",
            bossHealth: 8000
        }
    ];

    const dungeons = [];

    let activeDungeon = null;
    let returnPosition = null;
    let bossRoomUnlocked = false;
    let bossDoorOpen = false;
    let bossDoorTargetAngle = 0;

    const mainFloorGeometry = new THREE.CylinderGeometry(36, 36, 2, 48);
    const bossRoomFloorGeometry = new THREE.CylinderGeometry(24, 24, 2, 40);

    function createPortal(definition) {
        const portalGroup = new THREE.Group();

        const stoneMaterial = new THREE.MeshStandardMaterial({
            color: 0x424653,
            roughness: 0.9
        });

        const portalMaterial = new THREE.MeshBasicMaterial({
            color: definition.color,
            transparent: true,
            opacity: 0.75,
            side: THREE.DoubleSide
        });

        const frame = new THREE.TorusGeometry(5, 0.65, 12, 48);
        const portal = new THREE.Mesh(frame, portalMaterial);
        portal.position.y = 6;
        portalGroup.add(portal);

        for (const side of [-1, 1]) {
            const pillar = new THREE.Mesh(
                new THREE.BoxGeometry(1.4, 12, 1.4),
                stoneMaterial
            );
            pillar.position.set(side * 5, 6, 0);
            portalGroup.add(pillar);
        }

        const base = new THREE.Mesh(
            new THREE.BoxGeometry(13, 1.2, 3),
            stoneMaterial
        );
        base.position.y = 0.6;
        portalGroup.add(base);

        const surface = new THREE.Mesh(
            new THREE.CircleGeometry(4.3, 40),
            portalMaterial
        );
        surface.position.set(0, 6, -0.1);
        portalGroup.add(surface);

        portalGroup.position.set(definition.x, 0, definition.z);
        dungeonGroup.add(portalGroup);

        return portalGroup;
    }

    function createDungeonCaveInterior(definition) {
        const group = new THREE.Group();
        group.position.set(CAVE_ORIGIN.x, CAVE_ORIGIN.y, CAVE_ORIGIN.z);

        const caveRockMat = new THREE.MeshStandardMaterial({
            color: 0x26242c,
            roughness: 0.96
        });

        const caveFloorMat = new THREE.MeshStandardMaterial({
            color: 0x3a3642,
            roughness: 0.92
        });

        const bossFloorMat = new THREE.MeshStandardMaterial({
            color: 0x2b1d2e,
            roughness: 0.88
        });

        const gateStoneMat = new THREE.MeshStandardMaterial({
            color: 0x1d1a24,
            roughness: 0.65,
            metalness: 0.35
        });

        const doorLeafMat = new THREE.MeshStandardMaterial({
            color: 0x2f253b,
            roughness: 0.45,
            metalness: 0.55
        });

        const lockRuneMat = new THREE.MeshStandardMaterial({
            color: 0xff3b3b,
            emissive: 0xcc1111,
            emissiveIntensity: 1.4,
            roughness: 0.3
        });

        const glowMat = new THREE.MeshBasicMaterial({
            color: definition.color
        });

        // 1. MAIN MONSTER HALL
        const mainFloor = new THREE.Mesh(mainFloorGeometry, caveFloorMat);
        mainFloor.position.set(0, -1, 0);
        mainFloor.receiveShadow = true;
        group.add(mainFloor);

        const mainCeiling = new THREE.Mesh(
            new THREE.SphereGeometry(37, 24, 16, 0, Math.PI * 2, 0, Math.PI * 0.5),
            caveRockMat
        );
        mainCeiling.position.set(0, 13, 0);
        group.add(mainCeiling);

        const mainRadius = 35.5;
        const mainWallCount = 36;
        for (let i = 0; i < mainWallCount; i++) {
            const angle = (i / mainWallCount) * Math.PI * 2;
            const rx = Math.cos(angle) * mainRadius;
            const rz = Math.sin(angle) * mainRadius;

            if (rz < -28 && Math.abs(rx) < 8.5) {
                continue;
            }

            const rockWall = new THREE.Mesh(
                new THREE.DodecahedronGeometry(6.0, 1),
                caveRockMat
            );
            rockWall.position.set(rx, 5.2, rz);
            rockWall.scale.set(1.2, 1.8, 1.2);
            group.add(rockWall);

            const stalactite = new THREE.Mesh(
                new THREE.ConeGeometry(1.5, 5.0, 6),
                caveRockMat
            );
            stalactite.position.set(
                Math.cos(angle) * (mainRadius * 0.65),
                14.5,
                Math.sin(angle) * (mainRadius * 0.65)
            );
            stalactite.rotation.x = Math.PI;
            group.add(stalactite);
        }

        for (let i = 0; i < 6; i++) {
            const angle = (i / 6) * Math.PI * 2 + 0.45;
            const px = Math.cos(angle) * 20;
            const pz = Math.sin(angle) * 20;
            if (pz < -24 && Math.abs(px) < 9) continue;

            const pillar = new THREE.Mesh(
                new THREE.CylinderGeometry(1.3, 1.9, 12.5, 7),
                caveRockMat
            );
            pillar.position.set(px, 6.25, pz);
            group.add(pillar);
        }

        // 2. GRAND BOSS DOORWAY AT LOCAL Z = -32
        const doorZ = -32;
        const doorWidth = 7.4;
        const doorHeight = 8.5;

        for (const side of [-1, 1]) {
            const archPillar = new THREE.Mesh(
                new THREE.BoxGeometry(2.4, doorHeight + 1.5, 3.0),
                gateStoneMat
            );
            archPillar.position.set(side * (doorWidth / 2 + 1.2), (doorHeight + 1.5) / 2, doorZ);
            group.add(archPillar);
        }

        const archLintel = new THREE.Mesh(
            new THREE.BoxGeometry(doorWidth + 5.6, 2.2, 3.4),
            gateStoneMat
        );
        archLintel.position.set(0, doorHeight + 1.1, doorZ);
        group.add(archLintel);

        const leafWidth = doorWidth / 2 - 0.08;
        const leftHinge = new THREE.Group();
        leftHinge.position.set(-doorWidth / 2, 0, doorZ);

        const leftLeaf = new THREE.Mesh(
            new THREE.BoxGeometry(leafWidth, doorHeight, 0.55),
            doorLeafMat
        );
        leftLeaf.position.set(leafWidth / 2, doorHeight / 2, 0);
        leftHinge.add(leftLeaf);

        const rightHinge = new THREE.Group();
        rightHinge.position.set(doorWidth / 2, 0, doorZ);

        const rightLeaf = new THREE.Mesh(
            new THREE.BoxGeometry(leafWidth, doorHeight, 0.55),
            doorLeafMat
        );
        rightLeaf.position.set(-leafWidth / 2, doorHeight / 2, 0);
        rightHinge.add(rightLeaf);

        const lockSeal = new THREE.Mesh(
            new THREE.BoxGeometry(4.2, 0.55, 0.8),
            lockRuneMat
        );
        lockSeal.position.set(0, doorHeight * 0.46, doorZ);

        group.add(leftHinge, rightHinge, lockSeal);

        // 3. INNER BOSS CHAMBER AT LOCAL Z = -54
        const bossRoomZ = -54;
        const bossRoomFloor = new THREE.Mesh(bossRoomFloorGeometry, bossFloorMat);
        bossRoomFloor.position.set(0, -1, bossRoomZ);
        bossRoomFloor.receiveShadow = true;
        group.add(bossRoomFloor);

        const bridgeFloor = new THREE.Mesh(
            new THREE.BoxGeometry(10, 2, 14),
            bossFloorMat
        );
        bridgeFloor.position.set(0, -1, -34);
        group.add(bridgeFloor);

        const bossCeiling = new THREE.Mesh(
            new THREE.SphereGeometry(25, 22, 14, 0, Math.PI * 2, 0, Math.PI * 0.5),
            caveRockMat
        );
        bossCeiling.position.set(0, 14, bossRoomZ);
        group.add(bossCeiling);

        const bossWallRadius = 23.5;
        const bossWallCount = 28;
        for (let i = 0; i < bossWallCount; i++) {
            const angle = (i / bossWallCount) * Math.PI * 2;
            const rx = Math.cos(angle) * bossWallRadius;
            const rz = bossRoomZ + Math.sin(angle) * bossWallRadius;

            if (rz > bossRoomZ + 17 && Math.abs(rx) < 6.5) {
                continue;
            }

            const rockWall = new THREE.Mesh(
                new THREE.DodecahedronGeometry(5.5, 1),
                caveRockMat
            );
            rockWall.position.set(rx, 5.5, rz);
            rockWall.scale.set(1.2, 1.9, 1.2);
            group.add(rockWall);
        }

        const altar = new THREE.Mesh(
            new THREE.CylinderGeometry(6.5, 8.5, 1.6, 8),
            glowMat
        );
        altar.position.set(0, 0.8, bossRoomZ - 4);
        group.add(altar);

        const mainLight = new THREE.PointLight(definition.color, 3.2, 95);
        mainLight.position.set(0, 11, 0);
        group.add(mainLight);

        const bossLight = new THREE.PointLight(definition.color, 4.0, 80);
        bossLight.position.set(0, 12, bossRoomZ);
        group.add(bossLight);

        for (let i = 0; i < 12; i++) {
            const angle = (i / 12) * Math.PI * 2;
            const cz = Math.sin(angle) * 29;
            if (cz < -26) continue;

            const crystal = new THREE.Mesh(
                new THREE.OctahedronGeometry(1.2),
                glowMat
            );
            crystal.position.set(Math.cos(angle) * 29, 1.5, cz);
            group.add(crystal);
        }

        group.visible = false;
        scene.add(group);

        return {
            group,
            leftHinge,
            rightHinge,
            lockSeal,
            lockRuneMat
        };
    }

    for (const definition of dungeonDefinitions) {
        const portal = createPortal(definition);
        const built = createDungeonCaveInterior(definition);

        dungeons.push({
            ...definition,
            portal,
            interior: built.group,
            doorParts: built,
            explored: false,
            bossDefeated: false
        });
    }

    function findNearbyDungeon() {
        if (!player.getPosition) return null;
        const position = player.getPosition();

        let nearest = null;
        let nearestDistance = Infinity;

        for (const dungeon of dungeons) {
            const distance = Math.hypot(
                position.x - dungeon.x,
                position.z - dungeon.z
            );

            if (distance < 13 && distance < nearestDistance) {
                nearest = dungeon;
                nearestDistance = distance;
            }
        }

        return nearest;
    }

    function enterDungeon(dungeon = findNearbyDungeon()) {
        if (activeDungeon || !dungeon) return false;

        returnPosition = player.getPosition().clone();

        for (const item of dungeons) {
            item.portal.visible = false;
            item.interior.visible = false;
        }

        dungeon.interior.visible = true;
        activeDungeon = dungeon;
        dungeon.explored = true;
        dungeon.bossDefeated = false;

        bossRoomUnlocked = false;
        bossDoorOpen = false;
        bossDoorTargetAngle = 0;
        if (dungeon.doorParts) {
            dungeon.doorParts.leftHinge.rotation.y = 0;
            dungeon.doorParts.rightHinge.rotation.y = 0;
            dungeon.doorParts.lockSeal.visible = true;
            dungeon.doorParts.lockRuneMat.color.setHex(0xff3b3b);
            dungeon.doorParts.lockRuneMat.emissive.setHex(0xcc1111);
        }

        player.setPosition(CAVE_ORIGIN.x, CAVE_ORIGIN.y + 2, CAVE_ORIGIN.z + 18);

        console.log(`Teleported into ${dungeon.name} cave.`);
        return true;
    }

    function unlockBossRoom() {
        if (!activeDungeon || bossRoomUnlocked) return false;

        bossRoomUnlocked = true;
        if (activeDungeon.doorParts) {
            activeDungeon.doorParts.lockRuneMat.color.setHex(0x22c55e);
            activeDungeon.doorParts.lockRuneMat.emissive.setHex(0x15803d);
        }
        return true;
    }

    function isBossRoomUnlocked() {
        return bossRoomUnlocked;
    }

    function isBossDoorOpen() {
        return bossDoorOpen;
    }

    function isNearBossDoor(maxDist = 8.5) {
        if (!activeDungeon || !player.getPosition) return false;
        const pos = player.getPosition();
        const dist = Math.hypot(pos.x - CAVE_ORIGIN.x, pos.z - BOSS_ROOM_DOOR_Z);
        return dist <= maxDist;
    }

    function toggleBossDoor() {
        if (!activeDungeon || !isNearBossDoor()) {
            return { handled: false };
        }

        if (!bossRoomUnlocked) {
            return {
                handled: true,
                locked: true,
                message: "The Boss Door is sealed! Defeat all monsters in the hall first."
            };
        }

        bossDoorOpen = !bossDoorOpen;
        bossDoorTargetAngle = bossDoorOpen ? Math.PI * 0.48 : 0;
        if (activeDungeon.doorParts?.lockSeal) {
            activeDungeon.doorParts.lockSeal.visible = !bossDoorOpen;
        }

        return {
            handled: true,
            locked: false,
            isOpen: bossDoorOpen,
            message: bossDoorOpen
                ? `Boss Door opened! Enter and defeat ${activeDungeon.boss}!`
                : "Boss Door closed."
        };
    }

    function getCaveColliders() {
        if (!activeDungeon) return [];

        const colliders = [];
        const minY = CAVE_ORIGIN.y - 2;
        const maxY = CAVE_ORIGIN.y + 18;

        colliders.push(
            { minX: -40, maxX: -3.7, minY, maxY, minZ: BOSS_ROOM_DOOR_Z - 2.2, maxZ: BOSS_ROOM_DOOR_Z + 2.2 },
            { minX: 3.7, maxX: 40, minY, maxY, minZ: BOSS_ROOM_DOOR_Z - 2.2, maxZ: BOSS_ROOM_DOOR_Z + 2.2 }
        );

        if (!bossDoorOpen) {
            colliders.push({
                minX: -3.8,
                maxX: 3.8,
                minY,
                maxY,
                minZ: BOSS_ROOM_DOOR_Z - 1.2,
                maxZ: BOSS_ROOM_DOOR_Z + 1.2
            });
        }

        colliders.push(
            { minX: -30, maxX: -22, minY, maxY, minZ: -78, maxZ: BOSS_ROOM_DOOR_Z },
            { minX: 22, maxX: 30, minY, maxY, minZ: -78, maxZ: BOSS_ROOM_DOOR_Z },
            { minX: -30, maxX: 30, minY, maxY, minZ: -80, maxZ: -74 }
        );

        return colliders;
    }

    function exitDungeon(options = {}) {
        const force = options.force === true;
        if (!activeDungeon) return false;
        if (!force && !activeDungeon.bossDefeated) {
            return false;
        }

        activeDungeon.interior.visible = false;

        for (const dungeon of dungeons) {
            dungeon.portal.visible = true;
        }

        if (returnPosition) {
            player.setPosition(returnPosition.x, returnPosition.y, returnPosition.z);
        }

        console.log(`Exited ${activeDungeon.name}`);
        activeDungeon = null;
        returnPosition = null;
        bossRoomUnlocked = false;
        bossDoorOpen = false;
        bossDoorTargetAngle = 0;
        return true;
    }

    function update(deltaTime) {
        const safeDt = Math.min(Math.max(deltaTime || 0.016, 0), 0.1);

        for (const dungeon of dungeons) {
            if (dungeon.portal.visible) {
                dungeon.portal.rotation.y += safeDt * 0.25;
            }
        }

        if (activeDungeon?.doorParts) {
            const { leftHinge, rightHinge } = activeDungeon.doorParts;
            const speed = Math.min(1, safeDt * 5);
            leftHinge.rotation.y += (-bossDoorTargetAngle - leftHinge.rotation.y) * speed;
            rightHinge.rotation.y += (bossDoorTargetAngle - rightHinge.rotation.y) * speed;
        }
    }

    function getDungeons() { return dungeons; }
    function getActiveDungeon() { return activeDungeon; }
    function getNearbyDungeon() { return findNearbyDungeon(); }

    function markBossDefeated() {
        if (!activeDungeon) return false;
        activeDungeon.bossDefeated = true;
        console.log(`${activeDungeon.boss} defeated!`);
        return true;
    }

    return {
        enterDungeon,
        exitDungeon,
        update,
        getDungeons,
        getActiveDungeon,
        getNearbyDungeon,
        markBossDefeated,
        unlockBossRoom,
        isBossRoomUnlocked,
        isBossDoorOpen,
        isNearBossDoor,
        toggleBossDoor,
        getCaveColliders
    };
}