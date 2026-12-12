import * as THREE from "three";
import { createTerrain } from "./terrain.js";

export function createWorld(scene) {
    const staticObstacles = [];
    const doorConfigs = [];

    function addWallCollider(x, z, width, depth) {
        staticObstacles.push({
            minX: x - width / 2,
            maxX: x + width / 2,
            minZ: z - depth / 2,
            maxZ: z + depth / 2
        });
    }

    function registerDoor(config) {
        doorConfigs.push(config);
    }

    const worldGroup = new THREE.Group();
    worldGroup.name = "OpenWorld";
    scene.add(worldGroup);

    // ---------------------------------------------
    // WORLD CONFIGURATION
    // ---------------------------------------------

    const WORLD_RADIUS = 490;

    const regions = [
        {
            name: "Central Hunter City",
            x: 0,
            z: 0,
            radius: 105,
            color: 0x777777,
            description: "The main city where hunters gather."
        },
        {
            name: "Dense Forest",
            x: -230,
            z: 0,
            radius: 135,
            color: 0x24552d,
            description: "A dangerous forest filled with monsters."
        },
        {
            name: "Mountain Range",
            x: 0,
            z: -230,
            radius: 135,
            color: 0x777d85,
            description: "A massive mountain region."
        },
        {
            name: "Desert Wasteland",
            x: 230,
            z: 0,
            radius: 135,
            color: 0xc6a15b,
            description: "A vast desert with ancient ruins."
        },
        {
            name: "Frozen Lands",
            x: 0,
            z: 230,
            radius: 135,
            color: 0xd9e8ef,
            description: "A frozen wilderness."
        },
        {
            name: "Forbidden Zone",
            x: 230,
            z: 230,
            radius: 135,
            color: 0x49344f,
            description: "A mysterious and dangerous territory."
        }
    ];

    // ---------------------------------------------
    // MATERIALS
    // ---------------------------------------------

    const materials = {
        grass: new THREE.MeshStandardMaterial({
            color: 0x285b30,
            roughness: 1
        }),

        darkGrass: new THREE.MeshStandardMaterial({
            color: 0x183b22,
            roughness: 1
        }),

        wood: new THREE.MeshStandardMaterial({
            color: 0x65412b,
            roughness: 1
        }),

        leaves: new THREE.MeshStandardMaterial({
            color: 0x174b28,
            roughness: 1
        }),

        stone: new THREE.MeshStandardMaterial({
            color: 0x65656b,
            roughness: 1
        }),

        building: new THREE.MeshStandardMaterial({
            color: 0x777d88,
            roughness: 0.85
        }),

        roof: new THREE.MeshStandardMaterial({
            color: 0x343c4a,
            roughness: 0.9
        }),

        water: new THREE.MeshStandardMaterial({
            color: 0x176d9c,
            roughness: 0.25,
            metalness: 0.2,
            transparent: true,
            opacity: 0.82
        }),

        crystal: new THREE.MeshStandardMaterial({
            color: 0x76dfff,
            emissive: 0x1688cc,
            emissiveIntensity: 0.65,
            roughness: 0.25
        }),

        forbidden: new THREE.MeshStandardMaterial({
            color: 0x35263e,
            roughness: 0.9
        })
    };

    // ---------------------------------------------
    // TERRAIN
    // ---------------------------------------------

    const terrainSystem = createTerrain(scene, regions);

    function getHeight(x, z) {
        return terrainSystem.getHeightAt(x, z);
    }

    // ---------------------------------------------
    // DETERMINISTIC RANDOM GENERATOR
    // ---------------------------------------------

    let randomSeed = 74291;

    function random() {
        randomSeed = (randomSeed * 16807) % 2147483647;

        return (randomSeed - 1) / 2147483646;
    }

    // ---------------------------------------------
    // OCEAN
    // ---------------------------------------------

    const ocean = new THREE.Mesh(
        new THREE.PlaneGeometry(1800, 1800),
        new THREE.MeshStandardMaterial({
            color: 0x123e62,
            roughness: 0.35,
            metalness: 0.2
        })
    );

    ocean.rotation.x = -Math.PI / 2;
    ocean.position.y = -14;
    ocean.receiveShadow = true;

    worldGroup.add(ocean);

    // ---------------------------------------------
    // TREE GENERATOR
    // ---------------------------------------------

    function createTree(x, z, scale = 1) {
        const tree = new THREE.Group();

        const trunk = new THREE.Mesh(
            new THREE.CylinderGeometry(
                0.8 * scale,
                1.1 * scale,
                8 * scale,
                7
            ),
            materials.wood
        );

        trunk.position.y = 4 * scale;
        trunk.castShadow = true;

        tree.add(trunk);

        const crown = new THREE.Mesh(
            new THREE.ConeGeometry(
                5 * scale,
                12 * scale,
                8
            ),
            materials.leaves
        );

        crown.position.y = 11 * scale;
        crown.castShadow = true;

        tree.add(crown);

        const secondCrown = new THREE.Mesh(
            new THREE.ConeGeometry(
                3.7 * scale,
                9 * scale,
                8
            ),
            materials.leaves
        );

        secondCrown.position.y = 16 * scale;
        secondCrown.castShadow = true;

        tree.add(secondCrown);

        tree.position.set(x, getHeight(x, z), z);

        worldGroup.add(tree);

        return tree;
    }

    // ---------------------------------------------
    // FOREST GENERATION
    // ---------------------------------------------

    function generateForest() {
        for (let i = 0; i < 115; i++) {
            const angle = random() * Math.PI * 2;
            const distance = 55 + random() * 115;

            const x = -230 + Math.cos(angle) * distance;
            const z = Math.sin(angle) * distance;

            createTree(x, z, 0.8 + random() * 0.8);
        }
    }

    // ---------------------------------------------
    // ROCK GENERATOR
    // ---------------------------------------------

    function createRock(x, z, scale = 1, material = materials.stone) {
        const rock = new THREE.Mesh(
            new THREE.DodecahedronGeometry(
                scale * 3,
                1
            ),
            material
        );

        rock.position.set(
            x,
            getHeight(x, z) + scale * 1.3,
            z
        );

        rock.rotation.set(
            random() * 0.5,
            random() * Math.PI,
            random() * 0.5
        );

        rock.scale.set(
            1 + random() * 0.5,
            0.7 + random() * 0.7,
            1 + random() * 0.5
        );

        rock.castShadow = true;
        rock.receiveShadow = true;

        worldGroup.add(rock);

        return rock;
    }

    // ---------------------------------------------
    // MOUNTAIN ROCKS
    // ---------------------------------------------

    function generateMountains() {
        for (let i = 0; i < 65; i++) {
            const angle = random() * Math.PI * 2;
            const distance = 55 + random() * 115;

            const x = Math.cos(angle) * distance;
            const z = -230 + Math.sin(angle) * distance;

            createRock(
                x,
                z,
                1.5 + random() * 4,
                materials.stone
            );
        }
    }

    // ---------------------------------------------
    // DESERT DUNES AND ROCKS
    // ---------------------------------------------

    function generateDesert() {
        for (let i = 0; i < 65; i++) {
            const angle = random() * Math.PI * 2;
            const distance = 45 + random() * 110;

            const x = 230 + Math.cos(angle) * distance;
            const z = Math.sin(angle) * distance;

            createRock(
                x,
                z,
                1 + random() * 2.5,
                materials.wood
            );
        }

        // Ancient desert pillars
        for (let i = 0; i < 8; i++) {
            const x = 230 + (random() - 0.5) * 65;
            const z = (random() - 0.5) * 65;

            const pillar = new THREE.Mesh(
                new THREE.CylinderGeometry(2, 3, 16, 6),
                materials.stone
            );

            pillar.position.set(
                x,
                getHeight(x, z) + 8,
                z
            );

            pillar.castShadow = true;

            worldGroup.add(pillar);
        }
    }

    // ---------------------------------------------
    // FROZEN CRYSTALS
    // ---------------------------------------------

    function generateFrozenRegion() {
        for (let i = 0; i < 45; i++) {
            const angle = random() * Math.PI * 2;
            const distance = 45 + random() * 110;

            const x = Math.cos(angle) * distance;
            const z = 230 + Math.sin(angle) * distance;

            const crystal = new THREE.Mesh(
                new THREE.ConeGeometry(
                    1.5 + random() * 2,
                    8 + random() * 12,
                    6
                ),
                materials.crystal
            );

            crystal.position.set(
                x,
                getHeight(x, z) + 5,
                z
            );

            crystal.rotation.z = (random() - 0.5) * 0.3;
            crystal.castShadow = true;

            worldGroup.add(crystal);
        }
    }

    // ---------------------------------------------
    // FORBIDDEN ZONE
    // ---------------------------------------------

    function generateForbiddenZone() {
        for (let i = 0; i < 55; i++) {
            const angle = random() * Math.PI * 2;
            const distance = 35 + random() * 110;

            const x = 230 + Math.cos(angle) * distance;
            const z = 230 + Math.sin(angle) * distance;

            createRock(
                x,
                z,
                1.5 + random() * 4,
                materials.forbidden
            );
        }

        // Ancient dark obelisks
        for (let i = 0; i < 5; i++) {
            const angle = (i / 5) * Math.PI * 2;
            const x = 230 + Math.cos(angle) * 45;
            const z = 230 + Math.sin(angle) * 45;

            const obelisk = new THREE.Mesh(
                new THREE.CylinderGeometry(0.5, 3, 24, 5),
                materials.forbidden
            );

            obelisk.position.set(
                x,
                getHeight(x, z) + 12,
                z
            );

            obelisk.castShadow = true;

            worldGroup.add(obelisk);
        }
    }

    // ---------------------------------------------
    // HUNTER CITY & DOORS
    // ---------------------------------------------

    function createBuilding(x, z, width, height, depth) {
        const building = new THREE.Group();

        const base = new THREE.Mesh(
            new THREE.BoxGeometry(width, height, depth),
            materials.building
        );

        base.position.y = height / 2;
        base.castShadow = true;
        base.receiveShadow = true;

        building.add(base);

        const roof = new THREE.Mesh(
            new THREE.BoxGeometry(
                width + 2,
                2,
                depth + 2
            ),
            materials.roof
        );

        roof.position.y = height + 1;
        roof.castShadow = true;

        building.add(roof);

        // Glowing windows
        const windowMaterial = new THREE.MeshStandardMaterial({
            color: 0xffdf92,
            emissive: 0xffb84d,
            emissiveIntensity: 0.35
        });

        for (let i = 0; i < 2; i++) {
            for (let j = 0; j < 2; j++) {
                const windowMesh = new THREE.Mesh(
                    new THREE.BoxGeometry(2, 3, 0.3),
                    windowMaterial
                );

                windowMesh.position.set(
                    (i - 0.5) * width * 0.45,
                    height * 0.55 + j * 5,
                    depth / 2 + 0.2
                );

                building.add(windowMesh);
            }
        }

        const groundY = getHeight(x, z);
        building.position.set(x, groundY, z);

        worldGroup.add(building);

        // Solid wall collider for the building footprint
        addWallCollider(x, z, width, depth);

        // Add an interactive front door on the +Z face of the building
        registerDoor({
            x: x - 1.3,
            y: groundY,
            z: z + depth / 2 + 0.15,
            width: 2.6,
            height: 3.6,
            thickness: 0.25,
            yaw: 0
        });

        return building;
    }

    function generateCity() {
        // Main city buildings
        for (let i = 0; i < 22; i++) {
            const angle = random() * Math.PI * 2;
            const distance = 32 + random() * 55;

            const x = Math.cos(angle) * distance;
            const z = Math.sin(angle) * distance;

            createBuilding(
                x,
                z,
                10 + random() * 9,
                15 + random() * 35,
                10 + random() * 9
            );
        }

        // Central Hunter Association tower
        const tower = new THREE.Group();

        const towerBase = new THREE.Mesh(
            new THREE.BoxGeometry(18, 70, 18),
            materials.building
        );

        towerBase.position.y = 35;
        towerBase.castShadow = true;

        tower.add(towerBase);

        const towerTop = new THREE.Mesh(
            new THREE.ConeGeometry(13, 15, 4),
            materials.roof
        );

        towerTop.position.y = 77;
        tower.add(towerTop);

        const towerGroundY = getHeight(0, 0);
        tower.position.set(0, towerGroundY, 0);

        worldGroup.add(tower);

        // Collider for central tower
        addWallCollider(0, 0, 18, 18);
    }

    // ---------------------------------------------
    // ROADS
    // ---------------------------------------------

    function createRoad(startX, startZ, endX, endZ, width = 7) {
        const points = [];

        const steps = 45;

        for (let i = 0; i <= steps; i++) {
            const t = i / steps;

            const x = THREE.MathUtils.lerp(startX, endX, t);
            const z = THREE.MathUtils.lerp(startZ, endZ, t);

            points.push(
                new THREE.Vector3(
                    x,
                    getHeight(x, z) + 0.8,
                    z
                )
            );
        }

        const curve = new THREE.CatmullRomCurve3(points);

        const road = new THREE.Mesh(
            new THREE.TubeGeometry(
                curve,
                100,
                width / 2,
                6,
                false
            ),
            materials.darkGrass
        );

        road.receiveShadow = true;

        worldGroup.add(road);
    }

    function generateRoads() {
        regions.slice(1).forEach(region => {
            createRoad(
                0,
                0,
                region.x,
                region.z,
                8
            );
        });
    }

    // ---------------------------------------------
    // ADVENTURE CLUB, HUNTERS ASSOCIATION & CITIZENS
    // ---------------------------------------------

    const landmarks = {};

    function createAdventureClub(x = 24, z = 18) {
        const y = getHeight(x, z);
        const club = new THREE.Group();
        club.position.set(x, y, z);

        const hall = new THREE.Mesh(
            new THREE.BoxGeometry(16, 7, 14),
            materials.building
        );
        hall.position.y = 3.5;
        hall.castShadow = true;
        hall.receiveShadow = true;

        const roof = new THREE.Mesh(
            new THREE.BoxGeometry(17.5, 1.8, 15.5),
            materials.roof
        );
        roof.position.y = 7.9;
        roof.castShadow = true;

        const counter = new THREE.Mesh(
            new THREE.BoxGeometry(6, 1.3, 1.5),
            materials.wood
        );
        counter.position.set(0, 0.65, 3);

        const waiter = new THREE.Mesh(
            new THREE.CapsuleGeometry(0.45, 1.1, 4, 8),
            new THREE.MeshStandardMaterial({ color: 0x38bdf8 })
        );
        waiter.position.set(0, 1.2, 1.5);
        waiter.castShadow = true;

        club.add(hall, roof, counter, waiter);
        worldGroup.add(club);

        addWallCollider(x, z, 16, 14);
        registerDoor({
            x: x - 1.3,
            y,
            z: z + 7.15,
            width: 2.6,
            height: 3.6,
            thickness: 0.25,
            yaw: 0
        });

        landmarks.adventureClub = {
            pos: new THREE.Vector3(x, y, z + 8.5),
            waiterPos: new THREE.Vector3(x, y, z + 4.5)
        };
    }

    function createHuntersAssociation(x = -24, z = 18) {
        const y = getHeight(x, z);
        const association = new THREE.Group();
        association.position.set(x, y, z);

        const assocTower = new THREE.Mesh(
            new THREE.BoxGeometry(12, 12, 12),
            materials.stone
        );
        assocTower.position.y = 6;
        assocTower.castShadow = true;
        assocTower.receiveShadow = true;

        const assessor = new THREE.Mesh(
            new THREE.CapsuleGeometry(0.5, 1.2, 4, 8),
            new THREE.MeshStandardMaterial({ color: 0xfbbf24 })
        );
        assessor.position.set(0, 1.2, 7.2);
        assessor.castShadow = true;

        association.add(assocTower, assessor);
        worldGroup.add(association);

        addWallCollider(x, z, 12, 12);
        registerDoor({
            x: x - 1.3,
            y,
            z: z + 6.15,
            width: 2.6,
            height: 3.6,
            thickness: 0.25,
            yaw: 0
        });

        landmarks.huntersAssociation = {
            pos: new THREE.Vector3(x, y, z + 8.5)
        };
    }

    function pickWaypoint(maxRadius = 360) {
        const angle = random() * Math.PI * 2;
        const radius = random() * maxRadius;
        const x = Math.cos(angle) * radius;
        const z = Math.sin(angle) * radius;
        return new THREE.Vector3(x, getHeight(x, z) + 1.0, z);
    }

    function createRoamingCitizens(count = 24) {
        const citizens = [];
        const geo = new THREE.CapsuleGeometry(0.4, 1.0, 4, 8);

        for (let i = 0; i < count; i++) {
            const mat = new THREE.MeshStandardMaterial({
                color: new THREE.Color().setHSL(random(), 0.55, 0.55)
            });
            const mesh = new THREE.Mesh(geo, mat);
            const start = pickWaypoint(360);
            mesh.position.copy(start);
            mesh.castShadow = true;
            worldGroup.add(mesh);

            citizens.push({
                mesh,
                target: pickWaypoint(360),
                speed: 2.2 + random() * 1.6
            });
        }

        return function updateCitizens(dt) {
            for (const c of citizens) {
                const dx = c.target.x - c.mesh.position.x;
                const dz = c.target.z - c.mesh.position.z;
                const dist = Math.hypot(dx, dz);

                if (dist < 1.6) {
                    c.target = pickWaypoint(360);
                } else {
                    const vx = dx / dist;
                    const vz = dz / dist;
                    c.mesh.position.x += vx * c.speed * dt;
                    c.mesh.position.z += vz * c.speed * dt;
                    c.mesh.position.y = getHeight(c.mesh.position.x, c.mesh.position.z) + 1.0;
                    c.mesh.rotation.y = Math.atan2(vx, vz);
                }
            }
        };
    }

    // ---------------------------------------------
    // RIVER
    // ---------------------------------------------

    function createRiver() {
        const points = [
            new THREE.Vector3(-350, -5, -110),
            new THREE.Vector3(-270, -4, -70),
            new THREE.Vector3(-190, -3, -30),
            new THREE.Vector3(-120, -3, 15),
            new THREE.Vector3(-40, -4, 65),
            new THREE.Vector3(70, -5, 110)
        ];

        for (const point of points) {
            point.y = Math.max(-5, getHeight(point.x, point.z) - 1.5);
        }

        const curve = new THREE.CatmullRomCurve3(points);

        const river = new THREE.Mesh(
            new THREE.TubeGeometry(
                curve,
                100,
                5,
                10,
                false
            ),
            materials.water
        );

        worldGroup.add(river);
    }

    // ---------------------------------------------
    // WORLD BOUNDARY
    // ---------------------------------------------

    function createWorldBoundary() {
        for (let i = 0; i < 80; i++) {
            const angle = (i / 80) * Math.PI * 2;

            const x = Math.cos(angle) * WORLD_RADIUS;
            const z = Math.sin(angle) * WORLD_RADIUS;

            createRock(
                x,
                z,
                4 + random() * 5,
                materials.stone
            );
        }
    }

    // ---------------------------------------------
    // GENERATE WORLD
    // ---------------------------------------------

    generateForest();
    generateMountains();
    generateDesert();
    generateFrozenRegion();
    generateForbiddenZone();
    generateCity();
    generateRoads();
    createAdventureClub(24, 18);
    createHuntersAssociation(-24, 18);
    const updateCitizens = createRoamingCitizens(24);
    createRiver();
    createWorldBoundary();

    // ---------------------------------------------
    // REGION DETECTION
    // ---------------------------------------------

    function getRegion(position) {
        let nearestRegion = null;
        let nearestDistance = Infinity;

        for (const region of regions) {
            const distance = Math.hypot(
                position.x - region.x,
                position.z - region.z
            );

            if (distance < nearestDistance) {
                nearestDistance = distance;
                nearestRegion = region;
            }
        }

        return nearestRegion;
    }

    function getRegionName(position) {
        const region = getRegion(position);

        if (!region) {
            return "Unknown Region";
        }

        return region.name;
    }

    // ---------------------------------------------
    // WORLD UPDATE
    // ---------------------------------------------

    function update(deltaTime, playerPosition) {
        terrainSystem.update(deltaTime);
        updateCitizens(deltaTime);

        if (!playerPosition) return;

        // Keep the world within its circular boundary.
        const distance = Math.hypot(
            playerPosition.x,
            playerPosition.z
        );

        if (distance > WORLD_RADIUS) {
            const scale = WORLD_RADIUS / distance;

            playerPosition.x *= scale;
            playerPosition.z *= scale;
        }
    }

    // ---------------------------------------------
    // RETURN WORLD API
    // ---------------------------------------------

    return {
        group: worldGroup,
        regions,
        terrain: terrainSystem,
        getHeight,
        getRegion,
        getRegionName,
        update,
        worldRadius: WORLD_RADIUS,
        getStaticObstacles: () => staticObstacles,
        getDoorConfigs: () => doorConfigs,
        landmarks
    };
}

export function createQuestNavLine(scene) {
    const material = new THREE.LineBasicMaterial({
        color: 0x22d3ee
    });

    const geometry = new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(),
        new THREE.Vector3()
    ]);

    const line = new THREE.Line(geometry, material);
    line.name = "QuestNavigationLine";
    line.visible = false;
    scene.add(line);

    return function updateNavLine(playerPos, quest, getHeightFn = null) {
        if (!playerPos || !quest || !quest.targetPos || quest.claimed) {
            line.visible = false;
            return;
        }

        const tx = quest.targetPos.x;
        const tz = quest.targetPos.z;
        const ty = typeof getHeightFn === "function"
            ? getHeightFn(tx, tz) + 1.2
            : (quest.targetPos.y ?? 1.0) + 1.0;

        line.visible = true;
        const posAttr = line.geometry.attributes.position;
        posAttr.setXYZ(0, playerPos.x, playerPos.y + 0.5, playerPos.z);
        posAttr.setXYZ(1, tx, ty, tz);
        posAttr.needsUpdate = true;
    };
}