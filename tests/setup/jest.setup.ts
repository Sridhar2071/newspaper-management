/// <reference types="jest" />

// Deterministic synthetic environment for offline unit and workflow tests.
// Prevents accidental reads of .env.local or calls to the live Supabase project.
process.env.EXPO_PUBLIC_SUPABASE_URL = 'https://test-project.supabase.invalid';
process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY = 'test-anon-key-not-live';

jest.mock('expo-secure-store', () => {
  const store = new Map<string, string>();
  return {
    getItemAsync: jest.fn(async (key: string) => store.get(key) ?? null),
    setItemAsync: jest.fn(async (key: string, value: string) => {
      store.set(key, value);
    }),
    deleteItemAsync: jest.fn(async (key: string) => {
      store.delete(key);
    }),
    __clearTestStore: () => store.clear(),
  };
});

jest.mock('expo-linking', () => ({
  getInitialURL: jest.fn(async () => null),
  addEventListener: jest.fn(() => ({ remove: jest.fn() })),
  createURL: jest.fn((path: string) => `newspaper://${path}`),
}));

jest.mock('@/services/supabaseClient', () => {
  const mockAuth = {
    getSession: jest.fn(async () => ({ data: { session: null }, error: null })),
    onAuthStateChange: jest.fn(() => ({
      data: { subscription: { unsubscribe: jest.fn() } },
    })),
    signInWithPassword: jest.fn(),
    signOut: jest.fn(async () => ({ error: null })),
    resetPasswordForEmail: jest.fn(),
    exchangeCodeForSession: jest.fn(),
    updateUser: jest.fn(),
  };

  return {
    supabase: {
      auth: mockAuth,
      from: jest.fn(),
      rpc: jest.fn(),
    },
  };
});
