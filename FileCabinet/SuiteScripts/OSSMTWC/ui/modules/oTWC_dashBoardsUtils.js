/**
 * @NApiVersion 2.1
 * @NModuleScope public
 */
define(['SuiteBundles/Bundle 548734/O/core.js', 'SuiteBundles/Bundle 548734/O/core.sql.js', '../../data/oTWC_icons.js', '../../data/oTWC_config.js', '../../data/oTWC_utils.js', '../../O/controls/oTWC_ui_ctrl.js'],
    (core, coreSQL, twcIcons, twcConfig, twcUtils, twcUI) => {

        // @@HARDCODED @@GO-LIVE :: SRF workflow stage (customrecord_twc_srf_wks) 'Feedback to be Issued'
        const FEEDBACK_STAGE = twcConfig.SB ? 7 : 9;
        // @@HARDCODED @@GO-LIVE :: SRF workflow stage (customrecord_twc_srf_wks) 'Initial Review'
        const INITIAL_REVIEW_STAGE = twcConfig.SB ? 2 : 14;

        // @@NOTE: date of an SRF workflow step (latest one: the loop stages are created again on every re-submission), formatted as the other list dates
        //         stageWhere: condition on the workflow stage (alias ws), dateField: workflow item date field (alias wkfi)
        function getSrfStepDateSql(stageWhere, dateField) {
            return `TO_CHAR((
                select  max(wkfi.${dateField})
                from    customrecord_twc_srf_wkf wkf
                join    customrecord_twc_srf_wkfi wkfi on wkfi.custrecord_twc_srf_wkfi_parent = wkf.id
                join    customrecord_twc_srf_wks ws on ws.id = wkfi.custrecord_twc_srf_wkfi_stage
                where   wkf.custrecord_twc_srf_wkf_parent = s.id
                and     ${stageWhere}
            ), 'DD/MM/YYYY')`;
        }
        // @@HARDCODED :: SRF workflow item statuses (= oTWC_srfWorkflowEngine.js: WORKFLOW_STATUS, the engine is too heavy to load here)
        const WKF_ITEM = { NEW: 1, IN_PROGRESS: 2, COMPLETED: 3, CANCELLED: 4, NOT_REQUIRED: 5 };

        // @@NOTE: SRF submitted date = actual date of the first workflow item (the 'Submitted' step, completed when the workflow is created on the first submission:
        //         oTWC_srfWorkflowEngine.js initWorkFlow, oTWC_srfWorkflowRadix.js sets it to the SRF requested date). Blank for SRFs never submitted
        const SRF_SUBMITTED_SQL = `TO_CHAR((
            select  wkfi.custrecord_twc_srf_wkfi_actual
            from    customrecord_twc_srf_wkfi wkfi
            where   wkfi.id = (
                        select  min(wi.id)
                        from    customrecord_twc_srf_wkf wkf
                        join    customrecord_twc_srf_wkfi wi on wi.custrecord_twc_srf_wkfi_parent = wkf.id
                        where   wkf.custrecord_twc_srf_wkf_parent = s.id
                    )
        ), 'DD/MM/YYYY')`;

        // @@NOTE: TL checks (SRF review stages): a check stage is identified by the SRF review field its result is saved to (stage field custrecord_twc_srf_wks_is_review_passf)
        //         so no stage ids are needed (they differ between SB and LIVE)
        const SRF_TL_CHECKS = [
            { id: 'space_reviewed', title: 'Space Reviewed', passField: 'custrecord_twc_srf_rev_space_check_pass' },
            { id: 'facilities_reviewed', title: 'Facilities Reviewed', passField: 'custrecord_twc_srf_rev_fac_check_pass' },
            { id: 'estates_reviewed', title: 'Estates Reviewed', passField: 'custrecord_twc_srf_rev_est_check_pass' },
            { id: 'cust_acc_reviewed', title: 'Customer Accounts Reviewed', passField: 'custrecord_twc_srf_rev_cust_acc_chk_pass' },
        ];

        // @@NOTE: id of the latest workflow item of a TL check (the check stages are created again on every re-submission)
        function getSrfCheckItemSql(passField) {
            return `
                select  max(wi.id)
                from    customrecord_twc_srf_wkf wkf
                join    customrecord_twc_srf_wkfi wi on wi.custrecord_twc_srf_wkfi_parent = wkf.id
                join    customrecord_twc_srf_wks ws on ws.id = wi.custrecord_twc_srf_wkfi_stage
                where   wkf.custrecord_twc_srf_wkf_parent = s.id
                and     LOWER(ws.custrecord_twc_srf_wks_is_review_passf) = '${passField}'
            `;
        }

        // @@NOTE: TL check column: date the check was completed, 'Pending' while to do, 'N/A' if not required / cancelled, blank if the SRF has no such check
        //         followed by the reviewer (the employee the check step is assigned to, ' - [name]') when assigned (client request: show who the reviewer is)
        function getSrfCheckSql(passField) {
            return `(
                select  CASE
                            WHEN wkfi.custrecord_twc_srf_wkfi_status = ${WKF_ITEM.COMPLETED} THEN TO_CHAR(wkfi.custrecord_twc_srf_wkfi_actual, 'DD/MM/YYYY')
                            WHEN wkfi.custrecord_twc_srf_wkfi_status in (${WKF_ITEM.CANCELLED}, ${WKF_ITEM.NOT_REQUIRED}) THEN 'N/A'
                            ELSE 'Pending'
                        END
                        || CASE WHEN wkfi.custrecord_twc_srf_wkfi_assigned_to is null THEN '' ELSE ' - ' || BUILTIN.DF(wkfi.custrecord_twc_srf_wkfi_assigned_to) END
                from    customrecord_twc_srf_wkfi wkfi
                where   wkfi.id = (${getSrfCheckItemSql(passField)})
            )`;
        }

        // @@NOTE: number of TL checks done (a completed date) / still pending, from the TL check columns of the row (getSrfCheckSql), N/A and blank are not counted
        //         the value may be followed by the reviewer name (' - [name]'), so it is matched on how it starts
        function countSrfChecks(row, pending) {
            return SRF_TL_CHECKS.filter(c => {
                var v = String(row[c.id] || '');
                if (!v || v.indexOf('N/A') == 0) { return false; }
                return (v.indexOf('Pending') == 0) == pending;
            }).length;
        }

        // @@NOTE: SRF workflow steps in progress assigned to the user (employee id), select = the select expression ('1' for exists, a list of the stage names)
        function getMySrfStepsSql(userInfo, select) {
            return `
                select  ${select}
                from    customrecord_twc_srf_wkf wkf
                join    customrecord_twc_srf_wkfi wi on wi.custrecord_twc_srf_wkfi_parent = wkf.id
                where   wkf.custrecord_twc_srf_wkf_parent = s.id
                and     wi.custrecord_twc_srf_wkfi_assigned_to = ${parseInt(userInfo.id) || 0}
                and     wi.custrecord_twc_srf_wkfi_status = ${WKF_ITEM.IN_PROGRESS}
            `;
        }

        function getSrfCheckFields() {
            return SRF_TL_CHECKS.map(c => { return { id: c.id, title: c.title, sql: getSrfCheckSql(c.passField) }; });
        }

        // @@NOTE: SAF completion photos review columns (Construction SAFs)
        const SAF_PHOTOS_REQUESTED = { id: 'photos_requested', title: 'Photos Requested', sql: `TO_CHAR(s.custrecord_twc_saf_comp_photo_req, 'DD/MM/YYYY')` };
        const SAF_PHOTOS_RECEIVED = { id: 'photos_received', title: 'Photos Received', sql: `TO_CHAR(s.custrecord_twc_saf_comp_photo_rec, 'DD/MM/YYYY')` };
        const SAF_REVIEWER = { id: 'reviewer', title: 'Reviewer', sql: 'BUILTIN.DF(s.custrecord_twc_saf_comp_reviewer)' };
        // @@NOTE: a SAF has no draft status, it is created already submitted (Pending / Approved, ui/modules/oTWC_siteAccessUtils.js), so submitted = created
        //         (the first submission: re-submissions after feedback are not dated on the SAF)
        const SAF_SUBMITTED = { id: 'submitted_date', title: 'Submitted', sql: `TO_CHAR(s.created, 'DD/MM/YYYY')`, before: 'works_end_date' };
        const SAF_WORKS_START = { id: 'works_start_date', title: 'Works Start', sql: `TO_CHAR(s.custrecord_twc_saf_start_time_block, 'DD/MM/YYYY')`, before: 'works_end_date' };

        // @@NOTE: who can see a KPI (getUserRoles):
        //              tl      = Towercom (employees)
        //              agent   = Customer Agent (agent passes), Customer Signatory (designated contact that can sign), Contractor with Agent Pass
        //              basic   = Customer Basic (customer, no agent pass, not a signatory), Contractor User (contractor, no agent pass)
        const ROLE = { TL: 'tl', AGENT: 'agent', BASIC: 'basic' };
        const ALL_ROLES = [ROLE.TL, ROLE.AGENT, ROLE.BASIC];

        // @@NOTE: one entry per entity: table, site field (the locators inner join the site, so do we to match their counts) and the user access filter
        //         access filters (oTWC_config.js) return '' for employees, so the same sql serves every user
        //         KPI details list (renderKpiDetails):
        //              recordScript:   the record page the 'View' link opens (view mode, recId)
        //              fields:         the list columns, sql = select expression on the entity table (alias 's') or (userInfo) => sql, type = ui table column type (optional)
        //                              @@NOTE: dates are formatted in sql (DD/MM/YYYY text): the table is rendered on the server and a 'date' column would be converted in the server time zone
        //                              customerColumn: hidden to customer only users (always their own company)
        const ENTITY = {
            srf: {
                table: 'customrecord_twc_srf', siteField: 'custrecord_twc_srf_site', accessFilter: (userInfo) => { return twcConfig.getSrfAccessFilter(userInfo, 's'); },
                recordScript: 'otwc_spacerequest_sl',
                fields: [
                    { id: 'record_name', title: 'SRF', sql: 's.name' },
                    { id: 'site_name', title: 'Site', sql: 'BUILTIN.DF(s.custrecord_twc_srf_site)' },
                    { id: 'customer_name', title: 'Customer', sql: 'BUILTIN.DF(s.custrecord_twc_srf_cust)', customerColumn: true },
                    { id: 'status_name', title: 'Status', sql: 'BUILTIN.DF(s.custrecord_twc_srf_status)' },
                    { id: 'srf_type', title: 'Type', sql: 'BUILTIN.DF(s.custrecord_twc_srf_type)' },
                    { id: 'submitted_by', title: 'Submitted By', sql: 'BUILTIN.DF(s.custrecord_twc_srf_sub_by)' },
                    { id: 'submitted_date', title: 'Submitted', sql: SRF_SUBMITTED_SQL },
                ]
            },
            saf: {
                table: 'customrecord_twc_saf', siteField: 'custrecord_twc_saf_site', accessFilter: (userInfo) => { return twcConfig.getSafAccessFilter(userInfo, 's'); },
                recordScript: 'otwc_siteaccess_sl',
                fields: [
                    { id: 'record_name', title: 'SAF', sql: 's.name' },
                    { id: 'site_name', title: 'Site', sql: 'BUILTIN.DF(s.custrecord_twc_saf_site)' },
                    { id: 'customer_name', title: 'Customer', sql: 'BUILTIN.DF(s.custrecord_twc_saf_customer)', customerColumn: true },
                    { id: 'primary_contractor', title: 'Primary Contractor', sql: 'BUILTIN.DF(s.custrecord_twc_saf_primary_contractor)' },
                    { id: 'saf_type', title: 'Type', sql: 'BUILTIN.DF(s.custrecord_twc_saf_type)' },
                    { id: 'status_name', title: 'Status', sql: 'BUILTIN.DF(s.custrecord_twc_saf_status)' },
                    { id: 'author', title: 'Author', sql: 'BUILTIN.DF(s.custrecord_twc_saf_author)' },
                    { id: 'works_end_date', title: 'Works End', sql: `TO_CHAR(s.custrecord_twc_saf_word_end_date, 'DD/MM/YYYY')` },
                ]
            },
            tkt: {
                table: 'customrecord_twc_trbl_tkt', siteField: 'custrecord_twc_trbl_tkt_site', accessFilter: (userInfo) => { return twcConfig.getTktAccessFilter(userInfo, 's'); },
                recordScript: 'otwc_troubleticket_sl',
                fields: [
                    { id: 'record_name', title: 'TT ID', sql: 's.name' },
                    { id: 'site_name', title: 'Site', sql: 'BUILTIN.DF(s.custrecord_twc_trbl_tkt_site)' },
                    { id: 'customer_name', title: 'Customer', sql: 'BUILTIN.DF(s.custrecord_twc_trbl_tkt_customer)', customerColumn: true },
                    { id: 'category', title: 'Category', sql: 'BUILTIN.DF(s.custrecord_twc_trbl_tkt_category)' },
                    { id: 'priority', title: 'Priority', sql: 'BUILTIN.DF(s.custrecord_twc_trbl_tkt_priority)' },
                    { id: 'status_name', title: 'Status', sql: 'BUILTIN.DF(s.custrecord_twc_trbl_tkt_status)' },
                    { id: 'author', title: 'Author', sql: 'BUILTIN.DF(s.custrecord_twc_trbl_tkt_author)' },
                    { id: 'assigned_to', title: 'Assigned To', sql: 'BUILTIN.DF(s.custrecord_twc_trbl_tkt_assigned_to)' },
                    { id: 'submitted_date', title: 'Submitted', sql: `TO_CHAR(s.custrecord_twc_trbl_tkt_submitted, 'DD/MM/YYYY')` },
                ]
            },
        }

        // @@IMPORTANT: KPI ids must be unique and stable (the client and the KPI details page, url parameter 'kpi', key on them)
        //              where:      sql condition on the entity table (alias 's'), a function so the ids are resolved at run time, (userInfo) => sql (personal KPIs: 'My Tasks')
        //              visible:    (userInfo) => bool, extra visibility rule on top of roles (optional)
        //              custOnly:   the SDS (licence agreement) is customer information only (oTWC_config.js: canSeeSds),
        //                          non employees only count the SRFs of their own company
        //              fields:     extra KPI specific columns on the details list (added after the entity fields, same format)
        //                          before: entity field id, the column is inserted before that column instead (optional)
        //                          compute: (row) => value, instead of sql: calculated from the selected row (getKpiDetails)
        //              hideFields: entity fields (id) not shown on this KPI details list
        //              showFields: only these entity fields (id) are shown, in this order (optional, hideFields still applies)
        //              showCustomer: the customer column is shown to customer only users too (e.g. SAFs raised on behalf of another company)
        //              detailsTitle: KPI details page title (default: [section title] / [KPI title])
        const _sections = [
            {
                // @@NOTE: personal KPIs (client request: what is assigned to the logged in Towercom user), employees only
                //         SRF steps: workflow steps in progress assigned to the user (customrecord_twc_srf_wkfi assigned to = employee id = userInfo.id,
                //                    same rule as oTWC_srfWorkflowEngine.js: checkAssignedStepUpdate), the 'My Steps' column lists them
                //         SAF photos: completion reviewer = the user's profile (oTWC_siteAccessUtils.js: setSafReviewed), approvals for photo review approvers only
                title: 'My Tasks',
                kpis: [
                    {
                        id: 29, title: 'My SRF Steps', detailsTitle: 'My Tasks / SRF Workflow Steps assigned to me', entity: 'srf', roles: [ROLE.TL],
                        where: (userInfo) => {
                            return `NVL(s.custrecord_twc_srf_status, 0) not in (${twcUtils.SrfStatus.SRFCancelled}, ${twcUtils.SrfStatus.Completed})
                                    and exists (${getMySrfStepsSql(userInfo, '1')})`;
                        },
                        fields: [
                            { id: 'my_steps', title: 'My Steps', sql: (userInfo) => { return `(${getMySrfStepsSql(userInfo, `LISTAGG(BUILTIN.DF(wi.custrecord_twc_srf_wkfi_stage), ', ') WITHIN GROUP (ORDER BY wi.id)`)})`; } },
                        ]
                    },
                    {
                        id: 30, title: 'My Photo Reviews', detailsTitle: 'My Tasks / SAF Completion Photos to Review', entity: 'saf', roles: [ROLE.TL],
                        where: (userInfo) => {
                            return `s.custrecord_twc_saf_status = ${twcUtils.SafStatus.PhotosReceived} and s.custrecord_twc_saf_comp_reviewer = ${parseInt(userInfo.profile) || 0}
                                    and NVL(s.custrecord_twc_saf_rev_pending, 'F') = 'F'`;
                        },
                        hideFields: ['saf_type'],
                        fields: [SAF_PHOTOS_REQUESTED, SAF_PHOTOS_RECEIVED]
                    },
                    {
                        id: 31, title: 'Photo Reviews to Approve', detailsTitle: 'My Tasks / SAF Photo Reviews to Approve', entity: 'saf', roles: [ROLE.TL],
                        visible: (userInfo) => { return !!userInfo.canApproveSafReview; },
                        where: () => { return `s.custrecord_twc_saf_rev_pending = 'T'`; },
                        hideFields: ['saf_type'],
                        fields: [SAF_PHOTOS_REQUESTED, SAF_PHOTOS_RECEIVED, SAF_REVIEWER]
                    },
                ]
            },
            {
                title: 'SRF Processing',
                kpis: [
                    {
                        // @@NOTE: a draft SRF has never been submitted (no workflow yet), the submitted date would always be blank
                        showCustomer: true,
                        id: 1, title: 'Draft SRFs', entity: 'srf', roles: [ROLE.TL, ROLE.AGENT], where: () => { return `s.custrecord_twc_srf_status = ${twcUtils.SrfStatus.Draft}`; },
                        hideFields: ['submitted_date'],
                    },
                    {
                        id: 2, title: 'Initial Review / Resubmitted', entity: 'srf', roles: [ROLE.TL], where: () => { return `s.custrecord_twc_srf_status in (${twcUtils.SrfStatus.Submitted}, ${twcUtils.SrfStatus.Resubmitted})`; },
                        fields: [
                            // @@NOTE: Initial Review = planned (due) date of the Initial Review step
                            //         Towercom Response = actual date of the 'Feedback to be Issued' step (feedback issued to the customer)
                            //         Resubmitted = actual date of the step that sets the SRF to Feedback Issued: completed when the customer re-submits (oTWC_srfWorkflowEngine.js: initWorkFlow)
                            { id: 'initial_review_date', title: 'Initial Review Date', sql: getSrfStepDateSql(`ws.id = ${INITIAL_REVIEW_STAGE}`, 'custrecord_twc_srf_wkfi_planned') },
                            { id: 'tl_response_date', title: 'Towercom Response Date', sql: getSrfStepDateSql(`ws.id = ${FEEDBACK_STAGE}`, 'custrecord_twc_srf_wkfi_actual') },
                            { id: 'resubmitted_date', title: 'Resubmitted Date', sql: getSrfStepDateSql(`ws.custrecord_twc_srf_wks_status_to = ${twcUtils.SrfStatus.FeedbackIssued}`, 'custrecord_twc_srf_wkfi_actual') },
                            { id: 'loop_counter', title: 'Loop Counter', sql: 'NVL(s.custrecord_twc_srf_fdbk_loop_iter, 1)' },
                        ]
                    },
                    {
                        // @@NOTE: customer side of the feedback loop: Towercom issued feedback, the customer must review it and re-submit the SRF
                        //         agents only: basic users have no SRF permissions (client request)
                        showCustomer: true,
                        id: 18, title: 'Feedback to Review', entity: 'srf', roles: [ROLE.AGENT], where: () => { return `s.custrecord_twc_srf_status = ${twcUtils.SrfStatus.FeedbackIssued}`; },
                        fields: [
                            { id: 'tl_response_date', title: 'Towercom Response Date', sql: getSrfStepDateSql(`ws.id = ${FEEDBACK_STAGE}`, 'custrecord_twc_srf_wkfi_actual') },
                            { id: 'loop_counter', title: 'Loop Counter', sql: 'NVL(s.custrecord_twc_srf_fdbk_loop_iter, 1)' },
                        ]
                    },
                    {
                        // @@NOTE: customer side of 'Customer to Request Licence' (id 6): SRF approved, the customer must accept it and request the licence
                        showCustomer: true,
                        id: 19, title: 'SRF to Accept (Request Licence)', entity: 'srf', roles: [ROLE.AGENT], where: () => { return `s.custrecord_twc_srf_status = ${twcUtils.SrfStatus.SRFApproved}`; },
                        fields: [
                            { id: 'approval_date', title: 'Approval Date', sql: `TO_CHAR(s.custrecord_twc_srf_approval_date, 'DD/MM/YYYY')` },
                        ]
                    },
                    {
                        // @@NOTE: customer side of 'SDS to be Signed' (id 8): licence agreement issued, to be signed by the customer
                        //         customers only: agent pass (contractor) users can never see / sign the SDS (oTWC_config.js: canSeeSds)
                        showCustomer: true,
                        id: 20, title: 'Agreements to Sign', entity: 'srf', roles: [ROLE.AGENT], custOnly: true, where: () => { return `s.custrecord_twc_srf_status = ${twcUtils.SrfStatus.LicenceIssued}`; },
                        fields: [
                            { id: 'licence_issued', title: 'Agreement Issued', sql: `TO_CHAR(s.custrecord_twc_srf_lic_pack_issued, 'DD/MM/YYYY')` },
                        ]
                    },
                    {
                        // @@NOTE: works permitted (licence executed + works permitted date) and at least one pending equipment action not on a SAF yet (non detached SAF action)
                        //         once all the equipment actions are done the SRF is completed (svc/oTWC_srf_sts_update_svc.js)
                        showCustomer: true,
                        id: 21, title: 'Works Permitted (SAF Required)', entity: 'srf', roles: [ROLE.AGENT], where: () => {
                            return `s.custrecord_twc_srf_status = ${twcUtils.SrfStatus.LicenceExecuted} and s.custrecord_twc_srf_permit_date is not null
                                    and exists (
                                        select  1
                                        from    customrecord_twc_eq_action ea
                                        where   ea.custrecord_twc_eq_action_srf = s.id
                                        and     ea.custrecord_twc_eq_action_sts = ${twcUtils.EqActionStatus.Pending}
                                        and     not exists (
                                                    select  1
                                                    from    customrecord_twc_saf_action sa
                                                    where   sa.custrecord_twc_saf_a_ea = ea.id
                                                    and     sa.custrecord_twc_saf_a_status != ${twcUtils.SafActionStatus.Detached}
                                                )
                                    )`;
                        },
                        fields: [
                            { id: 'permit_date', title: 'Works Permitted', sql: `TO_CHAR(s.custrecord_twc_srf_permit_date, 'DD/MM/YYYY')` },
                        ]
                    },
                    {
                        // @@NOTE: one column per TL check (completed date / Pending / N/A) + how many checks are done and how many still pending
                        id: 3, title: 'TL Checks', entity: 'srf', roles: [ROLE.TL], where: () => { return `s.custrecord_twc_srf_status = ${twcUtils.SrfStatus.UnderReview}`; },
                        fields: getSrfCheckFields().concat([
                            { id: 'checks_done', title: 'Checks Done', compute: (row) => { return countSrfChecks(row, false); } },
                            { id: 'checks_pending', title: 'Checks Pending', compute: (row) => { return countSrfChecks(row, true); } },
                        ])
                    },
                    {
                        id: 4, title: 'Feedback to be Issued', entity: 'srf', roles: [ROLE.TL], where: () => {
                            return `exists (
                                select  1
                                from    customrecord_twc_srf_wkf wkf
                                join    customrecord_twc_srf_wkfi wkfi on wkfi.custrecord_twc_srf_wkfi_parent = wkf.id
                                where   wkf.custrecord_twc_srf_wkf_parent = s.id
                                and     wkfi.custrecord_twc_srf_wkfi_stage = ${FEEDBACK_STAGE}
                                and     wkfi.custrecord_twc_srf_wkfi_status = ${WKF_ITEM.IN_PROGRESS}
                            )`;
                        },
                        fields: getSrfCheckFields()
                    },
                    {
                        id: 5, title: 'Drawing Required', entity: 'srf', roles: [ROLE.TL], where: () => {
                            return `s.custrecord_twc_srf_tl_drg_req = 'T' and s.custrecord_twc_srf_tl_drg_upl is null
                                    and NVL(s.custrecord_twc_srf_status, 0) not in (${twcUtils.SrfStatus.SRFCancelled}, ${twcUtils.SrfStatus.Completed})`;
                        },
                        fields: [
                            { id: 'drawing_assigned_to', title: 'Drawing Assigned To', sql: 'BUILTIN.DF(s.custrecord_twc_srf_tl_drg_assinged_to)' },
                        ]
                    },
                ]
            },
            {
                title: 'Licence Delivery',
                kpis: [
                    {
                        id: 6, title: 'Customer to Request Licence', entity: 'srf', roles: [ROLE.TL], where: () => { return `s.custrecord_twc_srf_status = ${twcUtils.SrfStatus.SRFApproved}`; },
                        fields: [
                            { id: 'approval_date', title: 'Approved', sql: `TO_CHAR(s.custrecord_twc_srf_approval_date, 'DD/MM/YYYY')` },
                        ]
                    },
                    {
                        id: 7, title: 'SDS to be Issued', entity: 'srf', roles: [ROLE.TL], custOnly: true, where: () => { return `s.custrecord_twc_srf_status = ${twcUtils.SrfStatus.LicenceRequested}`; },
                        fields: [
                            { id: 'licence_requested', title: 'Licence Requested', sql: `TO_CHAR(s.custrecord_twc_srf_lic_req, 'DD/MM/YYYY')` },
                            { id: 'licence_produced', title: 'SDS Pack Produced', sql: `TO_CHAR(s.custrecord_twc_srf_lic_pack_prod, 'DD/MM/YYYY')` },
                        ]
                    },
                    {
                        id: 8, title: 'SDS to be Signed', entity: 'srf', roles: [ROLE.TL], custOnly: true, where: () => { return `s.custrecord_twc_srf_status = ${twcUtils.SrfStatus.LicenceIssued}`; },
                        fields: [
                            { id: 'licence_issued', title: 'Licence Issued', sql: `TO_CHAR(s.custrecord_twc_srf_lic_pack_issued, 'DD/MM/YYYY')` },
                        ]
                    },
                    {
                        id: 9, title: 'SDS to be Executed', entity: 'srf', roles: [ROLE.TL], custOnly: true, where: () => { return `s.custrecord_twc_srf_status = ${twcUtils.SrfStatus.LicenceSigned}`; },
                        fields: [
                            { id: 'licence_signed', title: 'Licence Signed', sql: `TO_CHAR(s.custrecord_twc_srf_lic_pack_signed, 'DD/MM/YYYY')` },
                        ]
                    },
                    // @@NOTE: licence executed but TL has not entered the Works Permitted Date yet (oTWC_utils.js: getSrfWorksPermittedHtml)
                    {
                        id: 10, title: 'Permit Works', entity: 'srf', roles: [ROLE.TL], where: () => { return `s.custrecord_twc_srf_status = ${twcUtils.SrfStatus.LicenceExecuted} and s.custrecord_twc_srf_permit_date is null`; },
                        fields: [
                            { id: 'licence_executed', title: 'Licence Executed', sql: `TO_CHAR(s.custrecord_twc_srf_lic_pack_exec, 'DD/MM/YYYY')` },
                        ]
                    },
                ]
            },
            {
                // @@NOTE: customer / contractor view of the SAF process (the TL view is in 'Construction SAFs' and 'Pending SAFs')
                title: 'SAF Processing',
                kpis: [
                    {
                        // @@NOTE: customer column always shown: a user may raise a SAF on behalf of another company
                        id: 22, title: 'Pending Approval', entity: 'saf', roles: [ROLE.AGENT, ROLE.BASIC], where: () => { return `s.custrecord_twc_saf_status = ${twcUtils.SafStatus.Pending}`; },
                        showCustomer: true,
                        fields: [SAF_SUBMITTED, SAF_WORKS_START]
                    },
                    {
                        // @@NOTE: TL sent the SAF back with a comment, the submitter must review it, edit and re-submit (same columns as Pending Approval)
                        id: 23, title: 'Feedback to Review', entity: 'saf', roles: [ROLE.AGENT, ROLE.BASIC], where: () => { return `s.custrecord_twc_saf_status = ${twcUtils.SafStatus.FeedbackIssued}`; },
                        showCustomer: true,
                        fields: [SAF_SUBMITTED, SAF_WORKS_START]
                    },
                    {
                        showCustomer: true,
                        id: 24, title: 'Awaiting Photos', entity: 'saf', roles: [ROLE.AGENT], where: () => { return `s.custrecord_twc_saf_status = ${twcUtils.SafStatus.AwaitingPhotos}`; },
                        fields: [
                            { id: 'photos_requested', title: 'Photos Requested', sql: `TO_CHAR(s.custrecord_twc_saf_comp_photo_req, 'DD/MM/YYYY')` },
                        ]
                    },
                    {
                        // @@NOTE: all the SAFs with photos received (the TL review steps - reviewer, pending approval - are not split here)
                        showCustomer: true,
                        id: 25, title: 'Photos Received', entity: 'saf', roles: [ROLE.AGENT], where: () => { return `s.custrecord_twc_saf_status = ${twcUtils.SafStatus.PhotosReceived}`; },
                        fields: [
                            { id: 'photos_received', title: 'Photos Received', sql: `TO_CHAR(s.custrecord_twc_saf_comp_photo_rec, 'DD/MM/YYYY')` },
                        ]
                    },
                    {
                        // @@NOTE: same columns as Photos Received (id 25) + review approved date (client request)
                        id: 26, title: 'Partially Completed', entity: 'saf', roles: [ROLE.AGENT], where: () => { return `s.custrecord_twc_saf_status = ${twcUtils.SafStatus.PartiallyComplete}`; },
                        showCustomer: true,
                        fields: [
                            SAF_PHOTOS_RECEIVED,
                            { id: 'review_approved', title: 'Review Approved Date', sql: `TO_CHAR(s.custrecord_twc_saf_rev_approved, 'DD/MM/YYYY')` },
                        ]
                    },
                ]
            },
            {
                // @@NOTE: completion photos review process (ui/modules/oTWC_siteAccessUtils.js: setSafReviewer / setSafReviewed / approveSafReview)
                //         Photos Received (no reviewer yet) -> Pending Review (reviewer assigned) -> Review Pending Approval (reviewed, TL only)
                //         all construction SAFs: the SAF type column is hidden (client request)
                title: 'Construction SAFs',
                kpis: [
                    {
                        id: 11, title: 'Awaiting Photos', entity: 'saf', roles: [ROLE.TL], where: () => { return `s.custrecord_twc_saf_status = ${twcUtils.SafStatus.AwaitingPhotos}`; },
                        hideFields: ['saf_type'],
                        fields: [SAF_PHOTOS_REQUESTED]
                    },
                    {
                        id: 12, title: 'Photos Received', entity: 'saf', roles: [ROLE.TL], where: () => { return `s.custrecord_twc_saf_status = ${twcUtils.SafStatus.PhotosReceived} and s.custrecord_twc_saf_comp_reviewer is null`; },
                        hideFields: ['saf_type'],
                        fields: [SAF_PHOTOS_REQUESTED, SAF_PHOTOS_RECEIVED]
                    },
                    {
                        id: 13, title: 'Pending Review', entity: 'saf', roles: [ROLE.TL], where: () => { return `s.custrecord_twc_saf_status = ${twcUtils.SafStatus.PhotosReceived} and s.custrecord_twc_saf_comp_reviewer is not null and NVL(s.custrecord_twc_saf_rev_pending, 'F') = 'F'`; },
                        hideFields: ['saf_type'],
                        fields: [SAF_PHOTOS_REQUESTED, SAF_PHOTOS_RECEIVED, SAF_REVIEWER]
                    },
                    {
                        // @@NOTE: the review approver is only known once the review is approved (oTWC_siteAccessUtils.js: approveSafReview), so here it is the reviewer
                        id: 14, title: 'Review Pending Approval', entity: 'saf', roles: [ROLE.TL], where: () => { return `s.custrecord_twc_saf_rev_pending = 'T'`; },
                        hideFields: ['saf_type'],
                        fields: [SAF_PHOTOS_REQUESTED, SAF_PHOTOS_RECEIVED, SAF_REVIEWER]
                    },
                    {
                        id: 15, title: 'Partially Completed', entity: 'saf', roles: [ROLE.TL], where: () => { return `s.custrecord_twc_saf_status = ${twcUtils.SafStatus.PartiallyComplete}`; },
                        hideFields: ['saf_type'],
                        fields: [
                            SAF_PHOTOS_REQUESTED, SAF_PHOTOS_RECEIVED, SAF_REVIEWER,
                            { id: 'review_approver', title: 'Review Approver', sql: 'BUILTIN.DF(s.custrecord_twc_saf_rev_approved_by)' },
                            { id: 'review_approved', title: 'Review Approved Date', sql: `TO_CHAR(s.custrecord_twc_saf_rev_approved, 'DD/MM/YYYY')` },
                        ]
                    },
                ]
            },
            {
                title: 'Pending SAFs / Trouble Tickets',
                kpis: [
                    {
                        id: 16, title: 'Pending Approval', detailsTitle: 'SAFs Pending Approval', entity: 'saf', roles: [ROLE.TL], where: () => { return `s.custrecord_twc_saf_status = ${twcUtils.SafStatus.Pending}`; },
                        fields: [SAF_WORKS_START]
                    },
                    { id: 17, title: 'Open TTs', detailsTitle: 'Trouble Tickets / Open TTs', entity: 'tkt', roles: [ROLE.TL], where: () => { return `NVL(s.custrecord_twc_trbl_tkt_status, 0) not in (${twcUtils.tktStatus.Resolved}, ${twcUtils.tktStatus.Cancelled})`; } },
                    {
                        // @@NOTE: Issue 209: the cases are not assigned (oTWC_config.js: TKT_CASE_ASSIGNEE), the new tickets show here so staff can pick them up
                        //         not assessed = no 'Assessed' date (set the first time the assessment is done on the case: oTWC_support_case_ue.js: updateAssessment)
                        //         FSA cases with no customer have no ticket, so they are not here
                        id: 28, title: 'New TTs', detailsTitle: 'Trouble Tickets / New (not assessed)', entity: 'tkt', roles: [ROLE.TL],
                        where: () => { return `s.custrecord_twc_trbl_tkt_assessed is null and NVL(s.custrecord_twc_trbl_tkt_status, 0) not in (${twcUtils.tktStatus.Resolved}, ${twcUtils.tktStatus.Cancelled})`; }
                    },
                ]
            },
            {
                title: 'Trouble Tickets',
                kpis: [
                    {
                        // @@NOTE: category, priority, assigned to (and author / customer) are for the TL view only (client request)
                        id: 27, title: 'Open TTs', entity: 'tkt', roles: [ROLE.AGENT, ROLE.BASIC], where: () => { return `NVL(s.custrecord_twc_trbl_tkt_status, 0) not in (${twcUtils.tktStatus.Resolved}, ${twcUtils.tktStatus.Cancelled})`; },
                        showFields: ['record_name', 'site_name', 'submitted_date', 'status_name']
                    },
                ]
            },
        ]

        // @@NOTE: see ROLE: a user has one role, agent passes = at least one customer on the profile Agent Passes field (custrecord_twc_prof_agent_passes)
        //         the result is kept on userInfo (dashboardRoles) as it is needed more than once per request
        function getUserRoles(userInfo) {
            if (userInfo.isEmployee) { return [ROLE.TL]; }
            if (userInfo.dashboardRoles) { return userInfo.dashboardRoles; }

            var agentPasses = coreSQL.first(`select custrecord_twc_prof_agent_passes as agent_passes from customrecord_twc_prof where id = ${parseInt(userInfo.profile) || 0}`)?.agent_passes;
            var hasAgentPasses = !!(agentPasses && String(agentPasses).trim());

            userInfo.dashboardRoles = [(hasAgentPasses || userInfo.canSign) ? ROLE.AGENT : ROLE.BASIC];
            return userInfo.dashboardRoles;
        }

        // @@NOTE: custOnly KPIs (SDS / licence agreement) are never visible to contractor companies, even with an agent pass (oTWC_config.js: canSeeSds)
        function isKpiVisible(kpi, userRoles, userInfo) {
            if (kpi.custOnly && !userInfo.isEmployee && !userInfo.companyProfile?.isCustomer) { return false; }
            if (kpi.visible && !kpi.visible(userInfo)) { return false; }
            return !!kpi.roles.find(r => { return userRoles.indexOf(r) >= 0; });
        }

        function getVisibleKpis(userInfo) {
            var userRoles = getUserRoles(userInfo);
            var kpis = [];
            core.array.each(_sections, section => {
                core.array.each(section.kpis, kpi => {
                    if (isKpiVisible(kpi, userRoles, userInfo)) { kpis.push(kpi); }
                })
            })
            return kpis;
        }

        // @@NOTE: returns { section, kpi } for a KPI the user can see, throws otherwise
        function getUserKpi(userInfo, id) {
            var userRoles = getUserRoles(userInfo);
            var found = null;
            core.array.each(_sections, section => {
                var kpi = section.kpis.find(k => { return k.id == id; });
                if (kpi && !found) { found = { section: section, kpi: kpi }; }
            })
            if (!found) { throw new Error(`No dashboard found [${id}]`); }
            if (!isKpiVisible(found.kpi, userRoles, userInfo)) { throw new Error('You do not have access to this KPI'); }
            return found;
        }


        function buildDashHtml(dashboard) {
            // @@NOTE: clicking the KPI opens the details list (oTWC_dashBoards.js => oTWC_dashBoards_sl.js?kpi=[id])
            return `
                <div class="twc-dashboard" data-id="${dashboard.id}">
                    <div class="twc-dashboard-title">
                        ${dashboard.title}
                    </div>
                    <div class="twc-dashboard-content">
                        <span class="twc-wait-cursor">
                            ${twcIcons.get('waitWheel', 34)}
                        </span>
                    </div>
                </div>
            `
        }

        function buildDashboardsHtml(userInfo) {
            var userRoles = getUserRoles(userInfo);
            var html = '';
            core.array.each(_sections, section => {
                var tiles = '';
                core.array.each(section.kpis, kpi => {
                    if (isKpiVisible(kpi, userRoles, userInfo)) { tiles += buildDashHtml(kpi); }
                })
                if (!tiles) { return; }

                html += `
                    <div class="twc-dashboard-section">
                        <div class="twc-dashboard-section-title">${section.title}</div>
                        <div class="twc-dashboards">
                            ${tiles}
                        </div>
                    </div>
                `;
            })
            return html;
        }

        // @@IMPORTANT: the from / where of a KPI, shared by the count (runDashboards) and the details list (getKpiDetails) so they always match
        //              accessFilters caches the access filter per entity for the request (agent pass filters run a few queries each)
        function getKpiFromWhere(userInfo, kpi, accessFilters) {
            var entity = ENTITY[kpi.entity];
            if (!entity) { throw new Error(`Invalid KPI entity [${kpi.entity}]`); }
            if (!accessFilters) { accessFilters = {}; }
            if (accessFilters[kpi.entity] === undefined) { accessFilters[kpi.entity] = entity.accessFilter(userInfo); }

            var custOnlyFilter = '';
            if (kpi.custOnly && !userInfo.isEmployee) {
                if (!userInfo.companyProfile?.isCustomer) { throw new Error('You do not have access to this KPI'); }
                custOnlyFilter = ` and s.custrecord_twc_srf_cust = ${parseInt(userInfo.companyProfile.id) || 0} `;
            }

            return `
                from    ${entity.table} s
                join    customrecord_twc_site site on site.id = s.${entity.siteField}
                where   (${kpi.where(userInfo)})
                ${custOnlyFilter}
                ${accessFilters[kpi.entity]}
            `;
        }

        function getErrorHtml(error) {
            return `
                <div>
                    ${twcIcons.get('sadFace', 28, 'red')}
                </div>
                <div style="font-size: 0.5em; font-weight: normal;">
                    ${error.message}
                </div>
            `;
        }

        // @@NOTE: returns { [kpi id]: count or error html } for all the KPIs the user can see
        //         each KPI has its own try / catch so one failing KPI does not affect the others
        function runDashboards(userInfo) {
            var values = {};
            var accessFilters = {};
            core.array.each(getVisibleKpis(userInfo), kpi => {
                try {
                    values[kpi.id] = coreSQL.first(`select count(*) as c ${getKpiFromWhere(userInfo, kpi, accessFilters)}`)?.c || 0;
                } catch (error) {
                    core.logError('DASHBOARD-KPI', `${kpi.id} :: ${error.message}`);
                    values[kpi.id] = getErrorHtml(error);
                }
            })
            return values;
        }

        // @@NOTE: the list columns of a KPI: entity fields + KPI specific fields (customer column hidden to customer only users)
        function getKpiFields(userInfo, kpi) {
            var customerOnly = !userInfo.isEmployee && !userInfo.companyProfile?.isVendor && !kpi.showCustomer;
            var hideFields = kpi.hideFields || [];
            var fields = ENTITY[kpi.entity].fields.filter(f => { return !(f.customerColumn && customerOnly) && hideFields.indexOf(f.id) < 0; });
            if (kpi.showFields) {
                fields = kpi.showFields.map(id => { return fields.find(f => { return f.id == id; }); }).filter(f => { return !!f; });
            }
            core.array.each(kpi.fields || [], f => {
                var idx = f.before ? fields.findIndex(ef => { return ef.id == f.before; }) : -1;
                if (idx >= 0) { fields.splice(idx, 0, f); } else { fields.push(f); }
            });
            return fields;
        }

        // @@NOTE: KPI details: same from / where as the KPI count, oldest to newest (created, then id)
        function getKpiDetails(userInfo, id) {
            var info = getUserKpi(userInfo, id);
            var fields = getKpiFields(userInfo, info.kpi);
            // @@NOTE: compute fields are not selected, their value is calculated from the row once selected (field.compute(row))
            var selectFields = fields.filter(f => { return !f.compute; }).map(f => { return `${typeof f.sql == 'function' ? f.sql(userInfo) : f.sql} as ${f.id}`; }).join(', ');
            var computeFields = fields.filter(f => { return !!f.compute; });

            info.fields = fields;
            info.rows = coreSQL.run(`
                select  s.id as record_id, 'View' as view_link, ${selectFields}
                ${getKpiFromWhere(userInfo, info.kpi)}
                order by s.created asc, s.id asc
            `);
            if (computeFields.length > 0) {
                core.array.each(info.rows, row => {
                    core.array.each(computeFields, f => { row[f.id] = f.compute(row); });
                });
            }
            return info;
        }

        // @@NOTE: KPI details page (oTWC_dashBoards_sl.js?kpi=[id]): title (used as page title) + table
        //         the left most column opens the record page (view mode) in a new tab, the record count is on the footer of the 2nd column (addCount)
        function renderKpiDetails(userInfo, id) {
            var info = getKpiDetails(userInfo, id);
            var entity = ENTITY[info.kpi.entity];

            var columns = [
                {
                    id: 'view_link', title: '', styles: { width: '60px', 'text-align': 'center' }, noSort: true, noFilter: true, noExport: true,
                    link: { url: core.url.script(entity.recordScript) + '&recId=${record_id}', valueField: 'record_id', target: '_blank' }
                },
            ];
            core.array.each(info.fields, f => {
                var col = { id: f.id, title: f.title, nullText: '' };
                if (f.type) { col.type = f.type; }
                if (columns.length == 1) { col.addCount = true; }
                columns.push(col);
            });

            return {
                title: info.kpi.detailsTitle || `${info.section.title} / ${info.kpi.title}`,
                table: twcUI.render({
                    id: 'kpi-details-table',
                    type: twcUI.CTRL_TYPE.TABLE,
                    label: info.kpi.title,
                    columns: columns,
                    dataSource: info.rows,
                    showToolbar: true,
                    showEditDelete: false,
                    readOnly: true,
                    // @@NOTE: table height = window height, so the table scrolls vertically (the table option is fitScreen)
                    fitScreen: true,
                    showFooter: true,
                    // @@NOTE: no records: still show the column headings (client request)
                    showEmptyHeader: true
                })
            }
        }

        return {

            buildDashboardsHtml: buildDashboardsHtml,
            runDashboards: runDashboards,
            renderKpiDetails: renderKpiDetails,
            getErrorHtml: getErrorHtml

        }
    });
