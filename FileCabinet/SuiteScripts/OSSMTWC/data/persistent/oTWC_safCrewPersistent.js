/**
 * @NApiVersion 2.1
 * @NModuleScope public
 */
define(['SuiteBundles/Bundle 548734/O/core.js', 'SuiteBundles/Bundle 548734/O/core.sql.js', 'SuiteBundles/Bundle 548734/O/data/rec.utils.js', '../../O/data/oTWC_baseRecord.js' ],
    (core, coreSQL, recu, customRec) => {
        var _recordType = 'customrecord_twc_saf_crew';
        var _recordFields = {
            NAME: 'name',
            SAF: 'custrecord_twc_saf_crew_saf',
            MEMBER: 'custrecord_twc_saf_crew_member',
            ATTEND_AS: 'custrecord_twc_saf_crew_attend_as',
            RADIX_ID: 'custrecord_twc_saf_crew_radix_id',
            RADIX_MIGRATED: 'custrecord_twc_saf_crew_radix_migrated',
            RADIX_IMPORT_RUN: 'custrecord_twc_saf_crew_radix_import_run',
            CREATED: 'created',
            MODIFIED: 'lastmodified',
            OWNER: 'owner',
            MODIFIED_BY: 'lastmodifiedby',
        }
        var _recordFieldInfo = {
            NAME: { name: 'name', type: 'text', alias: 'name', display: 'normal', mandatory: true },
            SAF: { name: 'custrecord_twc_saf_crew_saf', type: 'select', alias: 'sAF', display: 'normal', mandatory: false, recordType: 'customrecord_twc_saf' },
            MEMBER: { name: 'custrecord_twc_saf_crew_member', type: 'select', alias: 'member', display: 'normal', mandatory: false, recordType: 'customrecord_twc_prof' },
            ATTEND_AS: { name: 'custrecord_twc_saf_crew_attend_as', type: 'text', alias: 'attendAs', display: 'normal', mandatory: false },
            RADIX_ID: { name: 'custrecord_twc_saf_crew_radix_id', type: 'text', alias: 'radixID', display: 'statictext', mandatory: false },
            RADIX_MIGRATED: { name: 'custrecord_twc_saf_crew_radix_migrated', type: 'checkbox', alias: 'radixMigrated', display: 'statictext', mandatory: false },
            RADIX_IMPORT_RUN: { name: 'custrecord_twc_saf_crew_radix_import_run', type: 'text', alias: 'radixImportRun', display: 'statictext', mandatory: false },
            CREATED: { name: 'created', type: 'datetimetz', alias: 'created', display: 'inline', }, 
            MODIFIED: { name: 'lastmodified', type: 'datetimetz', alias: 'last_modified', display: 'inline', }, 
            OWNER: { name: 'owner', type: 'select', alias: 'created_by', display: 'inline', recordType: 'employee'}, 
            MODIFIED_BY: { name: 'lastmodifiedby', type: 'select', alias: 'last_modified_by', display: 'inline', recordType: 'employee'}, 
        }

        class OSSMTWC_SAFCrew extends customRec.RecordBase {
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
            
            get member() {
                return this.get(_recordFields.MEMBER);
            } set member(value) {
                this.set(_recordFields.MEMBER, value)
            }
            get memberName() { return this.getText(_recordFields.MEMBER); }
            
            get attendAs() {
                return this.get(_recordFields.ATTEND_AS);
            } set attendAs(value) {
                this.set(_recordFields.ATTEND_AS, value)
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
            PersistentRecord: OSSMTWC_SAFCrew,

            get: function (id, staticLoad) {
                var rec = new OSSMTWC_SAFCrew(id, staticLoad);
                rec.load();
                return rec;
            }, 

            select: function (options) {
                var rec = new OSSMTWC_SAFCrew();
                return rec.select(options);
            }

        }
    });
