/**
 * @NApiVersion 2.1
 * @NScriptType ScheduledScript
 */
define(['N/runtime', 'N/task', '/.bundle/548734/O/core.js', '/.bundle/548734/O/core.sql.js', 'SuiteBundles/Bundle 548734/O/data/rec.utils.js', 'N/email', '../data/oTWC_config.js', '../data/oTWC_saf.js', '../data/oTWC_safTimeBlock.js', 'N/render', 'N/format', 'N/config', '../data/oTWC_safLog.js'],
    (runtime, task, core, coreSQL, recu, email, twcConfig, twcSaf, twcTB, render, format, config, twcSafLog) => {
        
        function execute(context) {
            try {
                core.logDebug('START', 'Starting')
                log.debug('date time',format.format({ value: new Date(), type: format.Type.DATETIME, timezone: config.load({ type: config.Type.COMPANY_INFORMATION }).getValue({ fieldId: 'timezone' }) }))
                log.debug('date only',format.format({ value: new Date(), type: format.Type.DATE, timezone: config.load({ type: config.Type.COMPANY_INFORMATION }).getValue({ fieldId: 'timezone' }) }))

                if (updateSAFstatus() == 'RESTART') {
                    core.logDebug('RESTART', 'Restart....')
                    task.create({
                        taskType: task.TaskType.SCHEDULED_SCRIPT,
                        scriptId: 'customscript_otwc_saf_status_svc',
                        deploymentId: 'customdeploy_otwc_saf_status_svc',
                    }).submit();
                } else {
                    core.logDebug('END.....', 'Done')
                }
            } catch (error) {
                core.logError('EXECUTE', error.message);
            }
        }

        function updateSAFstatus() {
            var currDate = format.format({ value: new Date(), type: format.Type.DATE, timezone: config.load({ type: config.Type.COMPANY_INFORMATION }).getValue({ fieldId: 'timezone' }) })
            // @@TODO: currently we email the primary contractor, is this ok?
            // @@NOTE: no delay on the SAF => default delay (twcConfig.SAF_PHOTO_REQ_DELAY_DEFAULT, was 0 = the day after the last time block), an explicit 0 is kept
            var defaultDelay = parseInt(twcConfig.SAF_PHOTO_REQ_DELAY_DEFAULT) || 0;
            // @@NOTE: Radix migrated SAFs are never moved / emailed (data migration SPEC Q15); the clause is only added once the Radix field exists (persistent object regenerated)
            var skipMigrated = twcSaf.Fields.RADIX_MIGRATED ? `AND NVL(saf.${twcSaf.Fields.RADIX_MIGRATED}, 'F') = 'F'` : '';
            var sql = `
                SELECT saf.id AS saf_id,
                saf.${twcSaf.Fields.PRIMARY_CONTRACTOR} AS contractor_id,
                company.custrecordtwc_entity AS vendor_id,
                NVL(saf.${twcSaf.Fields.WORKS_PHOTOS_REQ_DELAY}, ${defaultDelay}) AS delay_days
                FROM ${twcSaf.Type} saf
                JOIN
                customrecord_twc_company company
                ON company.id = saf.${twcSaf.Fields.PRIMARY_CONTRACTOR}
                WHERE saf.${twcSaf.Fields.STATUS} = ${twcSaf.Status.Approved}
                AND saf.${twcSaf.Fields.R_TYPE} = 4
                ${skipMigrated}
                AND (
                    SELECT MAX(tb.${twcTB.Fields.BLOCK_DATE})
                    FROM ${twcTB.Type} tb
                    WHERE tb.${twcTB.Fields.SAF} = saf.id
                ) + NVL(saf.${twcSaf.Fields.WORKS_PHOTOS_REQ_DELAY}, ${defaultDelay}) < '${currDate}'

            `;

            // @@NOTE: only APPROVED SAFs are moved to Awaiting Photos (it used to pick any status but Awaiting Photos, so it re-opened Photos Received / Complete / Cancelled SAFs and re-sent the email on every run)
            // @@HARDCODED @@GO-LIVE :: SAF type 4 (the only SAF type requesting completion photos) - should use the SAF type 'requires srf' flag
            var restart = '';
            core.logDebug('SQL', sql);

            coreSQL.each(sql, (saf, idx) => {
                try {
                    core.logDebug('SAF-' + idx, `SAF: ${saf.saf_id} :: Customer: ${saf.contractor_id} :: Delay: ${saf.delay_days}`);

                    recu.submit(twcSaf.Type, saf.saf_id, twcSaf.Fields.STATUS, twcSaf.Status.AwaitingPhotos);
                    // @@NOTE: Completion Photos Log (PHOTOS category), visible to the SAF submitter
                    twcSafLog.logInfo(saf.saf_id, twcSafLog.LogMessage.StatusChanged, `status changed to: ${twcSaf.getSafStatusName(twcSaf.Status.AwaitingPhotos)} - old status: ${twcSaf.getSafStatusName(twcSaf.Status.Approved)}`, null, twcSafLog.LogCategory.Photos);

                    // @@GO-LIVE :: email sent only in the sandbox (twcConfig.SB), so no emails go to customers / contractors on LIVE before go-live - remove the SB check at go-live
                    //              (the SAF status is still moved to Awaiting Photos on LIVE)
                    if (saf.vendor_id && twcConfig.SB) {
                        var mergeResult = render.mergeEmail({
                            templateId: twcConfig.SAF_AWAIT_PHOTOS_MAIL_TEMPLATE,
                            customRecord: { type: twcSaf.Type, id: saf.saf_id },
                            entity: { type: 'vendor', id: saf.vendor_id },

                        });

                        var body = mergeResult.body.replace('{{SAF_PHOTO_REQUEST}}', 'You are requested to submit photos for this SAF so that we can proceed with the next stage of processing.');

                        email.send({
                            author: twcConfig.NO_REPLY,
                            recipients: saf.vendor_id,
                            subject: mergeResult.subject,
                            body: body,
                            relatedRecords: {
                                customRecord: {
                                    id: saf.saf_id,
                                    recordType: twcSaf.Type
                                }
                            }
                        });
                    }

                    if (runtime.getCurrentScript().getRemainingUsage() < 500) {
                        restart = 'RESTART';
                        return false;
                    }
                } catch (error) {
                    if (error.message == 'Script Execution Usage Limit Exceeded') { throw error; }
                    core.logError('SAF-' + saf.saf_id, error.message);
                }
            });

            return restart;
        }

        return {
            execute: execute
        }
    });