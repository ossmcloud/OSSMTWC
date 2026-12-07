/**
 * @NApiVersion 2.1
 * @NScriptType UserEventScript
 * @NModuleScope public
 * @NAmdConfig  /SuiteBundles/Bundle 548734/O/config.json
 */
define(['N/runtime', 'SuiteBundles/Bundle 548734/O/core.js', 'O/form', 'SuiteBundles/Bundle 548734/O/data/rec.utils.js', 'N/format', './data/oTWC_config.js', './data/oTWC_troubleTickets.js', './data/oTWC_site.js', './data/oTWC_company.js', 'SuiteBundles/Bundle 548734/O/core.sql.js', 'N/record', './data/oTWC_profile.js'],
    (runtime, core, oui, recu, format, twcConfig, twcTroubleTicket, twcSite, twcCompany, coreSql, record, twcProfile) => {

        function beforeLoad(context) {
            try {
                if (runtime.executionContext != runtime.ContextType.USER_INTERFACE) { return; }

                // @@NOTE: ticket migrated from Radix (data_migration/oTWC_dm_troubleTicket.js): warning banner (same as the SRF form, oTWC_srf_ue.js)
                if (context.type == 'view' || context.type == 'edit') {
                    var radixMigrated = context.newRecord.getValue({ fieldId: twcTroubleTicket.Fields.RADIX_MIGRATED });
                    if (radixMigrated === true || radixMigrated == 'T') {
                        oui.get(context.form).bannerWarn('Radix Migrated', 'This record was migrated from Radix');
                    }
                }
            } catch (error) {
                core.logDebug('BEFORE-LOAD', error.message);
            }
        }

        function afterSubmit(context) {
            try {
                var newRec = context.newRecord
                // @@NOTE: tickets migrated from Radix (data_migration/oTWC_dm_troubleTicket.js) get no support case
                if (context.type == context.UserEventType.CREATE && newRec.getValue(twcTroubleTicket.Fields.RADIX_MIGRATED)) { return; }
                if (context.type == context.UserEventType.CREATE) {
                    let troubleTktType = 4
                    let dateTimeStr = newRec.getValue(twcTroubleTicket.Fields.SUBMITTED);

                    let dateTimeObj = format.parse({ value: dateTimeStr, type: format.Type.DATETIMETZ });

                    let caseRecordNew = recu.new('supportcase', true)
                    let siteId = newRec.getValue(twcTroubleTicket.Fields.SITE)
                    let siteName = recu.lookUp(twcSite.Type, siteId, 'name')
                    let cusTkt = newRec.getValue(twcTroubleTicket.Fields.CUSTOMER)
                    let customer = cusTkt ? recu.lookUp(twcCompany.Type, cusTkt, twcCompany.Fields.ENTITY)?.value : null;
                    let onBehalf = newRec.getValue(twcTroubleTicket.Fields.ON_BEHALF)
                    let loggedBy = newRec.getValue(twcTroubleTicket.Fields.AUTHOR)
                    let caseContact = loggedBy ? recu.lookUp(twcProfile.Type, loggedBy, twcProfile.Fields.USERNAME)?.value : null;

                    caseRecordNew.set('title', siteName)
                    caseRecordNew.set('title', siteName)
                    caseRecordNew.set('company', customer || twcConfig.TOWERCOM_ENTITY)
                    caseRecordNew.set('profile', twcConfig.TKT_CASE_PROFILE)
                    caseRecordNew.set('status', twcConfig.TKT_CASE_STATUS)
                    // @@NOTE: Issue 209: initial assignee of the case (also set by oTWC_fsaJob_ue.js)
                    if (twcConfig.TKT_CASE_ASSIGNEE) { caseRecordNew.set('assigned', twcConfig.TKT_CASE_ASSIGNEE) }
                    caseRecordNew.set('startdate', dateTimeObj)
                    caseRecordNew.set(twcConfig.Fields.CASE.TKT_RECORD, newRec.id)
                    caseRecordNew.set('category', troubleTktType)
                    caseRecordNew.set('custevent_twc_on_behalf', onBehalf)
                    if (caseContact) {
                        let contactRecord = recu.lookUp('contact', caseContact, 'internalid')
                        log.debug("contactRecord", contactRecord)
                        if (contactRecord && contactRecord.value) {
                            caseRecordNew.set('contact', contactRecord.value)
                        }
                    }
                    // caseRecordNew.set('contact', caseContact)

                    caseRecordNew.set('incomingmessage', newRec.getValue(twcTroubleTicket.Fields.REPORT_ISSUE__WORKS_REQUIRED))

                    let caseId = caseRecordNew.save(true)
                    recu.submit(newRec.type, newRec.id, twcTroubleTicket.Fields.CASE_REFERENCE, caseId);

                }
                if (context.type == context.UserEventType.EDIT) {
                    updateCaseRecord(context.newRecord, context.oldRecord)
                }


            }
            catch (error) {
                // @@TODO: error should be logged against trouble ticket and notified to somebody (not the customer)
                core.logDebug('AFTER-SUBMIT', `${context.newRecord.id}: ${error.message})`);
                core.logDebug('AFTER-SUBMIT-STACK', `${context.newRecord.id}: ${error.stack || 'NO STACK'})`);
            }
        }

        function updateCaseRecord(newRec, oldRec) {
            var caseId = newRec.getValue(twcTroubleTicket.Fields.CASE_REFERENCE)
            if (!caseId) return

            var values = {}

            updateCaseStatus(values, oldRec, newRec)
            updateCaseIssue(values, oldRec, newRec)
            updateCaseFields(values, oldRec, newRec, caseId)
            log.debug('values...', values)
            if (!Object.keys(values).length) return

            recu.submit('supportcase', caseId, values)
        }

        function updateCaseStatus(values, oldRec, newRec) {

            var oldStatus = oldRec && oldRec.getValue(twcTroubleTicket.Fields.STATUS)
            var newStatus = newRec.getValue(twcTroubleTicket.Fields.STATUS)

            if ((oldStatus || '') === (newStatus || '')) return

            var mappedStatus = getMappedValue(newStatus, 'customrecord_twc_case_tkt_status', 'custrecord_twc_case_tkt_sts_tkt', 'custrecord_twc_case_tkt_sts_case')
            log.debug('mappedValue - status', mappedStatus)
            if (mappedStatus) values.status = mappedStatus
        }

        function updateCaseIssue(values, oldRec, newRec) {

            var oldCategory = oldRec && oldRec.getValue(twcTroubleTicket.Fields.CATEGORY)
            var newCategory = newRec.getValue(twcTroubleTicket.Fields.CATEGORY)

            if ((oldCategory || '') === (newCategory || '')) return

            var mappedCategory = getMappedValue(newCategory, 'customrecord_twc_case_tkt_category', 'custrecord_twc_case_tkt_ctgry', 'custrecord_twc_case_tkt_case_issue')
            log.debug('mappedValue - issue', mappedCategory)
            if (mappedCategory) values.issue = mappedCategory
        }
        function getMappedValue(value, record, tktField, caseField) {

            var mappedValue = null
            var sql = `SELECT ${caseField} FROM ${record} WHERE isinactive = 'F' AND ${tktField} = '${value}' ORDER BY id FETCH FIRST 1 ROW ONLY`
            log.debug('SQL', sql)
            coreSql.each(sql, row => mappedValue = row[caseField])
            return mappedValue
        }

        function updateCaseFields(values, oldRec, newRec, caseId) {

            let onBehalf = newRec.getValue(twcTroubleTicket.Fields.ON_BEHALF)
            if (onBehalf) {
                values.custevent_twc_on_behalf = onBehalf
            }

            let loggedBy = newRec.getValue(twcTroubleTicket.Fields.AUTHOR)
            if (loggedBy) {
                let caseContact = loggedBy ? recu.lookUp(twcProfile.Type, loggedBy, twcProfile.Fields.USERNAME)?.value : null;
                if (caseContact) {
                    let contactRecord = recu.lookUp('contact', caseContact, 'internalid')
                    log.debug("contactRecord", contactRecord)
                    if (contactRecord && contactRecord.value) {
                        values.contact = contactRecord.value
                    }
                }
            }


            var oldWorksReq = oldRec && oldRec.getValue(twcTroubleTicket.Fields.REPORT_ISSUE__WORKS_REQUIRED)
            var newWorksReq = newRec.getValue(twcTroubleTicket.Fields.REPORT_ISSUE__WORKS_REQUIRED)

            if ((oldWorksReq || '') === (newWorksReq || '')) return
            createMessage(caseId, oldWorksReq, newWorksReq, newRec)
        }

        function createMessage(caseId, oldWorksReq, newWorksReq, newRec) {
            let msgRec = recu.new(record.Type.MESSAGE, true)

            msgRec.set('activity', caseId)
            msgRec.set('message', newWorksReq)
            msgRec.set('incoming', true)
            msgRec.set('emailed', false)

            let cusTkt = newRec.getValue(twcTroubleTicket.Fields.CUSTOMER)
            let customer = cusTkt ? recu.lookUp(twcCompany.Type, cusTkt, twcCompany.Fields.ENTITY)?.value : null;
            msgRec.set('author', customer || twcConfig.TOWERCOM_ENTITY)

            let msgId = msgRec.save(true)
            log.audit('Message created', msgId);
        }

        return {
            beforeLoad: beforeLoad,
            afterSubmit: afterSubmit


        }
    });