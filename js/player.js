import * as THREE from "three";

export function createPlayer(camera, world = null) {
    // ---------------------------------------------
    // PLAYER CONFIGURATION
    // ---------------------------------------------

    const stats = {
        level: 1,
        rank: "E",

        hp: 100,
        maxHp: 100,

        mana: 100,
        maxMana: 100,

        xp: 0,
        xpToNextLevel: 100,

        attack: 15,
        defense: 5,

        gold: 500,
        manaStones: 0
    };

    const appearance = {
        gender: "male", // "male" | "female"
        hairStyle: "spiky", // "spiky" | "short" | "long" | "ponytail"
        hairColor: "#0b0d17",
        skinColor: "#b98d79",
        auraColor: "#762aff"
    };

    const movement = {
        walkSpeed: 18,
        sprintSpeed: 30,

        gravity: 28,
        jumpForce: 11,

        height: 2,
        groundOffset: 2,

        verticalVelocity: 0,
        isGrounded: true,

        acceleration: 12,
        friction: 10
    };

    const velocity = new THREE.Vector3();
    const direction = new THREE.Vector3();

    const forward = new THREE.Vector3();
    const right = new THREE.Vector3();

    const worldUp = new THREE.Vector3(0, 1, 0);

    const worldLimit = world?.worldRadius || 490;
    let obstacleProvider = null;

    // Tracks dungeon cave floor Y when teleported underground (e.g., CAVE_ORIGIN.y = -200)
    let activeCaveFloorY = null;

    function setObstacleProvider(provider) {
        obstacleProvider = typeof provider === "function" ? provider : null;
    }

    function resolveHorizontalCollisions() {
        if (!obstacleProvider) return;

        const obstacles = obstacleProvider();
        if (!Array.isArray(obstacles) || obstacles.length === 0) return;

        const playerRadius = 0.6;
        const playerMinY = camera.position.y - movement.groundOffset;
        const playerMaxY = playerMinY + movement.height;

        for (const obs of obstacles) {
            if (
                !obs ||
                !Number.isFinite(obs.minX) ||
                !Number.isFinite(obs.maxX) ||
                !Number.isFinite(obs.minZ) ||
                !Number.isFinite(obs.maxZ)
            ) {
                continue;
            }

            if (
                Number.isFinite(obs.minY) &&
                Number.isFinite(obs.maxY) &&
                (playerMaxY <= obs.minY || playerMinY >= obs.maxY)
            ) {
                continue;
            }

            const closestX = THREE.MathUtils.clamp(
                camera.position.x,
                obs.minX,
                obs.maxX
            );
            const closestZ = THREE.MathUtils.clamp(
                camera.position.z,
                obs.minZ,
                obs.maxZ
            );

            const dx = camera.position.x - closestX;
            const dz = camera.position.z - closestZ;
            const distSq = dx * dx + dz * dz;

            if (distSq < playerRadius * playerRadius) {
                const dist = Math.sqrt(distSq);

                if (dist > 0.0001) {
                    const overlap = playerRadius - dist;
                    camera.position.x += (dx / dist) * overlap;
                    camera.position.z += (dz / dist) * overlap;
                } else {
                    const penLeft = Math.abs(camera.position.x - obs.minX);
                    const penRight = Math.abs(obs.maxX - camera.position.x);
                    const penBack = Math.abs(camera.position.z - obs.minZ);
                    const penFront = Math.abs(obs.maxZ - camera.position.z);
                    const minPen = Math.min(penLeft, penRight, penBack, penFront);

                    if (minPen === penLeft) camera.position.x = obs.minX - playerRadius;
                    else if (minPen === penRight) camera.position.x = obs.maxX + playerRadius;
                    else if (minPen === penBack) camera.position.z = obs.minZ - playerRadius;
                    else camera.position.z = obs.maxZ + playerRadius;
                }
            }
        }
    }

    // ---------------------------------------------
    // TERRAIN & CAVE FLOOR HEIGHT
    // ---------------------------------------------

    function getGroundHeight(x, z) {
        if (Number.isFinite(activeCaveFloorY)) {
            return activeCaveFloorY;
        }

        if (world && typeof world.getHeight === "function") {
            return world.getHeight(x, z);
        }

        return 0;
    }

    // ---------------------------------------------
    // INITIAL POSITION
    // ---------------------------------------------

    camera.position.set(
        0,
        getGroundHeight(0, 0) + movement.groundOffset,
        10
    );

    function updateGroundPosition() {
        const groundHeight = getGroundHeight(
            camera.position.x,
            camera.position.z
        );

        const minimumY = groundHeight + movement.groundOffset;

        if (camera.position.y <= minimumY) {
            camera.position.y = minimumY;

            movement.verticalVelocity = 0;
            movement.isGrounded = true;
        } else {
            movement.isGrounded = false;
        }
    }

    // ---------------------------------------------
    // MOVEMENT INPUT
    // ---------------------------------------------

    function calculateMovement(input) {
        direction.set(0, 0, 0);

        camera.getWorldDirection(forward);
        forward.y = 0;
        forward.normalize();

        right.crossVectors(forward, worldUp).normalize();

        if (input.forward) direction.add(forward);
        if (input.backward) direction.sub(forward);

        if (input.right) direction.add(right);
        if (input.left) direction.sub(right);

        if (direction.lengthSq() > 0) {
            direction.normalize();
        }
    }

    // ---------------------------------------------
    // MOVEMENT UPDATE
    // ---------------------------------------------

    function updateMovement(deltaTime, input) {
        calculateMovement(input);

        const speed = input.sprint
            ? movement.sprintSpeed
            : movement.walkSpeed;

        const targetVelocityX = direction.x * speed;
        const targetVelocityZ = direction.z * speed;

        const acceleration = direction.lengthSq() > 0
            ? movement.acceleration
            : movement.friction;

        velocity.x = THREE.MathUtils.damp(
            velocity.x,
            targetVelocityX,
            acceleration,
            deltaTime
        );

        velocity.z = THREE.MathUtils.damp(
            velocity.z,
            targetVelocityZ,
            acceleration,
            deltaTime
        );

        camera.position.x += velocity.x * deltaTime;
        camera.position.z += velocity.z * deltaTime;
        resolveHorizontalCollisions();

        if (Number.isFinite(activeCaveFloorY)) {
            const caveDist = Math.hypot(camera.position.x, camera.position.z);
            const maxCaveRadius = 36;
            if (caveDist > maxCaveRadius) {
                const s = maxCaveRadius / caveDist;
                camera.position.x *= s;
                camera.position.z *= s;
                velocity.x = 0;
                velocity.z = 0;
            }
        } else {
            const distance = Math.hypot(
                camera.position.x,
                camera.position.z
            );

            if (distance > worldLimit - 3) {
                const scale = (worldLimit - 3) / distance;

                camera.position.x *= scale;
                camera.position.z *= scale;

                velocity.x = 0;
                velocity.z = 0;
            }
        }

        if (input.jump && movement.isGrounded) {
            movement.verticalVelocity = movement.jumpForce;
            movement.isGrounded = false;
        }

        movement.verticalVelocity -= movement.gravity * deltaTime;

        camera.position.y += movement.verticalVelocity * deltaTime;

        updateGroundPosition();
    }

    // ---------------------------------------------
    // PLAYER UPDATE
    // ---------------------------------------------

    function update(deltaTime, input = {}) {
        if (!Number.isFinite(deltaTime) || deltaTime <= 0) {
            return;
        }

        const safeDelta = Math.min(deltaTime, 0.05);

        updateMovement(safeDelta, input);

        stats.mana = Math.min(
            stats.maxMana,
            stats.mana + 4 * safeDelta
        );
    }

    // ---------------------------------------------
    // CHARACTER CUSTOMIZATION
    // ---------------------------------------------

    function setAppearance(next = {}) {
        if (!next || typeof next !== "object") {
            return { ...appearance };
        }

        if (next.gender === "male" || next.gender === "female") {
            appearance.gender = next.gender;
        }

        if (
            typeof next.hairStyle === "string" &&
            ["spiky", "short", "long", "ponytail"].includes(next.hairStyle)
        ) {
            appearance.hairStyle = next.hairStyle;
        }

        if (typeof next.hairColor === "string" && /^#[0-9a-fA-F]{6}$/.test(next.hairColor)) {
            appearance.hairColor = next.hairColor;
        }

        if (typeof next.skinColor === "string" && /^#[0-9a-fA-F]{6}$/.test(next.skinColor)) {
            appearance.skinColor = next.skinColor;
        }

        if (typeof next.auraColor === "string" && /^#[0-9a-fA-F]{6}$/.test(next.auraColor)) {
            appearance.auraColor = next.auraColor;
        }

        return { ...appearance };
    }

    function getAppearance() {
        return { ...appearance };
    }

    // ---------------------------------------------
    // DAMAGE AND HEALING
    // ---------------------------------------------

    function takeDamage(amount) {
        if (!Number.isFinite(amount) || amount <= 0) {
            return false;
        }

        const finalDamage = Math.max(
            1,
            amount - stats.defense
        );

        stats.hp = Math.max(
            0,
            stats.hp - finalDamage
        );

        return finalDamage;
    }

    function heal(amount) {
        if (!Number.isFinite(amount) || amount <= 0) {
            return false;
        }

        const previousHP = stats.hp;

        stats.hp = Math.min(
            stats.maxHp,
            stats.hp + amount
        );

        return stats.hp > previousHP;
    }

    function useMana(amount) {
        if (
            !Number.isFinite(amount) ||
            amount <= 0 ||
            stats.mana < amount
        ) {
            return false;
        }

        stats.mana -= amount;

        return true;
    }

    function restoreMana(amount) {
        if (!Number.isFinite(amount) || amount <= 0) {
            return false;
        }

        const previousMana = stats.mana;

        stats.mana = Math.min(
            stats.maxMana,
            stats.mana + amount
        );

        return stats.mana > previousMana;
    }

    // ---------------------------------------------
    // EXPERIENCE AND LEVELING
    // ---------------------------------------------

    function updateRank() {
        if (stats.level >= 50) {
            stats.rank = "S";
        } else if (stats.level >= 35) {
            stats.rank = "A";
        } else if (stats.level >= 25) {
            stats.rank = "B";
        } else if (stats.level >= 15) {
            stats.rank = "C";
        } else if (stats.level >= 7) {
            stats.rank = "D";
        } else {
            stats.rank = "E";
        }
    }

    function gainExperience(amount) {
        if (!Number.isFinite(amount) || amount <= 0) {
            return false;
        }

        stats.xp += amount;

        while (stats.xp >= stats.xpToNextLevel) {
            stats.xp -= stats.xpToNextLevel;

            stats.level++;

            stats.xpToNextLevel = Math.floor(
                stats.xpToNextLevel * 1.25
            );

            stats.maxHp += 15;
            stats.maxMana += 10;

            stats.hp = stats.maxHp;
            stats.mana = stats.maxMana;

            stats.attack += 3;
            stats.defense += 1;

            updateRank();
        }

        return true;
    }

    // ---------------------------------------------
    // PLAYER CURRENCY
    // ---------------------------------------------

    function addGold(amount) {
        if (!Number.isFinite(amount) || amount <= 0) {
            return false;
        }

        stats.gold += Math.floor(amount);

        return true;
    }

    function spendGold(amount) {
        if (
            !Number.isFinite(amount) ||
            amount <= 0 ||
            stats.gold < amount
        ) {
            return false;
        }

        stats.gold -= Math.floor(amount);

        return true;
    }

    // ---------------------------------------------
    // POSITION AND STATE
    // ---------------------------------------------

    function getPosition() {
        return camera.position.clone();
    }

    function setPosition(x, y, z) {
        if (
            !Number.isFinite(x) ||
            !Number.isFinite(y) ||
            !Number.isFinite(z)
        ) {
            return false;
        }

        if (y <= -100) {
            activeCaveFloorY = -200;
        } else if (y > -50) {
            activeCaveFloorY = null;
        }

        camera.position.set(x, y, z);

        velocity.set(0, 0, 0);
        movement.verticalVelocity = 0;

        updateGroundPosition();

        return true;
    }

    function getState() {
        return {
            ...stats,
            appearance: getAppearance(),

            position: {
                x: camera.position.x,
                y: camera.position.y,
                z: camera.position.z
            },

            grounded: movement.isGrounded,

            healthPercentage:
                (stats.hp / stats.maxHp) * 100,

            manaPercentage:
                (stats.mana / stats.maxMana) * 100,

            xpPercentage:
                (stats.xp / stats.xpToNextLevel) * 100
        };
    }

    // ---------------------------------------------
    // SAVE AND LOAD SUPPORT
    // ---------------------------------------------

    function loadState(data) {
        if (!data || typeof data !== "object") {
            return false;
        }

        const numericFields = [
            "level",
            "hp",
            "maxHp",
            "mana",
            "maxMana",
            "xp",
            "xpToNextLevel",
            "attack",
            "defense",
            "gold",
            "manaStones"
        ];

        for (const field of numericFields) {
            if (Number.isFinite(data[field])) {
                stats[field] = Math.max(0, data[field]);
            }
        }

        if (typeof data.rank === "string") {
            stats.rank = data.rank;
        }

        if (data.appearance && typeof data.appearance === "object") {
            setAppearance(data.appearance);
        }

        if (data.position) {
            setPosition(
                data.position.x,
                data.position.y,
                data.position.z
            );
        }

        return true;
    }

    // ---------------------------------------------
    // PUBLIC PLAYER API
    // ---------------------------------------------

    return {
        camera,

        update,

        takeDamage,
        heal,

        useMana,
        restoreMana,

        gainExperience,

        addGold,
        spendGold,

        getPosition,
        setPosition,
        getGroundHeight,
        setObstacleProvider,
        setAppearance,
        getAppearance,

        getAttackPower: () => stats.attack,
        getState,

        loadState
    };
}