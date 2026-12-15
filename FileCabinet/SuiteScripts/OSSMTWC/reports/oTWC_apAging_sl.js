/**
 * @NApiVersion 2.1
 * @NScriptType Suitelet
 */
define(['SuiteBundles/Bundle 548734/O/core.js', 'SuiteBundles/Bundle 548734/O/ui/nsSuitelet.js', '../data/oTWC_config.js', '../data/oTWC_icons.js', './modules/oTWC_apAgingEngine.js'],
    function (core, uis, twcConfig, twcIcons, apAgingEngine) {

        var PAGE_VERSION = 'v0.01';

        // @@NOTE: custom A/P Aging report, NOT a Nexus page: no Nexus user info / permission checks (twcBaseView.initPageData / twcBaseViewUE.initView are not used)
        //         access is controlled by the standard NetSuite roles on the script deployment
        var suiteLet = uis.new({ title: 'A/P Aging', script: 'SuiteScripts/OSSMTWC/reports/oTWC_apAging_cs.js' });
        suiteLet.get = (context, s) => {
            var pageData = {
                pageVersion: PAGE_VERSION,
                // @@NOTE: the As Of Date defaults to today on the client (browser date), the report then runs automatically
                asOfDate: context.request.parameters.asOfDate || '',
                ageBy: apAgingEngine.AGE_BY[context.request.parameters.ageBy] ? context.request.parameters.ageBy : 'duedate',      // @@NOTE: default: age by due date
                // @@NOTE: only to satisfy TWCPageBase.init (ui/views/oTWC_baseView.js), which stops when permission.lvl == 0. No Nexus permissions apply here
                permission: { lvl: twcConfig.PERMISSION_LEVEL.FULL },
                // @@NOTE: user preferences dialog (gear icon, O/oTWC_userPref.js): current preferences, theme names and the wait icon it shows while saving
                userPref: apAgingEngine.getUserPref(),
                themes: apAgingEngine.getThemes(),
                icons: { waitWheel: twcIcons.ICONS.waitWheel },
            };

            s.form.fieldHtml(apAgingEngine.renderPage(pageData));
        };

        suiteLet.post = (context, s) => {
            // @@NOTE: posted by the user preferences dialog (O/oTWC_userPref.js) to this Suitelet (window.twc.userPref, reports/oTWC_apAging_cs.js)
            if (context.request.parameters.userPref == 'T') {
                apAgingEngine.setUserPref(context.request.body);
                return { status: 'success' };

            } else if (context.request.parameters.action == 'run') {
                var payload = JSON.parse(context.request.body || '{}');
                return apAgingEngine.run({ asOfDate: payload.asOfDate, ageBy: payload.ageBy });

            } else {
                throw new Error(`Invalid post action: ${context.request.parameters.action || 'NO ACTION'}`);
            }
        };

        return {
            onRequest: uis.onRequest
        }
    });
