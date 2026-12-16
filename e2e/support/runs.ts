// Kept free of imports so the script tests can load it with plain Node.
/** Whether the Playwright runner with this process id is still running. */
export function isLive(run: string): boolean {
  const pid = Number(run);
  if (!Number.isInteger(pid) || pid <= 0) return false;
  try {
    process.kill(pid, 0);
    return true;
  } catch (error) {
    // The process exists but belongs to another user.
    return (error as NodeJS.ErrnoException).code === 'EPERM';
  }
}
