/**
 * @NApiVersion 2.1
 * @NScriptType UserEventScript
 * @NModuleScope public
 * @NAmdConfig  /SuiteBundles/Bundle 548734/O/config.json
 */
define(['N/runtime', 'N/record', 'SuiteBundles/Bundle 548734/O/core.js', './data/oTWC_company.js', './data/oTWC_profile.js', './data/oTWC_utils.js', 'O/form'],
    (runtime, record, core, twcCompany, twcProfile, twcUtils, oui) => {

        const FIELD_CONFIG = {
            customrecord_twc_company: {
                statusField: twcCompany.Fields.ACCREDITATION_STATUS,
                dateField: twcCompany.Fields.ACCREDITATION_STATUS_CHANGE_DATE,
                recordType: twcCompany.Type
            },
            customrecord_twc_prof: {
                statusField: twcProfile.Fields.ACCREDITATION_STATUS,
                // @@NOTE: the profile field is ACCREDITATION_CHANGE (custrecord_twc_prof_accred_sts_date), ACCREDITATION_STATUS_CHANGE_DATE does not exist on the profile
                //         (it was undefined: the profile change date was never set, client issue)
                dateField: twcProfile.Fields.ACCREDITATION_CHANGE,
                recordType: twcProfile.Type
            }
        };

        function beforeLoad(context) {
            try {
                if (runtime.executionContext != runtime.ContextType.USER_INTERFACE) { return; }

                var form = oui.get(context.form);
                
                if (context.type == 'edit' || context.type == 'create') {
                    form.fieldReadOnly(FIELD_CONFIG[context.newRecord.type].dateField);
                }
            } catch (error) {
                core.logDebug('BEFORE-LOAD', error.message);
            }
        }


        function afterSubmit(context) {
            try {
                if (context.type == 'edit' || context.type == 'xedit') {
                    const newRecord = context.newRecord;
                    const oldRecord = context.oldRecord;

                    if (newRecord.type == 'customrecord_twc_prof') {
                        if (newRecord.getValue(twcProfile.Fields.SAFE_PASS_STATUS) == twcUtils.NoActiveExpired.Pending && oldRecord.getValue(twcProfile.Fields.SAFE_PASS_STATUS) != twcUtils.NoActiveExpired.Pending) {
                            // @@NOTE: the safe pass status has changed to pending, we want to change the accreditation status to pending
                            var values = {};
                            values[twcProfile.Fields.ACCREDITATION_STATUS] = twcUtils.ProfileAccreditationStatus.Pending;
                            values[twcProfile.Fields.ACCREDITATION_CHANGE] = new Date();
                            record.submitFields({ type: 'customrecord_twc_prof', id: newRecord.id, values: values });
                            return;
                        }
                    }

                    const config = FIELD_CONFIG[newRecord.type];
                    if (!config) return;
                    const oldValue = oldRecord.getValue(config.statusField);
                    const newValue = newRecord.getValue(config.statusField);
                    if (Number(oldValue) != Number(newValue)) {
                        record.submitFields({ type: config.recordType, id: newRecord.id, values: { [config.dateField]: new Date() } });
                    }
                }
            } catch (error) {
                core.logDebug('AFTER-Submit', error.message);
            }
        }
        return {
            afterSubmit: afterSubmit,
            beforeLoad: beforeLoad
        }
    });
