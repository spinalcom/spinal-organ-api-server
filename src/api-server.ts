/*
 * Copyright 2020 SpinalCom - www.spinalcom.com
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

import { settleGraphChanges } from './utilities/graphHub';
import express from 'express';
import fileUpload from 'express-fileupload';
import cors from 'cors';
import bodyParser from 'body-parser';
import type SpinalAPIMiddleware from './spinalAPIMiddleware';
import routes from './routes/routes';
import { requestActivity } from './preloadingScript/requestActivity';
import morgan = require('morgan');
import chalk from 'chalk';
import { nanoid } from 'nanoid/non-secure';

function pad(str: string, length: number) {
  return str.padEnd(length);
}
export function createLogRequestLifecycle(log_body: boolean) {
  return function logRequestLifecycle(
    req: express.Request,
    res: express.Response,
    next: express.NextFunction
  ) {
    const id = nanoid(6);
    (req as any).id = id;

    const startTime = Date.now();

    console.log(
      `[ Pending ] [ ${pad(id, 6)} ] ${pad(req.method, 7)} ${pad(
        req.originalUrl,
        40
      )} from ${req.ip}`
    );

    if (log_body && req.body && Object.keys(req.body).length > 0) {
      try {
        const bodyStr = JSON.stringify(req.body, null, 2);
        console.log(`[Body][${id}] ${bodyStr}`);
      } catch (err) {
        console.log(`[Body][${id}] [Unable to stringify body]`);
      }
    }

    res.on('finish', () => {
      const duration = Date.now() - startTime;
      console.log(
        `[Completed] [ ${pad(id, 6)} ] ${pad(req.method, 7)} ${pad(
          req.originalUrl,
          40
        )} -> ${res.statusCode} (${duration}ms)`
      );
    });

    next();
  };
}
// export function logRequestLifecycle(req: express.Request, res: express.Response, next: express.NextFunction) {
//   const id = nanoid(6);
//   (req as any).id = id;

//   const startTime = Date.now();

//   console.log(
//     `[ Pending ] [ ${pad(id, 6)} ] ${pad(req.method, 7)} ${pad(req.originalUrl, 40)} from ${req.ip}`
//   );

//   if (
//     process.env.LOG_BODY === '1' &&
//     req.body &&
//     Object.keys(req.body).length > 0
//   ) {
//     try {
//       const bodyStr = JSON.stringify(req.body, null, 2);
//       console.log(`[Body][${id}] ${bodyStr}`);
//     } catch (err) {
//       console.log(`[Body][${id}] [Unable to stringify body]`);
//     }
//   }

//   res.on('finish', () => {
//     const duration = Date.now() - startTime;
//     console.log(
//       `[Completed] [ ${pad(id, 6)} ] ${pad(req.method, 7)} ${pad(req.originalUrl, 40)} -> ${res.statusCode} (${duration}ms)`
//     );
//   });

//   next();
// }

export const morganMiddleware = morgan(function (tokens, req, res) {
  const method = chalk.hex('#34ace0').bold(tokens.method(req, res));
  const url = chalk.hex('#ff5252').bold(tokens.url(req, res));
  const status = tokens.status(req, res);
  const responseTime = chalk
    .hex('#2ed573')
    .bold(tokens['response-time'](req, res) + ' ms');
  const date = chalk.hex('#f78fb3').bold('@ ' + tokens.date(req, res));
  const remoteAddr = chalk.yellow(tokens['remote-addr'](req, res));
  const referrer = chalk
    .hex('#fffa65')
    .bold('from ' + tokens.referrer(req, res));
  let statusColor = chalk.hex('#ffb142'); // Default color
  if (status) {
    const statusCode = parseInt(status, 10);
    if (statusCode >= 500) {
      statusColor = chalk.hex('#ff4757'); // Red for server errors
    } else if (statusCode >= 400) {
      statusColor = chalk.hex('#ffa502'); // Orange for client errors
    } else if (statusCode >= 300) {
      statusColor = chalk.hex('#7bed9f'); // Light green for redirects
    } else if (statusCode >= 200) {
      statusColor = chalk.hex('#2ed573'); // Green for successful responses
    }
  }
  return [
    method,
    url,
    statusColor.bold(status),
    responseTime,
    date,
    remoteAddr,
    referrer,
  ].join(' ');
});

export function useLogger(
  app: express.Application,
  log_body: boolean | string
) {
  if (log_body) {
    morgan.token('body-req', (req) => {
      return req.method === 'POST' || req.method === 'PUT'
        ? // @ts-ignore
        JSON.stringify(req.body, null, 2)
        : '';
    });
    // '/api' and not '/api/*' : a bare '*' is refused by the Express 5 router
    app.use(
      '/api',
      morgan(
        ':method :url :status :response-time ms - :res[content-length] :body-req'
      )
    );
  } else {
    app.use('/api', morganMiddleware);
  }
}

function APIServer(
  logger,
  spinalAPIMiddleware: SpinalAPIMiddleware
): express.Express {
  const app = express();
  // Express 5 parses the query string with the "simple" parser by default; keep
  // the Express 4 one so ?a[b]=1 and ?a[]=1 reach the routes as they used to
  app.set('query parser', 'extended');
  // first in the chain : it measures the whole lifecycle of every request, and
  // the snapshot preloader uses it to only work while the organ is idle
  app.use(requestActivity.middleware);
  app.use((req, res, next) => {
    res.setHeader('X-API-Version', process.env.API_SERVER_VERSION);
    next();
  });
  // enable files upload
  app.use(fileUpload({ createParentPath: true }));
  app.use(cors());
  app.disable('x-powered-by');
  app.use(bodyParser.urlencoded({ extended: true }));
  const bodyParserDefault = bodyParser.json();
  const bodyParserTicket = bodyParser.json({ limit: '500mb' });

  const largeBodyRoutes = [
    '/api/v1/node/convert_base_64',
    '/api/v1/ticket/create_ticket',
  ];

  app.use((req, res, next) => {
    // originalUrl carries the query string, compare on the pathname only
    const pathname = req.originalUrl.split('?')[0];
    if (largeBodyRoutes.includes(pathname))
      return bodyParserTicket(req, res, next);
    return bodyParserDefault(req, res, next);
  });
  // body-parser 2 leaves req.body undefined when nothing was parsed (no body,
  // another content type); routes were written for the {} of body-parser 1
  app.use((req, res, next) => {
    if (req.body === undefined) req.body = {};
    next();
  });
  app.use((error, req, res, next) => {
    if (error?.type === 'entity.parse.failed') {
      return res
        .status(400)
        .send('Invalid JSON in request body : ' + error.message);
    } else if (error?.type === 'entity.too.large') {
      return res
        .status(413)
        .send('Request body too large : ' + error.message);
    } else {
      next(error);
    }
  });

  // app.use(logRequestStart);
  // app.use(logRequestLifecycle);
  app.use(
    createLogRequestLifecycle(
      ['1', 'true', 'yes'].includes((process.env.LOG_BODY || '').toLowerCase())
    )
  );
  // useLogger(app, ["1", "true", "yes"].includes((process.env.LOG_BODY || "").toLowerCase()));

  // changes of links confirmed by the hub before the answer of a request that writes (graphSettled); such a request
  // waits for the hub at most HUB_WRITE_TIMEOUT seconds, then 504 (reads are not limited)
  app.use('/api', settleGraphChanges);
  routes(logger, app, spinalAPIMiddleware);

  // Express 5 hands the rejections of async routes to the error handlers. One
  // that comes after the route already answered (a route answering twice) would
  // make the default handler destroy the socket, possibly cutting the answer
  // still being sent: log it instead, as the unhandledRejection handler did.
  app.use((error, req, res, next) => {
    if (!res.headersSent) return next(error);
    console.error(`[api-server] error after the answer to ${req.method} ${req.originalUrl}:`, error?.message ?? error);
  });

  return app;
}

export default APIServer;
