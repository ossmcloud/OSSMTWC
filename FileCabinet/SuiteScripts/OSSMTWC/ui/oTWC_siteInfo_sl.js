/**
 * @NApiVersion 2.1
 * @NScriptType Suitelet
 
 */
define(['N/redirect', 'SuiteBundles/Bundle 548734/O/core.js', 'SuiteBundles/Bundle 548734/O/core.date.js', 'SuiteBundles/Bundle 548734/O/core.sql.js', 'SuiteBundles/Bundle 548734/O/ui/nsSuitelet.js', './views/oTWC_baseView_ue.js', './views/oTWC_baseView.js', '../ui/modules/oTWC_siteInfoUtils.js', '../O/controls/oTWC_ui_ctrl.js', '../O/controls/oTWC_ui_fieldPanel.js', '../data/oTWC_config.js'],
    function (redirect, core, cored, coreSql, uis, twcBaseViewUE, twcBaseView, twcSiteInfoUtils, twcUI, twcUIPanel, twcConfig) {

        var PAGE_VERSION = 'v0.01';

        var suiteLet = uis.new({ title: 'TL Site', script: 'SuiteScripts/OSSMTWC/ui/oTWC_siteInfo_cs.js' });
        suiteLet.get = (context, s) => {

            if (!context.request.parameters.recId) {
                redirect.toSuitelet({ scriptId: 'customscript_otwc_siteLocator_sl', deploymentId: 'customdeploy_otwc_sitelocator_sl' });
                return false;
            }

            var pageData = twcBaseView.initPageData(context);
            pageData.siteInfo = twcSiteInfoUtils.getSiteInfo(context.request.parameters.recId, pageData.userInfo);

            s.form.f.title = pageData.siteInfo.site.name;

            var html = twcBaseViewUE.initView(PAGE_VERSION, pageData, 'oTWC_siteInfo');
            html = html.replaceAll('{SITE_MAIN_INFO_PANEL}', `${twcSiteInfoUtils.renderInfoPanel(pageData.siteInfo)}`)

            let actions = '';
            // @@NOTE: Show Add Button if user has edit permission
            if (pageData.userInfo.permission.permissions.find(p => { return p.feature_id == twcConfig.PERMISSION_FEATURE.SITE_ACCESS })?.lvl >= twcConfig.PERMISSION_LEVEL.EDIT) {
                actions += twcUI.render({ type: twcUI.CTRL_TYPE.BUTTON, value: 'New SAF', id: 'twc-action-new-saf' });
            }
            if(pageData.userInfo.permission.permissions.find(p => { return p.feature_id == twcConfig.PERMISSION_FEATURE.SPACE_REQUEST})?.lvl >= twcConfig.PERMISSION_LEVEL.EDIT){
                actions += twcUI.render({ type: twcUI.CTRL_TYPE.BUTTON, value: 'New SRF', id: 'twc-action-new-srf' });
            }
            if(pageData.userInfo.permission.permissions.find(p => { return p.feature_id == twcConfig.PERMISSION_FEATURE.TROUBLE_TICKET})?.lvl >= twcConfig.PERMISSION_LEVEL.EDIT){
                actions += twcUI.render({ type: twcUI.CTRL_TYPE.BUTTON, value: 'New Trouble Ticket', id: 'twc-action-new-trbltkt' });
            }

            if (actions) {
                html = html.replaceAll('<div id="custom-actions"></div>', `<div id="custom-actions">${actions}</div>`);
            }

            var readOnly = context.request.parameters.edit != 'T';
            // @@NOTE: if permission lvl is 1 it means view only so even if parameter passed force to read only
            if (pageData.userInfo.permission.lvl == twcConfig.PERMISSION_LEVEL.VIEW) { readOnly = true; }

            var fieldGroups = twcSiteInfoUtils.getSiteInfoPanels(pageData.siteInfo.site, pageData.userInfo);
            html = html.replaceAll('{SITE_DETAILS}', twcUIPanel.render(fieldGroups, readOnly));


            s.form.fieldHtml(html);
        };


        suiteLet.post = (context, s) => {

            if (context.request.parameters.action == 'save') {
                // @@NOTE: saving the site needs EDIT permission (the page is read-only below EDIT, the post must be rejected too)
                twcConfig.requirePermissionLevel(twcConfig.userInfo(context), twcConfig.PERMISSION_LEVEL.EDIT, 'save this site');
                var payload = JSON.parse(context.request.body);
                twcSiteInfoUtils.saveSiteInfo(payload);
            } else {
                throw new Error(`Invalid post action: ${context.request.parameters.action || 'NO ACTION'}`);
            }

        };

        return {
            onRequest: uis.onRequest
        }
    });
