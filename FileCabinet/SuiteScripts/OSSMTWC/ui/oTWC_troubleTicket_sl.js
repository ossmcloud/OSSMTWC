/**
 * @NApiVersion 2.1
 * @NScriptType Suitelet

 */
define(['SuiteBundles/Bundle 548734/O/core.js', 'SuiteBundles/Bundle 548734/O/core.date.js', 'SuiteBundles/Bundle 548734/O/core.sql.js', 'SuiteBundles/Bundle 548734/O/ui/nsSuitelet.js', './views/oTWC_baseView_ue.js', './views/oTWC_baseView.js', '../data/oTWC_config.js', '../ui/modules/oTWC_troubleTicketUtils.js', '../O/controls/oTWC_ui_fieldPanel.js', '../ui/modules/oTWC_siteInfoUtils.js', '../data/oTWC_troubleTickets.js', '../O/controls/oTWC_ui_ctrl.js', '../data/oTWC_utils.js', '../data/oTWC_troubleTickets.js'],
    function (core, cored, coreSql, uis, twcBaseViewUE, twcBaseView, twcConfig, twcTroubleTicketUtils, twcUIPanel, twcSiteInfoUtils, twcTkt, twcUI, twcUtils, twcTroubleTicket) {
        var PAGE_VERSION = 'v0.01';

        var suiteLet = uis.new({ title: 'TL Trouble Ticket', script: 'SuiteScripts/OSSMTWC/ui/oTWC_troubleTicket_cs.js' });
        suiteLet.get = (context, s) => {
            var pageData = twcBaseView.initPageData(context);

            var html = ''
            if (context.request.parameters.siteId || context.request.parameters.recId) {
                pageData.trblTktInfo = twcTroubleTicketUtils.getTrblTktInfo(pageData);
                pageData.siteInfo = twcSiteInfoUtils.getSiteInfo(pageData.trblTktInfo.siteId || context.request.parameters.siteId, pageData.userInfo);

                var tktStatus = pageData.trblTktInfo[twcTkt.Fields.STATUS];
                log.audit('pageData.siteInfo', pageData.siteInfo)
                pageData.recordStatus = `<div class="twc-div-span-table">${twcTkt.getTktStatusHtml(tktStatus)}</div>`;
                if (context.request.parameters.recId) {
                    var tktCode = pageData.trblTktInfo.name;
                    s.form.f.title += ` - ${tktCode}`;
                    // @@NOTE: ticket migrated from Radix (data_migration/oTWC_dm_troubleTicket.js): badge right by the status (same as the SRF page, oTWC_spaceRequest_sl.js)
                    var radixMigrated = pageData.trblTktInfo[twcTkt.Fields.RADIX_MIGRATED] === true || pageData.trblTktInfo[twcTkt.Fields.RADIX_MIGRATED] == 'T';
                    var radixMigratedBadge = '';
                    if (radixMigrated) {
                        // @@NOTE: the radix id goes in a title attribute: html special characters are stripped
                        var radixId = String(pageData.trblTktInfo[twcTkt.Fields.RADIX_ID] || '').replace(/[&<>"']/g, '');
                        radixMigratedBadge = `<span style="width: 5px;"></span><span class="twc-record-status" style="padding: 0px 11px; vertical-align: middle; background-color: magenta; color: white; white-space: nowrap;" title="This Trouble Ticket was migrated from Radix${radixId ? ` (Radix Id: ${radixId})` : ''}">Migrated from Radix</span>`;
                    }
                    pageData.recordStatus = `
                        <div class="twc-div-span-table">
                            <span class="twc-record-status" style="border: 1px solid var(--grid-color); padding: 0px 34px; font-size: 20px; vertical-align: middle; background-color: var(--accent-bkgd-color); color: var(--accent-fore-color)">
                                ${tktCode}
                            </span>
                            <span style="width: 5px;"></span>
                           ${pageData.recordStatus}
                           ${radixMigratedBadge}
                        </div>
                    `
                }

                var actions = '';

                // @@NOTE: an existing ticket that has not been resolved can be cancelled by anybody
                if (pageData.trblTktInfo.id && tktStatus != twcTkt.Status.Resolved && tktStatus != twcTkt.Status.Cancelled) {
                    //actions += twcUI.render({ type: twcUI.CTRL_TYPE.BUTTON, value: 'Cancel Ticket', id: 'cancel-ticket-button' });
                }

                if (pageData.trblTktInfo.id) {
                    if (pageData.userInfo.isEmployee) {
                        if (tktStatus != twcTkt.Status.Resolved) {
                           // actions += twcUI.render({ type: twcUI.CTRL_TYPE.BUTTON, value: 'Resolve', id: 'resolve-button' });
                        }
                        // @@NOTE: 'Upload Resolution Photos' needs EDIT permission (also enforced on post 'upload-tkt-photo')
                        //         Issue 209: the ticket is managed on the support case (its status may never be Assessed), so the button is always there
                        //         when the ticket is linked to a case (view mode too), the photos are attached to the case as well (oTWC_troubleTicketUtils.js: saveTktImage)
                        var hasCase = !!pageData.trblTktInfo[twcTroubleTicket.Fields.CASE_REFERENCE];
                        if ((hasCase || tktStatus == twcTkt.Status.Resolved || tktStatus == twcTkt.Status.Assessed) && twcConfig.hasPermissionLevel(pageData.userInfo.permission, twcConfig.PERMISSION_LEVEL.EDIT)) {
                            actions += twcUI.render({ type: twcUI.CTRL_TYPE.BUTTON, value: 'Upload Resolution Photos', id: 'upload-resolution-photo' });
                        }
                    } else {
                        if (tktStatus != twcTkt.Status.New) { pageData.forceViewOnly = true; }
                    }
                } else {
                    // @@NOTE: we show a submit button at the end
                    pageData.forceViewOnly = true;
                }

                html = twcBaseViewUE.initView(PAGE_VERSION, pageData, 'oTWC_troubleTicket');
                html = html.replaceAll('{SITE_MAIN_INFO_PANEL}', `${twcSiteInfoUtils.renderInfoPanel(pageData.siteInfo)}`)

                var readOnly = context.request.parameters.edit != 'T';
                // @@NOTE: if permission lvl is 1 it means view only so even if parameter passed force to read only
                if (pageData.userInfo.permission.lvl == twcConfig.PERMISSION_LEVEL.VIEW) { readOnly = true; }
                var fieldGroups = twcTroubleTicketUtils.getTKTInfoPanels(pageData.trblTktInfo, pageData.userInfo);
                html = html.replaceAll('{TROUBLE_TICKET_DETAILS}', twcUIPanel.render(fieldGroups, readOnly));

                // @@NOTE: in edit mode we only want to see the 'edit/cancel' buttons
                // if (pageData.editMode) { actions = ''; }
                // if (pageData.editMode) {
                //     actions = '';
                //     if (tktStatus == twcTkt.Status.Resolved || tktStatus == twcTkt.Status.Assessed) {
                //         actions += twcUI.render({ type: twcUI.CTRL_TYPE.BUTTON, value: 'Upload Resolution Photos', id: 'upload-resolution-photo' });
                //     }
                // }

                if (pageData.userInfo.isEmployee && pageData.trblTktInfo[twcTroubleTicket.Fields.CASE_REFERENCE]) {
                    actions += twcUI.render({ type: twcUI.CTRL_TYPE.BUTTON, value: 'Open Support Case', id: 'open-support-case' });
                }

                if (actions) { html = html.replaceAll('<div id="custom-actions"></div>', `<div id="custom-actions">${actions}</div>`); }


            } else {
                pageData.ticketsInfo = twcTroubleTicketUtils.getTroubleTickets(null, pageData.userInfo);
                html = twcBaseViewUE.initView(PAGE_VERSION, pageData, 'oTWC_siteLocatorPanel');
                html = html.replace('{SITE_LOCATOR_PANEL}', twcTroubleTicketUtils.renderTroubleTicketsPanel(pageData.userInfo, pageData.permission.featureId));
            }




            s.form.fieldHtml(html);
        };

        suiteLet.post = (context, s) => {
            var userInfo = twcConfig.userInfo(context);
            if (context.request.parameters.action == 'save') {
                twcConfig.requirePermissionLevel(userInfo, twcConfig.PERMISSION_LEVEL.EDIT, 'save this trouble ticket');
                var payload = JSON.parse(context.request.body);
                return { id: twcTroubleTicketUtils.saveTktInfo(payload, userInfo) };

            }
            else if (context.request.parameters.action == 'resolve-tkt-status') {
                // @@NOTE: resolve / cancel ticket need FULL permission (the buttons are currently commented out in suiteLet.get)
                twcConfig.requirePermissionLevel(userInfo, twcConfig.PERMISSION_LEVEL.FULL, 'resolve this trouble ticket');
                var recId = JSON.parse(context.request.body);
                return twcTroubleTicketUtils.resolveTicket(recId);

            }
            else if (context.request.parameters.action == 'cancel-tkt-status') {
                twcConfig.requirePermissionLevel(userInfo, twcConfig.PERMISSION_LEVEL.FULL, 'cancel this trouble ticket');
                var recId = JSON.parse(context.request.body);
                return twcTroubleTicketUtils.cancelTicket(recId);

            }
            else if (context.request.parameters.action == 'upload-tkt-photo') {
                twcConfig.requirePermissionLevel(userInfo, twcConfig.PERMISSION_LEVEL.EDIT, 'upload trouble ticket photos');
                twcTroubleTicketUtils.saveTktImage(JSON.parse(context.request.body));
                return { status: 'success' };

            }
            else if (context.request.parameters.action == 'manage-file') {
                var payload = JSON.parse(context.request.body);
                var fields = twcTroubleTicketUtils.getEditFileRecord(payload, userInfo);
                return fields;
            }
            else if (context.request.parameters.action == 'get-company-profile') {
                var payload = JSON.parse(context.request.body);
                return { data: twcUtils.getProfiles({ company: payload.company, canAttend: false }) };
            }
            else {
                throw new Error(`Invalid post action: ${context.request.parameters.action || 'NO ACTION'}`);
            }

        };


        return {
            onRequest: uis.onRequest
        }
    });
