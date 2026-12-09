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
import { cpus } from 'os';
import { getStartupRole } from '../src/preloadingScript/startupRole';

describe('startup role', () => {
  it('is a single snapshot writer outside of a PM2 cluster', () => {
    expect(getStartupRole({ PM2_INSTANCES: '4' })).to.deep.equal({
      role: 'single',
      snapshotWriter: true,
      instanceIndex: null,
      instanceCount: 1,
    });
  });

  it('is a single snapshot writer for a single instance', () => {
    const role = getStartupRole({ NODE_APP_INSTANCE: '0', PM2_INSTANCES: '1' });
    expect(role.role).to.equal('single');
    expect(role.snapshotWriter).to.equal(true);
  });

  it('makes instance 0 fast and the first other one the writer', () => {
    const env = { PM2_INSTANCES: '3' };
    const roles = [0, 1, 2].map((i) =>
      getStartupRole({ ...env, NODE_APP_INSTANCE: String(i) })
    );
    expect(roles.map((r) => r.role)).to.deep.equal(['fast', 'warm', 'warm']);
    expect(roles.map((r) => r.snapshotWriter)).to.deep.equal([false, true, false]);
  });

  it('follows FAST_START_INSTANCES', () => {
    const env = { PM2_INSTANCES: '4', FAST_START_INSTANCES: '2' };
    const roles = [0, 1, 2, 3].map((i) =>
      getStartupRole({ ...env, NODE_APP_INSTANCE: String(i) })
    );
    expect(roles.map((r) => r.role)).to.deep.equal(['fast', 'fast', 'warm', 'warm']);
    expect(roles.map((r) => r.snapshotWriter)).to.deep.equal([false, false, true, false]);
  });

  it('runs every instance as single when no instance would preload', () => {
    const env = { PM2_INSTANCES: '2', FAST_START_INSTANCES: '2' };
    const roles = [0, 1].map((i) =>
      getStartupRole({ ...env, NODE_APP_INSTANCE: String(i) })
    );
    expect(roles.map((r) => r.role)).to.deep.equal(['single', 'single']);
    expect(roles.map((r) => r.snapshotWriter)).to.deep.equal([true, false]);
  });

  it('makes every instance warm with FAST_START_INSTANCES=0', () => {
    const env = { PM2_INSTANCES: '2', FAST_START_INSTANCES: '0' };
    const roles = [0, 1].map((i) =>
      getStartupRole({ ...env, NODE_APP_INSTANCE: String(i) })
    );
    expect(roles.map((r) => r.role)).to.deep.equal(['warm', 'warm']);
    expect(roles.map((r) => r.snapshotWriter)).to.deep.equal([true, false]);
  });

  it('counts one instance per cpu for PM2_INSTANCES=max', () => {
    const role = getStartupRole({ NODE_APP_INSTANCE: '0', PM2_INSTANCES: 'max' });
    expect(role.instanceCount).to.equal(cpus().length);
  });

  it('lets STARTUP_ROLE=fast override the PM2 index', () => {
    const role = getStartupRole({
      STARTUP_ROLE: 'fast',
      NODE_APP_INSTANCE: '2',
      PM2_INSTANCES: '3',
    });
    expect(role.role).to.equal('fast');
    expect(role.snapshotWriter).to.equal(false);
  });

  it('makes STARTUP_ROLE=preload a warm snapshot writer', () => {
    const role = getStartupRole({
      STARTUP_ROLE: 'Preload',
      NODE_APP_INSTANCE: '0',
      PM2_INSTANCES: '3',
    });
    expect(role.role).to.equal('warm');
    expect(role.snapshotWriter).to.equal(true);
  });

  it('ignores an invalid STARTUP_ROLE', () => {
    const role = getStartupRole({
      STARTUP_ROLE: 'leader',
      NODE_APP_INSTANCE: '0',
      PM2_INSTANCES: '3',
    });
    expect(role.role).to.equal('fast');
  });
});
