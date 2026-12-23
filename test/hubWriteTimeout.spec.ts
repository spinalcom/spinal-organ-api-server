/*
 * Copyright 2026 SpinalCom - www.spinalcom.com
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

// A request that writes waits for the hub at most HUB_WRITE_TIMEOUT seconds, then 504 (settleGraphChanges).
import { expect } from 'chai';
import express from 'express';
import request from 'supertest';
import {
  createSettleGraphChanges,
  DEFAULT_HUB_WRITE_TIMEOUT,
  hubWriteTimeoutMs,
} from '../src/utilities/graphHub';

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
const never = () => new Promise<never>(() => undefined);

/** the console.warn / console.error lines while fn runs */
async function logged<T>(fn: () => Promise<T>): Promise<{ result: T; warns: string[]; errors: string[] }> {
  const warn = console.warn;
  const error = console.error;
  const warns: string[] = [];
  const errors: string[] = [];
  console.warn = (...args: unknown[]) => { warns.push(args.map(String).join(' ')); };
  console.error = (...args: unknown[]) => { errors.push(args.map(String).join(' ')); };
  try {
    return { result: await fn(), warns, errors };
  } finally {
    console.warn = warn;
    console.error = error;
  }
}

/**
 * An app with the middleware (a fake hub: settle) and a route that answers after routeMs; ends counts the answers
 * that left (res.end), errors the errors of the app after the answer.
 */
function app(options: { settle: () => Promise<any>; timeoutMs: number; routeMs?: number; routeWaits?: () => Promise<any> }) {
  const counts = { ends: 0, settles: 0, errors: [] as unknown[] };
  const a = express();
  a.use((req, res, next) => {
    const end = res.end.bind(res);
    (<any>res).end = (...args: any[]) => {
      counts.ends++;
      return end(...args);
    };
    next();
  });
  a.use(express.json());
  a.use('/api', createSettleGraphChanges({
    settle: () => {
      counts.settles++;
      return options.settle();
    },
    timeoutMs: () => options.timeoutMs,
  }));
  const route = async (req: express.Request, res: express.Response) => {
    if (options.routeWaits) await options.routeWaits();
    if (options.routeMs) await sleep(options.routeMs);
    res.status(req.method === 'GET' ? 200 : 201).json({ ok: true });
  };
  a.post('/api/thing', route);
  a.get('/api/thing', route);
  a.use((error: any, req: express.Request, res: express.Response, next: express.NextFunction) => {
    counts.errors.push(error);
    if (!res.headersSent) return next(error);
  });
  return { app: a, counts };
}

describe('HUB_WRITE_TIMEOUT: a request that writes waits for the hub at most that long', () => {
  it('answered in time: the answer of the route, once the hub confirmed', async () => {
    const { app: a, counts } = app({ settle: async () => { await sleep(30); return []; }, timeoutMs: 300 });
    const { result, warns } = await logged(() => request(a).post('/api/thing').send({}).expect(201));
    expect(result.body).to.deep.equal({ ok: true });
    expect(counts.settles).to.equal(1);
    expect(warns.filter((w) => /504/.test(w))).to.deep.equal([]);
    // (the limit is cleared: nothing comes after)
    await sleep(400);
    expect(counts.ends).to.equal(1);
  });

  it('a refusal of the hub in time is still a 409', async () => {
    const { app: a } = app({ settle: async () => [{ what: 'a child added twice' }], timeoutMs: 1000 });
    const { result } = await logged(() => request(a).post('/api/thing').send({}).expect(409));
    expect(result.body.refused).to.deep.equal(['a child added twice']);
    expect(result.body.result).to.deep.equal({ ok: true });
  });

  it('hub silent: 504 after the limit, with a message saying the change may still be applied, logged', async () => {
    const { app: a, counts } = app({ settle: never, timeoutMs: 100 });
    const started = Date.now();
    const { result, warns } = await logged(() => request(a).post('/api/thing?x=1').send({}).expect(504));
    expect(Date.now() - started).to.be.at.least(95).and.below(1500);
    expect(result.headers['content-type']).to.match(/json/);
    expect(result.body.message).to.match(/did not confirm the change within 0\.1 s/);
    expect(result.body.message).to.match(/was sent and may still be applied/);
    expect(result.body.timeout).to.equal(0.1);
    expect(warns.some((w) => w.includes('POST /api/thing:') && w.includes('answered 504'))).to.equal(true);
    expect(counts.ends).to.equal(1);
  });

  it('hub answering after the limit: no crash, no second answer, the late answer logged', async () => {
    const { app: a, counts } = app({
      settle: async () => { await sleep(250); return [{ what: 'a change refused late' }]; },
      timeoutMs: 100,
    });
    const { result, warns, errors } = await logged(async () => {
      const r = await request(a).post('/api/thing').send({}).expect(504);
      await sleep(400);
      return r;
    });
    expect(result.body.message).to.match(/may still be applied/);
    expect(counts.ends).to.equal(1);
    expect(counts.errors).to.deep.equal([]);
    expect(errors).to.deep.equal([]);
    expect(warns.some((w) => /refused 1 change\(s\) of links \d+ ms after the start \(answered 504\): a change refused late/.test(w))).to.equal(true);
  });

  it('a route that waits for the hub itself (before it answers) gets the 504 too; its late answer is dropped', async () => {
    let release: () => void = () => undefined;
    const { app: a, counts } = app({
      settle: async () => [],
      timeoutMs: 100,
      routeWaits: () => new Promise<void>((resolve) => { release = resolve; }),
    });
    const { warns, errors } = await logged(async () => {
      await request(a).post('/api/thing').send({}).expect(504);
      release();
      await sleep(100);
    });
    expect(counts.ends).to.equal(1);
    // (the dropped answer does not wait for the hub)
    expect(counts.settles).to.equal(0);
    expect(counts.errors).to.deep.equal([]);
    expect(errors).to.deep.equal([]);
    expect(warns.some((w) => /the answer of the route \d+ ms after the start was dropped/.test(w))).to.equal(true);
  });

  it('reads are not limited and do not wait for the hub', async () => {
    const { app: a, counts } = app({ settle: never, timeoutMs: 50, routeMs: 200 });
    const { result } = await logged(() => request(a).get('/api/thing').expect(200));
    expect(result.body).to.deep.equal({ ok: true });
    expect(counts.settles).to.equal(0);
  });

  it('0 = no limit: waits for the hub as before', async () => {
    const { app: a } = app({ settle: async () => { await sleep(200); return []; }, timeoutMs: 0 });
    await request(a).post('/api/thing').send({}).expect(201);
  });

  it('HUB_WRITE_TIMEOUT is in seconds; not set or wrong: the default', async () => {
    expect(DEFAULT_HUB_WRITE_TIMEOUT).to.equal(30);
    expect(hubWriteTimeoutMs('2')).to.equal(2000);
    expect(hubWriteTimeoutMs(' 0.25 ')).to.equal(250);
    expect(hubWriteTimeoutMs('0')).to.equal(0);
    expect(hubWriteTimeoutMs(undefined)).to.equal(30000);
    expect(hubWriteTimeoutMs('')).to.equal(30000);
    const { result, warns } = await logged(async () => [hubWriteTimeoutMs('ten'), hubWriteTimeoutMs('-1')]);
    expect(result).to.deep.equal([30000, 30000]);
    expect(warns.length).to.equal(2);
    expect(hubWriteTimeoutMs('1e9')).to.equal(2147483647);
  });
});
