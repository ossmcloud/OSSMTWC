/**
 * @NApiVersion 2.1
 * @NScriptType UserEventScript
 * @NModuleScope public
 * @NAmdConfig  /SuiteBundles/Bundle 548734/O/config.json
 */
define(['N/runtime', 'SuiteBundles/Bundle 548734/O/core.js', 'O/form', 'SuiteBundles/Bundle 548734/O/data/rec.utils.js', 'N/ui/serverWidget', 'SuiteBundles/Bundle 548734/O/core.sql.js', 'SuiteBundles/Bundle 548734/O/client/html.styles.js', './O/oTWC_themes_ue.js', 'N/file', './data/oTWC_file.js', './largeFiles/oTWC_largeFileSvc.js'],
    (runtime, core, oui, recu, ui, coreSql, htmlStyles, twcThemesUE, file, twcFile, largeFileSvc) => {


        function beforeLoad(context) {
            try {
                if (runtime.executionContext != runtime.ContextType.USER_INTERFACE) { return; }

                var form = oui.get(context.form);

                if (context.type == context.UserEventType.VIEW) {
                    form.pageInitView('OSSMTWC', 'oTWC_attach_twcfiles');
                    form.f.clientScriptModulePath = './oTWC_attach_twcfiles_cs.js';

                    twcThemesUE.setForm(form);

                    if (context.newRecord.type != 'supportcase') {
                        form.buttonAdd('View Files', 'viewFiles');
                        form.buttonAdd('Upload File', 'uploadFile');
                    } else {
                        // @@NOTE: Issue 209: resolution photos, as the portal ticket page 'Upload Resolution Photos' (same dialog: ui/js/oTWC_tktPhotoUpload.js), on any case (client request)
                        //         linked to a trouble ticket: the photos are saved on the ticket and attached to this case (ui/modules/oTWC_troubleTicketUtils.js: saveTktImage)
                        //         no ticket: the photos are saved on the case only (oTWC_troubleTicketUtils.js: saveCaseImage)
                        //         the ids are passed to the client function (currentRecord field values are not reliable in view mode)
                        var tktId = parseInt(context.newRecord.getValue('custevent_twc_trbl_tkt')) || 0;
                        var caseId = parseInt(context.newRecord.id) || 0;
                        form.f.addButton({ id: 'custpage_twc_tkt_res_photos', label: 'Upload Resolution Photos', functionName: `uploadTktResolutionPhotos(${tktId}, ${caseId})` });
                    }
                }

                if (context.newRecord.id) {
                    attachTwcFiles(form, context.newRecord)
                }

            } catch (error) {
                core.logDebug('BEFORE-LOAD', error.message);
                throw error
            }
        }


        function attachTwcFiles(form, curRec) {
            try {
                var attachTab = 'media'
                var rec = curRec

                // @@NOTE : To show the files attached to trouble ticket referenced in case record
                if (curRec.type == 'supportcase') {
                    attachTab = 'interactions'
                    rec = attachFilesOnCase(curRec)
                }

                let fileList = form.f.addSublist({
                    id: 'custpage_twc_files',
                    type: ui.SublistType.LIST,
                    label: 'Twc Files',
                    tab: attachTab
                });

                let line = 0;
                let columnsCreated = false;

                let getLabel = key =>
                    key.replace(/_/g, ' ')
                        .replace(/\b\w/g, c => c.toUpperCase());

                let getFieldType = key => {
                    if (key === 'file' || key === 'id') return ui.FieldType.URL;

                    if (key === 'file_description') return ui.FieldType.TEXTAREA;
                    return ui.FieldType.TEXT;
                };

                coreSql.each(`
                SELECT
                    ${twcFile.Fields.NAME},
                    BUILTIN.DF(${twcFile.Fields.R_TYPE}) AS file_type,
                    BUILTIN.DF(${twcFile.Fields.STATUS}) AS status,
                    ${twcFile.Fields.DESCRIPTION} AS file_description,
                    BUILTIN.DF(${twcFile.Fields.UPLOADED_BY}) AS uploaded_by,
                    BUILTIN.DF(${twcFile.Fields.CREATED}) AS created_date,
                    BUILTIN.DF(${twcFile.Fields.OWNER}) AS owner,
                    BUILTIN.DF(${twcFile.Fields.MODIFIED}) AS last_modified_date,
                    BUILTIN.DF(${twcFile.Fields.MODIFIED_BY}) AS last_modified_by,
                    ${twcFile.Fields.FILE} AS file,
                    id
                    FROM ${twcFile.Type}
                    WHERE ${twcFile.Fields.RECORD_TYPE} = '${rec.type}'
                    AND ${twcFile.Fields.RECORD_ID} = ${rec.id}
                    AND isinactive = 'F'
              `, row => {
                    if (!columnsCreated) {
                        Object.keys(row).forEach(key => {
                            let field = fileList.addField({
                                id: `custpage_${key.toLowerCase()}`,
                                type: getFieldType(key),
                                label: getLabel(key)
                            });

                            if (key === 'file') {
                                field.linkText = 'View File';
                            } else if (key === 'id') {
                                field.linkText = 'Open File Record';
                            }
                        });
                        columnsCreated = true;
                    }

                    Object.entries(row).forEach(([key, value]) => {
                        if (core.utils.isEmpty(value)) return;
                        try {
                            if (key === 'id') {
                                value = core.url.record(twcFile.Type, row.id)
                            } else if (key === 'file') {
                                // @@NOTE: a large file (> 10MB, saved in chunks) links to the page that rebuilds it (the chunk 0 url is just a JSON piece)
                                var nsFile = file.load({ id: value });
                                value = largeFileSvc.getLargeFileInfo(value, nsFile) ? largeFileSvc.getDownloadUrl(value) : nsFile.url;

                            }
                            fileList.setSublistValue({
                                id: `custpage_${key.toLowerCase()}`,
                                line,
                                value: String(value)
                            });

                        } catch (error) {
                            core.logDebug(`Error setting ${key}`, error);
                        }
                    });

                    line++;
                });
            } catch (error) {
                core.logDebug('ERROR in Attaching files', error.message)

            }
        }

        function attachFilesOnCase(curRec) {
            try {
                var rec = {}
                var tktId = curRec.type === 'supportcase' ? curRec.getValue('custevent_twc_trbl_tkt') : null
                rec.type = tktId ? 'customrecord_twc_trbl_tkt' : curRec.type
                rec.id = tktId || curRec.id
                return rec
            }
            catch (error) {
                core.logDebug('ERROR in Attaching files in case', error.message)
            }
        }

        return {
            beforeLoad: beforeLoad,

        }
    });
