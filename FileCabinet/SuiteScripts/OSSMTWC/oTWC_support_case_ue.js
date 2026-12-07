/**
 * @NApiVersion 2.1
 * @NScriptType UserEventScript
 * @NModuleScope public
 * @NAmdConfig  /SuiteBundles/Bundle 548734/O/config.json
 */
define(['N/runtime', 'SuiteBundles/Bundle 548734/O/core.js', 'O/form', 'SuiteBundles/Bundle 548734/O/data/rec.utils.js', 'N/format', './data/oTWC_config.js', './data/oTWC_troubleTickets.js', './data/oTWC_site.js', 'SuiteBundles/Bundle 548734/O/core.sql.js'],
    (runtime, core, oui, recu, format, twcConfig, twcTroubleTicket, twcSite, coreSql) => {

        function beforeLoad(context) {
        }

        function afterSubmit(context) {
            try {
                var newRec = context.newRecord
                var oldRec = context.oldRecord

                if (context.type == context.UserEventType.EDIT) {
                    updateTroubleTicket(oldRec, newRec)
                }
            }
            catch (error) {
                core.logDebug('AFTER-SUBMIT', `${context.newRecord.id}: ${error.message})`);
                core.logDebug('AFTER-SUBMIT-STACK', `${context.newRecord.id}: ${error.stack || 'NO STACK'})`);
            }
        }

        function updateTroubleTicket(oldRec, newRec) {

            var tktId = newRec.getValue('custevent_twc_trbl_tkt')
            if (!tktId) return

            var values = {}

            updateStatus(values, oldRec, newRec)
            updateIssue(values, oldRec, newRec)
            updateTktFields(values, oldRec, newRec)
            updateAssessment(values, oldRec, newRec, tktId)

            if (!Object.keys(values).length) return
            recu.submit(twcTroubleTicket.Type, tktId, values)
        }

        // @@NOTE: Issue 209: the ticket assessment is managed on the case (the portal Assessment panel is read only, TL only: data/oTWC_troubleTicketsUI.js)
        //         priority (native case priority, mapped as oTWC_fsaJob_ue.js: getTicketPriority), assigned to company / assigned to / works required (custom case fields)
        //         category = case issue (updateIssue). Synced when changed on the case (cleared too), the ticket 'Assessed' date is set the first time
        function updateAssessment(values, oldRec, newRec, tktId) {
            var caseFields = twcConfig.Fields.CASE;
            var map = [
                { caseField: caseFields.TKT_ASSIGNED_TO_COMPANY, tktField: twcTroubleTicket.Fields.ASSIGNED_TO_COMPANY },
                { caseField: caseFields.TKT_ASSIGNED_TO, tktField: twcTroubleTicket.Fields.ASSIGNED_TO },
                { caseField: caseFields.TKT_WORKS_REQUIRED, tktField: twcTroubleTicket.Fields.WORKS_REQUIRED },
            ];
            var changed = false;
            map.forEach(m => {
                var newValue = newRec.getValue(m.caseField);
                if (String(oldRec?.getValue(m.caseField) || '') === String(newValue || '')) { return; }
                values[m.tktField] = newValue || null;
                changed = true;
            });

            var newPriority = newRec.getValue('priority');
            if (String(oldRec?.getValue('priority') || '') !== String(newPriority || '')) {
                var tktPriority = newPriority ? coreSql.first(`select id from customrecord_twc_trbl_tkt_priority where custrecord_twc_trbl_tkt_case_priority = ${parseInt(newPriority) || 0} and isinactive = 'F' order by id`)?.id : null;
                values[twcTroubleTicket.Fields.PRIORITY] = tktPriority || null;
                changed = true;
            }
            if (values[twcTroubleTicket.Fields.CATEGORY]) { changed = true; }

            if (!changed) { return; }
            var assessed = coreSql.first(`select ${twcTroubleTicket.Fields.ASSESSED} as assessed from ${twcTroubleTicket.Type} where id = ${parseInt(tktId) || 0}`)?.assessed;
            if (!assessed) { values[twcTroubleTicket.Fields.ASSESSED] = new Date(); }
        }

        function updateTktFields(values, oldRec, newRec) {
            let onBehalf = newRec.getValue('custevent_twc_on_behalf')
            if (onBehalf) {
                values[twcTroubleTicket.Fields.ON_BEHALF] = onBehalf
            }
            let plannedRes = newRec.getValue('custevent_twc_planned_res_date')
            if (plannedRes) {
                let plannedResDate = format.parse({ value: plannedRes, type: format.Type.DATETIMETZ });

                values[twcTroubleTicket.Fields.PLANNED_RESOLUTION_DATE] = plannedResDate
            }
            let resComplete = newRec.getValue('custevent_twc_res_compltn_date')
            if (resComplete) {
                let resCompleteDate = format.parse({ value: resComplete, type: format.Type.DATETIMETZ });
                values[twcTroubleTicket.Fields.RESOLUTION_COMPLETION_DATE] = resCompleteDate
            }

            let resWorkDesc = newRec.getValue('custevent_twc_res_work_desc')
            if(resWorkDesc){
                values[twcTroubleTicket.Fields.RESOLUTION_DESCRIPTION] = resWorkDesc
            }
        }

        function updateStatus(values, oldRec, newRec) {

            var oldStatus = oldRec && oldRec.getValue('status')
            var newStatus = newRec.getValue('status')

            if ((oldStatus || '') === (newStatus || '')) return

            var mappedStatus = getMappedValue(newStatus, 'customrecord_twc_case_tkt_status', 'custrecord_twc_case_tkt_sts_case', 'custrecord_twc_case_tkt_sts_tkt')
            log.debug("mappedValue - status", mappedStatus)
            if (mappedStatus) values[twcTroubleTicket.Fields.STATUS] = mappedStatus
        }

        function updateIssue(values, oldRec, newRec) {

            var oldIssue = oldRec && oldRec.getValue('issue')
            var newIssue = newRec.getValue('issue')

            if ((oldIssue || '') === (newIssue || '')) return

            var mappedIssue = getMappedValue(newIssue, 'customrecord_twc_case_tkt_category', 'custrecord_twc_case_tkt_case_issue', 'custrecord_twc_case_tkt_ctgry')
            log.debug("mappedValue - issue", mappedIssue)
            if (mappedIssue) values[twcTroubleTicket.Fields.CATEGORY] = mappedIssue
        }

        function getMappedValue(value, record, caseField, tktField) {

            var mappedValue = null
            var sql = `SELECT ${tktField} FROM ${record} WHERE isinactive = 'F' AND ${caseField} = '${value}' ORDER BY id FETCH FIRST 1 ROW ONLY`
            log.debug("SQL", sql)
            coreSql.each(sql, row => mappedValue = row[tktField])
            return mappedValue
        }



        return {
            afterSubmit: afterSubmit


        }
    });
