/**
 * @NApiVersion 2.1
 * @NModuleScope public
 */
define(['SuiteBundles/Bundle 548734/O/core.js', 'SuiteBundles/Bundle 548734/O/core.sql.js', 'SuiteBundles/Bundle 548734/O/data/rec.utils.js', '../../O/data/oTWC_baseRecord.js' ],
    (core, coreSQL, recu, customRec) => {
        var _recordType = 'customrecord_twc_saf_action';
        var _recordFields = {
            NAME: 'name',
            SAF: 'custrecord_twc_saf_a_saf',
            SAF_ACTION_EA: 'custrecord_twc_saf_a_ea',
            SAF_ACTION_STATUS: 'custrecord_twc_saf_a_status',
            SAF_ACTION_COMPLETE: 'custrecord_twc_saf_a_complete',
            DETACH_REASON: 'custrecord_twc_saf_a_detach_reason',
            DETACH_COMMENT: 'custrecord_twc_saf_a_detach_comment',
            RADIX_ID: 'custrecord_twc_saf_action_radix_id',
            RADIX_MIGRATED: 'custrecord_twc_saf_action_radix_migrated',
            RADIX_IMPORT_RUN: 'custrecord_twc_saf_action_radix_imp_run',
            CREATED: 'created',
            MODIFIED: 'lastmodified',
            OWNER: 'owner',
            MODIFIED_BY: 'lastmodifiedby',
        }
        var _recordFieldInfo = {
            NAME: { name: 'name', type: 'text', alias: 'name', display: 'normal', mandatory: true },
            SAF: { name: 'custrecord_twc_saf_a_saf', type: 'select', alias: 'sAF', display: 'normal', mandatory: false, recordType: 'customrecord_twc_saf' },
            SAF_ACTION_EA: { name: 'custrecord_twc_saf_a_ea', type: 'select', alias: 'sAF_ACTIONEA', display: 'normal', mandatory: false, recordType: 'customrecord_twc_eq_action' },
            SAF_ACTION_STATUS: { name: 'custrecord_twc_saf_a_status', type: 'select', alias: 'sAF_ACTIONStatus', display: 'normal', mandatory: false, recordType: 'customrecord_twc_saf_action_status' },
            SAF_ACTION_COMPLETE: { name: 'custrecord_twc_saf_a_complete', type: 'checkbox', alias: 'sAF_ACTIONComplete', display: 'normal', mandatory: false },
            DETACH_REASON: { name: 'custrecord_twc_saf_a_detach_reason', type: 'select', alias: 'detachReason', display: 'normal', mandatory: false, recordType: 'customrecord_twc_saf_detach_reason' },
            DETACH_COMMENT: { name: 'custrecord_twc_saf_a_detach_comment', type: 'clobtext', alias: 'detachComment', display: 'normal', mandatory: false },
            RADIX_ID: { name: 'custrecord_twc_saf_action_radix_id', type: 'text', alias: 'radixID', display: 'statictext', mandatory: false },
            RADIX_MIGRATED: { name: 'custrecord_twc_saf_action_radix_migrated', type: 'checkbox', alias: 'radixMigrated', display: 'statictext', mandatory: false },
            RADIX_IMPORT_RUN: { name: 'custrecord_twc_saf_action_radix_imp_run', type: 'text', alias: 'radixImportRun', display: 'statictext', mandatory: false },
            CREATED: { name: 'created', type: 'datetimetz', alias: 'created', display: 'inline', }, 
            MODIFIED: { name: 'lastmodified', type: 'datetimetz', alias: 'last_modified', display: 'inline', }, 
            OWNER: { name: 'owner', type: 'select', alias: 'created_by', display: 'inline', recordType: 'employee'}, 
            MODIFIED_BY: { name: 'lastmodifiedby', type: 'select', alias: 'last_modified_by', display: 'inline', recordType: 'employee'}, 
        }

        class OSSMTWC_SAFAction extends customRec.RecordBase {
            constructor(id, staticLoad) {
                super(_recordType, _recordFieldInfo, id, staticLoad);
            }
            get name() {
                return this.get('name');
            } set name(value) {
                this.set('name', value)
            }
            
            get sAF() {
                return this.get(_recordFields.SAF);
            } set sAF(value) {
                this.set(_recordFields.SAF, value)
            }
            get sAFName() { return this.getText(_recordFields.SAF); }
            
            get sAF_ACTIONEA() {
                return this.get(_recordFields.SAF_ACTION_EA);
            } set sAF_ACTIONEA(value) {
                this.set(_recordFields.SAF_ACTION_EA, value)
            }
            get sAF_ACTIONEAName() { return this.getText(_recordFields.SAF_ACTION_EA); }
            
            get sAF_ACTIONStatus() {
                return this.get(_recordFields.SAF_ACTION_STATUS);
            } set sAF_ACTIONStatus(value) {
                this.set(_recordFields.SAF_ACTION_STATUS, value)
            }
            get sAF_ACTIONStatusName() { return this.getText(_recordFields.SAF_ACTION_STATUS); }
            
            get sAF_ACTIONComplete() {
                return this.get(_recordFields.SAF_ACTION_COMPLETE);
            } set sAF_ACTIONComplete(value) {
                this.set(_recordFields.SAF_ACTION_COMPLETE, value)
            }
            
            get detachReason() {
                return this.get(_recordFields.DETACH_REASON);
            } set detachReason(value) {
                this.set(_recordFields.DETACH_REASON, value)
            }
            get detachReasonName() { return this.getText(_recordFields.DETACH_REASON); }
            
            get detachComment() {
                return this.get(_recordFields.DETACH_COMMENT);
            } set detachComment(value) {
                this.set(_recordFields.DETACH_COMMENT, value)
            }
            
            get radixID() {
                return this.get(_recordFields.RADIX_ID);
            } set radixID(value) {
                this.set(_recordFields.RADIX_ID, value)
            }
            
            get radixMigrated() {
                return this.get(_recordFields.RADIX_MIGRATED);
            } set radixMigrated(value) {
                this.set(_recordFields.RADIX_MIGRATED, value)
            }
            
            get radixImportRun() {
                return this.get(_recordFields.RADIX_IMPORT_RUN);
            } set radixImportRun(value) {
                this.set(_recordFields.RADIX_IMPORT_RUN, value)
            }
            
            get created() {
                return this.get(_recordFields.CREATED);
            } set created(value) {
                this.set(_recordFields.CREATED, value)
            }
            
            get last_modified() {
                return this.get(_recordFields.MODIFIED);
            } set last_modified(value) {
                this.set(_recordFields.MODIFIED, value)
            }
            
            get created_by() {
                return this.get(_recordFields.OWNER);
            } set created_by(value) {
                this.set(_recordFields.OWNER, value)
            }
            
            get last_modified_by() {
                return this.get(_recordFields.MODIFIED_BY);
            } set last_modified_by(value) {
                this.set(_recordFields.MODIFIED_BY, value)
            }
            
        }

        return {
            Type: _recordType,
            Fields: _recordFields,
            FieldsInfo: _recordFieldInfo,
            PersistentRecord: OSSMTWC_SAFAction,

            get: function (id, staticLoad) {
                var rec = new OSSMTWC_SAFAction(id, staticLoad);
                rec.load();
                return rec;
            }, 

            select: function (options) {
                var rec = new OSSMTWC_SAFAction();
                return rec.select(options);
            }

        }
    });
