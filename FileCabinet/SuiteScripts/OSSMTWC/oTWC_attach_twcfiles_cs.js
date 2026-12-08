/**
 *@NApiVersion 2.1
 *@NScriptType ClientScript
 *@NModuleScope public
 */
define(['N/currentRecord', '/.bundle/548734/O/core.js', '/.bundle/548734/O/core.sql.js', 'SuiteBundles/Bundle 548734/O/client/controls/dialog/html.dialog.js', 'SuiteBundles/Bundle 548734/O/data/rec.utils.js', './O/controls/oTWC_ui_ctrl.js', './O/controls/oTWC_ui_fieldPanel.js', './data/oTWC_company.js', './data/oTWC_file.js', './data/oTWC_fileUI.js', './data/oTWC_utils.js', './ui/views/oTWC_baseView.js', './ui/js/oTWC_tktPhotoUpload.js'],
    function (currentRecord, core, coreSQL, dialog, recu, twcUI, twcUIPanel, twcCompany, twcFile, twcFileUI, twcUtils, twcBaseView, twcTktPhotoUpload) {


        function pageInit(context) {
            console.log('debug -------------> ')
        }

        async function uploadFile() {
            await twcBaseView.uploadFile({ showParent: true, recordType: currentRecord.get().type, recordId: currentRecord.get().id }, (file, res) => {
                console.log(file, res);
                location.reload();
            })
        }


        async function viewFiles() {
            await twcBaseView.viewFiles({ recordType: currentRecord.get().type, recordId: currentRecord.get().id });


        }


        // @@NOTE: Issue 209: support case 'Upload Resolution Photos' (button added by oTWC_attach_twcfiles_ue.js on any case)
        //         the case is in view mode: the ticket id (case field custevent_twc_trbl_tkt, 0 = no ticket) and the case id are passed by the button
        //         with a ticket the photos go on the ticket and are attached to the case, without one they go on the case only
        //         the page is reloaded to show the new files (Twc Files sublist)
        function uploadTktResolutionPhotos(tktId, caseId) {
            try {
                if (!tktId && !caseId) { throw new Error('No support case to upload the photos to'); }
                twcTktPhotoUpload.open({ tktId: tktId || null, caseId: caseId, isRes: true, onDone: () => { location.reload(); } });
            } catch (error) {
                dialog.error(error);
            }
        }

        return {
            pageInit: pageInit,
            uploadFile: uploadFile,
            viewFiles: viewFiles,
            uploadTktResolutionPhotos: uploadTktResolutionPhotos
        }
    });


