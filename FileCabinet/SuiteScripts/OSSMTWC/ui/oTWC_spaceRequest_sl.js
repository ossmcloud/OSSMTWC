
/**
 * @NApiVersion 2.1
 * @NScriptType Suitelet
 */
define(['N/render', 'N/file', 'SuiteBundles/Bundle 548734/O/core.js', 'SuiteBundles/Bundle 548734/O/core.date.js', 'SuiteBundles/Bundle 548734/O/core.sql.js', 'SuiteBundles/Bundle 548734/O/ui/nsSuitelet.js', './views/oTWC_baseView_ue.js', './views/oTWC_baseView.js', '../ui/modules/oTWC_siteInfoUtils.js', '../ui/modules/oTWC_siteLocatorUtils.js', '../ui/modules/oTWC_siteRequestUtils.js', '../O/controls/oTWC_ui_ctrl.js', '../O/controls/oTWC_ui_fieldPanel.js', '../data/oTWC_config.js', '../data/oTWC_utils.js', '../data/oTWC_srf.js', '../data/oTWC_equipmentLibCfg.js', '../data/oTWC_equipmentLib.js', '../data/oTWC_equipment.js', '../data/oTWC_file.js', '../data/oTWC_fileType.js', '../data/oTWC_icons.js', '../modules/oTWC_srfWorkflowEngine.js', '../modules/oTWC_sdsRender.js', '../modules/oTWC_sdsEngine.js', '../modules/oTWC_srfWorkflowRadix.js'],
    function (render, nsFile, core, cored, coreSql, uis, twcBaseViewUE, twcBaseView, twcSiteInfoUtils, twcSiteLocatorUtils, twcSiteRequestUtils, twcUI, twcUIPanel, twcConfig, twcUtils, twcSrf, twcEqLibCfg, twcEqLib, twcEquipment, twcFile, twcFileType, twcIcons, twcSrfWorkflowEngine, twcSdsRender, twcSdsEngine, twcSrfWorkflowRadix) {

        var PAGE_VERSION = 'v0.01';

        var suiteLet = uis.new({ title: 'TL Space Request', script: 'SuiteScripts/OSSMTWC/ui/oTWC_spaceRequest_cs.js' });
        suiteLet.get = (context, s) => {

            var pageData = twcBaseView.initPageData(context);

            var html = '';
            if (context.request.parameters.siteId || context.request.parameters.recId) {
                // twcBaseView.underMaintenance(pageData.userInfo);

                pageData.siteRequestInfo = twcSiteRequestUtils.getSiteRequestInfo(pageData);
                pageData.siteInfo = twcSiteInfoUtils.getSiteInfo(pageData.siteRequestInfo.siteId || context.request.parameters.siteId, pageData.userInfo);

                //
                // @@NOTE: Works Permitted flag next to the status, outside #srf-record-status as that is replaced when the status changes (oTWC_srfWorkflowEngineUI.js)
                //         #srf-works-permitted is refreshed when TL changes the date on the SRF Workflow
                var worksPermittedHtml = `<span id="srf-works-permitted" style="display: inline-flex; vertical-align: middle;">${twcSrf.getSrfWorksPermittedHtml(pageData.siteRequestInfo[twcSrf.Fields.WORKS_PERMITTED_DATE])}</span>`;
                pageData.recordStatus = `<div class="twc-div-span-table" id="srf-record-status">${twcSrf.getSrfStatusHtml(pageData.siteRequestInfo[twcSrf.Fields.SRF_STATUS])}</div>`;
                if (context.request.parameters.recId) {
                    var srfCode = pageData.siteRequestInfo.name;
                    s.form.f.title += ` - ${srfCode}`;
                    // @@NOTE: SRF migrated from Radix (data_migration SPEC_v1.2): badge right by the status, outside #srf-record-status as that is replaced when the status changes
                    var radixMigrated = pageData.siteRequestInfo[twcSrf.Fields.RADIX_MIGRATED] === true || pageData.siteRequestInfo[twcSrf.Fields.RADIX_MIGRATED] == 'T';
                    var radixMigratedBadge = '';
                    if (radixMigrated) {
                        // @@NOTE: the radix id goes in a title attribute: html special characters are stripped
                        var radixId = String(pageData.siteRequestInfo[twcSrf.Fields.RADIX_ID] || '').replace(/[&<>"']/g, '');
                        radixMigratedBadge = `<span style="width: 5px;"></span><span class="twc-record-status" style="padding: 0px 11px; vertical-align: middle; background-color: magenta; color: white; white-space: nowrap;" title="This SRF was migrated from Radix${radixId ? ` (Radix Id: ${radixId})` : ''}">Migrated from Radix</span>`;
                    }
                    pageData.recordStatus = `
                        <div style="display:flex; align-items:flex-start;">
                            <div class="twc-div-span-table">
                                <span class="twc-record-status" style="border: 1px solid var(--grid-color); padding: 0px 34px; font-size: 20px; vertical-align: middle; background-color: var(--accent-bkgd-color); color: var(--accent-fore-color)">
                                    ${srfCode}
                                </span>
                                <span style="width: 5px;"></span>
                                ${pageData.recordStatus}
                                ${radixMigratedBadge}
                                <span style="width: 5px;"></span>
                                ${worksPermittedHtml}
                            </div>
                        </div>
                    `;

                    pageData.assignToList = twcSiteRequestUtils.getAssignToEmployees();
                    pageData.employeeSignatories = pageData.assignToList.filter(e => { return e.can_execute_pack == 'T'; })
                    pageData.twcProfiles = twcUtils.getProfiles({ company: twcUtils.TWC_COMPANY });
                    pageData.companyProfiles = twcUtils.getProfiles({ company: pageData.siteRequestInfo[twcSrf.Fields.CUSTOMER] });
                    pageData.companyProfilesSignatories = pageData.companyProfiles.filter(i => {
                        return i.designatedContacts.find(c => { return c.can_sign; })
                    })
                }

                if (context.request.parameters.wkf == 'T') {
                    if (!pageData.userInfo.isEmployee) { throw new Error("You do not have permissions to see this page"); }
                    pageData.isWorkflowView = true;
                    pageData.forceViewOnly = true;

                    html = twcBaseViewUE.initView(PAGE_VERSION, pageData, 'oTWC_spaceRequest');
                    html = html.replaceAll('{SITE_MAIN_INFO_PANEL}', `${twcSiteInfoUtils.renderInfoPanel(pageData.siteInfo)}`)
                    html = html.replaceAll('{SITE_REQUEST_DETAILS}', `<span class="twc-wait-cursor">${twcIcons.get('waitWheel', 64)}</span>`);

                    // @@NOTE: developer only: lets us open the SDS Equipments dialog on any SRF (e.g.: fully processed ones)
                    var testSdsEquipmentButton = '';
                    if (core.me()) {
                        testSdsEquipmentButton = twcUI.render({ type: twcUI.CTRL_TYPE.BUTTON, value: 'Test', id: 'test-sds-equipment' });
                    }

                    html = html.replaceAll('<div id="custom-actions"></div>', `
                        <div id="custom-actions">
                            ${twcUI.render({ type: twcUI.CTRL_TYPE.BUTTON, value: 'Open SRF', id: 'open-srf' })}
                            ${testSdsEquipmentButton}
                        </div>
                    `);

                } else {
                    pageData.libCfg = twcEqLibCfg.select();
                    pageData.eqLib = twcEqLib.select({ where: { [twcEqLib.Fields.LIBRARY_ENTRY_STATUS]: twcEqLib.EqLibStatus.Active, 'isinactive': 'F' }, noAlias: true });

                    // @@NOTE: permission levels for the action buttons (also enforced on the post actions, see suiteLet.post)
                    //         EDIT: Accept and Request License, Attach File - FULL: Open Workflow - Sign / Execute SDS: canSign / canExecutePack flags only
                    //         create / edit / Submit / Cancel SRF: getSrfEditLevel (customers / contractors EDIT, employees FULL), client request (NEXUS role permissions)
                    var hasEditLevel = twcConfig.hasPermissionLevel(pageData.userInfo.permission, twcConfig.PERMISSION_LEVEL.EDIT);
                    var hasSrfEditLevel = twcConfig.hasPermissionLevel(pageData.userInfo.permission, getSrfEditLevel(pageData.userInfo));
                    // @@NOTE: a new SRF (no recId) needs the SRF edit level, employees with VIEW / EDIT cannot create SRFs (the customers / contractors VIEW level is handled by initView)
                    if (!context.request.parameters.recId && pageData.userInfo.isEmployee && !hasSrfEditLevel) { throw new Error('You need Full permission on Space Request to create an SRF'); }

                    // @@NOTES: if the SRF is submitted we still let users with full access to edit it but only if we are a Towercom employee (also enforced on post 'save': checkSrfSaveAccess)
                    var canSubmit = false;
                    if (context.request.parameters.recId) {
                        canSubmit = pageData.siteRequestInfo[twcSrf.Fields.SRF_STATUS] == twcSrf.Status.Draft || pageData.siteRequestInfo[twcSrf.Fields.SRF_STATUS] == twcSrf.Status.FeedbackIssued;
                        pageData.forceViewOnly = !(canSubmit ? true : (pageData.userInfo.isEmployee && twcConfig.hasPermissionLevel(pageData.userInfo.permission, twcConfig.PERMISSION_LEVEL.FULL)));
                        if (!pageData.forceViewOnly && (pageData.siteRequestInfo[twcSrf.Fields.SRF_STATUS] == twcSrf.Status.SRFCancelled || pageData.siteRequestInfo[twcSrf.Fields.SRF_STATUS] == twcSrf.Status.LicenceExecuted)) {
                            pageData.forceViewOnly = true;
                        }
                    } else {
                        pageData.forceViewOnly = true;
                    }

                    if (canSubmit && pageData.siteRequestInfo[twcSrf.Fields.SRF_STATUS] == twcSrf.Status.FeedbackIssued) {
                        pageData.forceViewOnly = true;
                    }


                    html = twcBaseViewUE.initView(PAGE_VERSION, pageData, 'oTWC_spaceRequest');
                    html = html.replaceAll('{SITE_MAIN_INFO_PANEL}', `${twcSiteInfoUtils.renderInfoPanel(pageData.siteInfo)}`)

                    var readOnly = context.request.parameters.edit != 'T';
                    // @@NOTE: if permission lvl is 1 it means view only so even if parameter passed force to read only
                    if (pageData.userInfo.permission.lvl == twcConfig.PERMISSION_LEVEL.VIEW) {
                        // @@TODO: here we should really re-direct without the edit flag
                        readOnly = true;
                    }
                    // @@NOTE: editing an SRF needs the SRF edit level (employees: FULL)
                    if (!hasSrfEditLevel) { readOnly = true; }

                    var viewWorkFlowButton = ''; var openWorkFlowButton = ''; var reviewsButton = '';
                    if (pageData.userInfo.isEmployee) {
                        if (context.request.parameters.recId && pageData.siteRequestInfo[twcSrf.Fields.SRF_STATUS] != twcSrf.Status.Draft) {
                            viewWorkFlowButton = twcUI.render({ type: twcUI.CTRL_TYPE.BUTTON, value: 'View Workflow', id: 'view-workflow-button' });
                            // @@NOTE: FULL permission (client request, NEXUS role permissions), VIEW / EDIT users complete their assigned stages from 'View Workflow'
                            if (twcConfig.hasPermissionLevel(pageData.userInfo.permission, twcConfig.PERMISSION_LEVEL.FULL)) {
                                openWorkFlowButton = twcUI.render({ type: twcUI.CTRL_TYPE.BUTTON, value: 'Open Workflow', id: 'open-workflow-button' });
                            }
                            // @@NOTE: TL employees only, opens a dialog with all the SRF Review records (ui/js/oTWC_spaceRequest.js: TWCSrfReviewsForm)
                            reviewsButton = twcUI.render({ type: twcUI.CTRL_TYPE.BUTTON, value: 'Reviews', id: 'view-reviews-button' });
                        }
                    }

                    // @@NOTE: the SDS is customer information only, agent pass (contractor) users never see / print / sign it (oTWC_config.js: canSeeSds)
                    var canSeeSds = twcConfig.canSeeSds(pageData.userInfo, pageData.siteRequestInfo[twcSrf.Fields.CUSTOMER]);

                    var printSDSButton = '';
                    if (canSeeSds && (pageData.siteRequestInfo[twcSrf.Fields.SRF_STATUS] == twcSrf.Status.LicenceIssued || pageData.siteRequestInfo[twcSrf.Fields.SRF_STATUS] == twcSrf.Status.LicenceSigned || pageData.siteRequestInfo[twcSrf.Fields.SRF_STATUS] == twcSrf.Status.LicenceExecuted || pageData.siteRequestInfo[twcSrf.Fields.SRF_STATUS] == twcSrf.Status.Completed)) {
                        printSDSButton = twcUI.render({ type: twcUI.CTRL_TYPE.BUTTON, value: 'Print SDS', id: 'print-sds' });
                    }

                    var signSrfButton = '';
                    var signatureWorkflowItem = canSeeSds ? twcSrfWorkflowEngine.isWaitingForSignature(pageData.userInfo, pageData.siteRequestInfo) : null;
                    if (signatureWorkflowItem) {
                        if (signatureWorkflowItem.stage_name.toLowerCase().indexOf('pack executed') > 0) {
                            if (pageData.userInfo.canExecutePack) {
                                signSrfButton = twcUI.render({ type: twcUI.CTRL_TYPE.BUTTON, value: 'Execute SDS', id: 'sign-sds-tl' });
                            }
                        } else {
                            if (pageData.userInfo.canSign) {
                                signSrfButton = twcUI.render({ type: twcUI.CTRL_TYPE.BUTTON, value: 'Sign SDS', id: 'sign-sds' });
                            }
                        }
                    }

                    var submitSrfButton = ''; var cancelSrfButton = '';
                    // @@NOTE: who can cancel at which status: oTWC_srfWorkflowEngine.js: canCancelSrf (also enforced on post 'cancel-srf')
                    //         + the SRF edit level, getSrfEditLevel (also enforced on post 'cancel-srf' and on the Draft edit form button, oTWC_srfUI.js)
                    if (hasSrfEditLevel && context.request.parameters.recId && twcSrfWorkflowEngine.canCancelSrf(pageData.userInfo, pageData.siteRequestInfo[twcSrf.Fields.SRF_STATUS])) {
                        cancelSrfButton = twcUI.render({ type: twcUI.CTRL_TYPE.BUTTON, value: 'Cancel SRF', id: 'cancel-srf-button' });
                    }
                    if (canSubmit && hasSrfEditLevel) {
                        if(pageData.siteRequestInfo[twcSrf.Fields.SRF_STATUS] == twcSrf.Status.FeedbackIssued) {
                            submitSrfButton = twcUI.render({ type: twcUI.CTRL_TYPE.BUTTON, value: 'Edit & Re-Submit', id: 'edit-submit-button' });    
                        } else {
                            submitSrfButton = twcUI.render({ type: twcUI.CTRL_TYPE.BUTTON, value: 'Submit', id: 'submit-button' });    
                        }
                        
                    }
                    var acceptApprovalButton = '';
                    if (hasEditLevel && pageData.siteRequestInfo[twcSrf.Fields.SRF_STATUS] == twcSrf.Status.SRFApproved) {
                        acceptApprovalButton = twcUI.render({ type: twcUI.CTRL_TYPE.BUTTON, value: 'Accept and Request License', id: 'accept-srf-approval' });

                        if (pageData.userInfo.isEmployee && !pageData.userInfo.powerUser) {
                            acceptApprovalButton = '';
                        }
                    }

                    // @@NOTE: Radix data migration: a migrated SRF without a workflow (power users only) => build it (modules/oTWC_srfWorkflowRadix.js, also enforced on post 'build-radix-workflow')
                    var buildRadixWorkflowButton = '';
                    if (hasEditLevel && context.request.parameters.recId && pageData.userInfo.isEmployee && pageData.userInfo.powerUser && twcSrfWorkflowRadix.canBuild(pageData.siteRequestInfo)) {
                        buildRadixWorkflowButton = twcUI.render({ type: twcUI.CTRL_TYPE.BUTTON, value: 'Build Workflow', id: 'build-radix-workflow-button' });
                    }

                    var attachFileButton = hasEditLevel ? twcUI.render({ type: twcUI.CTRL_TYPE.BUTTON, value: 'Attach File', id: 'attach-file' }) : '';

                    var viewEquipmentActionsButton = '';
                    if (readOnly && pageData.userInfo.isEmployee && pageData.siteRequestInfo[twcSrf.Fields.SRF_STATUS] != twcSrf.Status.Draft) {
                        viewEquipmentActionsButton = twcUI.render({ type: twcUI.CTRL_TYPE.BUTTON, value: 'Equipment Actions', id: 'view-equipment-actions' });
                    }

                    if (!readOnly) {
                        submitSrfButton = '';
                        acceptApprovalButton = '';
                        attachFileButton = '';
                    }


                    var fieldGroups = twcSiteRequestUtils.getSRFInfoPanels(pageData.siteRequestInfo, pageData.userInfo, readOnly);
                    html = html.replaceAll('{SITE_REQUEST_DETAILS}', twcUIPanel.render(fieldGroups, readOnly));

                    html = html.replaceAll('<div id="custom-actions"></div>', `
                        <div id="custom-actions">
                            ${buildRadixWorkflowButton}
                            ${signSrfButton}
                            ${printSDSButton}
                            ${openWorkFlowButton}
                            ${viewWorkFlowButton}
                            ${reviewsButton}
                            ${acceptApprovalButton}
                            ${submitSrfButton}
                            ${cancelSrfButton}
                            ${attachFileButton}
                            ${viewEquipmentActionsButton}
                        </div>
                    `);
                }

            } else {
                pageData.data.srfInfo = twcSiteLocatorUtils.getSiteSrf(null, pageData.userInfo);
                html = twcBaseViewUE.initView(PAGE_VERSION, pageData, 'oTWC_siteLocatorPanel');
                html = html.replace('{SITE_LOCATOR_PANEL}', twcSiteRequestUtils.renderSiteLocatorPanel(pageData.userInfo, pageData.permission.featureId));

            }

            s.form.fieldHtml(html);
        };


        // @@NOTE: SRF access (customer / agent pass rules, oTWC_config.js: getSrfAccessFilter) for the post actions on an existing SRF
        function checkSrfAccess(userInfo, srfId) {
            if (!srfId) { return; }
            if (!twcConfig.isUserAllowedSrf(userInfo, srfId)) { throw new Error('You do not have access to this SRF record'); }
        }
        // @@NOTE: SDS is customer information only (oTWC_config.js: canSeeSds)
        function checkSdsAccess(userInfo, srfId) {
            var srfCustomer = coreSql.first(`select ${twcSrf.Fields.CUSTOMER} as customer from ${twcSrf.Type} where id = ${parseInt(srfId) || 0}`)?.customer;
            if (!twcConfig.canSeeSds(userInfo, srfCustomer)) { throw new Error('You do not have access to this SDS'); }
        }
        // @@NOTE: Radix migrated SRF: the SDS is the PDF imported from Radix (same rule as ui/oTWC_print_srf_sds_sl.js), it must be there to sign / execute
        //         (checked when the sign / execute dialog is opened, 'get-sds-twc-file', and again on 'sign-sds-tl'); returns true when the SRF was migrated from Radix
        function checkRadixSdsPdf(srfId) {
            var radixMigrated = coreSql.first(`select ${twcSrf.Fields.RADIX_MIGRATED} as radix from ${twcSrf.Type} where id = ${parseInt(srfId) || 0}`)?.radix == 'T';
            if (!radixMigrated) { return false; }
            var radixPdf = coreSql.first(`
                select  f.${twcFile.Fields.FILE} as file_id
                from    customrecord_twc_sds sds
                join    ${twcFile.Type} f on f.id = sds.custrecord_twc_sds_pdf
                where   sds.custrecord_twc_sds_srf = ${parseInt(srfId) || 0}
                and     f.${twcFile.Fields.FILE} is not null
            `)?.file_id;
            if (!radixPdf) { throw new Error('The SDS PDF is not there: this SRF was migrated from Radix and its SDS PDF has not been imported'); }
            return true;
        }

        // @@IMPORTANT: permission level to create / edit / submit / cancel an SRF (client request, NEXUS role permissions):
        //                  customers / contractors: EDIT (their own company or a customer on their agent passes, see checkSrfSaveAccess)
        //                  Towercom employees     : FULL (any company)
        //              used by the page buttons (suiteLet.get), the post actions (save, submit, cancel-srf) and data/oTWC_srfUI.js (Draft form 'Cancel SRF')
        function getSrfEditLevel(userInfo) {
            return userInfo.isEmployee ? twcConfig.PERMISSION_LEVEL.FULL : twcConfig.PERMISSION_LEVEL.EDIT;
        }

        // @@NOTE: saving an SRF needs the SRF edit level (getSrfEditLevel), a submitted SRF (not Draft / Feedback Issued) can only be edited by Towercom employees with FULL permission
        //         and never once cancelled / licence executed (same rules as the page: suiteLet.get forceViewOnly)
        //         customers / contractors can only save an SRF for their own company or a customer on their agent passes (twcConfig.getAgentPassCustomers)
        function checkSrfSaveAccess(userInfo, payload) {
            twcConfig.requirePermissionLevel(userInfo, getSrfEditLevel(userInfo), 'save this SRF');
            if (!userInfo.isEmployee && payload[twcSrf.Fields.CUSTOMER]) {
                if (twcConfig.getAgentPassCustomers(userInfo).indexOf(parseInt(payload[twcSrf.Fields.CUSTOMER])) < 0) { throw new Error('You cannot raise an SRF for this customer'); }
            }
            var srfId = payload.id;
            if (!srfId) { return; }
            // @@NOTE: stage 7 of saveSiteSrf submits the SRF (Draft / Feedback Issued => Submitted / Resubmitted): the final post (stage 8) only returns the result
            //         and writes nothing, so it must not be refused because the SRF is now submitted (external users got a false 'no permission' error after a successful submit)
            if (payload.keepSaving?.stage >= 8) { return; }
            var srfStatus = coreSql.first(`select ${twcSrf.Fields.SRF_STATUS} as status from ${twcSrf.Type} where id = ${parseInt(srfId) || 0}`)?.status;
            if (srfStatus == twcSrf.Status.Draft || srfStatus == twcSrf.Status.FeedbackIssued) { return; }
            if (srfStatus == twcSrf.Status.SRFCancelled || srfStatus == twcSrf.Status.LicenceExecuted) { throw new Error('This SRF cannot be edited'); }
            if (!userInfo.isEmployee || !twcConfig.hasPermissionLevel(userInfo.permission, twcConfig.PERMISSION_LEVEL.FULL)) { throw new Error('You do not have permission to edit a submitted SRF'); }
        }

        suiteLet.post = (context, s) => {
            var userInfo = twcConfig.userInfo(context);
            if (context.request.parameters.action == 'child-record') {
                var payload = JSON.parse(context.request.body);
                var fields = twcSiteRequestUtils.getSrfChildRecord(payload, userInfo);
                return fields;

            } else if (context.request.parameters.action == 'save') {
                var payload = JSON.parse(context.request.body);
                checkSrfAccess(userInfo, payload.id);
                checkSrfSaveAccess(userInfo, payload);
                return twcSiteRequestUtils.saveSiteSrf(userInfo, payload);

            } else if (context.request.parameters.action == 'submit') {
                var payload = JSON.parse(context.request.body);
                checkSrfAccess(userInfo, payload.srf);
                twcConfig.requirePermissionLevel(userInfo, getSrfEditLevel(userInfo), 'submit this SRF');
                return { id: twcSiteRequestUtils.submitSiteSrf(userInfo, payload) };

            } else if (context.request.parameters.action == 'get-reviews') {
                var payload = JSON.parse(context.request.body);
                return { data: twcSiteRequestUtils.getSrfReviews(userInfo, payload) };

            } else if (context.request.parameters.action == 'accept-srf-approval') {
                var payload = JSON.parse(context.request.body);
                checkSrfAccess(userInfo, payload.srf);
                twcConfig.requirePermissionLevel(userInfo, twcConfig.PERMISSION_LEVEL.EDIT, 'accept the SRF approval');
                // @@NOTE: own company's SRF (checkSrfAccess) unless Power User: employees must be power users (same as the page button)
                if (userInfo.isEmployee && !userInfo.powerUser) { throw new Error('Only power users can accept the SRF approval on behalf of the customer'); }
                return twcSrfWorkflowEngine.acceptSrf(userInfo, payload);

            } else if (context.request.parameters.action == 'cancel-srf') {
                // @@NOTE: SRF cancellation + clean-up, may return { keepGoing: true } (low units): the client posts again (ui/js/oTWC_spaceRequest.js: cancelSrf)
                var payload = JSON.parse(context.request.body);
                if (!twcConfig.isUserAllowedSrf(userInfo, payload.srf)) { throw new Error('You do not have access to this SRF record'); }
                twcConfig.requirePermissionLevel(userInfo, getSrfEditLevel(userInfo), 'cancel this SRF');
                return twcSrfWorkflowEngine.cancelSrf(userInfo, payload);

            } else if (context.request.parameters.action == 'delete-srf') {
                // @@NOTE: 'Delete SRF' button of the native SRF form (oTWC_srf_ue.js / oTWC_srf_cs.js), power users only
                //         done here because oTWC_siteRequestUtils.js cannot be loaded by a client script (N/file, via O/oTWC_nsFileUtils.js)
                var payload = JSON.parse(context.request.body);
                if (!userInfo.isEmployee || !twcConfig.isPowerUser()) { throw new Error('You do not have permission to delete an SRF'); }
                var srfId = parseInt(payload.srf) || 0;
                if (!srfId) { throw new Error('No SRF id provided'); }
                twcSiteRequestUtils.deleteSrf(srfId);
                return { status: 'success' };

            } else if (context.request.parameters.action == 'build-radix-workflow') {
                // @@NOTE: Radix data migration: builds the workflow of a migrated SRF that has none (power users only, see the 'Build Workflow' button)
                var payload = JSON.parse(context.request.body);
                checkSrfAccess(userInfo, payload.srf);
                twcConfig.requirePermissionLevel(userInfo, twcConfig.PERMISSION_LEVEL.EDIT, 'build the SRF workflow');
                if (!userInfo.isEmployee || !userInfo.powerUser) { throw new Error('Only power users can build the workflow of a migrated SRF'); }
                var built = twcSrfWorkflowRadix.build(payload.srf, { tag: 'SRF page' });
                return { status: 'success', wkf: built.wkfId, summary: twcSrfWorkflowRadix.summary(built) };

            } else if (context.request.parameters.action == 'get-equipment') {
                return { data: twcSiteRequestUtils.getEquipment(JSON.parse(context.request.body)) }

            } else if (context.request.parameters.action == 'get-equipment-children') {
                return { data: twcSiteRequestUtils.getEquipmentChildren(JSON.parse(context.request.body)) }

            } else if (context.request.parameters.action == 'get-srf-parent-refs') {
                return { data: twcSiteRequestUtils.getSrfParentRefRows(JSON.parse(context.request.body).tmeIds) }

            } else if (context.request.parameters.action == 'get-workflow') {
                return twcSrfWorkflowEngine.getWorkFlow(userInfo, JSON.parse(context.request.body))

            } else if (context.request.parameters.action == 'update-workflow') {
                // @@NOTE: SRF workflow, employees only: FULL permission = any change, VIEW / EDIT = only the steps assigned to the user (oTWC_srfWorkflowEngine.js: checkAssignedStepUpdate)
                var payload = JSON.parse(context.request.body);
                if (!userInfo.isEmployee) { throw new Error('You do not have permission to update the SRF workflow'); }
                twcConfig.requirePermissionLevel(userInfo, twcConfig.PERMISSION_LEVEL.VIEW, 'update the SRF workflow');
                if (!twcConfig.hasPermissionLevel(userInfo.permission, twcConfig.PERMISSION_LEVEL.FULL)) { twcSrfWorkflowEngine.checkAssignedStepUpdate(userInfo, payload); }
                return twcSrfWorkflowEngine.updateWorkflow(userInfo, payload)

            } else if (context.request.parameters.action == 'get-drawing-files') {
                // @@NOTE: Superseded files are not listed (client request, NEXUS permissions: files are set to Superseded instead of deleted)
                return {
                    files: twcUtils.getFiles({
                        filters: {
                            [twcFile.Fields.RECORD_TYPE]: twcSrf.Type,
                            [twcFile.Fields.RECORD_ID]: JSON.parse(context.request.body).srf,
                            [twcFileType.Fields.DRAWING]: 'T'
                        }
                    }).filter(f => { return parseInt(f[twcFile.Fields.STATUS]) != twcUtils.FileStatus.Superseded; })
                };
            } else if (context.request.parameters.action == 'supersede-drawing-files') {
                // @@NOTE: client request (NEXUS permissions): drawing files are never deleted from NEXUS (it was 'delete-drawing-files': file + record deleted)
                //         they are set to Superseded. EDIT permission + access to the SRF the file is attached to
                twcConfig.requirePermissionLevel(userInfo, twcConfig.PERMISSION_LEVEL.EDIT, 'change drawing files');
                var f = twcFile.get(JSON.parse(context.request.body).twcFile);
                if (String(f.recordType || '').toLowerCase() != String(twcSrf.Type).toLowerCase()) { throw new Error('This file is not attached to an SRF'); }
                checkSrfAccess(userInfo, f.recordID);
                f.status = twcUtils.FileStatus.Superseded;
                f.save();

                return { status: 'success' };

            } else if (context.request.parameters.action == 'reject-sds') {
                // @@NOTE: SRF workflow action: employees with FULL permission (client request, NEXUS role permissions)
                if (!userInfo.isEmployee) { throw new Error('You do not have permission to reject the SDS'); }
                twcConfig.requirePermissionLevel(userInfo, twcConfig.PERMISSION_LEVEL.FULL, 'reject the SDS');
                return twcSrfWorkflowEngine.rejectSds(userInfo, JSON.parse(context.request.body))

            } else if (context.request.parameters.action == 'get-sds') {
                var payload = JSON.parse(context.request.body);
                checkSdsAccess(userInfo, payload.id);
                return twcSdsEngine.getSds(payload)

            } else if (context.request.parameters.action == 'get-sds-equipment') {
                return { data: twcSdsEngine.getSdsEquipments(JSON.parse(context.request.body)) }

            } else if (context.request.parameters.action == 'update-sds-equipment') {
                // @@NOTE: SRF workflow action (generate / edit the SDS): employees with FULL permission (client request, NEXUS role permissions)
                if (!userInfo.isEmployee) { throw new Error('You do not have permission to update the SDS equipment'); }
                twcConfig.requirePermissionLevel(userInfo, twcConfig.PERMISSION_LEVEL.FULL, 'update the SDS equipment');
                return { data: twcSdsEngine.updateSdsEquipments(JSON.parse(context.request.body)) }

            } else if (context.request.parameters.action == 'get-sds-twc-file') {
                var payload = JSON.parse(context.request.body);
                checkSdsAccess(userInfo, payload.srf);
                checkRadixSdsPdf(payload.srf);
                var f = coreSql.first(`select custrecord_twc_sds_pdf as twc_file from customrecord_twc_sds where custrecord_twc_sds_srf = ${parseInt(payload.srf) || 0}`)?.twc_file;
                return { twcFile: f }

            } else if (context.request.parameters.action == 'sign-sds') {
                var payload = JSON.parse(context.request.body);
                checkSdsAccess(userInfo, payload.srf);
                var resp = twcSrfWorkflowEngine.postSignature(userInfo, payload);
                twcSdsRender.renderSDS(context, resp.srf, true);
                return resp;

            } else if (context.request.parameters.action == 'sign-sds-tl') {
                var payload = JSON.parse(context.request.body);
                payload.isTLSignature = true;
                // @@NOTE: Radix migrated SRF: the imported PDF must be there and it is NOT re-rendered (the migrated SDS has no items, rendering would replace the imported PDF)
                var radixMigrated = checkRadixSdsPdf(payload.srf);
                var resp = twcSrfWorkflowEngine.postSignature(userInfo, payload)
                if (!radixMigrated) { twcSdsRender.renderSDS(context, resp.srf, true); }    // @@NOTE: this will force the PDF to be recreated and saved
                return resp;

            } else if (context.request.parameters.action == 'get-customer-site-id') {
                var payload = JSON.parse(context.request.body);
                return twcUtils.getOperatorSiteId(payload);

            } else if (context.request.parameters.action == 'get-equipment-actions') {
                return twcSiteRequestUtils.getEquipmentActions(JSON.parse(context.request.body));

            } else {
                throw new Error(`Invalid post action: ${context.request.parameters.action || 'NO ACTION'}`);
            }

        };

        return {
            onRequest: uis.onRequest
        }
    });
