import * as THREE from "three";

export function createMonsterSystem(scene, player, options = {}) {
    const monsterGroup = new THREE.Group();
    monsterGroup.name = "MonsterSystem";
    scene.add(monsterGroup);

    const onMonsterDefeated = typeof options.onMonsterDefeated === "function"
        ? options.onMonsterDefeated
        : null;

    const monsterData = {
        goblin: {
            name: "Goblin",
            health: 65,
            damage: 7,
            speed: 5,
            xp: 25,
            detection: 32,
            color: 0x55a34b,
            scale: 1,
            attackRange: 2.2,
            attackCooldown: 1.6
        },

        wolf: {
            name: "Dungeon Wolf",
            health: 85,
            damage: 10,
            speed: 8,
            xp: 35,
            detection: 38,
            color: 0x777b86,
            scale: 0.85,
            attackRange: 2.3,
            attackCooldown: 1.3
        },

        demon: {
            name: "Demon Soldier",
            health: 180,
            damage: 17,
            speed: 5,
            xp: 75,
            detection: 45,
            color: 0xa83232,
            scale: 1.35,
            attackRange: 3,
            attackCooldown: 1.8
        },

        ice: {
            name: "Ice Golem",
            health: 250,
            damage: 22,
            speed: 3.5,
            xp: 100,
            detection: 38,
            color: 0x75d9ed,
            scale: 1.7,
            attackRange: 3.2,
            attackCooldown: 2
        },

        shadow: {
            name: "Shadow Beast",
            health: 320,
            damage: 28,
            speed: 7,
            xp: 140,
            detection: 55,
            color: 0x30254b,
            scale: 1.5,
            attackRange: 3,
            attackCooldown: 1.5
        },

        boss: {
            name: "Dungeon Boss",
            health: 1500,
            damage: 45,
            speed: 4,
            xp: 500,
            detection: 70,
            color: 0x8b183e,
            scale: 3,
            attackRange: 4.5,
            attackCooldown: 2.2
        }
    };

    const monsters = [];

    const regions = [
        {
            type: "goblin",
            positions: [
                [-250, 0],
                [-210, 30],
                [-270, -35],
                [-190, -50]
            ]
        },
        {
            type: "wolf",
            positions: [
                [-260, 65],
                [-300, 15],
                [-180, 75]
            ]
        },
        {
            type: "demon",
            positions: [
                [220, 0],
                [255, 35],
                [200, -55]
            ]
        },
        {
            type: "ice",
            positions: [
                [0, 225],
                [35, 260],
                [-40, 280]
            ]
        },
        {
            type: "shadow",
            positions: [
                [230, 230],
                [265, 255],
                [200, 275]
            ]
        }
    ];

    function createHealthBar(monster) {
        const barGroup = new THREE.Group();

        const background = new THREE.Mesh(
            new THREE.PlaneGeometry(2.2, 0.18),
            new THREE.MeshBasicMaterial({
                color: 0x222222,
                side: THREE.DoubleSide
            })
        );

        const fill = new THREE.Mesh(
            new THREE.PlaneGeometry(2.1, 0.12),
            new THREE.MeshBasicMaterial({
                color: 0x36db55,
                side: THREE.DoubleSide
            })
        );

        fill.position.z = 0.01;

        barGroup.add(background);
        barGroup.add(fill);

        barGroup.position.y = 2.8;
        monster.mesh.add(barGroup);

        monster.healthBar = barGroup;
        monster.healthFill = fill;
    }

    function updateHealthBar(monster) {
        const percentage = Math.max(
            0,
            monster.health / monster.maxHealth
        );

        monster.healthFill.scale.x = percentage;
        monster.healthFill.position.x =
            -(1 - percentage) * 1.05;

        if (monster.healthFill.material.color) {
            monster.healthFill.material.color.setHex(
                percentage > 0.5
                    ? 0x36db55
                    : percentage > 0.25
                        ? 0xffbb33
                        : 0xff3333
            );
        }
    }

    function createMonsterMesh(type, data) {
        const group = new THREE.Group();

        const parts = {
            body: null,
            head: null,
            leftArm: null,
            rightArm: null,
            leftLeg: null,
            rightLeg: null,
            eyes: [],
            crystals: []
        };

        const material = new THREE.MeshStandardMaterial({
            color: data.color,
            roughness: 0.75,
            metalness: 0.05
        });

        const darkMaterial = new THREE.MeshStandardMaterial({
            color: 0x25232b
        });

        const body = new THREE.Mesh(
            new THREE.CapsuleGeometry(0.55, 0.9, 4, 8),
            material
        );
        body.position.y = 1.05;
        group.add(body);
        parts.body = body;

        const head = new THREE.Mesh(
            new THREE.SphereGeometry(0.42, 12, 10),
            material
        );
        head.position.y = 1.95;
        group.add(head);
        parts.head = head;

        const eyeMaterial = new THREE.MeshBasicMaterial({
            color: 0xff3030
        });

        for (const side of [-1, 1]) {
            const eye = new THREE.Mesh(
                new THREE.SphereGeometry(0.065, 8, 8),
                eyeMaterial
            );
            eye.position.set(side * 0.16, 2.02, -0.35);
            group.add(eye);
            parts.eyes.push(eye);
        }

        // Arms
        const leftArm = new THREE.Mesh(
            new THREE.CapsuleGeometry(0.13, 0.65, 3, 6),
            material
        );
        leftArm.position.set(-0.65, 1.05, 0);
        leftArm.rotation.z = 0.25;
        group.add(leftArm);
        parts.leftArm = leftArm;

        const rightArm = new THREE.Mesh(
            new THREE.CapsuleGeometry(0.13, 0.65, 3, 6),
            material
        );
        rightArm.position.set(0.65, 1.05, 0);
        rightArm.rotation.z = -0.25;
        group.add(rightArm);
        parts.rightArm = rightArm;

        // Legs
        const leftLeg = new THREE.Mesh(
            new THREE.CapsuleGeometry(0.17, 0.5, 3, 6),
            darkMaterial
        );
        leftLeg.position.set(-0.25, 0.35, 0);
        group.add(leftLeg);
        parts.leftLeg = leftLeg;

        const rightLeg = new THREE.Mesh(
            new THREE.CapsuleGeometry(0.17, 0.5, 3, 6),
            darkMaterial
        );
        rightLeg.position.set(0.25, 0.35, 0);
        group.add(rightLeg);
        parts.rightLeg = rightLeg;

        // Boss / Demon horns
        if (type === "boss" || type === "demon") {
            for (const side of [-1, 1]) {
                const horn = new THREE.Mesh(
                    new THREE.ConeGeometry(0.15, 0.65, 8),
                    darkMaterial
                );
                horn.position.set(side * 0.3, 2.4, 0);
                horn.rotation.z = side * 0.35;
                group.add(horn);
            }
        }

        // Ice crystals
        if (type === "ice") {
            for (let i = 0; i < 5; i++) {
                const crystal = new THREE.Mesh(
                    new THREE.ConeGeometry(0.18, 0.8, 5),
                    new THREE.MeshStandardMaterial({
                        color: 0xb4f4ff,
                        transparent: true,
                        opacity: 0.85
                    })
                );
                crystal.position.set(
                    (Math.random() - 0.5) * 0.9,
                    2.5 + Math.random() * 0.4,
                    0
                );
                group.add(crystal);
                parts.crystals.push(crystal);
            }
        }

        group.scale.setScalar(data.scale);

        return { group, parts };
    }

    function getGroundHeight(x, z) {
        if (player.world?.getHeight) {
            return player.world.getHeight(x, z);
        }

        return 0;
    }

    function spawnMonster(type, x, z, options = {}) {
        const base = monsterData[type];

        if (!base) {
            console.warn(`Unknown monster type: ${type}`); return null; }  const elite = options.elite === true; const hasFixedY = Number.isFinite(options.y); const spawnY = hasFixedY ? options.y : getGroundHeight(x, z);  const multiplier = elite ? 2.5 : 1;  const data = { ...base, health: base.health * multiplier, damage: base.damage * multiplier, xp: base.xp * multiplier, speed: base.speed * (elite ? 1.15 : 1) };  const { group: mesh, parts } = createMonsterMesh(type, base);  mesh.position.set( x, spawnY, z );  monsterGroup.add(mesh);  const monster = { id: crypto.randomUUID(), type, name: elite ? `Elite ${base.name}` : base.name,
            mesh,
            parts,
            baseScale: data.scale,
            health: data.health,
            maxHealth: data.health,
            damage: data.damage,
            speed: data.speed,
            xp: data.xp,
            detection: data.detection,
            attackRange: data.attackRange,
            attackCooldown: data.attackCooldown,
            attackTimer: 0,
            alive: true,
            elite,
            isBoss: false,
            fixedY: hasFixedY ? spawnY : null,
            respawnTimer: null,
            attackAnimation: 0,
            attackDuration: 0.35,
            spawnPosition: new THREE.Vector3(x, spawnY, z),
            phase: Math.random() * Math.PI * 2
        };

        createHealthBar(monster);
        monsters.push(monster);

        return monster;
    }

    function spawnBoss(x, z, name = "Dungeon Boss", options = {}) {
        const boss = spawnMonster("boss", x, z, options);

        if (boss) {
            boss.name = name;
            boss.health *= 2;
            boss.maxHealth = boss.health;
            boss.damage *= 1.4;
            boss.xp *= 2;
            boss.isBoss = true;
            updateHealthBar(boss);
        }

        return boss;
    }

    function damageMonster(monster, amount) {
        if (!monster || !monster.alive) return false;

        monster.health = Math.max(
            0,
            monster.health - amount
        );

        updateHealthBar(monster);

        monster.mesh.scale.setScalar((monster.baseScale || 1) * 0.96);

        if (monster.health <= 0) {
            defeatMonster(monster);
            return true;
        }

        return false;
    }

    function defeatMonster(monster) {
        if (!monster.alive) return;

        monster.alive = false;

        monsterGroup.remove(monster.mesh);

        if (player.gainExperience) {
            player.gainExperience(monster.xp);
        }

        if (player.addGold) {
            player.addGold(monster.isBoss ? 500 : monster.elite ? 100 : 20);
        }

        monster.respawnTimer = monster.isBoss ? null : 45;

        if (onMonsterDefeated) {
            onMonsterDefeated(monster);
        }

        console.log(
            `${monster.name} defeated! +${monster.xp} XP`
        );
    }

    function attackPlayer(monster) {
        if (typeof player.takeDamage === "function") {
            player.takeDamage(monster.damage);
        }

        monster.attackTimer = monster.attackCooldown;
        monster.attackAnimation = monster.attackDuration;
    }

    function animateMonsterAppearance(monster, deltaTime, distance) {
        const { parts, baseScale = 1 } = monster;
        if (!parts) return;

        const now = performance.now() * 0.001;
        const isMoving = distance > monster.attackRange && distance <= monster.detection;
        const swingFactor = Math.sin(monster.phase);

        const breathe = Math.sin(now * 3 + monster.phase) * 0.03;
        if (parts.body) {
            parts.body.scale.y = 1 + breathe;
        }
        if (parts.head) {
            parts.head.position.y = 1.95 + breathe * 1.4;
            parts.head.rotation.y = Math.sin(now * 1.8 + monster.phase) * 0.15;
        }

        if (isMoving) {
            if (parts.leftLeg) parts.leftLeg.rotation.x = swingFactor * 0.65;
            if (parts.rightLeg) parts.rightLeg.rotation.x = -swingFactor * 0.65;

            if (parts.leftArm) {
                parts.leftArm.rotation.x = -swingFactor * 0.55;
                parts.leftArm.rotation.z = 0.25;
            }
            if (parts.rightArm) {
                parts.rightArm.rotation.x = swingFactor * 0.55;
                parts.rightArm.rotation.z = -0.25;
            }
        } else {
            if (parts.leftLeg) {
                parts.leftLeg.rotation.x = THREE.MathUtils.lerp(parts.leftLeg.rotation.x, 0, deltaTime * 10);
            }
            if (parts.rightLeg) {
                parts.rightLeg.rotation.x = THREE.MathUtils.lerp(parts.rightLeg.rotation.x, 0, deltaTime * 10);
            }
            if (parts.leftArm) {
                parts.leftArm.rotation.x = THREE.MathUtils.lerp(parts.leftArm.rotation.x, 0, deltaTime * 10);
            }
            if (parts.rightArm) {
                parts.rightArm.rotation.x = THREE.MathUtils.lerp(parts.rightArm.rotation.x, 0, deltaTime * 10);
            }
        }

        if (monster.attackAnimation > 0) {
            const duration = monster.attackDuration || 0.35;
            const attackProgress = THREE.MathUtils.clamp(
                1 - monster.attackAnimation / duration,
                0,
                1
            );
            const slashAngle = -Math.sin(attackProgress * Math.PI) * 1.35;

            if (parts.rightArm) parts.rightArm.rotation.x = slashAngle;
            if (parts.leftArm) parts.leftArm.rotation.x = slashAngle * 0.65;
        }

        for (let i = 0; i < parts.crystals.length; i++) {
            const crystal = parts.crystals[i];
            crystal.rotation.y += deltaTime * 2.2;
            crystal.position.y = 2.6 + Math.sin(now * 3.5 + i) * 0.12;
        }

        monster.mesh.scale.setScalar(
            THREE.MathUtils.lerp(monster.mesh.scale.x, baseScale, deltaTime * 8)
        );
    }

    function updateMonster(monster, deltaTime, playerPosition) {
        if (!monster.alive) {
            return;
        }

        monster.attackTimer = Math.max(
            0,
            monster.attackTimer - deltaTime
        );

        const position = monster.mesh.position;
        const groundY = Number.isFinite(monster.fixedY)
            ? monster.fixedY
            : getGroundHeight(position.x, position.z);

        const dx = playerPosition.x - position.x;
        const dz = playerPosition.z - position.z;

        const distance = Math.sqrt(dx * dx + dz * dz);

        if (monster.healthBar) {
            monster.healthBar.visible =
                distance < 35;

            if (monster.healthBar.visible) {
                monster.healthBar.lookAt(
                    playerPosition.x,
                    playerPosition.y + 1,
                    playerPosition.z
                );
            }
        }

        if (distance > monster.detection) {
            position.y = groundY;
            monster.phase += deltaTime * 1.5;
            animateMonsterAppearance(monster, deltaTime, distance);
            return;
        }

        monster.mesh.rotation.y = Math.atan2(dx, dz);

        if (distance > monster.attackRange) {
            const direction = new THREE.Vector3(
                dx,
                0,
                dz
            ).normalize();

            position.x += direction.x * monster.speed * deltaTime;
            position.z += direction.z * monster.speed * deltaTime;

            const nextGroundY = Number.isFinite(monster.fixedY)
                ? monster.fixedY
                : getGroundHeight(position.x, position.z);

            monster.phase += deltaTime * monster.speed * 1.4;
            position.y = nextGroundY + Math.abs(Math.sin(monster.phase)) * 0.025;
        } else {
            position.y = groundY;
            monster.phase += deltaTime * 2;

            if (monster.attackTimer <= 0) {
                attackPlayer(monster);
            }
        }

        if (monster.attackAnimation > 0) {
            monster.attackAnimation = Math.max(0, monster.attackAnimation - deltaTime);

            monster.mesh.rotation.x =
                Math.sin(monster.attackAnimation * 12) * 0.12;
        } else {
            monster.mesh.rotation.x = 0;
        }

        animateMonsterAppearance(monster, deltaTime, distance);
    }

    function update(deltaTime) {
        if (!player.getPosition) return;

        const playerPosition = player.getPosition();

        for (const monster of monsters) {
            if (monster.alive) {
                updateMonster(
                    monster,
                    deltaTime,
                    playerPosition
                );
            } else if (monster.respawnTimer !== null) {
                monster.respawnTimer -= deltaTime;

                if (monster.respawnTimer <= 0) {
                    monster.respawnTimer = null;

                    const replacement = spawnMonster(
                        monster.type,
                        monster.spawnPosition.x,
                        monster.spawnPosition.z,
                        {
                            elite: monster.elite,
                            y: Number.isFinite(monster.fixedY) ? monster.fixedY : undefined
                        }
                    );

                    if (replacement) {
                        replacement.name = monster.name;
                    }
                }
            }
        }
    }

    function getMonsters() {
        return monsters;
    }

    function getAliveMonsters() {
        return monsters.filter(monster => monster.alive);
    }

    function getMonsterCount() {
        return getAliveMonsters().length;
    }

    function spawnRegionalMonsters() {
        for (const region of regions) {
            for (const [x, z] of region.positions) {
                spawnMonster(region.type, x, z);
            }
        }

        spawnMonster("goblin", -280, -20, { elite: true });
        spawnMonster("demon", 280, 20, { elite: true });
        spawnMonster("ice", -35, 280, { elite: true });

        spawnBoss(310, 310, "Shadow Monarch's Guardian");
    }

    spawnRegionalMonsters();

    function removeMonster(monster) {
        if (!monster) return;

        monster.alive = false;
        monster.respawnTimer = null;

        monsterGroup.remove(monster.mesh);

        const index = monsters.indexOf(monster);

        if (index !== -1) {
            monsters.splice(index, 1);
        }
    }

    return {
        group: monsterGroup,
        spawnMonster,
        spawnBoss,
        damageMonster,
        removeMonster,
        update,
        getMonsters,
        getAliveMonsters,
        getMonsterCount
    };
}