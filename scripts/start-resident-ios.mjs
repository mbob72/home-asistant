import { spawn, spawnSync } from 'node:child_process';

const npmCommand = process.platform === 'win32' ? 'npm.cmd' : 'npm';
const apiUrl = process.env.EXPO_PUBLIC_API_URL ?? 'http://127.0.0.1:4100';
const healthUrl = new URL('/health', apiUrl);
const localHosts = new Set(['127.0.0.1', 'localhost', '::1']);
let apiProcess;
let expoProcess;
let shuttingDown = false;

function startNpm(args, env = process.env) {
  return spawn(npmCommand, args, {
    cwd: process.cwd(),
    env,
    stdio: 'inherit',
  });
}

function prepareIosSimulator() {
  if (process.platform !== 'darwin') return;
  const list = spawnSync('xcrun', ['simctl', 'list', 'devices', 'available', '--json'], {
    encoding: 'utf8',
  });
  if (list.status !== 0) {
    console.warn('Could not inspect iOS simulators; Expo will choose one.');
    return;
  }

  const runtimes = Object.values(JSON.parse(list.stdout).devices ?? {});
  const iphones = runtimes.flat().filter((device) => device.name?.startsWith('iPhone'));
  const requestedName = process.env.IOS_DEVICE ?? 'iPhone 17 Pro';
  const device =
    iphones.find((candidate) => candidate.state === 'Booted') ??
    iphones.find((candidate) => candidate.name === requestedName) ??
    iphones.at(-1);
  if (!device) {
    console.warn('No available iPhone Simulator was found.');
    return;
  }

  if (device.state !== 'Booted') {
    console.log(`Booting ${device.name}…`);
    spawnSync('xcrun', ['simctl', 'boot', device.udid], { stdio: 'ignore' });
    const boot = spawnSync('xcrun', ['simctl', 'bootstatus', device.udid, '-b'], {
      stdio: 'ignore',
      timeout: 120_000,
    });
    if (boot.status !== 0) {
      console.warn(`Could not finish booting ${device.name}; Expo will retry.`);
      return;
    }
  }

  const preferences = spawnSync(
    'xcrun',
    [
      'simctl',
      'spawn',
      device.udid,
      'defaults',
      'write',
      'host.exp.Exponent',
      'EXDevMenuShowFloatingActionButton',
      '-bool',
      'false',
    ],
    { stdio: 'ignore' },
  );
  if (preferences.status === 0) {
    console.log(`Prepared ${device.name}; Expo Tools button is disabled.`);
  }
}

async function apiIsHealthy() {
  try {
    const response = await fetch(healthUrl, { signal: AbortSignal.timeout(750) });
    if (!response.ok) return false;
    const body = await response.json();
    return body.status === 'ok';
  } catch {
    return false;
  }
}

async function waitForApi() {
  for (let attempt = 0; attempt < 60; attempt += 1) {
    if (await apiIsHealthy()) return;
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  throw new Error(`Backend did not become healthy at ${healthUrl}`);
}

function stopChildren(signal = 'SIGTERM') {
  if (shuttingDown) return;
  shuttingDown = true;
  expoProcess?.kill(signal);
  apiProcess?.kill(signal);
}

process.once('SIGINT', () => stopChildren('SIGINT'));
process.once('SIGTERM', () => stopChildren('SIGTERM'));

if (!(await apiIsHealthy())) {
  if (!localHosts.has(healthUrl.hostname)) {
    throw new Error(
      `Remote backend is unavailable at ${healthUrl}; refusing to start a local one.`,
    );
  }
  console.log(`Backend is offline; starting it at ${apiUrl}…`);
  apiProcess = startNpm(['run', 'start:api'], {
    ...process.env,
    HOST: '0.0.0.0',
    PORT: healthUrl.port || '4100',
  });
  await waitForApi();
} else {
  console.log(`Using healthy backend at ${apiUrl}.`);
}

prepareIosSimulator();
expoProcess = startNpm(['--workspace', '@home/resident-mobile', 'run', 'ios'], {
  ...process.env,
  EXPO_PUBLIC_API_URL: apiUrl,
});

const exitCode = await new Promise((resolve) => {
  expoProcess.once('exit', (code, signal) => resolve(signal ? 1 : (code ?? 1)));
  apiProcess?.once('exit', (code, signal) => {
    if (!shuttingDown) {
      console.error(`Backend stopped unexpectedly (${signal ?? code ?? 'unknown'}).`);
      expoProcess?.kill('SIGTERM');
      resolve(1);
    }
  });
});

stopChildren();
process.exitCode = exitCode;
