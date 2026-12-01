import 'react-native-url-polyfill/auto';

import { createClient } from '@supabase/supabase-js';
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

const MAX_CHUNK_BYTES = 1800;

function splitUtf8IntoChunks(value: string, maxBytes: number): string[] {
  const chunks: string[] = [];
  let currentChunk = '';
  let currentBytes = 0;

  for (const char of value) {
    const codePoint = char.codePointAt(0) ?? 0;
    const charBytes =
      codePoint <= 0x7f
        ? 1
        : codePoint <= 0x7ff
          ? 2
          : codePoint <= 0xffff
            ? 3
            : 4;

    if (currentBytes + charBytes > maxBytes && currentChunk.length > 0) {
      chunks.push(currentChunk);
      currentChunk = char;
      currentBytes = charBytes;
    } else {
      currentChunk += char;
      currentBytes += charBytes;
    }
  }

  if (currentChunk.length > 0) {
    chunks.push(currentChunk);
  }

  return chunks;
}

function getChunkCountKey(key: string): string {
  return `${key}__chunks`;
}

function getChunkItemKey(key: string, index: number): string {
  return `${key}__chunk_${index}`;
}

async function clearChunkedEntries(key: string): Promise<void> {
  const countRaw = await SecureStore.getItemAsync(getChunkCountKey(key));
  const count = countRaw ? Number.parseInt(countRaw, 10) : 0;

  if (Number.isFinite(count) && count > 0) {
    for (let i = 0; i < count; i++) {
      await SecureStore.deleteItemAsync(getChunkItemKey(key, i));
    }
  }

  await SecureStore.deleteItemAsync(getChunkCountKey(key));
}

const ExpoChunkedSecureStoreAdapter = {
  async getItem(key: string): Promise<string | null> {
    if (Platform.OS === 'web') {
      return typeof localStorage !== 'undefined'
        ? localStorage.getItem(key)
        : null;
    }

    const countRaw = await SecureStore.getItemAsync(getChunkCountKey(key));
    if (countRaw) {
      const count = Number.parseInt(countRaw, 10);
      if (!Number.isFinite(count) || count <= 0) {
        return null;
      }

      const parts: string[] = [];
      for (let i = 0; i < count; i++) {
        const chunk = await SecureStore.getItemAsync(getChunkItemKey(key, i));
        if (chunk === null) {
          return null;
        }
        parts.push(chunk);
      }
      return parts.join('');
    }

    return SecureStore.getItemAsync(key);
  },

  async setItem(key: string, value: string): Promise<void> {
    if (Platform.OS === 'web') {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem(key, value);
      }
      return;
    }

    const chunks = splitUtf8IntoChunks(value, MAX_CHUNK_BYTES);

    if (chunks.length <= 1) {
      await clearChunkedEntries(key);
      await SecureStore.setItemAsync(key, value);
      return;
    }

    const prevCountRaw = await SecureStore.getItemAsync(getChunkCountKey(key));
    const prevCount = prevCountRaw ? Number.parseInt(prevCountRaw, 10) : 0;

    for (let i = 0; i < chunks.length; i++) {
      await SecureStore.setItemAsync(getChunkItemKey(key, i), chunks[i]);
    }
    await SecureStore.setItemAsync(getChunkCountKey(key), String(chunks.length));
    await SecureStore.deleteItemAsync(key);

    if (Number.isFinite(prevCount) && prevCount > chunks.length) {
      for (let i = chunks.length; i < prevCount; i++) {
        await SecureStore.deleteItemAsync(getChunkItemKey(key, i));
      }
    }
  },

  async removeItem(key: string): Promise<void> {
    if (Platform.OS === 'web') {
      if (typeof localStorage !== 'undefined') {
        localStorage.removeItem(key);
      }
      return;
    }

    await SecureStore.deleteItemAsync(key);
    await clearChunkedEntries(key);
  },
};

const supabaseUrl = (process.env.EXPO_PUBLIC_SUPABASE_URL ?? '').trim();
const supabaseAnonKey = (
  process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ?? ''
).trim();

if (!supabaseUrl || !supabaseAnonKey) {
  throw new Error(
    'Missing EXPO_PUBLIC_SUPABASE_URL or EXPO_PUBLIC_SUPABASE_ANON_KEY in environment.',
  );
}

export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    storage: ExpoChunkedSecureStoreAdapter,
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false,
    flowType: 'pkce',
  },
});
