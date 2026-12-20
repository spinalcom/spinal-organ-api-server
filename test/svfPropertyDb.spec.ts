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
import { join } from 'path';
import {
  PropertyDbCache,
  resolvePropertyDbPaths,
  SvfPropertyDb,
} from '../src/routes/BIM/svfPropertyDb';
import {
  toViewerFileRelativePath,
  ViewerFileReader,
} from '../src/routes/BIM/bimFileSource';

// test/fixtures/svfModel holds the property database of a real Revit model and
// one of its .svf, laid out as in viewerForgeFiles.
const FIXTURE_DIR = join(__dirname, 'fixtures');
const SVF_PATH = 'svfModel/Resource/Vue_3D/view/model.svf';

function diskReader(reads: string[] = []) {
  return (p: string) => {
    reads.push(p);
    return fs.readFile(join(FIXTURE_DIR, p));
  };
}

const find = (props, name: string) => props.find((p) => p.attributeName === name);

describe('svf property database', () => {
  describe('resolvePropertyDbPaths', () => {
    it('follows the manifest of the .svf zip', async () => {
      const paths = await resolvePropertyDbPaths(SVF_PATH, diskReader());
      expect(paths).to.deep.equal({
        ids: 'svfModel/Resource/objects_ids.json.gz',
        offs: 'svfModel/Resource/objects_offs.json.gz',
        avs: 'svfModel/Resource/objects_avs.json.gz',
        attrs: 'svfModel/Resource/objects_attrs.json.gz',
        vals: 'svfModel/Resource/objects_vals.json.gz',
      });
    });

    it('falls back to two folders up when the .svf is not a zip', async () => {
      const paths = await resolvePropertyDbPaths(
        'm/Resource/a/b/x.svf',
        async () => Buffer.from('not a zip')
      );
      expect(paths.attrs).to.equal('m/Resource/objects_attrs.json.gz');
    });

    it('refuses database paths outside the viewer files', async () => {
      let error: Error;
      try {
        await resolvePropertyDbPaths('a/x.svf', async () => Buffer.from('x'));
      } catch (e) {
        error = e;
      }
      expect(error?.message).to.match(/outside the viewer files/);
    });
  });

  describe('on a real model', () => {
    let db: SvfPropertyDb;
    before(async () => {
      db = await new PropertyDbCache(diskReader()).get(SVF_PATH);
    });

    it('decodes name, externalId and own properties', () => {
      const obj = db.getProperties(538);
      expect(obj.dbid).to.equal(538);
      expect(obj.name).to.equal("Plan d'étage [614]");
      expect(obj.externalId).to.match(/^99d8412b-/);
      const viewName = find(obj.properties, 'View Name');
      expect(viewName).to.include({
        displayValue: 'RDC',
        displayCategory: "Données d'identification",
        type: 20,
        hidden: false,
      });
    });

    it('merges the properties of the type by default', () => {
      const callout = find(db.getProperties(538).properties, 'Callout Tag');
      expect(callout?.displayValue).to.equal('Marqueur de détail');
    });

    it('leaves the type out with inherit false', () => {
      const props = db.getProperties(538, { inherit: false }).properties;
      expect(find(props, 'Callout Tag')).to.equal(undefined);
    });

    it('leaves hidden and internal attributes out by default', () => {
      const props = db.getProperties(538).properties;
      expect(props.every((p) => !p.hidden)).to.equal(true);
      expect(props.some((p) => p.displayCategory.startsWith('__'))).to.equal(false);
    });

    it('keeps them with includeHidden', () => {
      const props = db.getProperties(538, { includeHidden: true }).properties;
      expect(find(props, 'ElementId')).to.include({ displayValue: '614', hidden: true });
      expect(find(props, 'parent')).to.include({ displayValue: 537, hidden: true });
    });

    it('gives the units and display name of an attribute', () => {
      const withUnits = [...Array(db.objectCount).keys()]
        .map((i) => db.getProperties(i + 1))
        .filter(Boolean)
        .flatMap((o) => o.properties)
        .find((p) => p.units);
      expect(withUnits.units).to.match(/^autodesk\.unit\.unit:/);
      expect(withUnits.displayName).to.be.a('string').and.not.equal('');
    });

    it('returns undefined for a dbId absent from the model', () => {
      expect(db.getProperties(0)).to.equal(undefined);
      expect(db.getProperties(-1)).to.equal(undefined);
      expect(db.getProperties(db.objectCount + 1)).to.equal(undefined);
      expect(db.getProperties(1.5)).to.equal(undefined);
    });
  });

  describe('inheritance rules', () => {
    // attrs : 1 name, 2 instanceof, 3 Height, 4 Material, 5 parent
    const attrs: any[] = [
      0,
      ['name', '__name__', 20, null, null, null, 0, 0],
      ['instanceof_objid', '__instanceof__', 11, null, null, null, 1, 0],
      ['Height', 'Dimensions', 3, 'mm', null, 'Hauteur', 0, 2],
      ['Material', 'Matériaux', 20, null, null, null, 0, 0],
      ['parent', '__parent__', 11, null, null, null, 1, 0],
    ];
    const vals: any[] = [0, 'instance', 'type', 'super type', 2500, 3000, 'Béton', 2, 3, 1];
    // 1 instance : name, instanceof 2, Height 2500
    // 2 type     : name, instanceof 3, Height 3000, parent 1
    // 3 super    : name, instanceof 2 (a cycle), Material Béton
    const avs = [1, 1, 2, 7, 3, 4, 1, 2, 2, 8, 3, 5, 5, 9, 1, 3, 2, 7, 4, 6];
    const offs = [0, 0, 3, 7, 10];
    const ids = ['', 'ext-1', 'ext-2', 'ext-3'];
    const db = new SvfPropertyDb(ids, offs, avs, attrs, vals);

    it('lets the instance value win over the type', () => {
      const props = db.getProperties(1).properties;
      const heights = props.filter((p) => p.attributeName === 'Height');
      expect(heights).to.have.length(1);
      expect(heights[0]).to.include({ displayValue: 2500, displayName: 'Hauteur', units: 'mm', precision: 2 });
    });

    it('walks up the types and survives a cycle', () => {
      const props = db.getProperties(1).properties;
      expect(find(props, 'Material')?.displayValue).to.equal('Béton');
      expect(db.getProperties(1).name).to.equal('instance');
    });

    it('does not inherit internal attributes', () => {
      const props = db.getProperties(1, { includeHidden: true }).properties;
      expect(props.filter((p) => p.attributeName === 'name')).to.have.length(1);
      expect(find(props, 'parent')).to.equal(undefined);
    });
  });

  describe('PropertyDbCache', () => {
    it('parses a model once and shares it', async () => {
      const reads: string[] = [];
      const cache = new PropertyDbCache(diskReader(reads));
      const [a, b] = await Promise.all([cache.get(SVF_PATH), cache.get(SVF_PATH)]);
      expect(a).to.equal(b);
      expect(await cache.get(SVF_PATH)).to.equal(a);
      expect(reads.filter((r) => r.endsWith('objects_vals.json.gz'))).to.have.length(1);
      expect(reads.filter((r) => r.endsWith('.svf'))).to.have.length(1);
    });

    it('drops the least recently used model past its size', async () => {
      const root = 'svfModel/Resource';
      const reads: string[] = [];
      // two "models" : the same files reached through two svf paths whose
      // databases have different keys (one through a manifest-less copy)
      const reader = async (p: string) => {
        reads.push(p);
        if (p === 'other/Resource/a/b/x.svf') return Buffer.from('no zip');
        return fs.readFile(join(FIXTURE_DIR, p.replace(/^other\/Resource/, root)));
      };
      const cache = new PropertyDbCache(reader, 1);
      const first = await cache.get(SVF_PATH);
      await cache.get('other/Resource/a/b/x.svf');
      const again = await cache.get(SVF_PATH);
      expect(again).to.not.equal(first);
    });

    it('does not keep a failed load', async () => {
      let fail = true;
      const cache = new PropertyDbCache(async (p) => {
        if (fail && p.endsWith('objects_vals.json.gz')) throw new Error('hub down');
        return fs.readFile(join(FIXTURE_DIR, p));
      });
      let error: Error;
      try {
        await cache.get(SVF_PATH);
      } catch (e) {
        error = e;
      }
      expect(error?.message).to.equal('hub down');
      fail = false;
      expect((await cache.get(SVF_PATH)).objectCount).to.be.greaterThan(0);
    });
  });
});

describe('viewer files', () => {
  describe('toViewerFileRelativePath', () => {
    it('strips the hub prefix and decodes', () => {
      expect(toViewerFileRelativePath('/html/viewerForgeFiles/abc/Resource/%7B3D%7D.svf')).to.equal(
        'abc/Resource/{3D}.svf'
      );
      expect(toViewerFileRelativePath('http://hub:7777/html/viewerForgeFiles/abc/x.svf')).to.equal(
        'abc/x.svf'
      );
      expect(toViewerFileRelativePath('abc/Vue 3D Générale.svf')).to.equal('abc/Vue 3D Générale.svf');
    });
  });

  describe('ViewerFileReader', () => {
    const originalFetch = globalThis.fetch;
    let fetched: string[];
    beforeEach(() => {
      fetched = [];
      (globalThis as any).fetch = async (url: string) => {
        fetched.push(url);
        return new Response('from hub', { status: url.includes('missing') ? 404 : 200 });
      };
    });
    afterEach(() => {
      globalThis.fetch = originalFetch;
    });

    it('reads from disk when the file is there', async () => {
      const reader = new ViewerFileReader('http://hub:7777', FIXTURE_DIR);
      const buf = await reader.read(SVF_PATH);
      expect(buf[0]).to.equal(0x50);
      expect(fetched).to.have.length(0);
    });

    it('falls back to the hub, encoding the path', async () => {
      const reader = new ViewerFileReader('http://hub:7777', FIXTURE_DIR);
      const buf = await reader.read('abc/{3D}/Générale.svf');
      expect(buf.toString()).to.equal('from hub');
      expect(fetched).to.deep.equal([
        'http://hub:7777/html/viewerForgeFiles/abc/%7B3D%7D/G%C3%A9n%C3%A9rale.svf',
      ]);
    });

    it('reports a file the hub does not have', async () => {
      const reader = new ViewerFileReader('http://hub:7777', null);
      let error: Error;
      try {
        await reader.read('abc/missing.svf');
      } catch (e) {
        error = e;
      }
      expect(error?.message).to.match(/404/);
    });

    it('refuses a path leaving the viewer files', async () => {
      const reader = new ViewerFileReader('http://hub:7777', FIXTURE_DIR);
      for (const p of ['../secret', 'a/../../secret']) {
        let error: Error;
        try {
          await reader.read(p);
        } catch (e) {
          error = e;
        }
        expect(error?.message, p).to.match(/Invalid viewer file path/);
      }
      expect(fetched).to.have.length(0);
    });
  });
});
