import { handleFiles } from '../file_routes.js';
import { handleFactAudit } from '../fact_audit_routes.js';
import { handleControlRead } from '../control_read_routes.js';
import { openLocalPath } from '../open_browser.js';
import { API_PREFIX } from '../http.js';
export function createEarlyRoutes(deps) {
    const routes = [];
    const add = (id, owner, method, path, handler, prefix = false) => {
        routes.push({ id, owner, method, path, ...(prefix ? { prefix: true } : {}), handler });
    };
    const files = async (req, res) => {
        return handleFiles(req, res, { files: deps.files, hostAdmit: deps.hostAdmit, openPath: openLocalPath, describe: deps.describeImage });
    };
    const audit = async (req, res, ctx) => {
        await handleFactAudit(req, res, ctx.url, ctx.path, ctx.method, {
            ...(deps.factGuard === undefined ? {} : { factGuard: deps.factGuard }),
            ...(deps.factLabels === undefined ? {} : { factLabels: deps.factLabels }),
            ...(deps.calibration === undefined ? {} : { calibration: deps.calibration }),
            ...(deps.cardAudit === undefined ? {} : { cardAudit: deps.cardAudit }),
        });
        return true;
    };
    add('kernel.control.read', 'kernel', 'GET', `${API_PREFIX}/control/manifest`, (_req, res, ctx) => handleControlRead(ctx.path, res, deps));
    add('tools.files.list', 'tools', 'GET', `${API_PREFIX}/files/list`, files);
    add('tools.files.upload', 'tools', 'POST', `${API_PREFIX}/files/upload`, files);
    add('tools.files.open', 'tools', 'POST', `${API_PREFIX}/files/open`, files);
    add('tools.files.bytes', 'tools', '*', `${API_PREFIX}/files/`, files, true);
    add('audit.list', 'audit', 'GET', `${API_PREFIX}/fact-audit`, audit);
    add('audit.calibration', 'audit', 'GET', `${API_PREFIX}/fact-audit/calibration`, audit);
    add('audit.run', 'audit', 'POST', `${API_PREFIX}/fact-audit/run`, audit);
    add('audit.labels', 'audit', 'GET', `${API_PREFIX}/fact-audit/labels`, audit);
    add('audit.labels.write', 'audit', 'POST', `${API_PREFIX}/fact-audit/labels`, audit);
    add('audit.calibration.answer', 'audit', 'POST', `${API_PREFIX}/fact-audit/calibration/answer`, audit);
    add('audit.calibration.skip', 'audit', 'POST', `${API_PREFIX}/fact-audit/calibration/skip`, audit);
    add('audit.calibration.config', 'audit', 'POST', `${API_PREFIX}/fact-audit/calibration/config`, audit);
    add('audit.cards', 'audit', 'GET', `${API_PREFIX}/fact-audit/cards`, audit);
    add('audit.cards.repair', 'audit', 'POST', `${API_PREFIX}/fact-audit/cards/repair`, audit);
    add('audit.cards.backfill', 'audit', 'POST', `${API_PREFIX}/fact-audit/cards/backfill`, audit);
    add('audit.calibration.backfill', 'audit', 'POST', `${API_PREFIX}/fact-audit/calibration/backfill`, audit);
    add('audit.detail', 'audit', '*', `${API_PREFIX}/fact-audit/`, audit, true);
    return routes;
}
