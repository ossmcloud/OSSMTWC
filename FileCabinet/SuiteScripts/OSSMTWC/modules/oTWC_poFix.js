/**
 * @NApiVersion 2.1
 * @NModuleScope public
 */
// @@NOTE: ONE-OFF FIX - purchase order item lines with a project (custcol_ossm_twcm_project) but no line customer
//         sets the line customer = project and the project / site related line fields:
//              - customer                                  = project
//              - custcol_ossm_twcm_proj_cat                = project custentity_ossm_twcm_proj_cat
//              - custcol_ossm_twcm_tran_proj_rep_area      = project custentity_ossm_twcm_proj_rep_area
//              - custcol_twc_tr_ln_site                    = project custentity_twc_project_site
//              - custcol_ossm_twcm_pur_site_fin_status     = site custrecord_ossm_twcm_site_fin_status
//              - custcol_ossm_twcm_pur_site_port           = site custrecord_twc_site_portfolio
//              - custcol_twcm_pur_infrastructure           = the site infrastructure (only if the site has exactly one)
//         site fields (site, fin status, portfolio, infra) are skipped when:
//              - the project has no site
//              - the line already has a site different from the project site
//         item sublist only; only lines with a project and no customer are touched
//         used by: svc/oTWC_poFix_svc.js (batch) and oTWC_controls_cs.js (single PO test)
//         no N/file here: the module must load in the browser too (log is a callback)
define(['N/record', 'SuiteBundles/Bundle 548734/O/core.js', 'SuiteBundles/Bundle 548734/O/core.sql.js'],
    (record, core, coreSQL) => {

        const SUBLIST = 'item';

        const LineFields = {
            PROJECT: 'custcol_ossm_twcm_project',
            CUSTOMER: 'customer',
            PROJECT_CAT: 'custcol_ossm_twcm_proj_cat',
            REP_AREA: 'custcol_ossm_twcm_tran_proj_rep_area',
            SITE: 'custcol_twc_tr_ln_site',
            SITE_FIN_STATUS: 'custcol_ossm_twcm_pur_site_fin_status',
            SITE_PORTFOLIO: 'custcol_ossm_twcm_pur_site_port',
            INFRASTRUCTURE: 'custcol_twcm_pur_infrastructure',
        };

        function defaultLog(level, message) {
            if (typeof window !== 'undefined') {
                console.log(`[${level}] ${message}`);
            } else if (level == 'ERROR') {
                core.logError('PO FIX', message);
            } else {
                core.logDebug('PO FIX', message);
            }
        }

        function isEmpty(v) { return v === null || v === undefined || v === ''; }
        function str(v) { return isEmpty(v) ? '' : String(v); }

        // @@NOTE: on PO item lines transactionline.entity is the line 'Customer' column
        function getPoIds(options) {
            return coreSQL.run({
                query: `
                    select  distinct t.id
                    from    transaction t
                    join    transactionline tl on tl.transaction = t.id
                    where   t.type = 'PurchOrd'
                    and     tl.mainline = 'F'
                    and     NVL(tl.taxline, 'F') = 'F'
                    and     tl.custcol_ossm_twcm_project is not null
                    and     tl.entity is null
                    and     t.id > ?
                    order by t.id
                `,
                params: [options?.fromId || 0]
            }).map(r => { return r.id; });
        }

        function getProject(projectId, cache) {
            if (cache.projects[projectId] === undefined) {
                cache.projects[projectId] = coreSQL.first({
                    query: `
                        select  id, entityid, custentity_twc_project_site as site, custentity_ossm_twcm_proj_cat as cat, custentity_ossm_twcm_proj_rep_area as rep_area
                        from    job
                        where   id = ?
                    `,
                    params: [projectId]
                }) || null;
            }
            return cache.projects[projectId];
        }

        function getSite(siteId, cache) {
            if (cache.sites[siteId] === undefined) {
                var site = coreSQL.first({
                    query: `
                        select  id, name, custrecord_ossm_twcm_site_fin_status as fin_status, custrecord_twc_site_portfolio as portfolio
                        from    customrecord_twc_site
                        where   id = ?
                    `,
                    params: [siteId]
                }) || null;
                if (site) {
                    var infras = coreSQL.run({
                        query: `select id from customrecord_twc_infra where custrecord_twc_infra_site = ? and isinactive = 'F' order by id`,
                        params: [siteId]
                    });
                    site.infraCount = infras.length;
                    site.infra = infras.length == 1 ? infras[0].id : null;
                }
                cache.sites[siteId] = site;
            }
            return cache.sites[siteId];
        }

        // @@NOTE: fixes a single purchase order; never throws (errors are logged and returned)
        //         options: { dryRun: true|false, log: (level, message) => {}, cache: { projects: {}, sites: {} } }
        function fix(poId, options) {
            options = options || {};
            var log = options.log || defaultLog;
            var cache = options.cache || { projects: {}, sites: {} };
            if (!cache.projects) { cache.projects = {}; }
            if (!cache.sites) { cache.sites = {}; }
            var dryRun = options.dryRun !== false;
            var res = { id: poId, tranId: null, lines: 0, linesFixed: 0, linesSkipped: 0, saved: false, error: null };
            var prefix = `PO ${poId}`;

            try {
                var rec = record.load({ type: record.Type.PURCHASE_ORDER, id: poId });
                res.tranId = rec.getValue({ fieldId: 'tranid' });
                prefix = `PO ${poId} (${res.tranId})`;
                res.lines = rec.getLineCount({ sublistId: SUBLIST });
                log('INFO', `${prefix}: loaded, ${res.lines} item line(s)${dryRun ? ' [DRY RUN]' : ''}`);

                for (var i = 0; i < res.lines; i++) {
                    var ln = `${prefix} - line ${i + 1}`;
                    var get = fieldId => { return rec.getSublistValue({ sublistId: SUBLIST, fieldId: fieldId, line: i }); };

                    var projectId = get(LineFields.PROJECT);
                    var customer = get(LineFields.CUSTOMER);
                    if (isEmpty(projectId)) { log('DEBUG', `${ln}: skipped, no project`); continue; }
                    if (!isEmpty(customer)) { log('DEBUG', `${ln}: skipped, customer already set (${customer}), project ${projectId}`); continue; }

                    var project = getProject(projectId, cache);
                    if (!project) {
                        res.linesSkipped++;
                        log('WARN', `${ln}: skipped, project ${projectId} not found`);
                        continue;
                    }

                    var changes = [];
                    var set = (fieldId, value) => {
                        var oldValue = get(fieldId);
                        changes.push(`${fieldId}: '${str(oldValue)}' -> '${str(value)}'`);
                        rec.setSublistValue({ sublistId: SUBLIST, fieldId: fieldId, line: i, value: isEmpty(value) ? '' : value });
                    };

                    set(LineFields.CUSTOMER, projectId);
                    set(LineFields.PROJECT_CAT, project.cat);
                    set(LineFields.REP_AREA, project.rep_area);

                    var lineSite = get(LineFields.SITE);
                    if (isEmpty(project.site)) {
                        log('WARN', `${ln}: project ${projectId} (${project.entityid}) has no site, site fields skipped`);
                    } else if (!isEmpty(lineSite) && str(lineSite) != str(project.site)) {
                        log('WARN', `${ln}: line site ${lineSite} <> project ${projectId} (${project.entityid}) site ${project.site}, site fields skipped`);
                    } else {
                        var site = getSite(project.site, cache);
                        if (!site) {
                            log('WARN', `${ln}: project site ${project.site} not found, site fields skipped`);
                        } else {
                            set(LineFields.SITE, project.site);
                            set(LineFields.SITE_FIN_STATUS, site.fin_status);
                            set(LineFields.SITE_PORTFOLIO, site.portfolio);
                            if (site.infra) {
                                set(LineFields.INFRASTRUCTURE, site.infra);
                            } else {
                                log('WARN', `${ln}: site ${site.id} (${site.name}) has ${site.infraCount} infrastructure record(s), infrastructure not set`);
                            }
                        }
                    }

                    res.linesFixed++;
                    log('INFO', `${ln}: project ${projectId} (${project.entityid}) => ${changes.join(' | ')}`);
                }

                if (res.linesFixed == 0) {
                    log('INFO', `${prefix}: nothing to fix (skipped lines: ${res.linesSkipped})`);
                } else if (dryRun) {
                    log('INFO', `${prefix}: DRY RUN, not saved (lines to fix: ${res.linesFixed}, skipped: ${res.linesSkipped})`);
                } else {
                    rec.save({ ignoreMandatoryFields: true });
                    res.saved = true;
                    log('INFO', `${prefix}: SAVED (lines fixed: ${res.linesFixed}, skipped: ${res.linesSkipped})`);
                }

            } catch (error) {
                res.error = error.message || String(error);
                log('ERROR', `${prefix}: ${res.error}`);
            }

            return res;
        }

        // @@NOTE: batch loop with governance check; returns { restart: { lastId } | null, totals }
        //         options: { fromId, dryRun, log, minUnits, totals (carried over from previous runs) }
        function run(options) {
            options = options || {};
            var log = options.log || defaultLog;
            var minUnits = options.minUnits || 100;
            var totals = options.totals || { processed: 0, saved: 0, linesFixed: 0, linesSkipped: 0, failed: 0 };
            var cache = { projects: {}, sites: {} };
            var fromId = options.fromId || 0;
            var restart = null;

            // @@NOTE: re-query until nothing left (in case the query result is capped); on a real run fixed POs drop out of the list,
            //         on a dry run fromId moves forward so the loop always ends
            while (!restart) {
                var ids = getPoIds({ fromId: fromId });
                log('INFO', `Purchase orders to check from id > ${fromId}: ${ids.length}`);
                if (ids.length == 0) { break; }

                for (var k = 0; k < ids.length; k++) {
                    var res = fix(ids[k], { dryRun: options.dryRun, log: log, cache: cache });
                    totals.processed++;
                    totals.linesFixed += res.linesFixed;
                    totals.linesSkipped += res.linesSkipped;
                    if (res.saved) { totals.saved++; }
                    if (res.error) { totals.failed++; }
                    fromId = ids[k];

                    if (options.onProgress) { options.onProgress(res, totals); }

                    if (core.env.units() < minUnits) {
                        restart = { lastId: ids[k] };
                        log('INFO', `Low governance (${core.env.units()} units left), restart after PO ${ids[k]}`);
                        break;
                    }
                }
            }

            return { restart: restart, totals: totals };
        }

        return {
            LineFields: LineFields,
            getPoIds: getPoIds,
            fix: fix,
            run: run
        }
    });
