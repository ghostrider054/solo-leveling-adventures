
import * as THREE from "three";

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

    const floorGeometry = new THREE.CylinderGeometry(
        42, 42, 2, 48
    );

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

        // Portal frame
        const frame = new THREE.TorusGeometry(5, 0.65, 12, 48);

        const portal = new THREE.Mesh(frame, portalMaterial);
        portal.position.y = 6;
        portalGroup.add(portal);

        // Portal pillars
        for (const side of [-1, 1]) {
            const pillar = new THREE.Mesh(
                new THREE.BoxGeometry(1.4, 12, 1.4),
                stoneMaterial
            );

            pillar.position.set(side * 5, 6, 0);
            portalGroup.add(pillar);
        }

        // Portal base
        const base = new THREE.Mesh(
            new THREE.BoxGeometry(13, 1.2, 3),
            stoneMaterial
        );

        base.position.y = 0.6;
        portalGroup.add(base);

        // Glowing portal surface
        const surface = new THREE.Mesh(
            new THREE.CircleGeometry(4.3, 40),
            portalMaterial
        );

        surface.position.set(0, 6, -0.1);
        portalGroup.add(surface);

        portalGroup.position.set(
            definition.x,
            0,
            definition.z
        );

        dungeonGroup.add(portalGroup);

        return portalGroup;
    }

    function createDungeonInterior(definition) {
        const group = new THREE.Group();

        const stoneMaterial = new THREE.MeshStandardMaterial({
            color: 0x343744,
            roughness: 0.95
        });

        const floorMaterial = new THREE.MeshStandardMaterial({
            color: 0x555866,
            roughness: 0.9
        });

        const glowMaterial = new THREE.MeshBasicMaterial({
            color: definition.color
        });

        // Floor
        const floor = new THREE.Mesh(
            floorGeometry,
            floorMaterial
        );

        floor.position.y = -1;
        group.add(floor);

        // Outer walls
        const wallRadius = 42;
        const wallCount = 32;

        for (let i = 0; i < wallCount; i++) {
            const angle = (i / wallCount) * Math.PI * 2;

            const wall = new THREE.Mesh(
                new THREE.BoxGeometry(8, 13, 3),
                stoneMaterial
            );

            wall.position.set(
                Math.cos(angle) * wallRadius,
                5.5,
                Math.sin(angle) * wallRadius
            );

            wall.rotation.y = -angle;
            group.add(wall);
        }

        // Pillars
        for (let i = 0; i < 8; i++) {
            const angle = (i / 8) * Math.PI * 2;

            const pillar = new THREE.Mesh(
                new THREE.CylinderGeometry(1.2, 1.6, 10, 8),
                stoneMaterial
            );

            pillar.position.set(
                Math.cos(angle) * 25,
                5,
                Math.sin(angle) * 25
            );

            group.add(pillar);
        }

        // Boss altar
        const altar = new THREE.Mesh(
            new THREE.CylinderGeometry(7, 9, 2, 8),
            glowMaterial
        );

        altar.position.y = 1;
        group.add(altar);

        // Dungeon lighting
        const light = new THREE.PointLight(
            definition.color,
            2.5,
            100
        );

        light.position.set(0, 12, 0);
        group.add(light);

        // Decorative crystals
        for (let i = 0; i < 12; i++) {
            const angle = (i / 12) * Math.PI * 2;

            const crystal = new THREE.Mesh(
                new THREE.OctahedronGeometry(1.2),
                glowMaterial
            );

            crystal.position.set(
                Math.cos(angle) * 34,
                2,
                Math.sin(angle) * 34
            );

            group.add(crystal);
        }

        group.visible = false;

        scene.add(group);

        return group;
    }

    for (const definition of dungeonDefinitions) {
        const portal = createPortal(definition);
        const interior = createDungeonInterior(definition);

        dungeons.push({
            ...definition,
            portal,
            interior,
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

        // Hide outdoor portals
        for (const item of dungeons) {
            item.portal.visible = false;
        }

        // Show selected dungeon interior
        dungeon.interior.visible = true;

        activeDungeon = dungeon;
        dungeon.explored = true;

        // Move the player into the dungeon
        player.setPosition(0, 2, 0);

        console.log(`Entered ${dungeon.name}`);

        return true;
    }

    function exitDungeon() {
        if (!activeDungeon) return false;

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

        return true;
    }

    function update(deltaTime) {
        for (const dungeon of dungeons) {
            if (dungeon.portal.visible) {
                dungeon.portal.rotation.y += deltaTime * 0.25;
            }
        }
    }

    function getDungeons() {
        return dungeons;
    }

    function getActiveDungeon() {
        return activeDungeon;
    }

    function getNearbyDungeon() {
        return findNearbyDungeon();
    }

    function markBossDefeated() {
        if (!activeDungeon) return false;

        activeDungeon.bossDefeated = true;

        console.log(
            `${activeDungeon.boss} defeated!`
        );

        return true;
    }

    return {
        enterDungeon,
        exitDungeon,
        update,
        getDungeons,
        getActiveDungeon,
        getNearbyDungeon,
        markBossDefeated
    };
}
