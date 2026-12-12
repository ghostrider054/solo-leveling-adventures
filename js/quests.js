export const RANK_ORDER = ["E", "D", "C", "B", "A", "S"];

export function isRankUnlocked(playerRank, requiredRank) {
    const pIdx = RANK_ORDER.indexOf(playerRank || "E");
    const rIdx = RANK_ORDER.indexOf(requiredRank || "E");
    return pIdx !== -1 && rIdx !== -1 && pIdx >= rIdx;
}

export function createQuestSystem(player) {
    let nextQuestId = 1;

    const quests = [
        {
            id: nextQuestId++,
            title: "First Steps",
            description: "Defeat 5 monsters to prove your strength.",
            type: "main",
            rank: "E",
            objective: "kill",
            target: 5,
            progress: 0,
            xpReward: 150,
            goldReward: 100,
            completed: false,
            claimed: false,
            targetPos: { x: 45, y: 1, z: 75 }
        },
        {
            id: nextQuestId++,
            title: "Goblin Threat",
            description: "Defeat 10 monsters in the wilderness.",
            type: "daily",
            rank: "E",
            objective: "kill",
            target: 10,
            progress: 0,
            xpReward: 250,
            goldReward: 200,
            completed: false,
            claimed: false,
            targetPos: { x: -140, y: 2, z: 20 }
        },
        {
            id: nextQuestId++,
            title: "Dungeon Explorer",
            description: "Explore your first dungeon.",
            type: "main",
            rank: "D",
            objective: "dungeon",
            target: 1,
            progress: 0,
            xpReward: 500,
            goldReward: 350,
            completed: false,
            claimed: false,
            targetPos: { x: 110, y: 2, z: -35 }
        },
        {
            id: nextQuestId++,
            title: "Elite Hunter",
            description: "Defeat 3 elite monsters.",
            type: "main",
            rank: "C",
            objective: "elite",
            target: 3,
            progress: 0,
            xpReward: 800,
            goldReward: 600,
            completed: false,
            claimed: false,
            targetPos: { x: -75, y: 4, z: -120 }
        },
        {
            id: nextQuestId++,
            title: "Boss Slayer",
            description: "Defeat a dungeon boss.",
            type: "main",
            rank: "B",
            objective: "boss",
            target: 1,
            progress: 0,
            xpReward: 1500,
            goldReward: 1200,
            completed: false,
            claimed: false,
            targetPos: { x: -140, y: 6, z: 40 }
        }
    ];

    let trackedQuestId = quests[0]?.id ?? null;

    function setTrackedQuest(questId) {
        trackedQuestId = questId;
        return getTrackedQuest();
    }

    function getTrackedQuest() {
        return quests.find(q => q.id === trackedQuestId && !q.claimed) || null;
    }

    function getAvailableQuestsForRank(playerRank) {
        return quests.filter(
            q => !q.claimed && isRankUnlocked(playerRank, q.rank)
        );
    }

    function syncTeamProgress(questId, objective, amount = 1) {
        if (!Number.isFinite(amount) || amount <= 0) return;

        quests.forEach(quest => {
            const matchesQuest = questId ? quest.id === questId : quest.objective === objective;
            if (!matchesQuest || quest.completed || quest.claimed) return;

            quest.progress = Math.min(quest.target, quest.progress + amount);
            if (quest.progress >= quest.target) {
                quest.completed = true;
            }
        });
    }

    function addQuest(data) {
        const quest = {
            id: nextQuestId++,
            title: data.title || "New Quest",
            description: data.description || "",
            type: data.type || "side",
            rank: data.rank || "E",
            objective: data.objective || "kill",
            target: Math.max(1, data.target || 1),
            progress: 0,
            xpReward: Math.max(0, data.xpReward || 0),
            goldReward: Math.max(0, data.goldReward || 0),
            completed: false,
            claimed: false,
            targetPos: data.targetPos || { x: 0, y: 1, z: 0 }
        };

        quests.push(quest);
        return quest;
    }

    function updateProgress(objective, amount = 1) {
        if (!Number.isFinite(amount) || amount <= 0) {
            return;
        }

        quests.forEach(quest => {
            if (
                quest.objective !== objective ||
                quest.completed ||
                quest.claimed
            ) {
                return;
            }

            quest.progress = Math.min(
                quest.target,
                quest.progress + amount
            );

            if (quest.progress >= quest.target) {
                quest.completed = true;
            }
        });
    }

    function recordMonsterKill(monsterType = "normal") {
        updateProgress("kill", 1);

        if (monsterType === "elite") {
            updateProgress("elite", 1);
        }

        if (monsterType === "boss") {
            updateProgress("boss", 1);
        }
    }

    function recordDungeonExplored() {
        updateProgress("dungeon", 1);
    }

    function claimReward(questId) {
        const quest = quests.find(item => item.id === questId);

        if (!quest || !quest.completed || quest.claimed) {
            return false;
        }

        quest.claimed = true;

        if (player.gainExperience) {
            player.gainExperience(quest.xpReward);
        }

        if (player.addGold) {
            player.addGold(quest.goldReward);
        }

        return {
            xp: quest.xpReward,
            gold: quest.goldReward
        };
    }

    function getQuests() {
        return quests;
    }

    function getActiveQuests() {
        return quests.filter(quest => !quest.claimed);
    }

    function getCompletedQuests() {
        return quests.filter(quest => quest.completed);
    }

    function getQuestById(id) {
        return quests.find(quest => quest.id === id) || null;
    }

    function getQuestStats() {
        return {
            total: quests.length,
            completed: quests.filter(q => q.completed).length,
            claimed: quests.filter(q => q.claimed).length,
            active: quests.filter(q => !q.completed && !q.claimed).length
        };
    }

    return {
        addQuest,
        updateProgress,
        recordMonsterKill,
        recordDungeonExplored,
        claimReward,
        getQuests,
        getActiveQuests,
        getCompletedQuests,
        getQuestById,
        getQuestStats,
        setTrackedQuest,
        getTrackedQuest,
        getAvailableQuestsForRank,
        syncTeamProgress
    };
}