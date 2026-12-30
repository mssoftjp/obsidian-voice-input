import { SafeStorageService as storage } from '../../../src/security/SafeStorageService';

describe('API key storage', () => {
  const sample = 'sk-' + 'x'.repeat(44);
  afterEach(() => jest.restoreAllMocks());

  test('does not persist new keys without secure storage', () => {
    expect(storage.encryptForStore(sample)).toBe('');
    expect(storage.decryptFromStore('PLAIN::' + sample)).toBe(sample);
    expect(storage.decryptFromStore(sample)).toBe(sample);
    expect(storage.decryptFromStore('SAFE_V1::broken')).toBe('');
    expect(storage.decryptFromStore('XOR_V1::BQRERx0=')).toBe('sk-$x');
  });

  test('uses the OS keystore only when it provides encryption', () => {
    const backend = {
      isEncryptionAvailable: () => true,
      getSelectedStorageBackend: () => 'keychain',
      encryptString: jest.fn(() => Buffer.from('ciphertext')),
      decryptString: jest.fn(() => sample)
    };
    jest.spyOn(storage as unknown as { getSafeStorage(): typeof backend }, 'getSafeStorage')
      .mockReturnValue(backend);
    const stored = storage.encryptForStore(sample);
    expect(stored).toMatch(/^SAFE_V1::/u);
    expect(stored).not.toContain(sample);
    expect(storage.decryptFromStore(stored)).toBe(sample);
    backend.getSelectedStorageBackend = () => 'basic_text';
    expect(storage.encryptForStore(sample)).toBe('');
    expect(backend.encryptString).toHaveBeenCalledTimes(1);
  });
});
