/**
 * @NApiVersion 2.1
 * @NModuleScope public
 */
// @@NOTE: Radix data migration: 'SRF Workflow' import type, builds the workflow of the Radix migrated SRFs (the SRF import creates none, SPEC Q14)
//         no file: the rows are the migrated SRFs with a status that gets a workflow (modules/oTWC_srfWorkflowRadix.js: ALLOWED_STATUS)
//         SRFs that already have a workflow are skipped (so the run can be repeated, and the rows stay the same on a restart)
//         dry run: the plan of each SRF (stages, in progress stage, SDS to create); import: workflow (+ SDS header) created
//         roll-back: the workflows built by the run (notes = 'Radix migration: {run}') and the SDS headers it created (SDS import run = run name, only when they still have no SDS items)
//         @@NOTE: an SDS set as Current (licence executed) may have superseded another SDS: the roll-back does NOT put that one back to Current
define(['../data/oTWC_srf.js', '../data/oTWC_srfWorkflow.js', '../data/oTWC_srfWorkflowItem.js', '../data/oTWC_sds.js', '../modules/oTWC_srfWorkflowRadix.js', './oTWC_dm_config.js', './oTWC_dm_lookups.js'],
    (twcSrf, twcSrfWorkflow, twcSrfWorkflowItem, twcSds, twcSrfWorkflowRadix, dmConfig, dmLookups) => {

        const Result = dmConfig.Result;
        const WKF = twcSrfWorkflow.Fields;
        const NOTES_LIKE = `${WKF.NOTES} like '${twcSrfWorkflowRadix.NOTES_PREFIX}' || ?`;

        function source(ctx) {
            return dmLookups.runAll(`
                select  id, name, ${twcSrf.Fields.RADIX_ID} as radixid
                from    ${twcSrf.Type}
                where   ${twcSrf.Fields.RADIX_MIGRATED} = 'T'
                and     ${twcSrf.Fields.SRF_STATUS} in (${twcSrfWorkflowRadix.ALLOWED_STATUS.join(', ')})
                order by id
            `);
        }

        function radixId(row) { return row.radixid || row.name; }

        function process(row, ctx) {
            var rid = radixId(row);
            if (ctx.dryRun) {
                var p = twcSrfWorkflowRadix.plan(row.id);
                if (p.exists) { return { result: Result.SKIPPED_DUPLICATE, radixId: rid, nsRecordType: twcSrfWorkflow.Type, nsId: p.exists, message: `SRF ${row.name}: ${twcSrfWorkflowRadix.summary(p)}` }; }
                return { result: Result.VALID, radixId: rid, nsRecordType: twcSrf.Type, nsId: row.id, message: `SRF ${row.name}: ${twcSrfWorkflowRadix.summary(p)}` };
            }

            var check = twcSrfWorkflowRadix.plan(row.id);
            if (check.exists) { return { result: Result.SKIPPED_DUPLICATE, radixId: rid, nsRecordType: twcSrfWorkflow.Type, nsId: check.exists, message: `SRF ${row.name}: ${twcSrfWorkflowRadix.summary(check)}` }; }
            var built = twcSrfWorkflowRadix.build(row.id, { tag: ctx.runName });
            var results = [{ result: Result.CREATED, radixId: rid, nsRecordType: twcSrfWorkflow.Type, nsId: built.wkfId, message: `SRF ${row.name}: ${twcSrfWorkflowRadix.summary(built)}` }];
            if (built.sds?.create) { results.push({ result: Result.CREATED, radixId: rid, nsRecordType: twcSds.Type, nsId: built.sds.id, message: `SRF ${row.name}: SDS header (no items)` }); }
            return results;
        }

        return {
            type: 'SrfWorkflow',
            label: 'SRF Workflow (migrated SRFs)',
            files: [],
            steps: [
                { key: 'workflow', source: source, modes: [dmConfig.Mode.IMPORT, dmConfig.Mode.DRYRUN], radixId: radixId, process: process }
            ],
            // @@NOTE: roll-back order: workflow items, workflows, SDS headers
            cleanup: [
                { recordType: twcSrfWorkflowItem.Type, where: `${twcSrfWorkflowItem.Fields.WORKFLOW} in (select w.id from ${twcSrfWorkflow.Type} w where w.${NOTES_LIKE})` },
                { recordType: twcSrfWorkflow.Type, where: NOTES_LIKE },
                { recordType: twcSds.Type, where: `${twcSds.Fields.RADIX_IMPORT_RUN} = ? and id not in (select x.custrecord_twc_sds_item_parent from customrecord_twc_sds_item x where x.custrecord_twc_sds_item_parent is not null)` }
            ]
        }
    });
