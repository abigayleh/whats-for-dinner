import { wipeEmulators } from './emulator';

// One wipe for the whole run. Tests never wipe mid-run: each gets its own user
// and all app data is userId/familyId-scoped, so parallel workers can't collide.
export default async function globalSetup() {
  await wipeEmulators();
}
