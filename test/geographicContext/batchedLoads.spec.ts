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
import { SpinalNode, SPINAL_RELATION_PTR_LST_TYPE, SpinalContext } from 'spinal-model-graph';
import { SpinalGraphService } from 'spinal-env-viewer-graph-service';
import { createSpatialFixture, type SpatialFixture } from '../v2/helpers/spatialFixture';
import { getFloorInventory, getBuildingInventory } from '../../src/utilities/getInventory';
import { getEquipmentStaticDetailsInfo } from '../../src/utilities/getStaticDetailsInfo';
import * as graphHub from '../../src/utilities/graphHub';

const registerFind = require('../../src/routes/contexts/findInContext');

describe('loads made together (inventories, search by static id)', function () {
  let fixture: SpatialFixture;
  let groupContext: SpinalContext<any>, category: SpinalNode<any>;
  const original = {
    getParentsInContext: SpinalNode.prototype.getParentsInContext,
    visitChildrenInContext: SpinalNode.prototype.visitChildrenInContext,
  };

  const groupLink = (parent: SpinalNode<any>, child: SpinalNode<any>, relation: string) =>
    parent.addChildInContext(child, relation, SPINAL_RELATION_PTR_LST_TYPE, groupContext);

  // a context of groups of equipment : Typology > HVAC (equipment, extra 0, 2, 4…), Light (extra 1, 3…)
  const withGroups = async (extra: number) => {
    const { graph, node, link, register, room, equipment } = fixture;
    groupContext = new SpinalContext('Groups', 'BIMObjectGroupContext');
    register(groupContext);
    await graph.addContext(groupContext);
    category = node('Typology', 'category');
    const other = node('Other', 'category');
    await groupLink(groupContext, category, 'hasCategory');
    await groupLink(groupContext, other, 'hasCategory');
    const [hvac, light, elsewhere] = ['HVAC', 'Light', 'Elsewhere'].map((n) => node(n, 'BIMObjectGroup'));
    await groupLink(category, hvac, 'hasGroup');
    await groupLink(category, light, 'hasGroup');
    await groupLink(other, elsewhere, 'hasGroup');
    await groupLink(hvac, equipment, 'groupHasBIMObject');
    await groupLink(elsewhere, equipment, 'groupHasBIMObject');
    const items: SpinalNode<any>[] = [];
    for (let i = 0; i < extra; i++) {
      const item = node(`extra ${i}`, 'BIMObject');
      await link(room, item, 'hasBimObject');
      await groupLink(i % 2 ? light : hvac, item, 'groupHasBIMObject');
      items.push(item);
    }
    const alone = node('alone', 'BIMObject');
    await link(room, alone, 'hasBimObject');
    return { hvac, light, items, alone };
  };
  const names = (groups: any[]) =>
    groups.map((g) => [g.name, (g.groupItems || []).map((i: any) => i.name)]);

  // stands for the index of a converted hub : it knows the room only
  const model: any = require('spinal-model-graph');
  const search = model.nodesByStaticId;
  const setSearch = (value: any) =>
    Object.defineProperty(model, 'nodesByStaticId', { value, configurable: true, writable: true });
  let asked: string[] = [];

  beforeEach(async () => {
    fixture = await createSpatialFixture();
    asked = [];
    setSearch(async (ids: string[]) => {
      asked.push(...ids);
      return ids.map((id) => (id === fixture.room.getId().get() ? [fixture.room] : []));
    });
  });
  afterEach(() => {
    setSearch(search);
    Object.assign(SpinalNode.prototype, original);
    fixture.cleanup();
  });

  it('floor inventory : the groups of the category only, in the order of the equipment', async () => {
    const { floor, middleware, profileId, room } = fixture;
    const { hvac, light } = await withGroups(3);
    const ask = (info: any) =>
      getFloorInventory(middleware, profileId, groupContext as any, floor._server_id, info);

    const res: any[] = await ask({ category: 'Typology', includeUnassignedItems: true });
    expect(names(res)).to.deep.equal([
      ['HVAC', ['Equipment', 'extra 0', 'extra 2']],
      ['Light', ['extra 1']],
      ['unassignedItems', ['alone']],
    ]);
    expect(res[0].dynamicId).to.equal(hvac._server_id);
    expect(res[0].groupItems[0].room).to.deep.equal({ dynamicId: room._server_id, name: 'Room' });

    expect(names(await ask({ categoryId: category._server_id, groupIds: [light._server_id] })))
      .to.deep.equal([['Light', ['extra 1']]]);
    expect(names(await ask({ category: 'Typology', groups: ['HVAC'] })))
      .to.deep.equal([['HVAC', ['Equipment', 'extra 0', 'extra 2']]]);
    expect(await ask({ category: 'none' })).to.deep.equal([]);
  });

  it('building inventory : every group of the category with its items', async () => {
    const { building, middleware, profileId } = fixture;
    const { hvac } = await withGroups(3);
    const ask = (info: any) =>
      (getBuildingInventory as any)(middleware, profileId, groupContext, building._server_id, info);
    expect(names(await ask({ category: 'Typology' }))).to.deep.equal([
      ['HVAC', ['Equipment', 'extra 0', 'extra 2']],
      ['Light', ['extra 1']],
    ]);
    expect(names(await ask({ category: 'Typology', groupIds: [hvac._server_id] })).map((e) => e[0]))
      .to.deep.equal(['HVAC']);
    const counts = await ask({ category: 'Typology', onlyCounts: true });
    expect(counts.map((g: any) => g.itemsCount)).to.deep.equal([3, 1]);
  });

  it('asks the groups of the items together, and the category of a group once', async () => {
    const { floor, middleware, profileId } = fixture;
    await withGroups(60);
    let running = 0, most = 0, categories = 0;
    SpinalNode.prototype.getParentsInContext = async function (this: SpinalNode<any>, ...args: any[]) {
      if (args[1] === 'hasGroup') categories++;
      most = Math.max(most, ++running);
      await new Promise((resolve) => setImmediate(resolve)); // the hub answers later
      try {
        return await (original.getParentsInContext as any).apply(this, args);
      } finally {
        running--;
      }
    } as any;
    await getFloorInventory(middleware, profileId, groupContext as any, floor._server_id, { category: 'Typology' });
    expect(most).to.be.greaterThan(50);
    expect(categories).to.equal(3);
  });

  it('a static id no node has : a converted hub is asked, the context is walked on another hub only', async () => {
    const { context, room } = fixture;
    let walks = 0;
    SpinalNode.prototype.visitChildrenInContext = function (this: SpinalNode<any>, ...args: any[]) {
      walks++;
      return (original.visitChildrenInContext as any).apply(this, args);
    } as any;
    expect(await graphHub.nodeOfContextByStaticId(context, 'SpinalNode-none')).to.equal(undefined);
    if (graphHub.hubKeepsNodes()) {
      expect(asked).to.deep.equal(['SpinalNode-none']);
      expect(walks).to.equal(0);
    } else {
      expect(walks).to.be.greaterThan(0);
    }
    expect(await graphHub.nodeOfContextByStaticId(context, room.getId().get())).to.equal(room);
  });

  it('equipment details : the room and the groups of an equipment', async () => {
    const { equipment, room, middleware, profileId } = fixture;
    const { hvac } = await withGroups(0);
    const info: any = await getEquipmentStaticDetailsInfo(middleware, profileId, equipment._server_id);
    const parents = info.groupParents.map((p: any) => [p.dynamicId, p.staticId, p.name, p.type]);
    const parentOf = (n: SpinalNode<any>) => [n._server_id, n.getId().get(), n.getName().get(), n.getType().get()];
    expect(parents).to.deep.include(parentOf(room));
    expect(parents).to.deep.include(parentOf(hvac));
    expect(parents).to.have.length(3);
  });

  it('find_node_in_context : a node known, a node missing', async () => {
    const { app, context, room, middleware } = fixture;
    (SpinalGraphService as any)._addNode(room);
    registerFind(null, app, middleware);
    const ask = (array: string[]) => request(app).post('/api/v1/find_node_in_context')
      .send({ context: String(context._server_id), array, optionSearchNodes: 'staticId', optionResult: 'standard' });
    const found = await ask([room.getId().get()]);
    expect(found.status).to.equal(200);
    expect(found.body[0].dynamicId).to.equal(room._server_id);
    const missing = await ask([room.getId().get(), 'SpinalNode-none']);
    expect(missing.status).to.equal(206);
    expect(missing.body[1]).to.have.property('error');
  });
});
