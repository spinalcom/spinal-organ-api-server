import * as express from 'express';
import { getProfileId } from '../../../utilities/requestUtilities';
import { ISpinalAPIMiddleware } from '../../../interfaces';
import { listOrganStatuses, VERSION } from 'spinal-model-analysis';

/**
 * The secrets the analysis organs hold (spinal-model-analysis 3.17.0), as their heartbeats list
 * them: names, uses, origins and a JWT's expiry — never a value. The api-server holds no secret
 * itself: this is what the builder shows next to a {{secret:NAME}}, and lists to pick one from.
 */
module.exports = function (logger: any, app: express.Express, spinalAPIMiddleware: ISpinalAPIMiddleware) {
  /**
   * @swagger
   * /api/v1/analysis/secrets:
   *   get:
   *     security:
   *       - bearerAuth: [read]
   *     summary: The secrets the analysis organs hold (never their values)
   *     description: >
   *       Read from each organ's heartbeat (ANALYSIS_SECRETS_FILE of that organ). `secrets` gives each
   *       name once with the organs that hold it; `organs` each organ with its list (absent: an organ
   *       before spinal-model-analysis 3.17.0, or without a secrets file).
   *     tags: [Analysis]
   *     responses:
   *       200:
   *         description: The secrets, by name and by organ
   *       400:
   *         description: The organs' records could not be read
   */
  app.get('/api/v1/analysis/secrets', async (req, res) => {
    try {
      getProfileId(req);
      const organs = await listOrganStatuses((spinalAPIMiddleware as any).conn);
      type SecretEntry = { name: string; use?: string; origins?: string[]; auth?: string[]; jwtExp?: number; organs: string[] };
      const byName = new Map<string, SecretEntry>();
      const perOrgan = organs.map((organ: any) => {
        const secrets = Array.isArray(organ.heartbeat?.secrets) ? organ.heartbeat.secrets : undefined;
        for (const secret of secrets ?? []) {
          if (!secret || typeof secret.name !== 'string') continue;
          const known: SecretEntry = byName.get(secret.name) ?? { name: secret.name, use: secret.use, origins: secret.origins, auth: secret.auth, organs: [] };
          if (secret.jwtExp !== undefined) known.jwtExp = secret.jwtExp;
          known.organs.push(organ.name);
          byName.set(secret.name, known);
        }
        return { name: organ.name, alive: organ.alive, enabled: organ.enabled, ...(secrets ? { secrets } : {}) };
      });
      return res.json({
        data: { secrets: [...byName.values()].sort((a, b) => a.name.localeCompare(b.name)), organs: perOrgan },
        meta: { analysisModuleVersion: VERSION },
      });
    } catch (error: any) {
      if (error?.message) return res.status(400).send(error.message);
      return res.status(400).send(error);
    }
  });
};
