/** Entry of the Playgama build: nothing of the game is loaded or drawn before the Bridge is ready. */
const { bridge } = globalThis as { bridge?: { gameVersion: string; platform: { isPaused: boolean }; analytics?: { send(event: string, data: object): unknown }; initialize(): Promise<unknown> } };
try {
  // Before the start, so that every error report carries it.
  if (bridge) bridge.gameVersion = __GAME_VERSION__;
  await bridge?.initialize();
  // A page opened in the background waits for its player: that is not a slow start.
  bridge?.analytics?.send('boot', { in_background: bridge.platform.isPaused, game_version: __GAME_VERSION__ });
} catch (error) {
  console.warn('Playgama Bridge could not start', error);
}
await import('./main');

export {};
