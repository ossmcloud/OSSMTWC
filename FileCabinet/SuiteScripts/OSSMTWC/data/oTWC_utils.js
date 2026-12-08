/**
 * @NApiVersion 2.1
 * @NModuleScope public
 */
define(['SuiteBundles/Bundle 548734/O/core.js', 'SuiteBundles/Bundle 548734/O/core.date.js', 'SuiteBundles/Bundle 548734/O/core.sql.js', './oTWC_config.js', './oTWC_file.js', './oTWC_fileType.js', './oTWC_site.js', './oTWC_icons.js', './oTWC_profileCompany.js'],
    (core, cored, coreSQL, twcConfig, twcFile, twcFileType, twcSite, twcIcons, twcProfileCompany) => {



        const HEIGH_LIMIT_FOR_1_CLIMBER = 60;

        // @@HARDCODED @@GO-LIVE :: these map to internal ids
        const PUBLIC_FLAG = {
            Yes: 1,
            TL: 2
        }


        // @@HARDCODED @@GO-LIVE :: these map to internal ids
        const EQ_LIB_STATUS = {
            Inactive: 1,
            Draft: 2,
            Active: 3
        }

        // @@HARDCODED @@GO-LIVE :: these map to internal ids
        const EQ_LIB_USE = {
            Draft: 1,
            Yes: 2,
            No: 3
        }

        // @@HARDCODED @@GO-LIVE :: these map to internal ids
        const EQ_ACTION_STATUS = {
            Pending: 1,
            Complete: 2,
            Cancelled: 3,
            Released: 4,
            AlreadyInstalled: 5,
            NeverInstalled: 6,
            AlreadyRemoved: 7
        }

        // @@HARDCODED @@GO-LIVE :: these map to internal ids
        const EQ_ACTION_TYPE = {
            Licence: 1,
            Unlicence: 2,
            SwapLicence: 5,
            SwapUnlicence: 6
        }


        // @@HARDCODED @@GO-LIVE :: these map to internal ids
        const EQ_INSTALL_STATUS = {
            Draft: 1,
            NotInstalled: 2,
            Installed: 3,
            Removed: 4,
            Cancelled: 5,

            lookUp: () => {
                var res = [];
                for (var k in EQ_INSTALL_STATUS) {
                    if (k == 'lookUp') { continue; }
                    res.push({ value: EQ_INSTALL_STATUS[k], text: k })
                }
                return res;
            }
        }
        // @@HARDCODED @@GO-LIVE :: these map to internal ids
        const EQ_LICENSE_STATUS = {
            Draft: 1,
            ReqtoLicence: 2,
            ProptoLicence: 3,
            // @@NOTE: RETIRED (Issue 299): the 'Prop to Licence / Unlicence - Licence Requested / Issued / Signed' values are no longer set (the equipment stays Prop to Licence / Unlicence
            //         until the licence is executed, see oTWC_srfWorkflowEngine.js: updateEquipment), commented out so they are not offered in drop downs (lookUp)
            // ProptoLicence_LicenceRequested: 4,          // RETIRED (Issue 299)
            // ProptoLicence_LicenceIssued: 5,             // RETIRED (Issue 299)
            Licenced: 6,
            ReqtoUnlicence: 7,
            ProptoUnlicence: 8,
            // ProptoUnlicence_LicenceRequested: 9,        // RETIRED (Issue 299)
            // ProptoUnlicence_LicenceIssued: 10,          // RETIRED (Issue 299)
            Unlicenced: 11,
            Cancelled: 12,
            LicenceRetained: twcConfig.SB ? 13 : 101,
            LicenceSwapped: twcConfig.SB ? 14 : 102,

            lookUp: () => {
                var res = [];
                for (var k in EQ_LICENSE_STATUS) {
                    if (k == 'lookUp') { continue; }
                    res.push({ value: EQ_LICENSE_STATUS[k], text: k })
                }
                return res;
            }
        }

        // @@NOTE: 'inactive' equipment = neither licenced nor installed, hidden by the 'Hide Inactive' toggle on the equipment lists
        //         (site equipment page: data/oTWC_equipmentUI.js: getSiteEquipment, equipment locator: ui/modules/oTWC_inventoryUtils.js: getInventoryData)
        //         licence status Unlicenced / Licence Swapped / Cancelled AND install status Not Installed / Removed / Cancelled
        const EQ_INACTIVE_LICENCE_STATUS = [EQ_LICENSE_STATUS.Unlicenced, EQ_LICENSE_STATUS.LicenceSwapped, EQ_LICENSE_STATUS.Cancelled];
        const EQ_INACTIVE_INSTALL_STATUS = [EQ_INSTALL_STATUS.NotInstalled, EQ_INSTALL_STATUS.Removed, EQ_INSTALL_STATUS.Cancelled];
        function isEquipmentInactive(licenceStatus, installStatus) {
            return EQ_INACTIVE_LICENCE_STATUS.indexOf(parseInt(licenceStatus)) >= 0
                && EQ_INACTIVE_INSTALL_STATUS.indexOf(parseInt(installStatus)) >= 0;
        }


        // @@HARDCODED @@GO-LIVE :: these map to internal ids
        const CUSTOMER_FLAG = {
            Customer: 1,
            No: 2
        }

        // @@HARDCODED @@GO-LIVE :: these map to internal ids
        const CONTRACTOR_FLAG = {
            Contractor: 1,
            SubContractor: 2,
            No: 3
        }

        // @@HARDCODED @@GO-LIVE :: these map to internal ids
        const COMPANY_ACCREDITATION_STATUS = {
            Inactive: 1,
            Accredited: 2,
            CertsExpired: 3,
            Pending: 4,
            // Approved: 5,
            ToBeRenewed: 6,
            No: twcConfig.SB ? 7 : 101
        }
        const COMPANY_ACCREDITATION_STATUS_STYLE = {
            Inactive: { color: 'white', backgroundColor: 'silver' },
            Accredited: { color: 'white', backgroundColor: 'green' },
            CertsExpired: { color: 'white', backgroundColor: 'red' },
            Pending: { color: 'white', backgroundColor: 'orange' },
            Approved: { color: 'white', backgroundColor: 'lime' },
            ToBeRenewed: { color: 'white', backgroundColor: 'indianred' },
        }
        function getCompAccredStatusName(fileStatusNumber) {
            if (!fileStatusNumber) { fileStatusNumber = 1; }
            for (var k in COMPANY_ACCREDITATION_STATUS) {
                if (COMPANY_ACCREDITATION_STATUS[k] == fileStatusNumber) { return k; }
            }
            return k;
        }
        function getCompAccredStatusStyle(fileStatusNumber) {
            if (!fileStatusNumber) { fileStatusNumber = 1; }
            if (isNaN(parseInt(fileStatusNumber))) {
                return COMPANY_ACCREDITATION_STATUS_STYLE[fileStatusNumber.replaceAll('/', '')];
            } else {
                return COMPANY_ACCREDITATION_STATUS_STYLE[getCompAccredStatusName(fileStatusNumber)];
            }
        }
        function getCompAccredStatusHtml(fileStatusNumber, spanClass) {
            if (!fileStatusNumber) { fileStatusNumber = 11; }
            var statusName = getCompAccredStatusName(fileStatusNumber);
            if (isNaN(parseInt(fileStatusNumber))) { statusName = fileStatusNumber; }
            var statusStyle = getCompAccredStatusStyle(statusName);
            return `
                <span class="${spanClass ? spanClass : 'twc-record-status'}" style="color: ${statusStyle.color}; background-color: ${statusStyle.backgroundColor};" >
                    ${statusName}
                </span>
            `
        }

        const COMPANY_INSURANCE_FIELDS = {
            EL: { field: 'custrecord_twc_co_el_status', fieldEx: 'custrecord_twc_co_el_expiry', fieldLimit: 'custrecord_twc_co_el_limit', fieldAvailable: 'custrecord_twc_co_el_available_typ', fieldCurrency: 'custrecord_twc_co_el_limit_cur', code: 'el', fieldFile: 'custrecord_twc_co_el_inc_file' },
            PL: { field: 'custrecord_twc_co_pl_status', fieldEx: 'custrecord_twc_co_pl_expiry', fieldLimit: 'custrecord_twc_co_pl_limit', fieldAvailable: 'custrecord_twc_co_pl_available_typ', fieldCurrency: 'custrecord_twc_co_pl_limit_cur', code: 'pl', fieldFile: 'custrecord_twc_co_pl_inc_file' },
            PI: { field: 'custrecord_twc_co_pi_status', fieldEx: 'custrecord_twc_co_pi_expiry', fieldLimit: 'custrecord_twc_co_pi_limit', fieldAvailable: 'custrecord_twc_co_pi_available_typ', fieldCurrency: 'custrecord_twc_co_pi_limit_cur', code: 'pi', fieldFile: 'custrecord_twc_co_pi_inc_file' },
        }
        const COMPANY_INSURANCE_AVAILABLE_TYPE = {
            NA: 1,
            No: 2,
            SelfInsured: 3,
            Yes: 4
        }

        // @@HARDCODED @@GO-LIVE :: these map to internal ids
        const PROFILE_ACCREDITATION_STATUS = {
            Pending: 1,
            Accredited: 2,
            SPExpired: 3,
            NoSiteAccess: 4,
            Inactive: 6
        }

        const PROFILE_CERT_FIELD = {
            SAFE_PASS: { field: 'custrecord_twc_prof_safe_pass_cert_sts', fieldEx: 'custrecord_twc_prof_safe_pass_cert_exp', fieldFile: 'custrecord_twc_prof_safe_pass_filename', code: 'safe_pass', attendAs: 'SAFE_PASS', attendAsText: 'Visitor', safePass: true },
            CLIMBER: { field: 'custrecord_twc_prof_climber_cert_sts', fieldEx: 'custrecord_twc_prof_climber_cert_exp', fieldFile: 'custrecord_twc_prof_climber_filename', code: 'climber', attendAs: 'CLIMBER', attendAsText: 'Climber Certified' },
            RESCUE: { field: 'custrecord_twc_prof_rescue_cert_sts', fieldEx: 'custrecord_twc_prof_rescue_cert_exp', fieldFile: 'custrecord_twc_prof_rescue_filename', code: 'rescue', attendAs: 'RESCUE', attendAsText: 'Rescue Certified' },
            ROOFTOP: { field: 'custrecord_twc_prof_rooftop_cert_sts', fieldEx: 'custrecord_twc_prof_rooftop_cert_exp', fieldFile: 'custrecord_twc_prof_rooftop_filename', code: 'rooftop', attendAs: 'ROOFTOP', attendAsText: 'Rooftop Certified' },
            ELECTRICAL: { field: 'custrecord_twc_prof_elec_cert_sts', fieldEx: 'custrecord_twc_prof_elec_cert_exp', fieldFile: 'custrecord_twc_prof_elec_filename', code: 'elec', attendAs: 'ELEC', attendAsText: 'Electrician Certified' },
            RF: { field: 'custrecord_twc_prof_rf_cert_sts', fieldEx: 'custrecord_twc_prof_rf_cert_exp', fieldFile: 'custrecord_twc_prof_rf_filename', code: 'rf', attendAs: 'rf', attendAsText: 'RF Certified' },
            DRONE: { field: 'custrecord_twc_prof_drone_cert_sts', fieldEx: 'custrecord_twc_prof_drone_cert_exp', fieldFile: 'custrecord_twc_prof_drone_filename', code: 'drone', attendAs: 'DRONE', attendAsText: 'Drone Certified' }
        }
        // @@HARDCODED @@GO-LIVE :: these map to internal ids
        const NO_ACTIVE_EXPIRED = {
            No: 1,
            Active: 2,
            Expired: 3,
            Pending: 4
        }

        function getAttendAs(p) {
            var attendAs = [];
            // @@NOTE: regardless of certs the accreditation status must be 'Accredited'
            if (p.accreditation_status != PROFILE_ACCREDITATION_STATUS.Accredited) {
                return attendAs;
            }
            if (p.valid_safe_pass == 'T') {
                attendAs.push({ value: 'SAFE_PASS', text: 'Visitor', exp: p.safe_pass_exp });
            } else {
                // @@NOTE: SAFE PASS must be valid or no site can be accessed
                return attendAs;
            }
            if (p.valid_climb_cert == 'T') { attendAs.push({ value: 'CLIMBER', text: 'Climber', exp: p.climber_exp }); }
            if (p.valid_rescue_cert == 'T') { attendAs.push({ value: 'RESCUE', text: 'Rescue', exp: p.rescue_exp }); }
            if (p.valid_rooftop_cert == 'T') { attendAs.push({ value: 'ROOFTOP', text: 'Rooftop', exp: p.rooftop_exp }); }
            if (p.valid_elec_cert == 'T') { attendAs.push({ value: 'ELEC', text: 'Electrician', exp: p.elec_exp }); }
            if (p.valid_drone_cert == 'T') { attendAs.push({ value: 'DRONE', text: 'Drone', exp: p.drone_exp }); }
            if (p.valid_rf_cert == 'T') { attendAs.push({ value: 'RF', text: 'RF', exp: p.rf_exp }); }
            return attendAs;
        }

        // @@HARDCODED @@GO-LIVE :: these map to internal ids
        const FILE_STATUS = {
            Pending: 1,
            Rejected: 2,
            Approved: 3,
            Superseded: 4,
            NA: 5,
            Received: 6
        }
        const FILE_STATUS_STYLE = {
            Pending: { color: 'white', backgroundColor: 'orange' },
            Approved: { color: 'white', backgroundColor: 'green' },
            Received: { color: 'white', backgroundColor: 'green' },
            Rejected: { color: 'white', backgroundColor: 'red' },
            Superseded: { color: 'white', backgroundColor: 'silver' },
            NA: { color: 'var(--main-color)', backgroundColor: 'transparent' },
        }
        function getFileStatusName(fileStatusNumber) {
            if (!fileStatusNumber) { fileStatusNumber = 1; }
            for (var k in FILE_STATUS) {
                if (FILE_STATUS[k] == fileStatusNumber) { return k; }
            }
            return k;
        }
        function getFileStatusStyle(fileStatusNumber) {
            if (!fileStatusNumber) { fileStatusNumber = 1; }
            if (isNaN(parseInt(fileStatusNumber))) {
                return FILE_STATUS_STYLE[fileStatusNumber.replaceAll('/', '')];
            } else {
                return FILE_STATUS_STYLE[getFileStatusName(fileStatusNumber)];
            }
        }
        function getFileStatusHtml(fileStatusNumber, spanClass) {
            if (!fileStatusNumber) { fileStatusNumber = 11; }
            var statusName = getFileStatusName(fileStatusNumber);
            if (isNaN(parseInt(fileStatusNumber))) { statusName = fileStatusNumber; }
            var statusStyle = getFileStatusStyle(statusName);
            return `
                <span class="${spanClass ? spanClass : 'twc-record-status'}" style="color: ${statusStyle.color}; background-color: ${statusStyle.backgroundColor};" >
                    ${statusName}
                </span>
            `
        }


        function getFileTypes(options) {

            var sql = `
                select  t.id as value, t.name as text, p.name as parent_name,
                        t.custrecord_twc_file_type_hs as is_hs, t.custrecord_twc_file_type_method as is_method, t.custrecord_twc_file_type_insurance as is_insurance,
                        t.custrecord_twc_file_type_image as is_image, t.custrecord_twc_file_type_completion_img as is_image_completion,
                        t.custrecord_twc_file_type_cert as is_cert, t.custrecord_twc_file_type_statuses as allowed_statuses, t.custrecord_twc_file_type_default_status as default_status
                from    customrecord_twc_file_type t
                join    customrecord_twc_file_type p on p.id = t.parent
                where   t.isinactive = 'F'
                
            `

            if (options?.recordType) {
                sql += `and p.custrecord_twc_file_recordtype = '${options?.recordType}'`;
            }

            if (options?.filters) {
                if (options.filters.constructor.name == 'String') {
                    sql += options.filters;
                } else {
                    for (var f in options.filters) {
                        if (options.filters[f].op !== undefined) {
                            sql += `and ${f.startsWith('t.') || f.startsWith('p.') ? '' : 't.'}${f} ${options.filters[f].op} ${options.filters[f].value}`;
                        } else {
                            sql += `and ${f.startsWith('t.') || f.startsWith('p.') ? '' : 't.'}${f} = '${options.filters[f]}'`;
                        }
                    }
                }
            }

            sql += 'order by p.name, t.name'

            var fileStatues = coreSQL.run(`select id as value, name as text from customrecord_twc_file_status where isinactive = 'F' order by name`);

            var fileTypes = [];
            coreSQL.each(sql, t => {

                t.isInsurance = t.is_insurance == 'T';
                t.isMethod = t.is_method == 'T';
                t.isHS = t.is_hs == 'T';
                t.isImage = t.is_image == 'T';
                t.isImageCompletion = t.is_image_completion == 'T';
                t.isCert = t.is_cert == 'T';
                t.statuses = t.allowed_statuses?.split(',').map(i => { return parseInt(i.trim()) });
                t.allowedStatues = fileStatues.filter(fs => { return t.statuses.indexOf(fs.value) >= 0; })
                t.defaultStatus = t.default_status;

                if (options?.showParent) {
                    t.text_render = `<span style="color: var(--accent-fore-color)">${t.parent_name}:</span> ${t.text}`;
                }

                delete t.is_insurance;
                delete t.is_hs;
                delete t.is_method;
                delete t.is_image;
                delete t.is_image_completion;
                delete t.is_cert;
                delete t.allowed_statuses;
                delete t.default_status;

                fileTypes.push(t);
            });
            return fileTypes;


        }


        // @@HARDCODED @@GO-LIVE :: these map to internal ids
        const SAF_ACTION_STATUS = {
            Pending: 1,
            Complete: 2,
            Detached: 3,
            AwaitingPhotos: 4,
        }
        // @@HARDCODED @@GO-LIVE :: these map to internal ids
        const EA_ACTION_STATUS = {
            Pending: 1,
            Complete: 2,
        }

        // @@HARDCODED @@GO-LIVE :: these map to internal ids
        const INFRA_TYPE = {
            Accommodation: 1,
            Structure: 2,
            Fibre: 3,
            Generator: 4
        }

        // @@HARDCODED @@GO-LIVE :: these map to internal ids
        const INFRA_STATUS = {
            Active: 1,
            UTS: 2,
            Option: 3,
            ToBeRetired: 4,
            Retired: 5,
            NotLive: 6,
            Planned: 7
        }

        // @@HARDCODED @@GO-LIVE :: these map to internal ids
        const SRF_ITEM_STEP_TYPE = {
            TME: 1,
            ATME: 2,
            GIE: 3,
            FEEDER: 4
        }
        // @@HARDCODED @@GO-LIVE :: these map to internal ids
        const SRF_ITEM_REQUEST_TYPE = {
            INSTALL: 1,
            REMOVE: 2,
            SWAP: 3
        }
        // @@HARDCODED @@GO-LIVE :: these map to internal ids (customrecord_twc_lic_mech)
        const SRF_LICENCE_MECHANISM = {
            Online: 1,
            Traditional: 2
        }
        // @@HARDCODED @@GO-LIVE :: these map to internal ids
        const SRF_STATUS = {
            Draft: 11,
            Submitted: 1,
            UnderReview: 2,
            FeedbackIssued: 3,
            Resubmitted: 4,
            SRFApproved: 5,
            LicenceRequested: 6,
            LicenceIssued: 8,
            LicenceSigned: twcConfig.SB ? 12 : 101,
            LicenceExecuted: 9,
            SRFCancelled: 10,
            Completed: twcConfig.SB ? 13 : 201
        }
        // @@REVIEW: these could be on the status table since we have one
        const SRF_STATUS_STYLE = {
            Draft: { color: 'white', backgroundColor: 'silver' },
            Submitted: { color: 'white', backgroundColor: 'olive' },
            UnderReview: { color: 'white', backgroundColor: 'orange', name: 'Under Review' },
            FeedbackIssued: { color: 'white', backgroundColor: 'magenta', name: 'Feedback Issued' },
            Resubmitted: { color: 'white', backgroundColor: 'olive', name: 'Re-Submitted' },
            SRFApproved: { color: 'blue', backgroundColor: 'lime', name: 'SRF Approved' },
            LicenceRequested: { color: 'white', backgroundColor: 'steelblue', name: 'License Requested' },
            LicenceIssued: { color: 'white', backgroundColor: 'blue', name: 'License Issued' },
            LicenceSigned: { color: 'blue', backgroundColor: 'lime', name: 'License Signed' },
            LicenceExecuted: { color: 'white', backgroundColor: 'green', name: 'License Executed' },
            SRFCancelled: { color: 'white', backgroundColor: 'red', name: 'SRF Cancelled' },
            Completed: { color: 'lime', backgroundColor: 'green', name: 'Completed' }
        }
        function getSrfStatusName(srfStatusNumber) {
            if (!srfStatusNumber) { srfStatusNumber = 11; }
            for (var k in SRF_STATUS) {
                if (SRF_STATUS[k] == srfStatusNumber) { return k; }
            }
        }
        function getSrfStatusStyle(srfStatusNumber) {
            if (!srfStatusNumber) { srfStatusNumber = 11; }
            var style = null;
            if (isNaN(parseInt(srfStatusNumber))) {
                style = SRF_STATUS_STYLE[srfStatusNumber.replaceAll(' ', '')];
            } else {
                style = SRF_STATUS_STYLE[getSrfStatusName(srfStatusNumber)];
            }
            if (!style) {
                style = { color: 'red', backgroundColor: 'silver' };
            }
            return style;
        }
        function getSrfStatusHtml(srfStatusNumber, spanClass) {
            if (!srfStatusNumber) { srfStatusNumber = 11; }
            var statusName = getSrfStatusName(srfStatusNumber);
            if (isNaN(parseInt(srfStatusNumber))) {
                statusName = srfStatusNumber;
            }
            var statusStyle = getSrfStatusStyle(statusName);
            return `
                <span class="${spanClass ? spanClass : 'twc-record-status'}" style="color: ${statusStyle.color}; background-color: ${statusStyle.backgroundColor};" >
                    ${statusStyle.name || statusName}
                </span>
            `
        }
        // @@NOTE: 'Works Permitted' flag (client request): set when TL enters the Works Permitted Date on the SRF Workflow
        //         tells customers / contractors they can submit the Construction SAF (on Radix this was an SRF status, on Nexus the status tracks the licence)
        //         worksPermittedDate: yyyy-MM-dd (or empty = no flag)
        function getSrfWorksPermittedHtml(worksPermittedDate, spanClass) {
            if (!worksPermittedDate) { return ''; }
            var dateText = worksPermittedDate;
            var dateParts = worksPermittedDate.split('-');
            if (dateParts.length == 3) { dateText = `${dateParts[2]}/${dateParts[1]}/${dateParts[0]}`; }
            return `<span class="${spanClass ? spanClass : 'twc-record-status'}" style="color: white; background-color: darkgreen; white-space: nowrap;" title="Works Permitted on ${dateText}">Works Permitted</span>`;
        }


        // @@HARDCODED @@GO-LIVE :: these map to internal ids (customrecord_twc_package, equipment field custrecord_twc_equip_package)
        const EQ_PACKAGE = {
            Yes: 1,
            No: 2
        }

        // @@HARDCODED @@GO-LIVE :: these map to internal ids
        const SDS_STATUS = {
            Draft: 1,
            Current: 2,
            Superseded: 3,
            // @@HARDCODED @@GO-LIVE :: 'Cancelled' value on customrecord_twc_sds_status (SRF cancelled at a licence stage, oTWC_srfWorkflowEngine.js: cancelSrf)
            Cancelled: 4
        }

        // @@HARDCODED @@GO-LIVE :: these map to internal ids
        const SRF_REVIEW_STATUS = {
            Approved: 1,
            FeedbackIssued: 2
        }

        // @@HARDCODED @@GO-LIVE :: these map to internal ids
        const SRF_DEFAULT_FILE_TYPE = {
            id: twcConfig.SB ? 12 : 109,     // SRF Attachment
            status: 5   // N/A
        }


        // @@HARDCODED @@GO-LIVE :: these map to internal ids
        const SAF_STATUS = {
            Pending: 1,
            Approved: 2,
            Rejected: 3,
            PartiallyComplete: 4,
            Complete: 5,
            Cancelled: 6,
            AwaitingPhotos: 7,
            PhotosReceived: 8,
            // @@HARDCODED @@GO-LIVE :: 'Feedback Issued' (replaces 'Rejected', which is kept only for old SAFs): TL sends the SAF back to the submitter with a comment, the submitter can edit and re-submit
            FeedbackIssued: twcConfig.SB ? 9 : 101
        }
        // @@TOD: these could be on the status table since we have one
        const SAF_STATUS_STYLE = {
            Pending: { color: 'white', backgroundColor: 'olive' },
            Approved: { color: 'white', backgroundColor: 'limegreen' },
            Rejected: { color: 'white', backgroundColor: 'red' },
            PartiallyComplete: { color: 'blue', backgroundColor: 'yellow' },
            Complete: { color: 'white', backgroundColor: 'green' },
            Cancelled: { color: 'white', backgroundColor: 'silver' },
            AwaitingPhotos: { color: 'white', backgroundColor: 'orange' },
            PhotosReceived: { color: 'mediumblue', backgroundColor: 'limegreen' },
            FeedbackIssued: { color: 'white', backgroundColor: 'crimson' },
        }
        function getSafStatusName(safStatusNumber, asObject) {
            if (!safStatusNumber) { safStatusNumber = 1; }
            for (var k in SAF_STATUS) {
                if (SAF_STATUS[k] == safStatusNumber) {
                    if (asObject) {

                        // @@NOTE: a comment is mandatory when cancelling a SAF or issuing feedback (also enforced on the server: oTWC_siteAccessUtils.js editSafStatus). Rejected is no longer used
                        return { value: safStatusNumber, text: k, forceComment: safStatusNumber == SAF_STATUS.Rejected || safStatusNumber == SAF_STATUS.Cancelled || safStatusNumber == SAF_STATUS.FeedbackIssued }
                    }
                    return k;
                }
            }
        }
        function getSafStatusStyle(safStatusNumber) {
            if (!safStatusNumber) { safStatusNumber = 1; }
            if (isNaN(parseInt(safStatusNumber))) {
                return SAF_STATUS_STYLE[safStatusNumber.replaceAll(' ', '')];
            } else {
                return SAF_STATUS_STYLE[getSafStatusName(safStatusNumber)];
            }
        }
        function getSafStatusHtml(safStatusNumber, spanClass) {
            if (!safStatusNumber) { safStatusNumber = 1; }
            var statusName = getSafStatusName(safStatusNumber);
            if (isNaN(parseInt(safStatusNumber))) { statusName = safStatusNumber; }
            var statusStyle = getSafStatusStyle(statusName);
            return `
                <span class="${spanClass ? spanClass : 'twc-record-status'}" style="color: ${statusStyle.color}; background-color: ${statusStyle.backgroundColor};" >
                    ${statusName}
                </span>
            `
        }


        const SAF_TIME_BLOCKS = 'customrecord_twc_tm_blk_opt';

        // @@HARDCODED @@GO-LIVE :: these map to internal ids
        const SAF_TIME_BLOCK = {
            A_8_TO_10: 1,
            B_10_TO_12: 2,
            C_12_TO_15: 3,
            D_15_TO_18: 4,
        }
        function getTimeBlockTimeRange(timeBlockId) {
            var range = { start: '', end: '' };
            if (timeBlockId == SAF_TIME_BLOCK.A_8_TO_10) {
                range.start = '08:00';
                range.end = '10:00';
            } else if (timeBlockId == SAF_TIME_BLOCK.B_10_TO_12) {
                range.start = '10:00';
                range.end = '12:00';
            } else if (timeBlockId == SAF_TIME_BLOCK.C_12_TO_15) {
                range.start = '12:00';
                range.end = '15:00';
            } else if (timeBlockId == SAF_TIME_BLOCK.D_15_TO_18) {
                range.start = '15:00';
                range.end = '18:00';
            }
            return range;
        }

        // @@HARDCODED @@GO-LIVE :: these map to internal ids
        const TKT_STATUS = {
            New: 1,
            Assessed: 2,
            Resolved: 3,
            Cancelled: 4,
            InProgress: twcConfig.SB ? 5 : 101
        }

        const TKT_STATUS_STYLE = {
            New: { color: 'white', backgroundColor: 'silver' },
            Assessed: { color: 'white', backgroundColor: 'orange' },
            Resolved: { color: 'white', backgroundColor: 'green' },
            Cancelled: { color: 'maroon', backgroundColor: 'yellow' },
            InProgress: { color: 'white', backgroundColor: 'blue' },
        }
        function getTktStatusName(tktStatusNumber, asObject) {
            if (!tktStatusNumber) { tktStatusNumber = 1; }
            for (var k in TKT_STATUS) {
                if (TKT_STATUS[k] == tktStatusNumber) {
                    return k;
                }
            }
        }
        function getTktStatusStyle(tktStatusNumber) {
            if (!tktStatusNumber) { tktStatusNumber = 1; }
            if (isNaN(parseInt(tktStatusNumber))) {
                return TKT_STATUS_STYLE[tktStatusNumber.replaceAll(' ', '')];
            } else {
                return TKT_STATUS_STYLE[getTktStatusName(tktStatusNumber)];
            }
        }
        function getTktStatusHtml(tktStatusNumber, spanClass) {
            if (!tktStatusNumber) { tktStatusNumber = 1; }
            var statusName = getTktStatusName(tktStatusNumber);
            if (isNaN(parseInt(tktStatusNumber))) { statusName = tktStatusNumber; }
            var statusStyle = getTktStatusStyle(statusName);
            return `
                <span class="${spanClass ? spanClass : 'twc-record-status'}" style="color: ${statusStyle.color}; background-color: ${statusStyle.backgroundColor};" >
                    ${statusName}
                </span>
            `
        }

        // @@HARDCODED @@GO-LIVE :: these map to internal ids
        const TKT_PRIORITY = {
            None: 0,
            Urgent: 1,
            High: 2,
            Medium: 3,
            Low: 4,
            Monitored: 5,
            UTS: 6,
            Corrective_Action: 7
        };

        const TKT_PRIORITY_STYLE = {
            None: { color: 'white', backgroundColor: 'silver' },
            Urgent: { color: 'white', backgroundColor: 'red' },
            High: { color: 'white', backgroundColor: 'orange' },
            Medium: { color: 'black', backgroundColor: 'yellow' },
            Low: { color: 'black', backgroundColor: 'limegreen' },
            Monitored: { color: 'white', backgroundColor: 'blue' },
            UTS: { color: 'white', backgroundColor: 'purple' },
            Corrective_Action: { color: 'white', backgroundColor: 'darkcyan' }
        };

        function getTktPriorityName(tktPriorityNumber) {
            if (!tktPriorityNumber) { tktPriorityNumber = 0; }

            for (var k in TKT_PRIORITY) {
                if (TKT_PRIORITY[k] == tktPriorityNumber) {
                    return k;
                }
            }
        }

        function getTktPriorityStyle(tktPriorityNumber) {
            if (!tktPriorityNumber) { tktPriorityNumber = 0; }

            if (isNaN(parseInt(tktPriorityNumber))) {
                return TKT_PRIORITY_STYLE[tktPriorityNumber];
            } else {
                return TKT_PRIORITY_STYLE[getTktPriorityName(tktPriorityNumber)];
            }
        }

        function getTktPriorityHtml(tktPriorityNumber, spanClass) {
            if (!tktPriorityNumber) { tktPriorityNumber = 0; }
            var priorityName = getTktPriorityName(tktPriorityNumber);
            if (isNaN(parseInt(tktPriorityNumber))) {
                priorityName = tktPriorityNumber;
            }

            var priorityStyle = getTktPriorityStyle(priorityName);
            return `
                <span class="${spanClass ? spanClass : 'twc-record-status'}"
                    style="color: ${priorityStyle.color}; background-color: ${priorityStyle.backgroundColor};">
                    ${priorityName}
                </span>
            `;
        }






        function getYesNoOptions() {
            return [{ value: 'T', text: 'Yes' }, { value: 'F', text: 'No' }]
        };

        function getNsTable(tableId) {
            return twcConfig.getNsTable(tableId);
        }



        function getCustomTableFields(recordType) {
            return twcConfig.getFields(recordType);
        }

        function getLookUpTableValues(recordType, additionalFilters, orderByField) {
            var idField = 'id'; var nameField = 'name'; var isInactive = "and isinactive = 'F'";
            if (!recordType.startsWith('customrecord')) {
                var nsTable = getNsTable(recordType);
                idField = nsTable.pk;
                nameField = nsTable.nameField;
                if (!nsTable.isInactive) { isInactive = ''; }
            }
            return coreSQL.run(`select ${idField} as value, ${nameField} as text from ${recordType} where 1 = 1 ${isInactive} ${additionalFilters || ''} order by ${orderByField || nameField}`);
        }

        function getSiteNames(userInfo) {
            var siteNames = [];

            var whereClause = '';
            if (!userInfo.isEmployee) {
                whereClause = `and custrecord_twc_site_public in (${PUBLIC_FLAG.Yes})`
            }

            coreSQL.each(`select id as value, name as text, ${twcSite.Fields.SITE_NAME} as site_name, ${twcSite.Fields.SITE_ID} as site_id from ${twcSite.Type} where isinactive = 'F' ${whereClause} order by ${twcSite.Fields.SITE_NAME}`, s => {
                s.text_render = `${s.site_name} <span style="color: var(--accent-fore-color)">${s.site_id}</span>`
                siteNames.push(s);
            });
            return siteNames
        }

        function getSiteTypes() {
            return getLookUpTableValues('customrecord_twc_site_type');
        }

        function getSiteLevels() {
            return getLookUpTableValues('customrecord_twc_site_level');
        }

        function getCounties() {
            return getLookUpTableValues('state', "and country = 'IE'");
        }

        function getCurrencies() {
            return getLookUpTableValues('currency');
        }

        // @@NOTE: 'Modified Antenna Location' options (OSSMTWC - SRF Item Location Type), used by SRF items and equipment. Inactive values (Mast, Monopole, Pole) are excluded
        function getSrfItemLocationTypes() {
            return getLookUpTableValues('customrecord_twc_srf_itm_loc_type');
        }

        function getVoltageTypes() {
            return getLookUpTableValues('customrecord_twc_equip_voltage_type', null, 'custrecord_twc_equip_voltage_type_sort');
        }

        function getSrfRevenueImpact() {
            return getLookUpTableValues('customrecord_twc_srf_revenue_impact', null, 'custrecord_twc_srf_revenue_impact_sort');
        }

        function getRegions() {
            return getLookUpTableValues('customrecord_twc_region');
        }

        function getPortfolios() {
            return getLookUpTableValues('customrecord_twc_site_portfolio');
        }

        function getSrfTypes() {
            return getLookUpTableValues('customrecord_twc_srf_type', null, 'custrecord_twc_srf_type_sort');
        }

        function getSrfItemTypeOpts(userInfo) {
            if (userInfo.isEmployee) { return getLookUpTableValues('customrecord_twc_srf_itm_typ_opt'); }
            return coreSQL.run(`select id as value, name as text from customrecord_twc_srf_itm_typ_opt where isinactive = 'F' and NVL(custrecord_twc_srf_itm_typ_opt_tl_only, 'F') = 'F' order by name`)
        }

        function getSafStatus() {
            return getLookUpTableValues('customrecord_twc_saf_status');
        }

        function getSafTypes(options, includeTLOnly) {

            var allowedTypes = null;
            if (options?.siteId) {
                allowedTypes = coreSQL.first(`
                    select  st.custrecord_twc_infra_saf_sts_types as types
                    from    customrecord_twc_site s
                    join    customrecord_twc_infra_saf_sts st on st.id = s.custrecord_twc_site_saf_status
                    where   s.id = ${options.siteId}
                    ${includeTLOnly ? '' : "and NVL(st.custrecord_twc_infra_saf_sts_tl_only, 'F') = 'F'"}
                `);
                if (allowedTypes?.types) {
                    allowedTypes = allowedTypes.types.split(',').map(i => { return parseInt(i.trim()); })
                } else {
                    allowedTypes = [];
                }
                if (!allowedTypes) {
                    allowedTypes = [];
                }
            }

            //throw new Error(JSON.stringify(allowedTypes))

            var safTypes = [];
            coreSQL.each(`select id as value, name as text,	custrecord_twc_saf_type_require_srf as requires_srf from customrecord_twc_saf_type where isinactive='F' order by custrecord_twc_saf_type_sort`, t => {
                if (allowedTypes) {
                    if (allowedTypes.indexOf(t.value) < 0) { return; }
                }
                safTypes.push(t);
            });


            return safTypes;

        }

        function getSafType(id) {

            return coreSQL.first(`
                select  id as value, name as text, custrecord_twc_saf_type_require_srf as requires_srf 
                from    customrecord_twc_saf_type 
                where   isinactive='F'
                and     id = ${id || 0}
            `);

        }


        function getSafImages(options) {
            return getSafFiles(options, 'image')
        }

        function getSafFiles(options, type) {
            var fileTypeFilter = `
                and ${twcFile.Fields.RECORD_TYPE} = 'customrecord_twc_saf'
                and ${twcFile.Fields.RECORD_ID} = ${options.id}
            `;
            if (type == 'image') {
                fileTypeFilter += `AND t.custrecord_twc_file_type_image = 'T'`;
            } else if (type == 'contractor') {
                fileTypeFilter += `AND (t.custrecord_twc_file_type_hs = 'T' OR t.custrecord_twc_file_type_method = 'T' OR t.custrecord_twc_file_type_insurance = 'T')`;
            }
            return getFiles({ filters: fileTypeFilter });
        }

        function getSafContractorFiles(options) {
            var fileIds = options['custrecord_twc_saf_method_statement'] || '';
            if (fileIds && options['custrecord_twc_saf_health_safety']) { fileIds += ',' }
            fileIds += options['custrecord_twc_saf_health_safety'] || ''    //@@NOTE : added || '' to fix issue with null value getting appended to fileIds
            if (!fileIds) { return []; }
            return getFiles({ filters: { 'f.id': { op: 'in', value: `(${fileIds})` } } })
        }



        function getTktImages(options, isCompletionImg) {
            return getTktFiles(options, 'image', isCompletionImg)
        }

        function getTktFiles(options, type, isCompletionImg) {
            if (options.id == 'undefined' || options.id == undefined) {
                options.id = 0
            }
            var fileTypeFilter = `
                and ${twcFile.Fields.RECORD_TYPE} = 'customrecord_twc_trbl_tkt'
                and ${twcFile.Fields.RECORD_ID} = ${options.id}
            `;
            if (type == 'image') {
                fileTypeFilter += `AND t.custrecord_twc_file_type_image = 'T'`;
                fileTypeFilter += ` AND NVL(t.custrecord_twc_file_type_completion_img, 'F') = '${isCompletionImg}'`;;
            }

            return getFiles({ filters: fileTypeFilter });

        }

        function getTktResolutionFiles(options) {
            var fileIds = options['custrecord_twc_trbl_tkt_res_files'] || '';
            if (!fileIds || !fileIds.trim()) { fileIds = '0'; }
            return getFiles({ filters: { 'f.id': { op: 'in', value: `(${fileIds})`, 'customrecord_twc_file': FILE_STATUS.Approved } } })
        }

        function getFilePreviewLink(file_id, id) {
            return `<div style="text-align: center;"><span class="twc-clickable twc-preview-file" data-twc-file="${id || ''}" data-file="${file_id}" style="width: 100%;">${twcIcons.get('download', 16)}</span></div>`
        }
        function getFileDeleteLink(file_id, id) {
            return `<div style="text-align: center;"><span class="twc-clickable twc-delete-file" data-twc-file="${id || ''}" data-file="${file_id}" style="width: 100%;">${twcIcons.get('trash', 16, 'red')}</span></div>`
        }

        function getFiles(options) {
            var fileTypeFields = '';
            for (var k in twcFileType.Fields) {
                fileTypeFields += `, t.${twcFileType.Fields[k]}`
            }
            var sql = `
                select  f.id, ${twcFile.Fields.FILE} as file_id, TO_CHAR(f.created, 'yyyy-MM-dd HH:mi') as created, f.name, f.id as value, f.name as text, 
                        ${twcFile.Fields.R_TYPE}, BUILTIN.DF(${twcFile.Fields.R_TYPE}) as ${twcFile.Fields.R_TYPE}_name, 
                        ${twcFile.Fields.STATUS}, BUILTIN.DF(${twcFile.Fields.STATUS}) as ${twcFile.Fields.STATUS}_name, 
                        ${twcFile.Fields.REVISION}, ${twcFile.Fields.UPLOADED_BY}, BUILTIN.DF(${twcFile.Fields.UPLOADED_BY}) as ${twcFile.Fields.UPLOADED_BY}_name,
                        ROUND(${twcFile.Fields.FILE_SIZE} / 1048576, 2) as file_size_mb, 
                        BUILTIN.DF(${twcFile.Fields.R_TYPE}) as type, 
                        ${twcFile.Fields.DESCRIPTION}, 
                        ${fileTypeFields}
                from    ${twcFile.Type} f
                join    ${twcFileType.Type} t on t.id = f.${twcFile.Fields.R_TYPE}
                where   f.isinactive = 'F'
            `;

            if (options.filters) {
                if (options.filters.constructor.name == 'String') {
                    sql += options.filters;
                } else {
                    for (var f in options.filters) {
                        var fileId = f;
                        if (f == 'recordType') { fileId = twcFile.Fields.RECORD_TYPE; }
                        if (f == 'recordId') { fileId = twcFile.Fields.RECORD_ID; }
                        if (options.filters[f].op !== undefined) {
                            sql += `and ${fileId} ${options.filters[f].op} ${options.filters[f].value}`;
                        } else {
                            sql += `and ${fileId} = '${options.filters[f]}'`;
                        }
                    }
                }
            }

            sql += ` order by BUILTIN.DF(${twcFile.Fields.R_TYPE}), f.name`;

            var files = [];
            coreSQL.each(sql, f => {
                f.preview_link = getFilePreviewLink(f.file_id, f.id);
                f.delete_link = getFileDeleteLink(f.file_id, f.id);
                files.push(f)
            })

            return files;
        }


        function getCompanies(options) {
            //
            // @@NOTE: the accreditation status field is maintained by a task, no need to check each date and stuff
            var additionalFilters = `
                and c.custrecord_twc_co_accred_status in ( ${COMPANY_ACCREDITATION_STATUS.Accredited},${COMPANY_ACCREDITATION_STATUS.ToBeRenewed} )
            `

            if (options.isCustomer) {
                options.customer = options.companyProfile.id;
            } else if (options.isVendor) {
                options.vendor = options.companyProfile.id;
            }

            var sql = '';
            if (options.srf) {
                // @@NOTE: for SRF the accreditation status does not apply
                additionalFilters = '';
                if (options.includeContractors) {
                    // @@NOTE: SRF locator 'Submitter Company' filter (getCompaniesSrf): customers OR contractors (an SRF can be submitted by a contractor on behalf of a customer)
                    additionalFilters += ` and (c.custrecord_twc_cus_flag = ${CUSTOMER_FLAG.Customer} or c.custrecord_twc_con_flag = ${CONTRACTOR_FLAG.Contractor}) `
                } else {
                    additionalFilters += ` and c.custrecord_twc_cus_flag = ${CUSTOMER_FLAG.Customer} `
                }

                if (!options.isEmployee) {
                    var agentPasses = [];
                    if (options.companyProfile.isVendor) {

                        agentPasses = coreSQL.first(`select custrecord_twc_prof_agent_passes as agent_passes from customrecord_twc_prof where id = ${options.profile}`)?.agent_passes?.split(',') || [];
                    }
                    if (options.companyProfile.isCustomer) {

                        agentPasses.push(options.srf.custrecord_twc_srf_cust || options.companyProfile.id)
                    }

                    if (agentPasses.length == 0) { throw new Error('You cannot enter SRF/SAF'); }
                    additionalFilters += ` and c.id in (${agentPasses.join(',')}) `;
                }

                sql = `
                    select  c.id as value, c.name as text
                    from    customrecord_twc_company c
                    where   c.isinactive = 'F'
                    ${additionalFilters}
                    order by LOWER(c.name)
                `;

                //throw new Error(sql)

                return coreSQL.run(sql);
            }


            if (options.vendor) {
                if (options.type == 'C') {
                    // @@NOTE: here we want to select customers the given vendor can work on behalf of

                    var sqlUnion = '';
                    if (options.isBoth) {
                        sqlUnion = `
                            UNION

                            select  distinct c.id as value, c.name as text
                            from    customrecord_twc_company c
                            where   c.isinactive = 'F'
                            and     c.id = ${options.companyProfile.id}
                            ${additionalFilters}

                        `
                    }

                    sql = `
                        select  *
                        from    (
                            select  distinct c.id as value, c.name as text
                            from    customrecord_twc_company c 
                            left join customrecord_twc_acl acl on c.id = acl.custrecord_twc_acl_cust and c.custrecord_twc_cus_flag = ${CUSTOMER_FLAG.Customer}
                            where   c.isinactive = 'F'
                            and     (
                                    acl.custrecord_twc_acl_cont = ${options.vendor}
                                or c.id = ${options.vendor}
                            )
                            AND c.id <> ${options.vendor}
                            ${additionalFilters}

                            ${sqlUnion}
                        )
                        order by LOWER(text)
                    `
                } else {
                    // @@NOTE: here we want to select sub-contractors the given vendor can use
                    sql = `
                        select *
                        from (
                            select  c.id as value, c.name as text
                            from    customrecord_twc_company c
                            where   c.id = ${options.vendor}
                            ${additionalFilters}

                            UNION

                            select  distinct c.id as value, c.name as text
                            from    customrecord_twc_ascl acl
                            join    customrecord_twc_company c on c.id = acl.custrecord_twc_acl_sub_contractor and c.custrecord_twc_con_flag in (${CONTRACTOR_FLAG.Contractor}, ${CONTRACTOR_FLAG.SubContractor})
                            where   c.isinactive = 'F'
                            and     acl.custrecord_twc_acl_contractor = ${options.vendor}
                            ${additionalFilters}
                        )
                        order by LOWER(text)
                    `;

                }

            } else if (options.customer) {
                if (options.type == 'C') {
                    // @@NOTE: here we want to select only the logged in customer
                    sql = `
                        select  distinct c.id as value, c.name as text
                        from    customrecord_twc_company c
                        where   c.isinactive = 'F'
                        and     c.id = ${options.customer}
                        ${additionalFilters}
                        order by LOWER(c.name)
                    `;
                } else {
                    // @@NOTE: here we want to select only vendors this customer can use
                    sql = `
                        select *
                        from  (
                            select  distinct c.id as value, c.name as text
                            from    customrecord_twc_acl acl
                            join    customrecord_twc_company c on c.id = acl.custrecord_twc_acl_cont and c.custrecord_twc_con_flag = ${CONTRACTOR_FLAG.Contractor}
                            where   c.isinactive = 'F'
                            and     acl.custrecord_twc_acl_cust = ${options.customer}
                            ${additionalFilters}

                            UNION

                            select  c.id as value, c.name as text
                            from    customrecord_twc_company c
                            where   c.id = ${options.customer}
                            ${additionalFilters}
                        )

                        order by LOWER(text)
                    `
                }
            } else {


                if (options.cid) {
                    additionalFilters += `and	id = ${options.cid}`;
                } else {
                    if (options.type == 'C') {
                        additionalFilters += `and	custrecord_twc_cus_flag = ${CUSTOMER_FLAG.Customer}`;
                    } else {
                        additionalFilters += `and	custrecord_twc_con_flag = ${CONTRACTOR_FLAG.Contractor}`;
                    }
                }

                sql = `
                    select  c.id as value, c.name as text
                    from    customrecord_twc_company c
                    where   c.isinactive = 'F'
                    ${additionalFilters}
                    order by LOWER(c.name)
                `;

            }

            // throw new Error(sql);
            try {
                return coreSQL.run(sql);
            } catch (error) {
                throw new Error(error.message + '<hr />' + sql);
            }



        }

        function getCustomers(userInfo, options) {

            var o = JSON.parse(JSON.stringify(userInfo));
            if (options) { for (var k in options) { o[k] = options[k]; } }
            o.type = 'C';
            return getCompanies(o);
        }

        function getVendors(userInfo, options) {
            var o = JSON.parse(JSON.stringify(userInfo));
            if (options) { for (var k in options) { o[k] = options[k]; } }
            o.type = 'V';
            return getCompanies(o);
        }

        function getCompaniesSrf(userInfo) {
            var o = JSON.parse(JSON.stringify(userInfo));
            o.srf = true;
            o.includeContractors = true;
            return getCompanies(o);
        }


        function getProfiles(options) {
            var filters = '';
            if (options.company) {
                // @@NOTE: include profiles linked to the company (customrecord_twc_profilec) as well as the ones with the company as home company
                filters = `where ${twcProfileCompany.getProfileCompanyWhere(options.company)}`
            } else if (options.id) {
                if (Array.isArray(options.id)) {
                    if (options.id.length == 0) { return []; }
                    filters = `where id in (${options.id.join(',')})`;
                } else {
                    filters = `where id = ${options.id || 0}`
                }
            } else {
                filters = `where 1 = 1`;
            }
            var sql = `
                select  id as value, name as text, name || ' <span style="color: silver; font-style: italic;">[' || custrecord_twc_prof_position || ']</span>' as text_render,
                        custrecord_twc_prof_phone as phone, custrecord_twc_prof_email as email,
                        custrecord_twc_prof_accred_status as accreditation_status, BUILTIN.DF(custrecord_twc_prof_accred_status) as accreditation_status_name,
                        (case when ${PROFILE_CERT_FIELD.SAFE_PASS.field} = ${NO_ACTIVE_EXPIRED.Active} then 'T' else 'F' end) as valid_safe_pass,
                        (case when ${PROFILE_CERT_FIELD.CLIMBER.field} = ${NO_ACTIVE_EXPIRED.Active} then 'T' else 'F' end) as valid_climb_cert,
                        (case when ${PROFILE_CERT_FIELD.RESCUE.field} = ${NO_ACTIVE_EXPIRED.Active} then 'T' else 'F' end) as valid_rescue_cert,
                        (case when ${PROFILE_CERT_FIELD.ROOFTOP.field} = ${NO_ACTIVE_EXPIRED.Active} then 'T' else 'F' end) as valid_rooftop_cert,
                        (case when ${PROFILE_CERT_FIELD.ELECTRICAL.field} = ${NO_ACTIVE_EXPIRED.Active} then 'T' else 'F' end) as valid_elec_cert,
                        (case when ${PROFILE_CERT_FIELD.RF.field} = ${NO_ACTIVE_EXPIRED.Active} then 'T' else 'F' end) as valid_rf_cert,
                        (case when ${PROFILE_CERT_FIELD.DRONE.field} = ${NO_ACTIVE_EXPIRED.Active} then 'T' else 'F' end) as valid_drone_cert,
                        TO_CHAR(${PROFILE_CERT_FIELD.SAFE_PASS.fieldEx}, 'yyyy-MM-dd') as safe_pass_exp,
                        TO_CHAR(${PROFILE_CERT_FIELD.CLIMBER.fieldEx}, 'yyyy-MM-dd') as climber_exp,
                        TO_CHAR(${PROFILE_CERT_FIELD.RESCUE.fieldEx}, 'yyyy-MM-dd') as rescue_exp,
                        TO_CHAR(${PROFILE_CERT_FIELD.ROOFTOP.fieldEx}, 'yyyy-MM-dd') as rooftop_exp,
                        TO_CHAR(${PROFILE_CERT_FIELD.ELECTRICAL.fieldEx}, 'yyyy-MM-dd') as elec_exp,
                        TO_CHAR(${PROFILE_CERT_FIELD.RF.fieldEx}, 'yyyy-MM-dd') as rf_exp,
                        TO_CHAR(${PROFILE_CERT_FIELD.DRONE.fieldEx}, 'yyyy-MM-dd') as drone_exp,
                        custrecord_twc_prof_co_desig_cont as designated_contact
                from    customrecord_twc_prof
                ${filters}
                and     isinactive = 'F'
            `
            if (options.filters) {
                for (var f in options.filters) {
                    if (options.filters[f].op !== undefined) {
                        sql += `and ${f} ${options.filters[f].op} ${options.filters[f].value}`;
                    } else {
                        sql += `and ${f} = '${options.filters[f]}'`;
                    }
                }
            }

            sql += ' order by name';

            var designatedContactList = coreSQL.run(`select id, name, custrecord_twc_comp_des_contact_sign as can_sign from customrecord_twc_comp_des_contact`);

            var profiles = [];
            coreSQL.each(sql, p => {
                var attendAs = getAttendAs(p, options.date);
                if (options.canAttend && attendAs.length == 0) { return; }

                var attendAsText = '';
                core.array.each(attendAs, a => {
                    if (attendAsText) { attendAsText += ', '; }
                    attendAsText += `${a.text} [${a.exp}]`;
                })

                var designatedContacts = p.designated_contact;
                if (designatedContacts) {
                    designatedContacts = designatedContacts.split(',').map(i => { return parseInt(i.trim()) });
                    designatedContacts = designatedContactList.filter(i => { return designatedContacts.indexOf(i.id) >= 0; })
                } else {
                    designatedContacts = [];
                }


                profiles.push({
                    value: p.value,
                    text: p.text,
                    text_render: p.text_render,
                    phone: p.phone,
                    email: p.email,
                    attendAs: attendAs,
                    attendAsText: attendAsText,
                    designatedContacts: designatedContacts,
                    // designatedContacts: designatedContacts,
                    // designated_contact: p.designated_contact
                })
            })
            return profiles;
        }

        function getSafIds() {
            return coreSQL.run(`select id as value, name as text from customrecord_twc_saf where 1 = 1 order by id`)
        }

        function getSrfStatus() {
            return getLookUpTableValues('customrecord_twc_srf_status');
        }

        function getSrfIds() {
            return getLookUpTableValues('customrecord_twc_srf');
        }

        function getEquipmentIds() {
            return coreSQL.run(`select id as value, name as text from customrecord_twc_equip where 1 = 1 order by id`)
        }
        function getEquipmentStatus() {
            return getLookUpTableValues('customrecord_twc_equip_install_status');
        }
        function getEquipmentClass() {
            return coreSQL.run(`select id as value, name as text from customrecord_twc_eq_class where 1 = 1 order by id`)
        }


        function getSafTimeBlocks(siteId) {
            return coreSQL.run(`select id as value, name as text from ${SAF_TIME_BLOCKS} order by id`);
        }

        function getSafReviewers(options) {
            return coreSQL.run(`
                select  p.id as value, p.name as text 
                from    employee e
                join    customrecord_twc_prof p on p.custrecord_twc_prof_username = e.id
                where   e.isinactive = 'F' 
                and     p.isinactive = 'F' 
                order by e.entityid
            `)
        }

        function getSafDropDown(userInfo) {
            var whereClause = 'where 1 = 1 ';
            if (userInfo.companyProfile?.isBoth) {
                whereClause += `and (
                       custrecord_twc_saf_primary_contractor = ${userInfo.companyProfile.id || 0}
                    or custrecord_twc_saf_customer = ${userInfo.companyProfile.id || 0}
                )`;
            } else if (userInfo.companyProfile?.isVendor) {
                whereClause += `and custrecord_twc_saf_primary_contractor = ${userInfo.companyProfile.id || 0}`;
            } else if (userInfo.companyProfile?.isCustomer) {
                whereClause += `and custrecord_twc_saf_customer = ${userInfo.companyProfile.id || 0}`;
            }
            // @@NOTE: this is the 'S.A.F.' re-use drop down (data/oTWC_safUI.js: Step 1), Issue 123: only the SAFs raised by the user's company can be re-used
            whereClause += twcConfig.getSafRaisedByUserCompanyFilter(userInfo, 'saf');

            var siteSafs = [];
            coreSQL.each(`
                select  saf.id as value, saf.name, BUILTIN.DF(saf.custrecord_twc_saf_type) as type, saf.custrecord_twc_saf_start_time_block as date, c.name as customer,
                        BUILTIN.DF(saf.custrecord_twc_saf_site) as site
                from    customrecord_twc_saf saf
                join    customrecord_twc_company c on c.id = saf.custrecord_twc_saf_customer
                ${whereClause}
                order by saf.custrecord_twc_saf_start_time_block desc
            `, saf => {
                siteSafs.push({
                    value: saf.value,
                    text: `${saf.name} [${saf.date}] ${saf.customer} @ ${saf.site}`,
                    text_render: `<b>${saf.name}</b> [${saf.date}] <i>${saf.customer}</i> @ ${saf.site}`,
                })
            })
            return siteSafs;
        }

        function getSrfDropDown(options) {
            //throw new Error(JSON.stringify(core.utils.classToObject( options)))
            var siteSrfs = [];
            coreSQL.each(`
                select  srf.id as value, srf.name, BUILTIN.DF(srf.custrecord_twc_srf_type) as type, srf.custrecord_twc_srf_app_date as date, c.name as customer,
                        BUILTIN.DF(srf.custrecord_twc_srf_site) as site, TO_CHAR(srf.custrecord_twc_srf_permit_date, 'DD/MM/YYYY') as work_permitted_date
                from    customrecord_twc_srf srf
                join    customrecord_twc_company c on c.id = srf.custrecord_twc_srf_cust
                where   srf.custrecord_twc_srf_site = ${options.siteId}
                and     srf.custrecord_twc_srf_cust = ${options.customer}
                and     srf.custrecord_twc_srf_permit_date is not null
                and     exists (select 1 from customrecord_twc_eq_action ea where ea.custrecord_twc_eq_action_srf = srf.id and ea.custrecord_twc_eq_action_sts = ${EQ_ACTION_STATUS.Pending})
                order by srf.id desc
            `, srf => {
                // @@NOTE: SRF number @ site only (client request): the application date (custrecord_twc_srf_app_date) is never set by the portal (it showed [null]) and the customer is the SAF one
                //         ordered newest first (it was by application date, always empty)
                siteSrfs.push({
                    value: srf.value,
                    text: `${srf.name} @ ${srf.site}`,
                    text_render: `<b>${srf.name}</b> @ ${srf.site}`
                })
            })
            return siteSrfs;
        }

        function getSrfActions(options) {
            //var safFilter = (options.saf) ? `and custrecord_twc_eq_action_saf = ${options.saf}` : 'and custrecord_twc_eq_action_saf is null';
            var safFilter = (options.saf) ? `and custrecord_twc_eq_action_saf = ${options.saf}` : '';
            // @@NOTE: eq_tme_group / eq_make / eq_model: equipment TME Group (Issue 201, it was the parent TME) / make / model (client request, to identify the kit), also returned by getSafActions (same columns)
            var srfActions = [];
            coreSQL.each(`
                select  a.id as ea_id, a.custrecord_twc_eq_action_sts as custrecord_twc_saf_a_status, BUILTIN.DF(a.custrecord_twc_eq_action_sts) as custrecord_twc_saf_a_status_name,
                        custrecord_twc_srf_itm_srf,             BUILTIN.DF(custrecord_twc_srf_itm_srf) as custrecord_twc_srf_itm_srf_name, 
                        custrecord_twc_eq_action_saf,           BUILTIN.DF(custrecord_twc_eq_action_saf) as custrecord_twc_eq_action_saf_name,
                        a.custrecord_twc_eq_action_eq,          BUILTIN.DF(a.custrecord_twc_eq_action_eq) as custrecord_twc_eq_action_eq_name,
                        a.custrecord_twc_eq_action_type,        BUILTIN.DF(custrecord_twc_eq_action_type) as custrecord_twc_eq_action_type_name,
                        srfi.custrecord_twc_srf_itm_stype,      BUILTIN.DF(srfi.custrecord_twc_srf_itm_stype) as custrecord_twc_srf_itm_stype_name,
                        srfi.custrecord_twc_srf_itm_req_type,   BUILTIN.DF(srfi.custrecord_twc_srf_itm_req_type) as custrecord_twc_srf_itm_req_type_name,

                        case when a.custrecord_twc_eq_action_type = 2 then e.custrecord_twc_equip_type              else srfi.custrecord_twc_srf_itm_type               end as custrecord_twc_srf_itm_type, 
                        case when a.custrecord_twc_eq_action_type = 2 then BUILTIN.DF(e.custrecord_twc_equip_type)  else BUILTIN.DF(srfi.custrecord_twc_srf_itm_type)   end as custrecord_twc_srf_itm_type_name,                       
                        case when a.custrecord_twc_eq_action_type = 2 then e.custrecord_twc_equip_description       else srfi.custrecord_twc_srf_itm_desc               end as custrecord_twc_srf_itm_desc, 
                        case when a.custrecord_twc_eq_action_type = 2 then e.custrecord_twc_equip_length_mm         else srfi.custrecord_twc_srf_itm_length_mm          end as custrecord_twc_srf_itm_length_mm, 
                        case when a.custrecord_twc_eq_action_type = 2 then e.custrecord_twc_equip_width_mm          else srfi.custrecord_twc_srf_itm_width_mm           end as custrecord_twc_srf_itm_width_mm,
                        case when a.custrecord_twc_eq_action_type = 2 then e.custrecord_twc_equip_ht_depth_mm       else srfi.custrecord_twc_srf_itm_depth_mm           end as custrecord_twc_srf_itm_depth_mm,
                        case when a.custrecord_twc_eq_action_type = 2 then e.custrecord_twc_equip_ht_on_twr_m       else srfi.custrecord_twc_srf_itm_ht_on_twr          end as custrecord_twc_srf_itm_ht_on_twr,
                        case when a.custrecord_twc_eq_action_type = 2 then e.custrecord_twc_equip_azimuth           else srfi.custrecord_twc_srf_itm_azimuth            end as custrecord_twc_srf_itm_azimuth,
                        case when a.custrecord_twc_eq_action_type = 2 then e.custrecord_twc_equip_b_end             else srfi.custrecord_twc_srf_itm_b_end              end as custrecord_twc_srf_itm_b_end,
                        case when a.custrecord_twc_eq_action_type = ${EQ_ACTION_TYPE.Unlicence} then BUILTIN.DF(e.custrecord_twc_equip_opt_type) else BUILTIN.DF(srfi.custrecord_twc_srf_itm_type_opt) end as custrecord_twc_srf_itm_type_opt_name,

                        srfi.custrecord_twc_srf_itm_tme_srf as parent_srf_item,
                        srfi.id as srf_item,
                        e.custrecord_twc_equip_tme_group as eq_tme_group, e.custrecord_twc_equip_make as eq_make, e.custrecord_twc_equip_model as eq_model
                from    customrecord_twc_eq_action a
                join 	customrecord_twc_srf_itm srfi on srfi.id = a.custrecord_twc_eq_action_srf_item
                join    customrecord_twc_equip e on e.id = a.custrecord_twc_eq_action_eq
                where   custrecord_twc_eq_action_srf = ${options.srf}
                ${safFilter}
                order by srfi.id

            `, action => {
                if (options.thisSaf && options.thisSaf == action['custrecord_twc_eq_action_saf']) { return; }

                // @@IMPORTANT: the EA status is checked FIRST: only Pending EAs can be picked by a SAF or detached from another SAF
                //              (e.g. 'Complete': already done by its SAF, 'Never Installed' / 'Already Removed': removing equipment that is not on site, 'Cancelled')
                //              a completed EA used to show 'detach from <SAF>': detaching it re-opened completed work on the other SAF and attached a completed action to this one
                if (action['custrecord_twc_saf_a_status'] != EQ_ACTION_STATUS.Pending) {
                    action.select = (action['custrecord_twc_eq_action_saf']) ? `<span style="font-size: 0.8em; font-style: italic;">${action['custrecord_twc_saf_a_status_name']} on<br />${action['custrecord_twc_eq_action_saf_name']}</span>` : '';
                } else if (action['custrecord_twc_eq_action_saf']) {
                    action.select = `<span data-id="${action.ea_id}" data-srf-id="${action.srf_item}" data-srf-parent-id="${action.parent_srf_item || ''}" data-saf="${action['custrecord_twc_eq_action_saf']}" class="o-table-action twc-clickable" data-action="detach">detach from<br />${action['custrecord_twc_eq_action_saf_name']}</span>`;
                } else {
                    action.select = `<input data-id="${action.ea_id}" data-srf-id="${action.srf_item}" data-srf-parent-id="${action.parent_srf_item || ''}" type="checkbox" />`;
                }
                action['saf-detach'] = `<span class="o-table-action twc-clickable" data-action="delete">${twcIcons.get('trash', 16, 'red')}</span>`
                action['srf_eq_action_type'] = `${action['custrecord_twc_srf_itm_req_type_name']} /  ${action['custrecord_twc_eq_action_type_name']}`;
                // @@NOTE: single L/W/D column (the table is sent to the client as JSON so we cannot use a formatValue function)
                action['lwd'] = formatLWD(action['custrecord_twc_srf_itm_length_mm'], action['custrecord_twc_srf_itm_width_mm'], action['custrecord_twc_srf_itm_depth_mm']);
                if (action.parent_srf_item) {
                    var parent = srfActions.find(a => { return a.srf_item == action.parent_srf_item })
                    if (!parent.relatedItems) {
                        parent.relatedItems = [];
                        parent.expand = `<span class="twc-srf-item-expand" data-collapsed="true">+</span>`;
                    }
                    action.custrecord_twc_srf_itm_srf_name = '';
                    action.child = true;
                    parent.relatedItems.push(action);
                } else {
                    srfActions.push(action);
                }

            })


            var tempActions = [];
            core.array.each(srfActions, action => {
                tempActions.push(action);
                if (action.relatedItems) {
                    tempActions.push(...action.relatedItems);
                }
            })

            return tempActions;
        }
        function getSafActions(saf) {
            var safActions = [];
            var actionStatusFilter = '';
            // @@NOTE: one status or a list (completion photos review / approval: Pending + Awaiting Photos, same as oTWC_siteAccessUtils.js: validateAndCompleteActions)
            var actionStatuses = (Array.isArray(saf.actionStatus) ? saf.actionStatus : [saf.actionStatus]).map(s => { return parseInt(s); }).filter(s => { return !isNaN(s); });
            if (actionStatuses.length > 0) {
                actionStatusFilter = `and sa.custrecord_twc_saf_a_status in (${actionStatuses.join(', ')})`;
            }
            // @@NOTE: height on tower / azimuth / b-end / type opt (feeder type) as in getSrfActions: Unlicence => values from the equipment, otherwise from the SRF item
            //         (rows from getSrfActions are added to the SAF equipment actions table client side, so the two must return the same columns)
            // @@NOTE: SRF item / equipment are left joins: a Radix migrated EA can have no SRF item (data_migration/oTWC_dm_srf.js leaves it empty when it cannot be matched)
            coreSQL.each(`
                select  sa.id, 
                        sa.custrecord_twc_saf_a_status, BUILTIN.DF(sa.custrecord_twc_saf_a_status) as custrecord_twc_saf_a_status_name,
                        a.id as ea_id, custrecord_twc_srf_itm_srf, BUILTIN.DF(custrecord_twc_srf_itm_srf) as custrecord_twc_srf_itm_srf_name, BUILTIN.DF(custrecord_twc_eq_action_saf) as saf,
                        a.custrecord_twc_eq_action_eq, BUILTIN.DF(a.custrecord_twc_eq_action_eq) as custrecord_twc_eq_action_eq_name,
                        a.custrecord_twc_eq_action_type, BUILTIN.DF(custrecord_twc_eq_action_type) as custrecord_twc_eq_action_type_name,
                        
                        srfi.custrecord_twc_srf_itm_stype, BUILTIN.DF(srfi.custrecord_twc_srf_itm_stype) as custrecord_twc_srf_itm_stype_name,
                        srfi.custrecord_twc_srf_itm_type, BUILTIN.DF(srfi.custrecord_twc_srf_itm_type) as custrecord_twc_srf_itm_type_name,
                        srfi.custrecord_twc_srf_itm_req_type, BUILTIN.DF(srfi.custrecord_twc_srf_itm_req_type) as custrecord_twc_srf_itm_req_type_name,
                        srfi.custrecord_twc_srf_itm_desc, srfi.custrecord_twc_srf_itm_length_mm, srfi.custrecord_twc_srf_itm_width_mm, srfi.custrecord_twc_srf_itm_depth_mm,
                        case when a.custrecord_twc_eq_action_type = ${EQ_ACTION_TYPE.Unlicence} then e.custrecord_twc_equip_ht_on_twr_m              else srfi.custrecord_twc_srf_itm_ht_on_twr                  end as custrecord_twc_srf_itm_ht_on_twr,
                        case when a.custrecord_twc_eq_action_type = ${EQ_ACTION_TYPE.Unlicence} then e.custrecord_twc_equip_azimuth                  else srfi.custrecord_twc_srf_itm_azimuth                    end as custrecord_twc_srf_itm_azimuth,
                        case when a.custrecord_twc_eq_action_type = ${EQ_ACTION_TYPE.Unlicence} then e.custrecord_twc_equip_b_end                    else srfi.custrecord_twc_srf_itm_b_end                      end as custrecord_twc_srf_itm_b_end,
                        case when a.custrecord_twc_eq_action_type = ${EQ_ACTION_TYPE.Unlicence} then BUILTIN.DF(e.custrecord_twc_equip_opt_type)     else BUILTIN.DF(srfi.custrecord_twc_srf_itm_type_opt)       end as custrecord_twc_srf_itm_type_opt_name,
                        srfi.custrecord_twc_srf_itm_tme_srf as parent_srf_item, srfi.id as srf_item,
                        e.custrecord_twc_equip_tme_group as eq_tme_group, e.custrecord_twc_equip_make as eq_make, e.custrecord_twc_equip_model as eq_model
                from    customrecord_twc_saf_action sa
                join    customrecord_twc_eq_action a on a.id = sa.custrecord_twc_saf_a_ea
                left join customrecord_twc_srf_itm srfi on srfi.id = a.custrecord_twc_eq_action_srf_item
                left join customrecord_twc_equip e on e.id = a.custrecord_twc_eq_action_eq
                where   sa.custrecord_twc_saf_a_saf = ${saf.id}
                ${actionStatusFilter}
                order by srfi.id 
            `, action => {
                // @@NOTE: data-id (eq. action id) is used by the SAF view page (TL detach, oTWC_siteAccess.js: TWCSiteAccessPage.detachSafActionTL), the builder uses the row data
                action['saf-detach'] = (action['custrecord_twc_saf_a_status'] == SAF_ACTION_STATUS.Pending) ? `<span class="o-table-action twc-clickable" data-action="detach" data-id="${action.ea_id}">detach</span>` : '';

                if (saf.showSelect) {
                    action.select = `<input data-id="${action.id}" data-srf-id="${action.srf_item}" data-srf-parent-id="${action.parent_srf_item || ''}" type="checkbox" />`;
                }

                if (action.parent_srf_item) {
                    var parent = safActions.find(a => { return a.srf_item == action.parent_srf_item })
                    if (!parent) {
                        // @@TODO: @@REVIEW: this is an 'orphan'
                        safActions.push(action);
                    } else {
                        if (!parent.relatedItems) {
                            parent.relatedItems = [];
                            parent.expand = `<span class="twc-srf-item-expand" data-collapsed="true">+</span>`;
                        }
                        action.custrecord_twc_srf_itm_srf_name = '';
                        action.child = true;
                        parent.relatedItems.push(action);
                    }
                } else {
                    safActions.push(action);
                }

            })

            var tempActions = [];
            core.array.each(safActions, action => {
                tempActions.push(action);
                if (action.relatedItems) {
                    tempActions.push(...action.relatedItems);
                }
            })

            return tempActions;
        }

        function getSafActionDetachReason() {
            return coreSQL.run(`select id as value, name as text, custrecord_twc_saf_detach_reason_comm as force_comm from customrecord_twc_saf_detach_reason where isinactive = 'F' order by custrecord_twc_saf_detach_sort`)
        }


        // @@NOTE: SDS name from its SRF name: 'SRF' => 'SDS' (NetSuite numbering), Radix migrated SRFs are named SNNNNN => SDSNNNNN (data_migration/oTWC_dm_srf.js)
        function getSdsName(srfName) {
            var name = String(srfName || '');
            if (name.indexOf('SRF') >= 0) { return name.replace('SRF', 'SDS'); }
            var migrated = name.match(/^S(\d+)$/);
            if (migrated) { return `SDS${migrated[1]}`; }
            return name;
        }

        function getSrfReviewRecord(options) {
            if (!options) { throw new Error('no parameters passed'); }

            var where = '';
            if (options.wkf) {
                where = `where   w.id = ${options.wkf}`
            } else if (options.srf) {
                where = `where   srf.id = ${options.srf}`
            } else {
                throw new Error('invalid parameters passed');
            }

            return coreSQL.first(`
                select  sr.id, w.custrecord_twc_srf_wkf_parent as srf, BUILTIN.DF(w.custrecord_twc_srf_wkf_parent) as srf_name, srf.custrecord_twc_srf_fdbk_loop_iter as feedback_loop_count
                from    customrecord_twc_srf_wkf w
                left join    customrecord_twc_srf srf on srf.id = w.custrecord_twc_srf_wkf_parent
                left join    customrecord_twc_srf_rev sr on sr.custrecord_twc_srf_rev_srf = srf.id and sr.custrecord_twc_srf_rev_iter = srf.custrecord_twc_srf_fdbk_loop_iter
                ${where}
                order by sr.created desc
            `)
        }

        function getInfraStructures(options, includeTLOnly) {
            var siteStructures = [];
            coreSQL.each(`
                select  is.id as value, custrecord_twc_infra_id as name, is.custrecord_twc_infra_str_ht_m as height, 
                        custrecord_twc_infra_type as type, BUILTIN.DF(custrecord_twc_infra_type) as type_name, st.custrecord_twc_infra_saf_sts_types as saf_types, st.custrecord_twc_infra_saf_sts_tl_only as tl_only,
                        custrecord_twc_infra_str_ht_m as struct_height, custrecord_twc_infra_status as struct_status, BUILTIN.DF(custrecord_twc_infra_status) as struct_status_name,
                        BUILTIN.DF(custrecord_twc_infra_str_type) as struct_type_name,
                from    customrecord_twc_infra is
                join    customrecord_twc_infra_sts ists on ists.id = is.custrecord_twc_infra_status
                left join    customrecord_twc_infra_saf_sts st on st.id = is.custrecord_twc_infra_saf_status
                where   custrecord_twc_infra_site = ${options?.siteId || 0}
                ${includeTLOnly ? '' : "and NVL(st.custrecord_twc_infra_saf_sts_tl_only, 'F') = 'F'"}
                and     ists.custrecord_twc_infra_sts_allow_saf = 'T'
                order by is.custrecord_twc_infra_id
            `, s => {

                s.overHeightLimit = (s.height > HEIGH_LIMIT_FOR_1_CLIMBER);


                var structTypeName = s.struct_type_name ? ` [${s.struct_type_name}]` : '';
                if (s.type == INFRA_TYPE.Accommodation) {
                    s.text = `${s.name}${structTypeName} (${s.struct_status_name})`;
                    s.text_render = `<b>${s.name}</b>${structTypeName} (<span style="color: var(--accent-fore-color)">${s.struct_status_name}</span>)`;
                } else {
                    var h = s.struct_height ? `${s.struct_height}m` : '[no height]';
                    var hr = s.struct_height ? `<span style="color: indianred;">${s.struct_height}m</span>` : '<span style="color: silver;">[no height]</span>';
                    s.text = `${s.name}${structTypeName} ${h} (${s.struct_status_name})`;
                    s.text_render = `<b>${s.name}</b>${structTypeName} <i>${hr}</i> (<span style="color: var(--accent-fore-color)">${s.struct_status_name}</span>)`;
                }
                siteStructures.push(s)
            })
            return siteStructures;
        }

        function getStructureTypeInfo(options) {
            var info = { height: 0 };
            coreSQL.each(`
                select  BUILTIN.DF(i.custrecord_twc_infra_type) as type, i.custrecord_twc_infra_str_ht_m as height,
                        
                from    customrecord_twc_infra i
                join    customrecord_twc_infra_str_type t on t.id = i.custrecord_twc_infra_str_type
                join    customrecord_twc_site s on s.id = i.custrecord_twc_infra_site
                where  	i.custrecord_twc_infra_site = ${options.siteId}
                and     i.id = ${options.id || 0}
            `, r => {

                if (r.height > info.height) { info.height = r.height; }

                // @@NOTE: these are required all the time
                info.electrical = true;
                info.building = true;
            })
            return info;
        }

        function getSiteTypeInfo(options) {
            var info = coreSQL.first(`
                select  t.id, NVL(t.custrecord_twc_site_types_roof_access, 'N') rooftop, NVL(t.custrecord_twc_site_types_mast_access, 'N') as mast, 
                        NVL(t.custrecord_twc_site_types_mewp_access, 'N') as mewp, NVL(t.custrecord_twc_site_types_electr_access, 'N') as electrical,
                        NVL(t.custrecord_twc_site_types_drone, 'N') as drone
                from    customrecord_twc_site s
                join    customrecord_twc_site_type t on t.id = s.custrecord_twc_site_type
                where   s.id = ${options.siteId};
            `)

            const getYesNoOptions = (v) => {
                if (v == 'N') { return null; }
                if (v == 'Y') { return [{ value: 'T', text: 'Yes' }, { value: 'F', text: 'No' }] }
                if (v == 'F') { return [{ value: 'T', text: 'Yes' }] }
                return null;
            }


            info.rooftop = getYesNoOptions(info.rooftop);
            info.mast = getYesNoOptions(info.mast);
            info.mewp = getYesNoOptions(info.mewp);
            info.electrical = getYesNoOptions(info.electrical);
            info.drone = getYesNoOptions(info.drone);
            info.noStructure = info.id == twcSite.SiteType.NO_STRUCTURE;

            return info;
        }

        function getCompanyInsuranceDetails(companyId) {
            return coreSQL.first(`
                select  id, name,
                        custrecord_twc_co_el_limit, TO_CHAR(custrecord_twc_co_el_expiry, 'YYYY-MM-DD') as custrecord_twc_co_el_expiry, custrecord_twc_co_el_status, custrecord_twc_co_el_limit_cur, custrecord_twc_co_el_inc_file,
                        custrecord_twc_co_pl_limit, TO_CHAR(custrecord_twc_co_pl_expiry, 'YYYY-MM-DD') as custrecord_twc_co_pl_expiry, custrecord_twc_co_pl_status, custrecord_twc_co_pl_limit_cur, custrecord_twc_co_pl_inc_file,
                        custrecord_twc_co_pi_limit, TO_CHAR(custrecord_twc_co_pi_expiry, 'YYYY-MM-DD') as custrecord_twc_co_pi_expiry, custrecord_twc_co_pi_status, custrecord_twc_co_pi_limit_cur, custrecord_twc_co_pi_inc_file,
                        custrecord_twc_co_restrictions, custrecord_twc_co_insurer
                from    customrecord_twc_company where id = ${companyId}
            `);
        }


        function formatLongDate(d) {
            if (!d) { d = (new Date()).addHours(12); }
            return `${cored.WeekDays[d.getDay()]} ${d.getDate()} ${cored.Months[d.getMonth()]}, ${d.getFullYear()}`;
        }

        function fromJsToNs(nsDate) {
            if (!nsDate) { return nsDate; }
            var dateParts = nsDate.split('-');
            if (dateParts.length != 3) { return nsDate; }
            var d = parseInt(dateParts[2], 10);
            var m = parseInt(dateParts[1], 10);
            return `${d}/${m}/${dateParts[0]}`;
        }

        function fromNsToJs(nsDate) {
            if (!nsDate) { return nsDate; }
            var dateParts = nsDate.split('/');
            if (dateParts.length != 3) { return nsDate; }
            var d = parseInt(dateParts[0], 10).pad(2);
            var m = parseInt(dateParts[1], 10).pad(2);
            return `${dateParts[2]}-${m}-${d}`;
        }


        function getTicketStatus() {
            return coreSQL.run(`select id as value, name as text from customrecord_twc_trbl_tkt_status where isinactive = 'F' order by custrecord_twc_trbl_tkt_status_sort`)
        }
        function getTicketCategory() {
            return getLookUpTableValues('customrecord_twc_trbl_tkt_category');
        }
        function getTicketAssignedTo() {
            return getLookUpTableValues('customrecord_twc_prof');
        }
        function getTicketPriority() {
            return getLookUpTableValues('customrecord_twc_trbl_tkt_priority');
        }
        function getTktProfiles(userInfo, company) {
            var sql = `select id as value, name as text from customrecord_twc_prof where isinactive = 'F'`
            if (company) { sql += `and custrecord_twc_prof_company = ${company}`; }
            // @@NOTE: TL Employees can raise tickets on behalf of anybody
            if (!userInfo.isEmployee) { sql += `and id = ${userInfo.profile}`; }
            sql += ' order by name';
            return coreSQL.run(sql)
        }
        function getTktCompanyProfiles(author) {
            var compProfile = author ? coreSQL.run(`SELECT custrecord_twc_prof_company
                              FROM customrecord_twc_prof WHERE id = ${author} AND isinactive = 'F'`) : []
            return compProfile.length ? compProfile[0].custrecord_twc_prof_company : null
        }

        function getInventoryStatus() {
            return getLookUpTableValues('customrecord_twc_equip');
        }


        function getOperatorSiteId(options) {
            return coreSQL.first(`
                select  custrecord_twc_cust_pres_cust_site_id as customer_site_id
                from    customrecord_twc_cust_pres
                where   custrecord_twc_cust_pres_site = ${options.site} 
                AND     custrecord_twc_cust_pres_cust = ${options.customer}
                order by lastmodified desc
            `)?.customer_site_id || '';
        }

        function getNSCustomers() {
            return getLookUpTableValues('customer');
        }


        // @@NOTE: Length / Width / Depth (mm) shown as a single 'L/W/D' column, e.g.: '600 / 300 / 150' (missing values as '-', all missing => '')
        //         used on the server and on the client (SRF step tables, SAF actions, equipment / library pick lists, site equipment)
        function formatLWD(length, width, depth) {
            const isEmpty = (v) => { return v === null || v === undefined || v === ''; };
            if (isEmpty(length) && isEmpty(width) && isEmpty(depth)) { return ''; }
            return [length, width, depth].map(v => { return isEmpty(v) ? '-' : v; }).join(' / ');
        }


        return {
            SB: twcConfig.SB,
            // @@HARDCODED:
            TWC_COMPANY: twcConfig.SB ? 57 : 65,

            ROOT_FILE_FOLDER: 'TL Files', // @@NOTE: this is duplicated on twc_confog.js
            HEIGH_LIMIT_FOR_1_CLIMBER: HEIGH_LIMIT_FOR_1_CLIMBER,

            CUSTOMER_FLAG: twcConfig.CUSTOMER_FLAG,
            CONTRACTOR_FLAG: twcConfig.CONTRACTOR_FLAG,

            PUBLIC_FLAG: PUBLIC_FLAG,

            EqLibStatus: EQ_LIB_STATUS,
            EqLibUse: EQ_LIB_USE,
            EqActionStatus: EQ_ACTION_STATUS,
            EqActionType: EQ_ACTION_TYPE,
            EqInstallStatus: EQ_INSTALL_STATUS,
            EqLicenseStatus: EQ_LICENSE_STATUS,
            isEquipmentInactive: isEquipmentInactive,

            CustomerFlag: CUSTOMER_FLAG,
            ContractorFlag: CONTRACTOR_FLAG,

            FileStatus: FILE_STATUS,

            Certs: PROFILE_CERT_FIELD,
            NoActiveExpired: NO_ACTIVE_EXPIRED,
            NoActiveExpiredArray: () => {
                var statuses = [];
                for (var k in NO_ACTIVE_EXPIRED) {
                    statuses.push({ value: NO_ACTIVE_EXPIRED[k], text: k })
                }
                return statuses;
            },

            Insurances: COMPANY_INSURANCE_FIELDS,
            InsuranceAvailableType: COMPANY_INSURANCE_AVAILABLE_TYPE,

            CompanyAccreditationStatus: COMPANY_ACCREDITATION_STATUS,
            ProfileAccreditationStatus: PROFILE_ACCREDITATION_STATUS,

            SiteType: twcSite.SiteType,
            InfraType: INFRA_TYPE,
            InfrStatus: INFRA_STATUS,

            SafStatus: SAF_STATUS,
            SafActionStatus: SAF_ACTION_STATUS,
            EaActionStatus: EA_ACTION_STATUS,

            SrfStepType: SRF_ITEM_STEP_TYPE,
            SrfRequestType: SRF_ITEM_REQUEST_TYPE,
            SrfStatus: SRF_STATUS,
            SrfLicenceMechanism: SRF_LICENCE_MECHANISM,
            SrfReviewStatus: SRF_REVIEW_STATUS,
            SrfDeafultFileType: SRF_DEFAULT_FILE_TYPE,

            SdsStatus: SDS_STATUS,
            EqPackage: EQ_PACKAGE,

            getFileStatusName: getFileStatusName,
            getFileStatusHtml: getFileStatusHtml,
            getFileTypes: getFileTypes,

            getCompAccredStatusHtml: getCompAccredStatusHtml,

            getTimeBlockTimeRange: getTimeBlockTimeRange,

            getSiteTypeInfo: getSiteTypeInfo,
            getInfraStructures: getInfraStructures,
            getStructureTypeInfo: getStructureTypeInfo,

            getSrfStatusName: getSrfStatusName,
            getSrfStatusStyle: getSrfStatusStyle,
            getSrfStatusHtml: getSrfStatusHtml,
            getSrfWorksPermittedHtml: getSrfWorksPermittedHtml,
            getSrfRevenueImpact: getSrfRevenueImpact,

            getSafStatusName: getSafStatusName,
            getSafStatusStyle: getSafStatusStyle,
            getSafStatusHtml: getSafStatusHtml,

            getNSCustomers: getNSCustomers,
            tktStatus: TKT_STATUS,
            getTktStatusName: getTktStatusName,
            getTktStatusStyle: getTktStatusStyle,
            getTktStatusHtml: getTktStatusHtml,
            getTktProfiles: getTktProfiles,
            getTktCompanyProfiles: getTktCompanyProfiles,

            tktPriority: TKT_PRIORITY,
            getTktPriorityName: getTktPriorityName,
            getTktPriorityStyle: getTktPriorityStyle,
            getTktPriorityHtml: getTktPriorityHtml,

            getSafDropDown: getSafDropDown,
            getSafTimeBlocks: getSafTimeBlocks,
            getSafReviewers: getSafReviewers,
            getSafActions: getSafActions,
            formatLWD: formatLWD,
            getSafActionDetachReason: getSafActionDetachReason,
            getSrfDropDown: getSrfDropDown,
            getSrfActions: getSrfActions,
            getSrfTypes: getSrfTypes,
            getSrfItemTypeOpts: getSrfItemTypeOpts,
            getSrfReviewRecord: getSrfReviewRecord,
            getSdsName: getSdsName,

            getFields: getCustomTableFields,
            getSiteNames: getSiteNames,
            getSiteTypes: getSiteTypes,
            getSiteLevels: getSiteLevels,
            getCounties: getCounties,
            getCurrencies: getCurrencies,
            getRegions: getRegions,
            getPortfolios: getPortfolios,
            getSafStatus: getSafStatus,
            getSafType: getSafType,
            getSafTypes: getSafTypes,
            getSafImages: getSafImages,
            getSafContractorFiles: getSafContractorFiles,
            getTktResolutionFiles: getTktResolutionFiles,
            getTktImages: getTktImages,
            getProfiles: getProfiles,
            getCompanies: getCompanies,
            getCompaniesSrf: getCompaniesSrf,
            getCustomers: getCustomers,
            getVendors: getVendors,
            getEquipmentIds: getEquipmentIds,
            getEquipmentStatus: getEquipmentStatus,
            getEquipmentClass: getEquipmentClass,
            getSafIds: getSafIds,
            getSrfIds: getSrfIds,
            getSrfStatus: getSrfStatus,
            getTicketStatus: getTicketStatus,
            getTicketCategory: getTicketCategory,
            getTicketAssignedTo: getTicketAssignedTo,
            getTicketPriority: getTicketPriority,
            getInventoryStatus: getInventoryStatus,

            getYesNoOptions: getYesNoOptions,
            getFiles: getFiles,
            getFilePreviewLink: getFilePreviewLink,
            getCompanyInsuranceDetails: getCompanyInsuranceDetails,
            getOperatorSiteId: getOperatorSiteId,

            getVoltageTypes: getVoltageTypes,
            getSrfItemLocationTypes: getSrfItemLocationTypes,

            formatLongDate: formatLongDate,
            fromJsToNs: fromJsToNs,
            fromNsToJs: fromNsToJs,

            today: function () {
                return coreSQL.first(`select TO_CHAR(CURRENT_DATE, 'YYYY-MM-dd') as today`).today;
            },

            parsesSAFDateTime: function (d) {
                // @@REVIEW: this is because the stupid server is in UJS and would take the time in lcal irish time but save it in US time
                //              i.e.: 13/05/20026 @ 12.00 is saved as 13/05/20026 @ 20.00
                var date = new Date(d);
                date = date.addHours(-8);
                return date;
            },

            userInfo: (context) => {
                return twcConfig.userInfo(context);
            }
        }
    });
