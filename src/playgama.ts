/** Entry of the Playgama build: nothing of the game is loaded or drawn before the Bridge is ready. */
const { bridge } = globalThis as { bridge?: { initialize(): Promise<unknown> } };
try {
  await bridge?.initialize();
} catch (error) {
  console.warn('Playgama Bridge could not start', error);
}
await import('./main');

export {};
