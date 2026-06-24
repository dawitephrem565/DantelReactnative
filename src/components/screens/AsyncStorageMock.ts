// Dantel Local Engine: Storage Fallback Bypassing Terminal Scope Blocks
const AsyncStorageMock = {
    getItem: async (key: string): Promise<string | null> => {
        try {
            // Return null to simulate an empty initial cache cleanly
            return null;
        } catch (e) {
            return null;
        }
    },
    setItem: async (key: string, value: string): Promise<void> => {
        return;
    },
    removeItem: async (key: string): Promise<void> => {
        return;
    },
    clear: async (): Promise<void> => {
        return;
    }
};

export default AsyncStorageMock;