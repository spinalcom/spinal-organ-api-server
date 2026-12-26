/*
 * Copyright 2022 SpinalCom - www.spinalcom.com
 *
 * This file is part of SpinalCore.
 *
 * Please read all of the following terms and conditions
 * of the Free Software license Agreement ("Agreement")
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
import request from 'supertest';
import { SpinalNode } from 'spinal-model-graph';
import { createSpatialFixture, type SpatialFixture } from '../v2/helpers/spatialFixture';

const registerViewInfo2 = require('../../src/routes/geographicContext/viewInfo2');

describe('POST /api/v1/geographicContext/viewInfo2', function () {
  let fixture: SpatialFixture;
  const originalGetChildren = SpinalNode.prototype.getChildren;

  const bimObject = (name: string, dbid: number, bimFileId = 'file-1') => {
    const result = fixture.node(name, 'BIMObject');
    result.info.add_attr({ dbid, bimFileId });
    return result;
  };
  const post = async (body: any) =>
    (await request(fixture.app).post('/api/v1/geographicContext/viewInfo2').send(body).expect(200)).body;

  beforeEach(async () => {
    fixture = await createSpatialFixture();
    fixture.equipment.info.add_attr({ dbid: 7, bimFileId: 'file-1' });
    registerViewInfo2(null, fixture.app, fixture.middleware);
  });
  afterEach(() => {
    SpinalNode.prototype.getChildren = originalGetChildren;
    fixture.cleanup();
  });

  it('gives the tree with the references of the floors and of the rooms', async () => {
    const { building, floor, room, equipment, link } = fixture;
    const floorRef = bimObject('slab', 1), roomRef = bimObject('walls', 2, 'file-2');
    await link(floor, floorRef, 'hasReferenceObject');
    await link(room, roomRef, 'hasReferenceObject.ROOM');
    const [b, f, r, fr, rr] = [building, floor, room, floorRef, roomRef].map((n) => n._server_id);
    const refs = {
      [b]: { parentId: null, children: [f], dbId: null, bimFileAlias: null, type: 'geographicBuilding' },
      [f]: { parentId: b, children: [r, fr], dbId: null, bimFileAlias: null, type: 'geographicFloor' },
      [r]: { parentId: f, children: [rr], dbId: null, bimFileAlias: null, type: 'geographicRoom' },
      [fr]: { parentId: f, children: [], dbId: 1, bimFileAlias: 1, type: 'floorRef' },
      [rr]: { parentId: r, children: [], dbId: 2, bimFileAlias: 2, type: 'roomRef' },
    };

    expect(await post({ dynamicId: [b], floorRef: true, roomRef: true, equipements: false }))
      .to.deep.equal({ bimFileAlias: { 'file-1': 1, 'file-2': 2 }, nodes: refs });

    const all = await post({ dynamicId: b, equipements: true });
    expect(all.nodes[r].children).to.deep.equal([equipment._server_id]);
    expect(all.nodes[equipment._server_id])
      .to.deep.equal({ parentId: r, children: [], dbId: 7, bimFileAlias: 1, type: 'BIMObject' });
    expect(Object.keys(all.nodes)).to.have.length(4);
  });

  it('keeps the equipment of the groups asked for only', async () => {
    const { graph, context, building, room, equipment, node, link } = fixture;
    const other = bimObject('other', 8);
    await link(room, other, 'hasBimObject');
    const category = node('Typology', 'category'), group = node('HVAC', 'group');
    await link(context, category, 'hasCategory');
    await link(category, group, 'hasGroup');
    await link(group, equipment, 'groupHasBIMObject');
    expect(await graph.getChildren('hasContext')).to.have.length(1);
    const ask = async (groupNames: string[]) => {
      const { nodes } = await post({
        dynamicId: building._server_id,
        equipements: [{ contextName: 'spatial', categoryName: 'Typology', groupNames }],
      });
      return nodes[room._server_id].children;
    };

    expect(await ask(['HVAC'])).to.deep.equal([equipment._server_id]);
    expect(await ask([])).to.deep.equal([equipment._server_id]);
    expect(await ask(['none'])).to.deep.equal([]);
  });

  it('asks the children of the rooms of a level together, not one room after the other', async () => {
    const { building, floor, node, link } = fixture;
    for (let i = 0; i < 40; i++) {
      const room = node(`room ${i}`, 'geographicRoom');
      await link(floor, room, 'hasGeographicRoom');
      await link(room, bimObject(`walls ${i}`, i), 'hasReferenceObject.ROOM');
    }
    let running = 0, most = 0;
    SpinalNode.prototype.getChildren = async function (this: SpinalNode, ...args: any[]) {
      most = Math.max(most, ++running);
      await new Promise((resolve) => setImmediate(resolve)); // the hub answers later
      try {
        return await (originalGetChildren as any).apply(this, args);
      } finally {
        running--;
      }
    } as any;

    const { nodes } = await post({ dynamicId: building._server_id, roomRef: true });
    expect(Object.keys(nodes)).to.have.length(3 + 80);
    expect(most).to.be.greaterThan(30);
  });
});
