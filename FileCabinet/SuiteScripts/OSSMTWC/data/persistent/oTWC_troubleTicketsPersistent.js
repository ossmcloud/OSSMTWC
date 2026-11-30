/**
 * @NApiVersion 2.1
 * @NModuleScope public
 */
define(['SuiteBundles/Bundle 548734/O/core.js', 'SuiteBundles/Bundle 548734/O/core.sql.js', 'SuiteBundles/Bundle 548734/O/data/rec.utils.js', '../../O/data/oTWC_baseRecord.js' ],
    (core, coreSQL, recu, customRec) => {
        var _recordType = 'customrecord_twc_trbl_tkt';
        var _recordFields = {
            NAME: 'name',
            SITE: 'custrecord_twc_trbl_tkt_site',
            STATUS: 'custrecord_twc_trbl_tkt_status',
            SUBMITTED: 'custrecord_twc_trbl_tkt_submitted',
            AUTHOR: 'custrecord_twc_trbl_tkt_author',
            AUTHOR_PHONE_NUMBER: 'custrecord_twc_trbl_tkt_author_ph_no',
            REPORT_ISSUE__WORKS_REQUIRED: 'custrecord_twc_trbl_tkt_issue_works',
            ASSESSED_BY: 'custrecord_twc_trbl_tkt_assessed_by',
            ASSESSED: 'custrecord_twc_trbl_tkt_assessed',
            CATEGORY: 'custrecord_twc_trbl_tkt_category',
            CUSTOMER: 'custrecord_twc_trbl_tkt_customer',
            ASSIGNED_TO: 'custrecord_twc_trbl_tkt_assigned_to',
            ASSIGNED_TO_COMPANY: 'custrecord_twc_trbl_tkt_assigned_to_comp',
            PRIORITY: 'custrecord_twc_trbl_tkt_priority',
            WORKS_REQUIRED: 'custrecord_twc_trbl_tkt_works_req',
            RESOLUTION_COMPLETION_DATE: 'custrecord_twc_trbl_tkt_corrective_act',
            PLANNED_RESOLUTION_DATE: 'custrecord_twc_trbl_tkt_sch_compltn_date',
            RESOLUTION_DESCRIPTION: 'custrecord_twc_trbl_tkt_cor_act_tkn_root',
            CASE_REFERENCE: 'custrecord_twc_trbl_tkt_case',
            ON_BEHALF: 'custrecord_twc_trbl_tkt_on_behalf_cust',
            RADIX_ID: 'custrecord_twc_trbl_tkt_radix_id',
            RADIX_MIGRATED: 'custrecord_twc_trbl_tkt_radix_migrated',
            RADIX_IMPORT_RUN: 'custrecord_twc_trbl_tkt_radix_import_run',
            CREATED: 'created',
            MODIFIED: 'lastmodified',
            OWNER: 'owner',
            MODIFIED_BY: 'lastmodifiedby',
        }
        var _recordFieldInfo = {
            NAME: { name: 'name', type: 'text', alias: 'name', display: 'normal', mandatory: true },
            SITE: { name: 'custrecord_twc_trbl_tkt_site', type: 'select', alias: 'site', display: 'normal', mandatory: false, recordType: 'customrecord_twc_site' },
            STATUS: { name: 'custrecord_twc_trbl_tkt_status', type: 'select', alias: 'status', display: 'normal', mandatory: false, recordType: 'customrecord_twc_trbl_tkt_status' },
            SUBMITTED: { name: 'custrecord_twc_trbl_tkt_submitted', type: 'datetimetz', alias: 'submitted', display: 'normal', mandatory: false },
            AUTHOR: { name: 'custrecord_twc_trbl_tkt_author', type: 'select', alias: 'author', display: 'normal', mandatory: false, recordType: 'customrecord_twc_prof' },
            AUTHOR_PHONE_NUMBER: { name: 'custrecord_twc_trbl_tkt_author_ph_no', type: 'text', alias: 'authorPhoneNumber', display: 'normal', mandatory: false },
            REPORT_ISSUE__WORKS_REQUIRED: { name: 'custrecord_twc_trbl_tkt_issue_works', type: 'clobtext', alias: 'reportIssueWorksRequired', display: 'normal', mandatory: false },
            ASSESSED_BY: { name: 'custrecord_twc_trbl_tkt_assessed_by', type: 'select', alias: 'assessedby', display: 'normal', mandatory: false, recordType: 'customrecord_twc_prof' },
            ASSESSED: { name: 'custrecord_twc_trbl_tkt_assessed', type: 'date', alias: 'assessed', display: 'normal', mandatory: false },
            CATEGORY: { name: 'custrecord_twc_trbl_tkt_category', type: 'select', alias: 'category', display: 'normal', mandatory: false, recordType: 'customrecord_twc_trbl_tkt_category' },
            CUSTOMER: { name: 'custrecord_twc_trbl_tkt_customer', type: 'select', alias: 'customer', display: 'normal', mandatory: false, recordType: 'customrecord_twc_company' },
            ASSIGNED_TO: { name: 'custrecord_twc_trbl_tkt_assigned_to', type: 'select', alias: 'assignedTo', display: 'normal', mandatory: false, recordType: 'customrecord_twc_prof' },
            ASSIGNED_TO_COMPANY: { name: 'custrecord_twc_trbl_tkt_assigned_to_comp', type: 'select', alias: 'assignedToCompany', display: 'normal', mandatory: false, recordType: 'customrecord_twc_company' },
            PRIORITY: { name: 'custrecord_twc_trbl_tkt_priority', type: 'select', alias: 'priority', display: 'normal', mandatory: false, recordType: 'customrecord_twc_trbl_tkt_priority' },
            WORKS_REQUIRED: { name: 'custrecord_twc_trbl_tkt_works_req', type: 'clobtext', alias: 'worksRequired', display: 'normal', mandatory: false },
            RESOLUTION_COMPLETION_DATE: { name: 'custrecord_twc_trbl_tkt_corrective_act', type: 'date', alias: 'resolutionCompletionDate', display: 'normal', mandatory: false },
            PLANNED_RESOLUTION_DATE: { name: 'custrecord_twc_trbl_tkt_sch_compltn_date', type: 'date', alias: 'plannedResolutionDate', display: 'normal', mandatory: false },
            RESOLUTION_DESCRIPTION: { name: 'custrecord_twc_trbl_tkt_cor_act_tkn_root', type: 'clobtext', alias: 'resolutiondescription', display: 'normal', mandatory: false },
            CASE_REFERENCE: { name: 'custrecord_twc_trbl_tkt_case', type: 'select', alias: 'caseReference', display: 'normal', mandatory: false, recordType: '-23' },
            ON_BEHALF: { name: 'custrecord_twc_trbl_tkt_on_behalf_cust', type: 'select', alias: 'onBehalf', display: 'normal', mandatory: false, recordType: 'customrecord_twc_company' },
            RADIX_ID: { name: 'custrecord_twc_trbl_tkt_radix_id', type: 'text', alias: 'radixID', display: 'normal', mandatory: false },
            RADIX_MIGRATED: { name: 'custrecord_twc_trbl_tkt_radix_migrated', type: 'checkbox', alias: 'radixMigrated', display: 'normal', mandatory: false },
            RADIX_IMPORT_RUN: { name: 'custrecord_twc_trbl_tkt_radix_import_run', type: 'text', alias: 'radixImportRun', display: 'normal', mandatory: false },
            CREATED: { name: 'created', type: 'datetimetz', alias: 'created', display: 'inline', }, 
            MODIFIED: { name: 'lastmodified', type: 'datetimetz', alias: 'last_modified', display: 'inline', }, 
            OWNER: { name: 'owner', type: 'select', alias: 'created_by', display: 'inline', recordType: 'employee'}, 
            MODIFIED_BY: { name: 'lastmodifiedby', type: 'select', alias: 'last_modified_by', display: 'inline', recordType: 'employee'}, 
        }

        class OSSMTWC_TroubleTickets extends customRec.RecordBase {
            constructor(id, staticLoad) {
                super(_recordType, _recordFieldInfo, id, staticLoad);
            }
            get name() {
                return this.get('name');
            } set name(value) {
                this.set('name', value)
            }
            
            get site() {
                return this.get(_recordFields.SITE);
            } set site(value) {
                this.set(_recordFields.SITE, value)
            }
            get siteName() { return this.getText(_recordFields.SITE); }
            
            get status() {
                return this.get(_recordFields.STATUS);
            } set status(value) {
                this.set(_recordFields.STATUS, value)
            }
            get statusName() { return this.getText(_recordFields.STATUS); }
            
            get submitted() {
                return this.get(_recordFields.SUBMITTED);
            } set submitted(value) {
                this.set(_recordFields.SUBMITTED, value)
            }
            
            get author() {
                return this.get(_recordFields.AUTHOR);
            } set author(value) {
                this.set(_recordFields.AUTHOR, value)
            }
            get authorName() { return this.getText(_recordFields.AUTHOR); }
            
            get authorPhoneNumber() {
                return this.get(_recordFields.AUTHOR_PHONE_NUMBER);
            } set authorPhoneNumber(value) {
                this.set(_recordFields.AUTHOR_PHONE_NUMBER, value)
            }
            
            get reportIssueWorksRequired() {
                return this.get(_recordFields.REPORT_ISSUE__WORKS_REQUIRED);
            } set reportIssueWorksRequired(value) {
                this.set(_recordFields.REPORT_ISSUE__WORKS_REQUIRED, value)
            }
            
            get assessedby() {
                return this.get(_recordFields.ASSESSED_BY);
            } set assessedby(value) {
                this.set(_recordFields.ASSESSED_BY, value)
            }
            get assessedbyName() { return this.getText(_recordFields.ASSESSED_BY); }
            
            get assessed() {
                return this.get(_recordFields.ASSESSED);
            } set assessed(value) {
                this.set(_recordFields.ASSESSED, value)
            }
            
            get category() {
                return this.get(_recordFields.CATEGORY);
            } set category(value) {
                this.set(_recordFields.CATEGORY, value)
            }
            get categoryName() { return this.getText(_recordFields.CATEGORY); }
            
            get customer() {
                return this.get(_recordFields.CUSTOMER);
            } set customer(value) {
                this.set(_recordFields.CUSTOMER, value)
            }
            get customerName() { return this.getText(_recordFields.CUSTOMER); }
            
            get assignedTo() {
                return this.get(_recordFields.ASSIGNED_TO);
            } set assignedTo(value) {
                this.set(_recordFields.ASSIGNED_TO, value)
            }
            get assignedToName() { return this.getText(_recordFields.ASSIGNED_TO); }
            
            get assignedToCompany() {
                return this.get(_recordFields.ASSIGNED_TO_COMPANY);
            } set assignedToCompany(value) {
                this.set(_recordFields.ASSIGNED_TO_COMPANY, value)
            }
            get assignedToCompanyName() { return this.getText(_recordFields.ASSIGNED_TO_COMPANY); }
            
            get priority() {
                return this.get(_recordFields.PRIORITY);
            } set priority(value) {
                this.set(_recordFields.PRIORITY, value)
            }
            get priorityName() { return this.getText(_recordFields.PRIORITY); }
            
            get worksRequired() {
                return this.get(_recordFields.WORKS_REQUIRED);
            } set worksRequired(value) {
                this.set(_recordFields.WORKS_REQUIRED, value)
            }
            
            get resolutionCompletionDate() {
                return this.get(_recordFields.RESOLUTION_COMPLETION_DATE);
            } set resolutionCompletionDate(value) {
                this.set(_recordFields.RESOLUTION_COMPLETION_DATE, value)
            }
            
            get plannedResolutionDate() {
                return this.get(_recordFields.PLANNED_RESOLUTION_DATE);
            } set plannedResolutionDate(value) {
                this.set(_recordFields.PLANNED_RESOLUTION_DATE, value)
            }
            
            get resolutiondescription() {
                return this.get(_recordFields.RESOLUTION_DESCRIPTION);
            } set resolutiondescription(value) {
                this.set(_recordFields.RESOLUTION_DESCRIPTION, value)
            }
            
            get caseReference() {
                return this.get(_recordFields.CASE_REFERENCE);
            } set caseReference(value) {
                this.set(_recordFields.CASE_REFERENCE, value)
            }
            get caseReferenceName() { return this.getText(_recordFields.CASE_REFERENCE); }
            
            get onBehalf() {
                return this.get(_recordFields.ON_BEHALF);
            } set onBehalf(value) {
                this.set(_recordFields.ON_BEHALF, value)
            }
            get onBehalfName() { return this.getText(_recordFields.ON_BEHALF); }
            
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
            PersistentRecord: OSSMTWC_TroubleTickets,

            get: function (id, staticLoad) {
                var rec = new OSSMTWC_TroubleTickets(id, staticLoad);
                rec.load();
                return rec;
            }, 

            select: function (options) {
                var rec = new OSSMTWC_TroubleTickets();
                return rec.select(options);
            }

        }
    });
