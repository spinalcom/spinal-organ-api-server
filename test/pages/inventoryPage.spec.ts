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
import request from 'supertest';
import { SpinalContext, SpinalNode, SPINAL_RELATION_PTR_LST_TYPE } from 'spinal-model-graph';
import { createSpatialFixture, type SpatialFixture } from '../v2/helpers/spatialFixture';
import { keepBuildingInMemory, warmBuilding } from '../../src/preloadingScript/warmBuilding';

const ROUTES = [
  'pages/inventoryPage',
  'nodes/node',
  'contexts/contextList',
  'groupContext/category/listCategory',
  'groupContext/group/listGroup',
  'geographicContext/building/buildingInventory',
  'geographicContext/floor/floorInventory',
  'geographicContext/room/roomInventoryV2',
].map((path) => require(`../../src/routes/${path}`));

describe('inventory page in one call', function () {
  let fixture: SpatialFixture;
  let groups: SpinalContext<any>, category: SpinalNode<any>, hvac: SpinalNode<any>;

  beforeEach(async () => {
    fixture = await createSpatialFixture();
    const { graph, node, register, room, equipment, link, app, middleware } = fixture;
    for (const route of ROUTES) route(null, app, middleware);
    groups = new SpinalContext('Groups', 'BIMObjectGroupContext');
    register(groups);
    await graph.addContext(groups);
    const add = (parent: SpinalNode<any>, child: SpinalNode<any>, relation: string) =>
      parent.addChildInContext(child, relation, SPINAL_RELATION_PTR_LST_TYPE, groups);
    category = node('Typology', 'BIMObjectGroupContextCategory');
    hvac = node('HVAC', 'BIMObjectGroup');
    await add(groups, category, 'hasCategory');
    await add(category, hvac, 'hasGroup');
    await add(hvac, equipment, 'groupHasBIMObject');
    await link(room, node('alone', 'BIMObject'), 'hasBimObject');
  });
  afterEach(() => fixture.cleanup());

  const page = (body: any) => request(fixture.app).post('/api/v1/pages/inventory').send(body);
  const get = async (url: string) => (await request(fixture.app).get(url).expect(200)).body;
  const post = async (url: string, body: any) =>
    (await request(fixture.app).post(url).send(body).expect(200)).body;

  // the reason of this test : a page must show the same thing whichever way it is loaded
  it('gives the answers of the calls it replaces, for a building, a floor and a room', async () => {
    const { building, floor, room } = fixture;
    const contextId = groups._server_id, categoryId = category._server_id;
    const all = { includePosition: true, includeArea: true, includeUnassignedItems: true };
    const query = 'includePosition=true&includeArea=true&includeUnassignedItems=true';
    const cases: [SpinalNode<any>, any, string][] = [
      [building, { building: { onlyCounts: true } }, '/api/v1/building/inventory?onlyCounts=true'],
      [building, { building: all }, `/api/v1/building/inventory?${query}`],
      [floor, { floor: all }, `/api/v1/floor/${floor._server_id}/inventory?${query}`],
      [room, { room: all }, `/api/v1/room/${room._server_id}/inventory?${query}`],
    ];
    for (const [node, options, url] of cases) {
      const { body } = await page({ nodeId: node._server_id, contextId, categoryId, options }).expect(200);
      expect(body.errors).to.equal(undefined);
      expect(body.node).to.deep.equal(await get(`/api/v1/node/${node._server_id}/read`));
      expect(body.contexts).to.deep.equal(await get('/api/v1/context/list'));
      expect(body.categories).to.deep.equal(await get(`/api/v1/groupeContext/${contextId}/category_list`));
      expect(body.groups).to.deep.equal(
        await get(`/api/v1/groupeContext/${contextId}/category/${categoryId}/group_list`)
      );
      expect(body.inventory, url).to.deep.equal(await post(url, { contextId, categoryId }));
      expect(body.inventory).to.have.length.greaterThan(0);
    }
  });

  it('leaves out what was not asked for', async () => {
    const { floor } = fixture;
    const options = { floor: { includePosition: true } };
    const first = (await page({ nodeId: floor._server_id, options }).expect(200)).body;
    expect(Object.keys(first).sort()).to.deep.equal(['contexts', 'node']);
    const second = (await page({ nodeId: floor._server_id, contextId: groups._server_id }).expect(200)).body;
    expect(Object.keys(second).sort()).to.deep.equal(['categories', 'contexts', 'node']);
    // no option for a floor : the page does not show its inventory
    const third = (await page({
      nodeId: floor._server_id, contextId: groups._server_id, categoryId: category._server_id,
      options: { building: { onlyCounts: true } },
    }).expect(200)).body;
    expect(third.inventory).to.equal(undefined);
    expect(third.groups).to.have.length(1);
  });

  it('a part that cannot be read does not lose the others', async () => {
    const { floor, context } = fixture;
    const ask = async (contextId: number, categoryId: number) => (await page({
      nodeId: floor._server_id, contextId, categoryId, options: { floor: {} },
    }).expect(200)).body;

    const missing = await ask(123456, category._server_id);
    expect(missing.errors).to.deep.equal({ categories: 'context not found' });
    expect(missing.contexts).to.have.length(2);
    expect(missing.inventory).to.equal(undefined);

    const elsewhere = await ask(context._server_id!, category._server_id!);
    expect(elsewhere.errors.groups).to.equal('The category does not belong to the context');
    expect(elsewhere.node.name).to.equal('Floor');
  });

  it('refuses an id that is not one, and a node the profile may not read', async () => {
    await page({}).expect(400, 'nodeId is required');
    await page({ nodeId: 'abc' }).expect(400, 'nodeId must be a dynamic id');
    await page({ nodeId: fixture.floor._server_id, contextId: -1 }).expect(400, 'contextId must be a dynamic id');
    fixture.middleware.load = async () => { throw { code: 401, message: 'Unauthorized' }; };
    await page({ nodeId: fixture.floor._server_id }).expect(401, 'Unauthorized');
  });

  describe('building in memory', () => {
    it('is off unless it is asked for', () => {
      expect(keepBuildingInMemory({})).to.equal(false);
      expect(keepBuildingInMemory({ KEEP_BUILDING_IN_MEMORY: '0' })).to.equal(false);
      expect(keepBuildingInMemory({ KEEP_BUILDING_IN_MEMORY: '1' })).to.equal(true);
    });

    it('loads the building and its groups, never the endpoints', async () => {
      const { equipment, node, link, middleware, profileId } = fixture;
      const endpoint = node('Temperature', 'BmsEndpoint');
      await link(equipment, endpoint, 'hasBmsEndpoint');
      const asked: string[] = [];
      const original = SpinalNode.prototype.getChildren;
      SpinalNode.prototype.getChildren = function (this: SpinalNode<any>, names: any) {
        asked.push(...[names].flat());
        return original.call(this, names);
      } as any;
      try {
        const stats = await warmBuilding(middleware, profileId, { idleDelay: 0 });
        // the two contexts, building, floor, room, two equipment, category, group
        expect(stats).to.include({ nodes: 9, failed: 0, complete: true });
      } finally {
        SpinalNode.prototype.getChildren = original;
      }
      expect(asked).to.include.members(['hasBimObject', 'groupHasBIMObject']);
      expect(asked).to.not.include('hasBmsEndpoint');
    });

    it('stops when there is no memory left, and one run at a time', async () => {
      const { middleware, profileId } = fixture;
      let checks = 0;
      const [first, second] = await Promise.all([
        warmBuilding(middleware, profileId, { idleDelay: 0, isFull: () => ++checks > 2 }),
        warmBuilding(middleware, profileId, { idleDelay: 0 }),
      ]);
      expect(first!.complete).to.equal(false);
      expect(first!.nodes).to.be.lessThan(9);
      expect(second).to.equal(null);
    });
  });
});
