
const SAVE_KEY = "soloLeveling_save_v1";

export function createSaveSystem() {
    function saveGame(data) {
        try {
            if (!data || typeof data !== "object") {
                throw new Error("Invalid save data.");
            }

            const saveData = {
                version: 1,
                savedAt: new Date().toISOString(),
                player: data.player || {},
                inventory: data.inventory || {},
                quests: data.quests || {},
                world: data.world || {}
            };

            const serializedData = JSON.stringify(saveData);

            localStorage.setItem(SAVE_KEY, serializedData);

            return {
                success: true,
                savedAt: saveData.savedAt,
                message: "Game saved successfully!"
            };
        } catch (error) {
            console.error("Save error:", error);

            return {
                success: false,
                message: "Unable to save the game."
            };
        }
    }

    function loadGame() {
        try {
            const savedData = localStorage.getItem(SAVE_KEY);

            if (!savedData) {
                return {
                    success: false,
                    message: "No saved game found.",
                    data: null
                };
            }

            const parsedData = JSON.parse(savedData);

            if (
                !parsedData ||
                parsedData.version !== 1 ||
                typeof parsedData.player !== "object"
            ) {
                throw new Error("Invalid save file.");
            }

            return {
                success: true,
                message: "Game loaded successfully!",
                data: parsedData
            };
        } catch (error) {
            console.error("Load error:", error);

            return {
                success: false,
                message: "Unable to load saved game.",
                data: null
            };
        }
    }

    function hasSave() {
        return localStorage.getItem(SAVE_KEY) !== null;
    }

    function deleteSave() {
        try {
            localStorage.removeItem(SAVE_KEY);

            return {
                success: true,
                message: "Saved game deleted."
            };
        } catch (error) {
            console.error("Delete save error:", error);

            return {
                success: false,
                message: "Unable to delete saved game."
            };
        }
    }

    function getSaveInfo() {
        const result = loadGame();

        if (!result.success) {
            return null;
        }

        return {
            version: result.data.version,
            savedAt: result.data.savedAt
        };
    }

    return {
        saveGame,
        loadGame,
        hasSave,
        deleteSave,
        getSaveInfo
    };
}
