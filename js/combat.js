
export function createCombat(scene, player, world) {
    let monsterSystem = null;

    const settings = {
        normalRange: 12,
        normalDamageMultiplier: 1,
        normalCooldown: 0.55,

        manaRange: 22,
        manaDamageMultiplier: 2.5,
        manaCost: 25,
        manaCooldown: 2
    };

    let normalCooldownTimer = 0;
    let manaCooldownTimer = 0;

    function setMonsterSystem(system) {
        monsterSystem = system;
    }

    function getNearestMonster(maxRange) {
        if (!monsterSystem) return null;

        const playerPosition = player.getPosition();

        const aliveMonsters = monsterSystem.getAliveMonsters();

        let nearestMonster = null;
        let nearestDistance = maxRange;

        for (const monster of aliveMonsters) {
            const dx = monster.mesh.position.x - playerPosition.x;
            const dz = monster.mesh.position.z - playerPosition.z;

            const distance = Math.sqrt(dx * dx + dz * dz);

            if (distance < nearestDistance) {
                nearestDistance = distance;
                nearestMonster = monster;
            }
        }

        return nearestMonster;
    }

    function getPlayerAttackPower() {
        if (typeof player.getAttackPower === "function") {
            return player.getAttackPower();
        }

        return 20;
    }

    function attack() {
        if (normalCooldownTimer > 0) {
            return false;
        }

        const target = getNearestMonster(settings.normalRange);

        if (!target) {
            return false;
        }

        const damage =
            getPlayerAttackPower() *
            settings.normalDamageMultiplier;

        monsterSystem.damageMonster(target, damage);

        normalCooldownTimer = settings.normalCooldown;

        console.log(
            `Sword attack! ${target.name} received ${damage} damage.`
        );

        return true;
    }

    function manaSlash() {
        if (manaCooldownTimer > 0) {
            return false;
        }

        if (typeof player.useMana !== "function") {
            return false;
        }

        const target = getNearestMonster(settings.manaRange);

        if (!target) {
            return false;
        }

        if (!player.useMana(settings.manaCost)) {
            console.log("Not enough mana!");
            return false;
        }

        const damage =
            getPlayerAttackPower() *
            settings.manaDamageMultiplier;

        monsterSystem.damageMonster(target, damage);

        manaCooldownTimer = settings.manaCooldown;

        console.log(
            `Mana Slash! ${target.name} received ${damage} damage.`
        );

        return true;
    }

    function update(deltaTime) {
        normalCooldownTimer = Math.max(
            0,
            normalCooldownTimer - deltaTime
        );

        manaCooldownTimer = Math.max(
            0,
            manaCooldownTimer - deltaTime
        );
    }

    function getCooldowns() {
        return {
            normal: normalCooldownTimer,
            mana: manaCooldownTimer
        };
    }

    return {
        attack,
        manaSlash,
        update,
        setMonsterSystem,
        getCooldowns
    };
}
