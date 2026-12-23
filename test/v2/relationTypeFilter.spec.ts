import { expect } from "chai";
import request from "supertest";
import { SpinalNode } from "spinal-model-graph";
import {
  createSpatialFixture,
  type SpatialFixture,
} from "./helpers/spatialFixture";
import { nativeLayout } from "./helpers/graphLayout";
import {
  relationOfType,
  relationTypeMatches,
  reportedRelationType,
} from "../../src/utilities/graphHub";

// A converted hub has no relation type: a relationType given by a call is ignored there (relations match by name),
// and the answer reports the type the call gave. On a hub that was not converted the type is matched as before.
// Run on both layouts: `npm test` (classic) and `npm run test:native` (converted).
const registrars = [
  require("../../src/routes/v2/node/getNodeChildren"),
  require("../../src/routes/v2/node/getNodeChildRelationships"),
  require("../../src/routes/v2/node/getNodeParents"),
  require("../../src/routes/v2/node/getNodeParentRelationships"),
  require("../../src/routes/v2/node/searchNodeChildren"),
  require("../../src/routes/v2/node/deleteNodeChild"),
];

describe("relationType filters on both layouts (a converted hub has no type)", () => {
  let fixture: SpatialFixture;
  let sensor: SpinalNode;
  let document: SpinalNode;
  beforeEach(async () => {
    fixture = await createSpatialFixture();
    for (const register of registrars)
      register(null, fixture.app, fixture.middleware);
    sensor = fixture.node("Sensor", "sensor");
    document = fixture.node("Guide", "document");
    // made as Ref and PtrLst; a converted hub keeps both as names only (given back as PtrLst)
    await fixture.room.addChild(sensor, "hasSensor", "Ref");
    await fixture.room.addChild(document, "hasDocument", "PtrLst");
  });
  afterEach(() => fixture.cleanup());
  const room = () => fixture.room._server_id;
  const ids = (items: { dynamicId: number }[]) =>
    items.map((item) => item.dynamicId);

  describe("the shared helpers", () => {
    it("match, report and find by name only on a converted hub", () => {
      expect(relationTypeMatches(undefined, "PtrLst")).to.equal(true);
      expect(relationTypeMatches("PtrLst", "PtrLst")).to.equal(true);
      expect(relationTypeMatches("Ref", "PtrLst")).to.equal(nativeLayout());
      expect(reportedRelationType(undefined, "PtrLst")).to.equal("PtrLst");
      expect(reportedRelationType("Ref", "PtrLst")).to.equal(
        nativeLayout() ? "Ref" : "PtrLst"
      );
      const asked = relationOfType(fixture.room, "LstPtr", "hasSensor");
      if (nativeLayout()) expect(asked?.getName().get()).to.equal("hasSensor");
      else expect(asked).to.equal(undefined);
      expect(
        relationOfType(fixture.room, "Ref", "hasSensor")?.getName().get()
      ).to.equal("hasSensor");
      expect(relationOfType(fixture.room, "Ref", "nothing")).to.equal(
        undefined
      );
    });
  });

  it("GET children: relationType=Ref keeps the Ref relation (classic) or every relation (converted)", async () => {
    const all = await request(fixture.app)
      .get(`/api/v2/node/${room()}/children`)
      .query({ relationType: "Ref" })
      .expect(200);
    expect(ids(all.body.data)).to.have.members(
      nativeLayout()
        ? [fixture.equipment._server_id, sensor._server_id, document._server_id]
        : [sensor._server_id]
    );
    const named = await request(fixture.app)
      .get(`/api/v2/node/${room()}/children`)
      .query({ relationType: "Ref", relationName: "hasSensor,hasDocument" })
      .expect(200);
    expect(ids(named.body.data)).to.have.members(
      nativeLayout()
        ? [sensor._server_id, document._server_id]
        : [sensor._server_id]
    );
    const lstPtrLst = await request(fixture.app)
      .get(`/api/v2/node/${room()}/children`)
      .query({ relationType: "LstPtrLst" })
      .expect(200);
    expect(lstPtrLst.body.total).to.equal(0);
  });

  it("GET child-relationships: a type that is not stored matches by name on a converted hub and is reported as asked", async () => {
    const response = await request(fixture.app)
      .get(`/api/v2/node/${room()}/child-relationships`)
      .query({ relationType: "LstPtr", relationName: "hasSensor" })
      .expect(200);
    if (nativeLayout()) {
      expect(response.body.total).to.equal(1);
      expect(Object.keys(response.body.data)).to.deep.equal(["LstPtr"]);
      expect(ids(response.body.data.LstPtr.hasSensor)).to.deep.equal([
        sensor._server_id,
      ]);
    } else {
      expect(response.body.total).to.equal(0);
      expect(response.body.data).to.deep.equal({});
    }
    const asStored = await request(fixture.app)
      .get(`/api/v2/node/${room()}/child-relationships`)
      .query({ relationType: "Ref", relationName: "hasSensor" })
      .expect(200);
    expect(ids(asStored.body.data.Ref.hasSensor)).to.deep.equal([
      sensor._server_id,
    ]);
    // without a filter the type of the library is reported: the stored one, PtrLst on a converted hub
    const noFilter = await request(fixture.app)
      .get(`/api/v2/node/${room()}/child-relationships`)
      .query({ relationName: "hasSensor" })
      .expect(200);
    expect(
      ids(noFilter.body.data[nativeLayout() ? "PtrLst" : "Ref"].hasSensor)
    ).to.deep.equal([sensor._server_id]);
  });

  it("GET parents / parent-relationships: the same rule", async () => {
    const parents = await request(fixture.app)
      .get(`/api/v2/node/${sensor._server_id}/parents`)
      .query({ relationType: "LstPtr" })
      .expect(200);
    expect(ids(parents.body.data)).to.deep.equal(
      nativeLayout() ? [room()] : []
    );
    const grouped = await request(fixture.app)
      .get(`/api/v2/node/${sensor._server_id}/parent-relationships`)
      .query({ relationType: "Ref" })
      .expect(200);
    expect(Object.keys(grouped.body.data)).to.deep.equal(["Ref"]);
    expect(ids(grouped.body.data.Ref.hasSensor)).to.deep.equal([room()]);
  });

  it("POST children/search: the same rule", async () => {
    const response = await request(fixture.app)
      .post("/api/v2/node/children/search")
      .send({
        parentIds: [room()],
        relationType: "LstPtr",
        relationNames: ["hasSensor", "hasDocument"],
      })
      .expect(200);
    expect(ids(response.body.data)).to.have.members(
      nativeLayout() ? [sensor._server_id, document._server_id] : []
    );
  });

  it("DELETE child-relationships/{type}/{name}: detaches by name on a converted hub, by type and name on classic", async () => {
    const response = await request(fixture.app)
      .delete(
        `/api/v2/node/${room()}/child-relationships/LstPtr/hasSensor/children/${sensor._server_id}`
      )
      .expect(200);
    expect(response.body.data.relationType).to.equal("LstPtr");
    expect(response.body.data.status).to.equal(
      nativeLayout() ? "detached" : "alreadyDetached"
    );
    expect(await fixture.room.getChildren("hasSensor")).to.deep.equal(
      nativeLayout() ? [] : [sensor]
    );
  });
});
