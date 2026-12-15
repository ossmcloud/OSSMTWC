/**
 * @NApiVersion 2.1
 * @NScriptType Suitelet
 */
define(['N/file', 'SuiteBundles/Bundle 548734/O/core.js', 'SuiteBundles/Bundle 548734/O/core.date.js', 'SuiteBundles/Bundle 548734/O/core.sql.js', 'SuiteBundles/Bundle 548734/O/ui/nsSuitelet.js', './views/oTWC_baseView_ue.js', './views/oTWC_baseView.js', '../ui/modules/oTWC_siteInfoUtils.js', '../ui/modules/oTWC_siteLocatorUtils.js', '../ui/modules/oTWC_siteAccessUtils.js', '../O/controls/oTWC_ui_fieldPanel.js', '../data/oTWC_utils.js', '../data/oTWC_config.js', '../data/oTWC_saf.js', '../data/oTWC_safTimeBlock.js', '../O/controls/oTWC_ui_ctrl.js', '../data/oTWC_icons.js'],
    function (file, core, cored, coreSql, uis, twcBaseViewUE, twcBaseView, twcSiteInfoUtils, twcSiteLocatorUtils, twcSiteAccessUtils, twcUIPanel, twcUtils, twcConfig, twcSaf, twcSafTimeBlock, twcUI, twcIcons) {

        var PAGE_VERSION = 'v0.01';

        var suiteLet = uis.new({ title: 'TL Site Access', script: 'SuiteScripts/OSSMTWC/ui/oTWC_siteAccess_cs.js' });
        suiteLet.get = (context, s) => {

            var pageData = twcBaseView.initPageData(context);

            var html = '';
            if (context.request.parameters.siteId || context.request.parameters.recId) {
                if (context.request.parameters.err == 'T') { s.form.bannerError('SUBMIT ERRORS', 'some errors occurred during save, please look at the logs for more info', 5000) }

                pageData.siteAccessInfo = twcSiteAccessUtils.getSiteAccessInfo(pageData, context.request.parameters.reUse == 'T');

                var safStatus = pageData.siteAccessInfo[twcSaf.Fields.STATUS];
                // @@NOTE: 'SAF is in the past' = the day after the LAST time block (it was the start time block: a SAF over several days was in the past from its 2nd day)
                //         same date as the Awaiting Photos job (svc/oTWC_saf_sts_update_svc.js: MAX time block date), fallback: end / start time block
                var safIsInThePast = false;
                if (context.request.parameters.recId) {
                    var safLastBlockDate = coreSql.first(`
                        select  TO_CHAR(MAX(tb.${twcSafTimeBlock.Fields.BLOCK_DATE}), 'YYYY-MM-DD') as last_date
                        from    ${twcSafTimeBlock.Type} tb
                        where   tb.${twcSafTimeBlock.Fields.SAF} = ${parseInt(context.request.parameters.recId) || 0}
                    `)?.last_date;
                    if (!safLastBlockDate) {
                        safLastBlockDate = (pageData.siteAccessInfo[twcSaf.Fields.END_TIME_BLOCK] || pageData.siteAccessInfo[twcSaf.Fields.START_TIME_BLOCK] || '').split(' ')[0];
                    }
                    safIsInThePast = !!safLastBlockDate && safLastBlockDate < twcUtils.today();
                }
                var safRequiresSrf = twcUtils.getSafType(pageData.siteAccessInfo[twcSaf.Fields.R_TYPE])?.requires_srf == 'T';

                pageData.siteInfo = twcSiteInfoUtils.getSiteInfo(pageData.siteAccessInfo.siteId || context.request.parameters.siteId, pageData.userInfo);

                pageData.timeBlocks = twcUtils.getSafTimeBlocks();
                pageData.siteTimeBlocks = twcSiteAccessUtils.getAllSafTimeBlocks(pageData.siteAccessInfo, pageData.userInfo);
                pageData.safActionDetachReason = twcUtils.getSafActionDetachReason();
                // @@NOTE: completion photos review pending approval: TL only badge right by the status (the submitter does not know about the approval step)
                var reviewPending = pageData.siteAccessInfo?.[twcSaf.Fields.REVIEW_PENDING_APPROVAL] === true || pageData.siteAccessInfo?.[twcSaf.Fields.REVIEW_PENDING_APPROVAL] == 'T';
                // @@NOTE: sent back = not pending but the reviewer's proposal is still there (it is cleared on approval, see oTWC_siteAccessUtils.js: approveSafReview)
                var reviewSentBack = !reviewPending && !!pageData.siteAccessInfo?.[twcSaf.Fields.PROPOSED_REVIEW_COMMENT];
                var reviewPendingBadge = '';
                if (pageData.userInfo.isEmployee && (reviewPending || reviewSentBack)) {
                    reviewPendingBadge = `<span style="width: 5px;"></span><span class="twc-record-status" style="padding: 0px 11px; vertical-align: middle; background-color: ${reviewPending ? 'orange' : 'crimson'}; color: white; white-space: nowrap;" title="${reviewPending ? 'The completion photos review is waiting for approval' : 'The approver sent the completion photos review back to the reviewer, see the Completion Photos Log'}">${reviewPending ? 'Review pending approval' : 'Review sent back'}</span>`;
                }
                pageData.recordStatus = `<div class="twc-div-span-table">${twcSaf.getSafStatusHtml(safStatus)}${reviewPendingBadge}</div>`;
                if (context.request.parameters.recId) {

                    var safIsInThePastMsg = safIsInThePast ? `<span style="padding-right: 5px;text-align: right; vertical-align: middle;">SAF is in the past${pageData.userInfo.powerUser ? '<span style="display: block; font-size: 8px;">(you can edit the SAF because you have special permissions)</span>' : ''}</span><span style="vertical-align: middle;">${twcIcons.get('exclamation', 24)}</span><span style="width: 5px;"></span>` : '';

                    var safCode = pageData.siteAccessInfo.name;
                    if (context.request.parameters.reUse == 'T') { safCode = 'REUSE: ' + safCode; }
                    s.form.f.title += ` - ${safCode}`;
                    // @@NOTE: SAF migrated from Radix (data_migration/oTWC_dm_saf.js): badge right by the status (same as the SRF page); not on a re-use (that is a new SAF)
                    var radixMigrated = context.request.parameters.reUse != 'T' && (pageData.siteAccessInfo[twcSaf.Fields.RADIX_MIGRATED] === true || pageData.siteAccessInfo[twcSaf.Fields.RADIX_MIGRATED] == 'T');
                    var radixMigratedBadge = '';
                    if (radixMigrated) {
                        // @@NOTE: the radix id goes in a title attribute: html special characters are stripped
                        var radixId = String(pageData.siteAccessInfo[twcSaf.Fields.RADIX_ID] || '').replace(/[&<>"']/g, '');
                        radixMigratedBadge = `<span style="width: 5px;"></span><span class="twc-record-status" style="padding: 0px 11px; vertical-align: middle; background-color: magenta; color: white; white-space: nowrap;" title="This SAF was migrated from Radix${radixId ? ` (Radix Id: ${radixId})` : ''}">Migrated from Radix</span>`;
                    }
                    pageData.recordStatus = `
                        <div class="twc-div-span-table">
                            ${safIsInThePastMsg}
                            <span class="twc-record-status" style="border: 1px solid var(--grid-color); padding: 0px 34px; font-size: 20px; vertical-align: middle; background-color: var(--accent-bkgd-color); color: var(--accent-fore-color)">
                                ${safCode}
                            </span>
                            <span style="width: 5px;"></span>
                            ${pageData.recordStatus}
                            ${radixMigratedBadge}
                        </div>
                    `
                }
                // @@NOTE: if we have no recId is because we have a new SAF, we have a submit button at the bottom of the page for it, we use the forceViewOnly to hide the Save/Cancel buttons
                // @@NOTE: a cancelled SAF (or an old 'Rejected' one, status no longer used) is closed: no edit, no status change, it cannot be re-submitted ('Re Use' creates a new SAF)
                var safClosed = !!context.request.parameters.recId && (safStatus == twcSaf.Status.Cancelled || safStatus == twcSaf.Status.Rejected);
                // @@NOTE: 'Feedback Issued' = TL sent the SAF back to the submitter, who can edit and re-submit it (with a comment, see requireResubmitComment)
                var canEdit = pageData.userInfo.isEmployee ? !safClosed : (safStatus == twcSaf.Status.Pending || safStatus == twcSaf.Status.Approved || safStatus == twcSaf.Status.FeedbackIssued);
                // @@NOTE: Issue 316: customers / contractors can only edit (and cancel) the SAFs raised by their own company (twcConfig.isSafRaisedByUserCompany),
                //         the other SAFs they can see (agent pass, customer, primary contractor) are view only and their MS / H&S documents are not shown
                var isExistingSaf = !!context.request.parameters.recId && context.request.parameters.reUse != 'T';
                var safRaisedByUser = isExistingSaf ? twcConfig.isSafRaisedByUserCompany(pageData.userInfo, context.request.parameters.recId) : true;
                if (!pageData.userInfo.isEmployee && !safRaisedByUser) { canEdit = false; }
                // @@NOTE: employees with EDIT (level 2) permission can only edit the SAFs they authored, FULL can edit any (twcConfig.canUserEditSaf, also enforced on save)
                var employeeCanEditSaf = (pageData.userInfo.isEmployee && isExistingSaf) ? twcConfig.canUserEditSaf(pageData.userInfo, context.request.parameters.recId) : true;
                if (!employeeCanEditSaf) { canEdit = false; }
                // @@NOTE: a SAF in the past cannot be edited (unless power user), also when feedback was issued: the submitter must use 'Re Use' to create a new SAF
                if (canEdit && safIsInThePast) {
                    if (!pageData.userInfo.powerUser) {
                        canEdit = false;
                    }
                }

                if (safIsInThePast) {
                    pageData.recordStatus += ' '
                }


                // @@NOTE: a closed SAF cannot be opened in edit mode, not even by adding edit=T to the url
                if (safClosed) { pageData.editMode = false; }
                // @@NOTE: same for customers / contractors on an existing SAF they cannot edit (status, in the past, raised by another company), edit=T used to open the builder anyway
                if (!pageData.userInfo.isEmployee && isExistingSaf && !canEdit) { pageData.editMode = false; }
                if (!employeeCanEditSaf) { pageData.editMode = false; }

                // @@NOTE: external users editing / re-submitting an existing SAF (not 'Re Use') must enter a comment (ui/js/oTWC_siteAccess.js: saf-submit)
                //         computed here because pageData.userInfo is removed from the client page in production (oTWC_baseView_ue.js)
                pageData.requireResubmitComment = !pageData.userInfo.isEmployee && !!context.request.parameters.recId && !!pageData.editMode && context.request.parameters.reUse != 'T';

                // @@NOTE: we set pageData.forceViewOnly = true because we do not want the baseView save/cancel buttons
                pageData.forceViewOnly = canEdit ? context.request.parameters.recId === undefined : true;
                if (pageData.editMode) { pageData.forceViewOnly = true; }

                // @@NOTE: permission levels for the action buttons (also enforced on the post actions, see suiteLet.post)
                //          EDIT: Review Photos (assigned reviewer), Re Use, Upload Completion Photos, Cancel SAF (customers / contractors, own SAF)
                //          FULL: Change Status / Comment (staff, incl. cancelling any SAF), Detach equipment action (staff), Assign Reviewer, Approve Photos Review
                //          (Change Status / Detach were EDIT, client request: NEXUS role permissions)
                var hasEditLevel = twcConfig.hasPermissionLevel(pageData.userInfo.permission, twcConfig.PERMISSION_LEVEL.EDIT);
                var hasFullLevel = twcConfig.hasPermissionLevel(pageData.userInfo.permission, twcConfig.PERMISSION_LEVEL.FULL);

                //
                var canChangeStatus = (pageData.userInfo.isEmployee && hasFullLevel) ? (safStatus != twcSaf.Status.Complete && !safClosed) : false;
                if (core.me()) { canChangeStatus = true; }
                // @@NOTE: re-use draft (reUse=T): the page shows the ORIGINAL SAF (recId) with the status forced to Pending (twcSiteAccessUtils.getSiteAccessInfo)
                //         no status change / re-use from here or it would act on the original SAF (Issue 123: 'cancel' of a re-used SAF did not cancel it)
                var isReUseDraft = !!context.request.parameters.recId && context.request.parameters.reUse == 'T';
                if (isReUseDraft) { canChangeStatus = false; }
                // @@NOTE: customers / contractors can only cancel their own SAF when Pending, Approved, Awaiting Photos or Feedback Issued (twcSiteAccessUtils.canExternalCancelSaf, also enforced on the server)
                var externalCanCancel = isExistingSaf && safRaisedByUser && twcSiteAccessUtils.canExternalCancelSaf(pageData.userInfo, safStatus, context.request.parameters.recId);
                if (externalCanCancel) {
                    // @@NOTE: externalCancel => the client shows only the comment (reason) box, no status drop down (ui/js/oTWC_siteAccess.js: cancelSafExternal)
                    pageData.externalCancel = true;
                    pageData.allowedStatues = [twcUtils.getSafStatusName(twcUtils.SafStatus.Cancelled, true)];
                } else if (canChangeStatus) {
                    pageData.allowedStatues = [];
                    if (!safIsInThePast) { pageData.allowedStatues.push(twcUtils.getSafStatusName(twcUtils.SafStatus.Pending, true)); }
                    if (pageData.userInfo.isEmployee) {
                        pageData.allowedStatues.push(twcUtils.getSafStatusName(twcUtils.SafStatus.Approved, true));
                        // @@NOTE: 'Rejected' removed (same effect as 'Cancelled'), 'Feedback Issued' sends the SAF back to the submitter instead
                        pageData.allowedStatues.push(twcUtils.getSafStatusName(twcUtils.SafStatus.FeedbackIssued, true));
                        if (safRequiresSrf) {
                            pageData.allowedStatues.push(twcUtils.getSafStatusName(twcUtils.SafStatus.AwaitingPhotos, true));
                            pageData.allowedStatues.push(twcUtils.getSafStatusName(twcUtils.SafStatus.PhotosReceived, true));
                        }
                        pageData.allowedStatues.push(twcUtils.getSafStatusName(twcUtils.SafStatus.PartiallyComplete, true));
                        pageData.allowedStatues.push(twcUtils.getSafStatusName(twcUtils.SafStatus.Complete, true));
                    }
                    pageData.allowedStatues.push(twcUtils.getSafStatusName(twcUtils.SafStatus.Cancelled, true));
                }

                html = twcBaseViewUE.initView(PAGE_VERSION, pageData, 'oTWC_siteAccess');
                html = html.replaceAll('{SITE_MAIN_INFO_PANEL}', `${twcSiteInfoUtils.renderInfoPanel(pageData.siteInfo)}`)

                var readOnly = context.request.parameters.edit != 'T' || safClosed;
                // @@NOTE: Contractor Files (MS / H&S) in view mode: employees, the company that raised the SAF and the SAF primary contractor (the files are theirs) only (Issue 316)
                var showContractorFiles = pageData.userInfo.isEmployee || safRaisedByUser || (!!pageData.userInfo.companyProfile?.id && pageData.userInfo.companyProfile.id == pageData.siteAccessInfo[twcSaf.Fields.PRIMARY_CONTRACTOR]);
                var fieldGroups = twcSiteAccessUtils.getSAFInfoPanels(pageData.siteAccessInfo, pageData.userInfo, { siteTimeBlocks: pageData.siteTimeBlocks, editMode: pageData.editMode, showContractorFiles: showContractorFiles });
                html = html.replaceAll('{SITE_ACCESS_DETAILS}', twcUIPanel.render(fieldGroups, readOnly));

                if (context.request.parameters.recId === undefined) {
                    html = html.replaceAll('{CONDITION_OF_ACCESS}', `<b>Select SAF Setup & Access Requirements to begin</b>`);
                    html = html.replaceAll('{TIME_BLOCKS}', '');

                } else {
                    var timeBlocks = twcUI.render({ type: twcUI.CTRL_TYPE.TABLE, dataSource: twcSiteAccessUtils.getSafTimeBlocks(context.request.parameters.recId) })
                    
                    var actions = '';
                    if (pageData.editMode) {
                        actions += twcUI.render({ type: twcUI.CTRL_TYPE.BUTTON, value: 'Cancel', id: 'cancel-button' })

                        html = html.replaceAll('{CONDITION_OF_ACCESS}', '');
                        html = html.replaceAll('{TIME_BLOCKS}', '');

                    } else {

                        html = html.replaceAll('{CONDITION_OF_ACCESS}', `${pageData.siteAccessInfo[twcSaf.Fields.CONDITIONS_OF_ACCESS] || ''}`);
                        html = html.replaceAll('{TIME_BLOCKS}', `<div class="twc-control-panel-title" style="padding: 6px;">Time Blocks</div>${timeBlocks}`);

                        if (safRequiresSrf && (safStatus == twcSaf.Status.Approved || safStatus == twcSaf.Status.AwaitingPhotos || safStatus == twcSaf.Status.PhotosReceived || safStatus == twcSaf.Status.PartiallyComplete)) {
                            if (pageData.userInfo.isEmployee && (safStatus == twcSaf.Status.PhotosReceived || safStatus == twcSaf.Status.PartiallyComplete)) {
                                // @@NOTE: completion photos review: reviewer reviews -> pending approval -> approver approves / sends back (ui/modules/oTWC_siteAccessUtils.js: setSafReviewed)
                                if (reviewPending) {
                                    if (pageData.userInfo.canApproveSafReview && hasFullLevel) {
                                        actions += twcUI.render({ type: twcUI.CTRL_TYPE.BUTTON, value: 'Approve Photos Review', id: 'approve-review-button' });
                                    }
                                } else if (pageData.siteAccessInfo[twcSaf.Fields.COMPLETION_REVIEWER] == pageData.userInfo.profile) {
                                    // @@NOTE: step after 'Assign Reviewer' (the assigned reviewer only), the button was 'Completion Reviewed' (client request)
                                    if (hasEditLevel) {
                                        actions += twcUI.render({ type: twcUI.CTRL_TYPE.BUTTON, value: 'Review Photos', id: 'review-completion-button' });
                                    }
                                } else if (hasFullLevel) {
                                    actions += twcUI.render({ type: twcUI.CTRL_TYPE.BUTTON, value: 'Assign Reviewer', id: 'assign-reviewer-button' });
                                }
                            }

                            // @@NOTE: EDIT permission for everybody (employees and customers / contractors), see twcSiteAccessUtils.canExternalSetPhotosReceived (it was FULL, client request)
                            if (hasEditLevel && (safStatus == twcSaf.Status.AwaitingPhotos || safStatus == twcSaf.Status.PhotosReceived || safStatus == twcSaf.Status.PartiallyComplete)) {
                                actions += twcUI.render({ type: twcUI.CTRL_TYPE.BUTTON, value: 'Upload Completion Photos', id: 'upload-photos-button' });
                            }

                        }
                        if (externalCanCancel) {
                            // @@NOTE: same dialog as the employees 'Change Status / Comment', with 'Cancelled' as the only status (comment / reason mandatory)
                            actions += twcUI.render({ type: twcUI.CTRL_TYPE.BUTTON, value: 'Cancel SAF', id: 'change-status-button' });
                        } else if (canChangeStatus) {
                            actions += twcUI.render({ type: twcUI.CTRL_TYPE.BUTTON, value: 'Change Status / Comment', id: 'change-status-button' });
                        }
                        // @@NOTE: Issue 123: customers / contractors can only re-use the SAFs raised by their own company (e.g. a customer cannot re-use a SAF raised by their primary contractor)
                        if (hasEditLevel && !isReUseDraft && (pageData.userInfo.isEmployee || safRaisedByUser)) {
                            actions += twcUI.render({ type: twcUI.CTRL_TYPE.BUTTON, value: 'Re Use', id: 're-use-button' });
                        }
                    }

                    if (actions) { html = html.replaceAll('<div id="custom-actions"></div>', `<div id="custom-actions">${actions}</div>`); }
                }

            } else {
                pageData.data.safInfo = twcSiteLocatorUtils.getSiteSaf(null, pageData.userInfo);
                html = twcBaseViewUE.initView(PAGE_VERSION, pageData, 'oTWC_siteLocatorPanel');
                html = html.replace('{SITE_LOCATOR_PANEL}', twcSiteAccessUtils.renderSiteAccessPanel(pageData.userInfo, pageData.permission.featureId));
            }

            s.form.fieldHtml(html);
        };



        suiteLet.post = (context, s) => {
            if (context.request.parameters.action == 'get-access-requirements') {
                var payload = JSON.parse(context.request.body);
                return twcSiteAccessUtils.getAccessRequirements(payload);

            } else if (context.request.parameters.action == 'get-vendor-picw') {
                var payload = JSON.parse(context.request.body);
                return { data: twcUtils.getProfiles({ company: payload.vendor, filters: { 'custrecord_twc_prof_picw_acceptable': 'T', 'custrecord_twc_prof_safe_pass_cert_exp': { op: '>', value: 'CURRENT_DATE' } } }) };

            } else if (context.request.parameters.action == 'get-reuse-sites') {
                // @@NOTE: SAF Re-Use site picker on the SAF page ('Re Use' button, ui/js/oTWC_siteAccess.js: openReUseDialog)
                //         same sites as the SAF locator list (oTWC_siteLocatorUtils.js: getSites): all for employees, active public ones for everyone else
                var userInfo = twcConfig.userInfo(context);
                var siteWhere = userInfo.isEmployee ? '' : `where s.isinactive = 'F' and s.custrecord_twc_site_public in (${twcUtils.PUBLIC_FLAG.Yes})`;
                return { data: coreSql.run(`select s.id as value, s.name as text from customrecord_twc_site s ${siteWhere} order by s.name`) };

            } else if (context.request.parameters.action == 'get-vendor-docs') {
                var payload = JSON.parse(context.request.body);
                return { data: twcSiteAccessUtils.getVendorDocs(payload) };

            } else if (context.request.parameters.action == 'get-vendor-persons') {
                var payload = JSON.parse(context.request.body);
                return { data: twcUtils.getProfiles({ company: payload.vendor, canAttend: true }) };

            } else if (context.request.parameters.action == 'saf-crew-record') {
                var userInfo = twcConfig.userInfo(context);
                var payload = JSON.parse(context.request.body);
                var fields = twcSiteAccessUtils.getSafCrewRecord(payload, userInfo);
                return fields;

            } else if (context.request.parameters.action == 'saf-action-record') {
                var userInfo = twcConfig.userInfo(context);
                var payload = JSON.parse(context.request.body);
                var fields = twcSiteAccessUtils.getSafActionRecord(payload, userInfo);
                return fields;

            } else if (context.request.parameters.action == 'saf-action-list') {
                var userInfo = twcConfig.userInfo(context);
                var payload = JSON.parse(context.request.body);
                var fields = twcSiteAccessUtils.getSafActionList(payload, userInfo);
                return twcUIPanel.render(fields, true)
                //return fields;

            } else if (context.request.parameters.action == 'get-srf-actions') {
                var payload = JSON.parse(context.request.body);
                return { data: twcUtils.getSrfActions(payload) };

            } else if (context.request.parameters.action == 'save-new-saf') {
                var userInfo = twcConfig.userInfo(context);
                // @@NOTE: create / edit / re-use a SAF needs EDIT permission
                twcConfig.requirePermissionLevel(userInfo, twcConfig.PERMISSION_LEVEL.EDIT, 'save this SAF');
                var payload = JSON.parse(context.request.body);
                return twcSiteAccessUtils.saveNewSaf(payload, userInfo);

            } else if (context.request.parameters.action == 'edit-saf-status') {
                var payload = JSON.parse(context.request.body);
                return twcSiteAccessUtils.editSafStatus(payload, twcConfig.userInfo(context));

            } else if (context.request.parameters.action == 'upload-saf-photo') {
                // @@NOTE: 'Upload Completion Photos' needs EDIT permission (employees and customers / contractors, it was FULL, client request)
                twcConfig.requirePermissionLevel(twcConfig.userInfo(context), twcConfig.PERMISSION_LEVEL.EDIT, 'upload completion photos');
                twcSiteAccessUtils.saveSafImage(JSON.parse(context.request.body));
                return { status: 'success' };

            } else if (context.request.parameters.action == 'saf-get-reviewers') {
                // @@NOTE: 'Assign Reviewer' needs FULL permission
                twcConfig.requirePermissionLevel(twcConfig.userInfo(context), twcConfig.PERMISSION_LEVEL.FULL, 'assign a reviewer');
                var payload = JSON.parse(context.request.body);
                return { data: twcUtils.getSafReviewers(payload) };

            } else if (context.request.parameters.action == 'saf-set-reviewer') {
                var userInfo = twcConfig.userInfo(context);
                // @@NOTE: 'Assign Reviewer' needs FULL permission
                twcConfig.requirePermissionLevel(userInfo, twcConfig.PERMISSION_LEVEL.FULL, 'assign a reviewer');
                var payload = JSON.parse(context.request.body);
                twcSiteAccessUtils.setSafReviewer(payload, userInfo);
                return { status: 'success' };

            } else if (context.request.parameters.action == 'saf-set-reviewed') {
                var userInfo = twcConfig.userInfo(context);
                // @@NOTE: 'Review Photos' needs EDIT permission
                twcConfig.requirePermissionLevel(userInfo, twcConfig.PERMISSION_LEVEL.EDIT, 'review the completion photos');
                var payload = JSON.parse(context.request.body);
                twcSiteAccessUtils.setSafReviewed(payload, userInfo);
                return { status: 'success' };

            } else if (context.request.parameters.action == 'saf-get-pending-review') {
                var payload = JSON.parse(context.request.body);
                return twcSiteAccessUtils.getPendingSafReview(payload, twcConfig.userInfo(context));

            } else if (context.request.parameters.action == 'saf-approve-review') {
                var userInfo = twcConfig.userInfo(context);
                // @@NOTE: 'Approve Photos Review' needs FULL permission (on top of canApproveSafReview)
                twcConfig.requirePermissionLevel(userInfo, twcConfig.PERMISSION_LEVEL.FULL, 'approve the photos review');
                var payload = JSON.parse(context.request.body);
                twcSiteAccessUtils.approveSafReview(payload, userInfo);
                return { status: 'success' };

            } else if (context.request.parameters.action == 'saf-send-back-review') {
                var userInfo = twcConfig.userInfo(context);
                // @@NOTE: same as 'Approve Photos Review': FULL permission
                twcConfig.requirePermissionLevel(userInfo, twcConfig.PERMISSION_LEVEL.FULL, 'send back the photos review');
                var payload = JSON.parse(context.request.body);
                twcSiteAccessUtils.sendBackSafReview(payload, userInfo);
                return { status: 'success' };

            } else if (context.request.parameters.action == 'detach-saf-action') {
                // @@NOTE: TL only, detach a pending action from the SAF without editing it (no status change)
                var payload = JSON.parse(context.request.body);
                return twcSiteAccessUtils.detachSafActionTL(payload, twcConfig.userInfo(context));

            } else {
                throw new Error(`Invalid post action: ${context.request.parameters.action || 'NO ACTION'}`);
            }

        }



        return {
            onRequest: uis.onRequest
        }
    });
