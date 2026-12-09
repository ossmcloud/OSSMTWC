/**
 *@NApiVersion 2.1
 *@NScriptType ClientScript
 *@NModuleScope public
 */
define(['N/currentRecord', '/.bundle/548734/O/core.js', '/.bundle/548734/O/core.sql.js', 'SuiteBundles/Bundle 548734/O/client/controls/dialog/html.dialog.js', 'SuiteBundles/Bundle 548734/O/data/rec.utils.js', 'SuiteBundles/Bundle 548734/O/core.https.j.js'],
    function (currentRecord, core, coreSQL, dialog, recu, https) {

        function pageInit(context) {
            console.log('debug -------------> ' + core.env.live())
        }

        function openSrf() {
            location.href = core.url.script('otwc_spaceRequest_sl', { recId: currentRecord.get().id });
        }

        // @@IMPORTANT: do NOT load ui/modules/oTWC_siteRequestUtils.js here: it loads N/file (O/oTWC_nsFileUtils.js) that does not exist client side
        //              and the form fails with MODULE_DOES_NOT_EXIST (N/file.js): the SRF is deleted by the SRF suitelet ('delete-srf' action)
        async function deleteSrf() {
           try {
               if (!confirm('Are you sure you want to delete this SRF?')) { return; }
               var res = await https.promise.post({ url: core.url.script('otwc_spaceRequest_sl', { action: 'delete-srf' }), body: { srf: currentRecord.get().id } });
               if (res?.error) { throw res; }
               location.href = core.url.record('customrecord_twc_srf').replace('custrecordentry', 'custrecordentrylist');
           } catch (error) {
               dialog.error(error);
           }
        }


        return {
            pageInit: pageInit,
            openSrf: openSrf,
            deleteSrf: deleteSrf,
        }
    });


