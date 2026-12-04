const port = Number(process.argv[2]);
if (process.argv[3] === 'staff') process.env.MOCK_PERMS = 'all';
const { startTowerMock } = await import('/home/user/Website/tools/tower-mock.js');
const m = await startTowerMock(); console.log('mock', m.address().port); process.env.TOWER_API_URL = 'http://127.0.0.1:' + m.address().port;
const { dev } = await import('astro');
await dev({ root: new URL('file:///home/user/Website/'), logLevel: 'error', server: { port, host: '127.0.0.1' } });
await new Promise(() => {});
