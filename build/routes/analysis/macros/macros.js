"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const requestUtilities_1 = require("../../../utilities/requestUtilities");
const spinal_model_analysis_1 = require("spinal-model-analysis");
const awaitSync_1 = require("../../../utilities/awaitSync");
/**
 * The macros of the BOS (spinal-model-analysis: AnalysisMacroService): workflows defined once and
 * called by MACRO blocks from any analysis, or from another macro. Saving a macro changes what
 * every block that calls it runs, at its next run — the analyses are not saved again.
 *
 * A macro is named in a URL by its server id (or by its name, URL-encoded).
 */
module.exports = function (logger, app, spinalAPIMiddleware) {
    const meta = { analysisModuleVersion: spinal_model_analysis_1.VERSION };
    const handleError = (res, error) => {
        if (error instanceof spinal_model_analysis_1.MacroConfigError || Array.isArray(error?.errors)) {
            return res.status(400).json({ errors: error.errors });
        }
        if (error instanceof spinal_model_analysis_1.MacroInUseError || error?.usage) {
            return res.status(409).json({ message: error.message, usage: error.usage });
        }
        if (error?.code && error?.message)
            return res.status(error.code).send(error.message);
        if (error?.message)
            return res.status(400).send(error.message);
        console.error(error);
        return res.status(400).send(error);
    };
    /** The macro a request names, in the graph of the caller's profile. */
    const findMacro = async (req) => {
        const graph = await spinalAPIMiddleware.getProfileGraph((0, requestUtilities_1.getProfileId)(req));
        const macroNode = await spinal_model_analysis_1.spinalAnalysisMacroService.findMacroNode(graph, req.params.macroId);
        if (!macroNode)
            throw { code: 404, message: `No macro "${req.params.macroId}"` };
        return { graph, macroNode };
    };
    /**
     * @swagger
     * /api/v1/analysis/macros:
     *   get:
     *     security:
     *       - bearerAuth:
     *           - readOnly
     *     summary: The macros of the BOS
     *     description: >
     *       Every macro, as a block to call: its name and description, its inputs ({ name, type, description,
     *       required }) and parameters (as a block's: { name, type, description, required, default, options }), the
     *       type of its output, whether one of its blocks writes ("writes"), the macros it calls ("uses"), its
     *       server id, when it was last saved and how many blocks it holds. A MACRO block calls one by its name
     *       ("macro") and wires its inputs by name ("macroInputs").
     *     tags:
     *       - Analysis
     *     responses:
     *       200:
     *         description: "{ data: [ { id, staticId, name, description, inputs, parameters, outputType, writes, uses, lastUpdate, blockCount } ] }"
     *       400:
     *         description: The graph could not be loaded
     */
    app.get('/api/v1/analysis/macros', async (req, res) => {
        try {
            const graph = await spinalAPIMiddleware.getProfileGraph((0, requestUtilities_1.getProfileId)(req));
            const macros = await spinal_model_analysis_1.spinalAnalysisMacroService.listMacros(graph);
            return res.json({ data: macros, meta });
        }
        catch (error) {
            return handleError(res, error);
        }
    });
    /**
     * @swagger
     * /api/v1/analysis/macros:
     *   post:
     *     security:
     *       - bearerAuth:
     *           - write
     *     summary: Create a macro
     *     description: >
     *       Creates a macro from its config { name, description, outputRef, blocks }. Its inputs are its top-level
     *       MACRO_INPUT blocks and its parameters its MACRO_PARAMETER blocks; "outputRef" names the block whose
     *       output is the macro's (optional when one block only is used by no other). Refused (400, { errors }) when
     *       a save refuses its blocks, when the name is taken, or when it would end up calling itself.
     *     tags:
     *       - Analysis
     *     requestBody:
     *       required: true
     *       content:
     *         application/json:
     *           schema:
     *             type: object
     *             required:
     *               - name
     *               - blocks
     *             properties:
     *               name:
     *                 type: string
     *               description:
     *                 type: string
     *               outputRef:
     *                 type: string
     *               blocks:
     *                 type: array
     *                 items:
     *                   type: object
     *     responses:
     *       200:
     *         description: "{ data: the macro, as GET /analysis/macros lists it }"
     *       400:
     *         description: The macro is refused ({ errors })
     */
    app.post('/api/v1/analysis/macros', async (req, res) => {
        try {
            const graph = await spinalAPIMiddleware.getProfileGraph((0, requestUtilities_1.getProfileId)(req));
            const macroNode = await spinal_model_analysis_1.spinalAnalysisMacroService.createMacro(graph, req.body);
            await (0, awaitSync_1.awaitSync)(macroNode);
            return res.json({ data: await spinal_model_analysis_1.spinalAnalysisMacroService.getMacroInfo(macroNode), meta });
        }
        catch (error) {
            return handleError(res, error);
        }
    });
    /**
     * @swagger
     * /api/v1/analysis/macros/validate:
     *   post:
     *     security:
     *       - bearerAuth:
     *           - readOnly
     *     summary: Check a macro that is not created
     *     description: What POST /analysis/macros would refuse for this config, without creating anything.
     *     tags:
     *       - Analysis
     *     requestBody:
     *       required: true
     *       content:
     *         application/json:
     *           schema:
     *             type: object
     *     responses:
     *       200:
     *         description: "{ data: { errors: [...] } } — an empty list when it would be created"
     */
    app.post('/api/v1/analysis/macros/validate', async (req, res) => {
        try {
            const graph = await spinalAPIMiddleware.getProfileGraph((0, requestUtilities_1.getProfileId)(req));
            const errors = await spinal_model_analysis_1.spinalAnalysisMacroService.validateNewMacro(graph, req.body);
            return res.json({ data: { errors }, meta });
        }
        catch (error) {
            return handleError(res, error);
        }
    });
    /**
     * @swagger
     * /api/v1/analysis/macros/{macroId}:
     *   get:
     *     security:
     *       - bearerAuth:
     *           - readOnly
     *     summary: A macro, with its blocks and who calls it
     *     description: >
     *       The macro as GET /analysis/macros lists it, plus "config" — { name, description, outputRef, blocks }, what
     *       PUT takes — and "usage": the analyses and the macros whose blocks call it.
     *     tags:
     *       - Analysis
     *     parameters:
     *       - in: path
     *         name: macroId
     *         required: true
     *         schema:
     *           type: string
     *           description: server id of the macro, or its name
     *     responses:
     *       200:
     *         description: "{ data: { ...macro, config, usage: { analyses: [...], macros: [...] } } }"
     *       404:
     *         description: No such macro
     */
    app.get('/api/v1/analysis/macros/:macroId', async (req, res) => {
        try {
            const { graph, macroNode } = await findMacro(req);
            const [info, config, usage] = await Promise.all([
                spinal_model_analysis_1.spinalAnalysisMacroService.getMacroInfo(macroNode),
                spinal_model_analysis_1.spinalAnalysisMacroService.getMacroConfig(macroNode),
                spinal_model_analysis_1.spinalAnalysisMacroService.getMacroUsage(graph, macroNode),
            ]);
            return res.json({ data: { ...info, config, usage }, meta });
        }
        catch (error) {
            return handleError(res, error);
        }
    });
    /**
     * @swagger
     * /api/v1/analysis/macros/{macroId}:
     *   put:
     *     security:
     *       - bearerAuth:
     *           - write
     *     summary: Save a macro again
     *     description: >
     *       Replaces the macro's blocks, description and name (the blocks that call it follow a new name). Every
     *       block that calls it runs the new blocks at its next run. Refused (400, { errors }) when a save refuses
     *       the config. The calls the change breaks do not refuse it: POST …/check lists them before.
     *     tags:
     *       - Analysis
     *     parameters:
     *       - in: path
     *         name: macroId
     *         required: true
     *         schema:
     *           type: string
     *           description: server id of the macro, or its name
     *     requestBody:
     *       required: true
     *       content:
     *         application/json:
     *           schema:
     *             type: object
     *     responses:
     *       200:
     *         description: "{ data: the macro, as GET /analysis/macros lists it }"
     *       400:
     *         description: The macro is refused ({ errors })
     *       404:
     *         description: No such macro
     */
    app.put('/api/v1/analysis/macros/:macroId', async (req, res) => {
        try {
            const { graph, macroNode } = await findMacro(req);
            await spinal_model_analysis_1.spinalAnalysisMacroService.updateMacro(graph, macroNode, req.body);
            return res.json({ data: await spinal_model_analysis_1.spinalAnalysisMacroService.getMacroInfo(macroNode), meta });
        }
        catch (error) {
            return handleError(res, error);
        }
    });
    /**
     * @swagger
     * /api/v1/analysis/macros/{macroId}/check:
     *   post:
     *     security:
     *       - bearerAuth:
     *           - readOnly
     *     summary: What saving this config over the macro would do
     *     description: >
     *       Nothing is saved. "errors": what PUT would refuse. "broken": the analyses and macros that call the macro
     *       and that the change would break, each with what a save of it would then refuse (an input the macro now
     *       requires that the call does not wire, a link whose type no longer fits…). "callers": how many call it.
     *     tags:
     *       - Analysis
     *     parameters:
     *       - in: path
     *         name: macroId
     *         required: true
     *         schema:
     *           type: string
     *           description: server id of the macro, or its name
     *     requestBody:
     *       required: true
     *       content:
     *         application/json:
     *           schema:
     *             type: object
     *     responses:
     *       200:
     *         description: "{ data: { errors, signature?, broken: [ { analysisId?, analysisName?, contextName?, macroName?, active?, problems } ], callers } }"
     *       404:
     *         description: No such macro
     */
    app.post('/api/v1/analysis/macros/:macroId/check', async (req, res) => {
        try {
            const { graph, macroNode } = await findMacro(req);
            const check = await spinal_model_analysis_1.spinalAnalysisMacroService.checkMacroChange(graph, macroNode, req.body);
            return res.json({ data: check, meta });
        }
        catch (error) {
            return handleError(res, error);
        }
    });
    /**
     * @swagger
     * /api/v1/analysis/macros/{macroId}:
     *   delete:
     *     security:
     *       - bearerAuth:
     *           - write
     *     summary: Delete a macro
     *     description: >
     *       Refused (409, { message, usage }) while blocks call it, unless "force=true": the blocks that call it then
     *       fail at their next run, saying the macro no longer exists.
     *     tags:
     *       - Analysis
     *     parameters:
     *       - in: path
     *         name: macroId
     *         required: true
     *         schema:
     *           type: string
     *           description: server id of the macro, or its name
     *       - in: query
     *         name: force
     *         required: false
     *         schema:
     *           type: string
     *           description: "true to delete a macro that is still called"
     *     responses:
     *       200:
     *         description: "{ data: { deleted: true } }"
     *       404:
     *         description: No such macro
     *       409:
     *         description: The macro is called ({ message, usage })
     */
    app.delete('/api/v1/analysis/macros/:macroId', async (req, res) => {
        try {
            const { graph, macroNode } = await findMacro(req);
            await spinal_model_analysis_1.spinalAnalysisMacroService.deleteMacro(graph, macroNode, { force: `${req.query.force}` === 'true' });
            return res.json({ data: { deleted: true }, meta });
        }
        catch (error) {
            return handleError(res, error);
        }
    });
};
//# sourceMappingURL=macros.js.map