import { promisify } from 'util';
import { exec as _exec } from 'child_process';
const exec = promisify(_exec);

export async function killPortOnPort(port: number): Promise<string> {
  const pids = await findPids(port);
  if (!pids || pids.length === 0) {
    return `No process found on port ${port}`;
  }

  await killPids(pids);
  return `Killed process(es) ${pids.join(', ')} on port ${port}`;
}

async function findPids(port: number): Promise<number[]> {
  const platform = process.platform;
  if (platform === 'win32') {
    try {
      const { stdout } = await exec(`netstat -ano | findstr :${port}`);
      const lines = stdout.trim().split(/\r?\n/).filter(Boolean);
      const pids: number[] = [];
      
      for (const line of lines) {
        // netstat output format: Protocol Local Address Foreign Address State PID
        const parts = line.trim().split(/\s+/);
        if (parts.length >= 5) {
          const pid = parseInt(parts[parts.length - 1], 10);
          if (!isNaN(pid) && pid > 0) {
            pids.push(pid);
          }
        }
      }
      
      return Array.from(new Set(pids));
    } catch (e) {
      return [];
    }
  } else {
    // macOS / Linux
    try {
      const { stdout } = await exec(`lsof -i :${port} -t`);
      if (!stdout) return [];
      return stdout.trim().split(/\r?\n/).map(s => parseInt(s, 10)).filter(n => !isNaN(n));
    } catch (e) {
      // fallback: try ss (Linux)
      try {
        const { stdout } = await exec(`ss -ltnp | grep :${port}`);
        const lines = stdout.trim().split(/\r?\n/).filter(Boolean);
        const pids: number[] = [];
        for (const l of lines) {
          const m = l.match(/pid=(\d+),/);
          if (m) pids.push(Number(m[1]));
        }
        return Array.from(new Set(pids));
      } catch (e2) {
        return [];
      }
    }
  }
}

async function killPids(pids: number[]) {
  const platform = process.platform;
  if (platform === 'win32') {
    for (const pid of pids) {
      try {
        await exec(`taskkill /PID ${pid} /F`);
      } catch (error) {
        console.log(`Failed to kill PID ${pid}: ${error}`);
        // Continue with other PIDs
      }
    }
  } else {
    try {
      await exec(`kill -9 ${pids.join(' ')}`);
    } catch (error) {
      console.log(`Failed to kill PIDs: ${error}`);
    }
  }
}