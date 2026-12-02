/**
 * @NApiVersion 2.1
 * @NModuleScope public
 */
define(['SuiteBundles/Bundle 548734/O/core.js', 'SuiteBundles/Bundle 548734/O/core.sql.js', 'SuiteBundles/Bundle 548734/O/data/rec.utils.js', '../../O/data/oTWC_baseRecord.js' ],
    (core, coreSQL, recu, customRec) => {
        var _recordType = 'customrecord_twc_saf_tm_blk';
        var _recordFields = {
            NAME: 'name',
            SAF: 'custrecord_twc_saf_tm_blk_saf',
            BLOCK_DATE: 'custrecord_twc_saf_tm_blk_date',
            BLOCK: 'custrecord_twc_saf_tm_blk_block',
            RADIX_ID: 'custrecord_twc_saf_tm_blk_radix_id',
            RADIX_MIGRATED: 'custrecord_twc_saf_tm_blk_radix_migrated',
            RADIX_IMPORT_RUN: 'custrecord_twc_saf_tm_blk_radix_imp_run',
            CREATED: 'created',
            MODIFIED: 'lastmodified',
            OWNER: 'owner',
            MODIFIED_BY: 'lastmodifiedby',
        }
        var _recordFieldInfo = {
            NAME: { name: 'name', type: 'text', alias: 'name', display: 'normal', mandatory: true },
            SAF: { name: 'custrecord_twc_saf_tm_blk_saf', type: 'select', alias: 'sAF', display: 'normal', mandatory: false, recordType: 'customrecord_twc_saf' },
            BLOCK_DATE: { name: 'custrecord_twc_saf_tm_blk_date', type: 'date', alias: 'blockDate', display: 'normal', mandatory: false },
            BLOCK: { name: 'custrecord_twc_saf_tm_blk_block', type: 'select', alias: 'block', display: 'normal', mandatory: false, recordType: 'customrecord_twc_tm_blk_opt' },
            RADIX_ID: { name: 'custrecord_twc_saf_tm_blk_radix_id', type: 'text', alias: 'radixID', display: 'statictext', mandatory: false },
            RADIX_MIGRATED: { name: 'custrecord_twc_saf_tm_blk_radix_migrated', type: 'checkbox', alias: 'radixMigrated', display: 'statictext', mandatory: false },
            RADIX_IMPORT_RUN: { name: 'custrecord_twc_saf_tm_blk_radix_imp_run', type: 'text', alias: 'radixImportRun', display: 'statictext', mandatory: false },
            CREATED: { name: 'created', type: 'datetimetz', alias: 'created', display: 'inline', }, 
            MODIFIED: { name: 'lastmodified', type: 'datetimetz', alias: 'last_modified', display: 'inline', }, 
            OWNER: { name: 'owner', type: 'select', alias: 'created_by', display: 'inline', recordType: 'employee'}, 
            MODIFIED_BY: { name: 'lastmodifiedby', type: 'select', alias: 'last_modified_by', display: 'inline', recordType: 'employee'}, 
        }

        class OSSMTWC_SAFTimeBlock extends customRec.RecordBase {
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
            
            get blockDate() {
                return this.get(_recordFields.BLOCK_DATE);
            } set blockDate(value) {
                this.set(_recordFields.BLOCK_DATE, value)
            }
            
            get block() {
                return this.get(_recordFields.BLOCK);
            } set block(value) {
                this.set(_recordFields.BLOCK, value)
            }
            get blockName() { return this.getText(_recordFields.BLOCK); }
            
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
            PersistentRecord: OSSMTWC_SAFTimeBlock,

            get: function (id, staticLoad) {
                var rec = new OSSMTWC_SAFTimeBlock(id, staticLoad);
                rec.load();
                return rec;
            }, 

            select: function (options) {
                var rec = new OSSMTWC_SAFTimeBlock();
                return rec.select(options);
            }

        }
    });
