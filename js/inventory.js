
export function createInventory(player) {
    const MAX_CAPACITY = 40;

    let gold = 500;
    let nextItemId = 1;

    const items = [
        {
            id: nextItemId++,
            name: "Beginner Sword",
            type: "weapon",
            rarity: "Common",
            attack: 10,
            defense: 0,
            quantity: 1,
            description: "A basic sword for new hunters."
        },
        {
            id: nextItemId++,
            name: "Hunter Jacket",
            type: "armor",
            rarity: "Common",
            attack: 0,
            defense: 5,
            quantity: 1,
            description: "Basic protective hunter clothing."
        },
        {
            id: nextItemId++,
            name: "Health Potion",
            type: "potion",
            effect: "health",
            power: 50,
            quantity: 5,
            rarity: "Common",
            description: "Restores 50 HP."
        },
        {
            id: nextItemId++,
            name: "Mana Potion",
            type: "potion",
            effect: "mana",
            power: 40,
            quantity: 5,
            rarity: "Common",
            description: "Restores 40 mana."
        }
    ];

    const equipment = {
        weapon: null,
        armor: null
    };

    function getItemCount() {
        return items.reduce(
            (total, item) => total + item.quantity,
            0
        );
    }

    function addItem(data, quantity = 1) {
        if (!data || !Number.isInteger(quantity) || quantity <= 0) {
            return false;
        }

        if (getItemCount() + quantity > MAX_CAPACITY) {
            return false;
        }

        const stackable = data.type === "potion" ||
            data.type === "material";

        if (stackable) {
            const existing = items.find(item =>
                item.name === data.name &&
                item.type === data.type
            );

            if (existing) {
                existing.quantity += quantity;
                return existing;
            }
        }

        const item = {
            ...data,
            id: nextItemId++,
            quantity
        };

        items.push(item);
        return item;
    }

    function removeItem(itemId, quantity = 1) {
        const index = items.findIndex(item => item.id === itemId);

        if (
            index === -1 ||
            !Number.isInteger(quantity) ||
            quantity <= 0 ||
            items[index].quantity < quantity
        ) {
            return false;
        }

        const item = items[index];

        item.quantity -= quantity;

        if (item.quantity === 0) {
            items.splice(index, 1);
        }

        return true;
    }

    function equipItem(itemId) {
        const item = items.find(entry => entry.id === itemId);

        if (!item || !["weapon", "armor"].includes(item.type)) {
            return false;
        }

        equipment[item.type] = item.id;
        return true;
    }

    function unequipItem(type) {
        if (!Object.hasOwn(equipment, type)) {
            return false;
        }

        equipment[type] = null;
        return true;
    }

    function getEquipment() {
        return {
            weapon: items.find(item => item.id === equipment.weapon) || null,
            armor: items.find(item => item.id === equipment.armor) || null
        };
    }

    function getBonusStats() {
        const equipped = getEquipment();

        return {
            attack: equipped.weapon?.attack || 0,
            defense: equipped.armor?.defense || 0
        };
    }

    function useItem(itemId) {
        const item = items.find(entry => entry.id === itemId);

        if (!item || item.type !== "potion" || item.quantity <= 0) {
            return false;
        }

        let used = false;

        if (item.effect === "health" && player.heal) {
            used = player.heal(item.power) !== false;
        }

        if (item.effect === "mana" && player.restoreMana) {
            used = player.restoreMana(item.power) !== false;
        }

        if (!used) {
            return false;
        }

        removeItem(itemId, 1);
        return true;
    }

    function addGold(amount) {
        if (!Number.isFinite(amount) || amount <= 0) {
            return false;
        }

        gold += Math.floor(amount);
        return true;
    }

    function spendGold(amount) {
        if (
            !Number.isFinite(amount) ||
            amount <= 0 ||
            gold < amount
        ) {
            return false;
        }

        gold -= Math.floor(amount);
        return true;
    }

    function getGold() {
        return gold;
    }

    function getItems() {
        return items;
    }

    function getItem(itemId) {
        return items.find(item => item.id === itemId) || null;
    }

    function getState() {
        return {
            items,
            equipment: getEquipment(),
            gold,
            capacity: MAX_CAPACITY,
            usedSlots: getItemCount(),
            bonusStats: getBonusStats()
        };
    }

    return {
        addItem,
        removeItem,
        equipItem,
        unequipItem,
        getEquipment,
        getBonusStats,
        useItem,
        addGold,
        spendGold,
        getGold,
        getItems,
        getItem,
        getState
    };
}
