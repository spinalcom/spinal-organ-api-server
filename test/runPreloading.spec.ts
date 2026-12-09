/*
 * Copyright 2026 SpinalCom - www.spinalcom.com
 *
 * This file is part of SpinalCore.
 *
 * Please read all of the following terms and conditions
 * of the Software license Agreement ("Agreement")
 * carefully.
 *
 * This Agreement is a legally binding contract between
 * the Licensee (as defined below) and SpinalCom that
 * sets forth the terms and conditions that govern your
 * use of the Program. By installing and/or using the
 * Program, you agree to abide by all the terms and
 * conditions stated or referenced herein.
 *
 * If you do not agree to abide by these terms and
 * conditions, do not demonstrate your acceptance and do
 * not install or use the Program.
 * You should have received a copy of the license along
 * with this file. If not, see
 * <http://resources.spinalcom.com/licenses.pdf>.
 */

import { expect } from 'chai';
import { promises as fs } from 'fs';
import { tmpdir } from 'os';
import { join } from 'path';
import { FileSystem } from 'spinal-core-connectorjs';
import { SpinalNode } from 'spinal-model-graph';
import { runPreloading } from '../src/preloadingScript/runPreloading';
import {
  readNodeSnapshot,
  takeNodeSnapshot,
} from '../src/routes/snapshot/snapshotUtils';

const EMPTY_SCRIPT = {
  runViewInfo: [],
  runStaticDetails: [],
  runTicketLists: [],
  inventories: [],
  timeSeries: [],
};

/** a work hours window that never contains now, so the script always runs */
function middleware(snapshotAfterScript?: boolean): any {
  const now = new Date();
  const minute = now.getHours() * 60 + now.getMinutes();
  const start = (minute + 120) % 1440;
  return {
    config: {
      preload: {
        workHoursStart: start,
        workHoursEnd: (start + 1) % 1440,
        idleDelay: 0,
        batchSize: 20,
        batchDelay: 0,
        snapshotAfterScript,
      },
    },
  };
}

async function waitForFile(path: string, timeout = 2000): Promise<boolean> {
  const end = Date.now() + timeout;
  while (Date.now() < end) {
    try {
      await fs.access(path);
      return true;
    } catch {
      await new Promise((r) => setTimeout(r, 20));
    }
  }
  return false;
}

describe('snapshot after the preloading script', () => {
  let dir: string;
  let originalSnapshotFile: string | undefined;
  const ids = [880001, 880002];

  beforeEach(async () => {
    dir = await fs.mkdtemp(join(tmpdir(), 'run-preloading-spec-'));
    originalSnapshotFile = process.env.SNAPSHOT_FILE;
    process.env.SNAPSHOT_FILE = join(dir, 'nodes.json');
    for (const id of ids) FileSystem._objects[id] = new SpinalNode(`n${id}`, 'test');
  });

  afterEach(async () => {
    for (const id of ids) delete FileSystem._objects[id];
    if (originalSnapshotFile === undefined) delete process.env.SNAPSHOT_FILE;
    else process.env.SNAPSHOT_FILE = originalSnapshotFile;
    for (const file of await fs.readdir(dir)) await fs.unlink(join(dir, file));
    await fs.rmdir(dir);
  });

  it('writes the snapshot once the script is done', async () => {
    const strategy = await runPreloading(middleware(), 'any', EMPTY_SCRIPT);
    expect(strategy).to.equal('script');
    expect(await waitForFile(process.env.SNAPSHOT_FILE!)).to.equal(true);
    const snapshot = await readNodeSnapshot();
    expect(snapshot!.nodes).to.include.members(ids);
  });

  it('does not write it when disabled', async () => {
    await runPreloading(middleware(false), 'any', EMPTY_SCRIPT);
    expect(await waitForFile(process.env.SNAPSHOT_FILE!, 300)).to.equal(false);
  });

  it('keeps the previous snapshot when the script failed', async () => {
    await runPreloading(middleware(), 'any', null as any);
    expect(await waitForFile(process.env.SNAPSHOT_FILE!, 300)).to.equal(false);
  });

  it('lets a fast instance listen right away without running the script', async () => {
    const fast = { role: 'fast' as const, snapshotWriter: false, instanceIndex: 0, instanceCount: 2 };
    // a null script would throw if it ran
    expect(await runPreloading(middleware(), 'any', null as any, fast)).to.equal('none');
    expect(await waitForFile(process.env.SNAPSHOT_FILE!, 300)).to.equal(false);
  });

  it('lets only the snapshot writer of a cluster write the snapshot', async () => {
    const warm = { role: 'warm' as const, snapshotWriter: false, instanceIndex: 2, instanceCount: 3 };
    expect(await runPreloading(middleware(), 'any', EMPTY_SCRIPT, warm)).to.equal('script');
    expect(await waitForFile(process.env.SNAPSHOT_FILE!, 300)).to.equal(false);
  });

  it('writes only one snapshot at a time', async () => {
    const [first, second] = await Promise.all([
      takeNodeSnapshot(),
      takeNodeSnapshot(),
    ]);
    expect(first).to.not.equal(null);
    expect(second).to.equal(null);
    const files = await fs.readdir(dir);
    expect(files).to.deep.equal(['nodes.json']);
  });
});
