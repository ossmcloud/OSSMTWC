/**
 * @NApiVersion 2.1
 * @NModuleScope public

 */
define(['SuiteBundles/Bundle 548734/O/core.js', 'SuiteBundles/Bundle 548734/O/core.sql.js', 'SuiteBundles/Bundle 548734/O/core.base64.js', './oTWC_pageBase.js', '../../O/oTWC_dialogEx.js', '../../O/controls/oTWC_ui_fieldPanel.js', '../../data/oTWC_config.js', '../../data/oTWC_icons.js', '../../data/oTWC_profile.js', '../../data/oTWC_profileUI.js', '../../data/oTWC_file.js', '../../data/oTWC_utils.js', '../../O/controls/oTWC_ui_ctrl.js', '../../data/oTWC_company.js'],
    (core, coreSql, b64, twcPageBase, dialog, twcUIPanel, twcConfig, twcIcons, twcProfile, twcProfileUI, twcFile, twcUtils, twcUI, twcCompany) => {

        class TWCCompanyProfilePage extends twcPageBase.TWCPageBase {
            #changes = {};
            constructor() {
                super({ scriptId: 'otwc_companyprofile_sl' });


            }

            initPreviewFileEvents() {
                var fileTables = this.ui.getControls(twcFile.Type);
                core.array.each(fileTables, fileTable => {
                    fileTable.ui.find('.twc-preview-file').click(async e => {
                        var file = jQuery(e.currentTarget).data('file')
                        await this.previewFile(file, e)
                    })    
                })
                
            }
            initFileFormatValueColumns(table) {
                if (!table.getColumn(twcFile.Fields.STATUS + '_name')) { return; }
                const formatValue = (v, fv, d) => {
                    return twcUtils.getFileStatusHtml(d[twcFile.Fields.STATUS], 'twc-record-status-row')
                }
                table.getColumn(twcFile.Fields.STATUS + '_name').formatValue = formatValue;
                table.getColumnOption(twcFile.Fields.STATUS + '_name').formatValue = formatValue;
            }

            initACLFormatValueColumns(table) {
                if (!table) { return; }
                if (!table.getColumn('accreditation_status')) { return; }
                const formatValue = (v, fv, d) => {
                    return twcUtils.getCompAccredStatusHtml(d.accreditation_status_id, 'twc-record-status-row')
                }

                table.getColumn('accreditation_status').formatValue = formatValue;
                table.getColumnOption('accreditation_status').formatValue = formatValue;
            }

            initProfileFormatValueColumns(table) {
                const formatValue = (v, fv, d, col) => {
                    return twcProfile.getCertStatusHtml(v, d[col.id.replace('_sts_name', '_exp')])
                }
                this.initProfileFormatValueColumn(table, twcProfile.Fields.CLIMBER_CERTIFIED_STATUS, formatValue);
                this.initProfileFormatValueColumn(table, twcProfile.Fields.RESCUE_CERTIFIED_STATUS, formatValue);
                this.initProfileFormatValueColumn(table, twcProfile.Fields.RF_CERTIFIED_STATUS, formatValue);
                this.initProfileFormatValueColumn(table, twcProfile.Fields.ROOFTOP_CERTIFIED_STATUS, formatValue);
                this.initProfileFormatValueColumn(table, twcProfile.Fields.ELECTRICIAN_CERTIFIED_STATUS, formatValue);
                this.initProfileFormatValueColumn(table, twcProfile.Fields.DRONE_CERTIFIED_STATUS, formatValue);
                this.initProfileFormatValueColumn(table, twcProfile.Fields.SAFE_PASS_STATUS, formatValue);

                this.initProfileFormatValueColumn(table, twcProfile.Fields.ACCREDITATION_STATUS, (v, fv, d) => {
                    return twcProfile.getAccreditationStatusHtml(v)
                });

            }
            initProfileFormatValueColumn(table, fieldId, formatValue) {
                table.getColumn(fieldId + '_name').formatValue = formatValue;
                table.getColumnOption(fieldId + '_name').formatValue = formatValue;
            }



            initPage() {
                this.initFileFormatValueColumns(this.ui.getControl(twcFile.Type));
                this.initProfileFormatValueColumns(this.ui.getControl(twcProfile.Type));
                this.initACLFormatValueColumns(this.ui.getControl('no-rec-acl-customer'));
                this.initACLFormatValueColumns(this.ui.getControl('no-rec-acl-vendor'));

                this.initPreviewFileEvents();
                this.ui.getControl(twcFile.Type).onInitEvents = (tbl) => {
                    this.initPreviewFileEvents();
                }

                this.ui.getControl(twcProfile.Type).onToolbarClick = e => {
                    if (e.action == 'add-new') {
                        this.manageProfile(null, e.table);
                    } else if (e.action == 'edit') {
                        var editSpan = e.row.find('[data-action="edit"]');
                        var editIcon = editSpan.html();
                        editSpan.html(`<span class="twc-wait-cursor">${twcIcons.get('waitWheel', 16)}</span>`);
                        window.setTimeout(() => {
                            this.manageProfile(e.rowData, e.table);
                            editSpan.html(editIcon);
                        }, 100)
                    }
                    // @@NOTE: client request (NEXUS permissions): profiles cannot be deleted from NEXUS (no delete icon, rejected on the server too)
                }

                var fileTables = this.ui.controls.filter(c => { return c.id == twcFile.Type; });
                core.array.each(fileTables, fileTable => {
                    fileTable.onToolbarClick = e => {
                        if (e.action == 'add-new') {
                            this.manageFile(null, e.table);
                        } else if (e.action == 'edit') {
                            var editSpan = e.row.find('[data-action="edit"]');
                            var editIcon = editSpan.html();
                            editSpan.html(`<span class="twc-wait-cursor">${twcIcons.get('waitWheel', 16)}</span>`);
                            window.setTimeout(() => {
                                this.manageFile(e.rowData, e.table);
                                editSpan.html(editIcon);
                            }, 100)
                        } else if (e.action == 'supersede') {
                            // @@NOTE: client request (NEXUS permissions): files cannot be deleted, H&S / Method Statement files can be set to Superseded
                            dialog.confirm('Are you sure you wish to set this file to Superseded? It will no longer be listed', () => {
                                this.supersedeFile(e.rowData, e.table);
                            })
                        }
                    }
                })

                this.ui.on('change', e => {
                    if (e.id.startsWith('twc-navigation')) { return; }
                    this.#changes[e.id] = e.value;
                    this.dirty = true
                    if (e.id.startsWith('custrecord_twc_co_el_') || e.id.startsWith('custrecord_twc_co_pl_') || e.id.startsWith('custrecord_twc_co_pi_')) {
                        var statusId = `${e.id.substring(0, 'custrecord_twc_co_el_'.length)}status`;
                        if (e.id == statusId) { return; }

                        // this.ui.getControl(statusId).value = twcUtils.NoActiveExpired.Pending;
                        // New logic for setting expiry status 
                        if (
                            e.id === twcCompany.Fields.EL_EXPIRY ||
                            e.id === twcCompany.Fields.PL_EXPIRY
                        ) {
                            var expiryDate = new Date(e.value);
                            var today = new Date();
                            console.log("expiryDate", expiryDate)
                            console.log("today", today)

                            today.setHours(0, 0, 0, 0);
                            expiryDate.setHours(0, 0, 0, 0);

                            if (expiryDate < today) {
                                this.ui.getControl(statusId).value = twcUtils.NoActiveExpired.Expired;
                            } else {
                                this.ui.getControl(statusId).value = twcUtils.NoActiveExpired.Pending;
                            }
                        } else {
                            this.ui.getControl(statusId).value = twcUtils.NoActiveExpired.Pending;
                        }

                    }
                    console.log(e)
                })


            }

            uploadDocument() {
                try {

                    throw new Error('under development')

                } catch (error) {
                    dialog.error(error);
                }
            }

            manageProfile(profile, table) {
                try {

                    if (!profile) { profile = {}; }
                    if (this.deleteRecord(profile, table)) {
                        this.postSync({ action: 'save-child-record' }, { company: this.data.profileInfo, profile: profile });
                        return;
                    }

                    var res = this.postSync({ action: 'child-record' }, { company: this.data.profileInfo, profile: profile })
                    var form = twcUIPanel.ui(res.ui);

                    form.on('click', e => {
                        if (e.target.type == 'button') {
                            if (e.target.id.startsWith('view-file')) {
                                this.previewFile(e.target.id.replace('view-file-', ''));
                            } else if (e.target.id.startsWith('upload-file')) {
                                jQuery('#' + e.target.id.replace('upload-file', 'upload-file-input')).click();
                            } else if (e.target.id.startsWith('view-history')) {
                                viewCertsHistory(profile.id, e.target.id.replace('view-history-', ''));
                            }
                        }
                    });

                    form.on('change', e => {
                        if (e.target.type == 'file') {
                            e.target.readFile(file => {
                                var certType = e.target.id.replace('upload-file-input-', '');
                                if (!profile.certs) { profile.certs = {}; }
                                profile.certs[certType] = file;
                                form.getControl(`${certType}_file_name`).value = file.name;
                                form.getControl(`custrecord_twc_prof_${certType}_cert_exp`).value = '';
                                form.getControl(`custrecord_twc_prof_${certType}_cert_sts`).value = twcUtils.NoActiveExpired.Pending;

                                if (certType == twcUtils.Certs.SAFE_PASS.code) {
                                    form.getControl(`custrecord_twc_prof_${certType}_id`).value = '';
                                    form.getControl(`custrecord_twc_prof_${certType}_id`).mandatory = true;
                                }
                            })
                        } else if (e.target.id.endsWith('_cert_exp')) {
                            var certType = e.target.id.replace('custrecord_twc_prof_', '').replace('_cert_exp', '')
                            form.getControl(`custrecord_twc_prof_${certType}_cert_sts`).value = twcUtils.NoActiveExpired.Pending;
                        } else if (e.target.id == twcProfile.Fields.SAFE_PASS_ID) {
                            form.getControl(twcProfile.Fields.SAFE_PASS_STATUS).value = twcUtils.NoActiveExpired.Pending;
                        }

                    });

                    dialog.confirm({ title: profile.id ? 'Manage Profile Details' : 'New Profile Details', message: form.ui, width: '75%', height: '70hv' }, (dlg) => {
                        try {
                            var obj = form.getValues(true);
                            for (var k in obj) {
                                if (profile.id && k == 'name') { continue; }
                                if (obj[k]?.value !== undefined) {
                                    profile[k] = obj[k].value;
                                    profile[k + '_name'] = obj[k].text;
                                } else {
                                    profile[k] = obj[k];
                                }
                            }

                            dialog.wait(dlg);
                            window.setTimeout(() => {
                                try {
                                    var res = this.postSync({ action: 'save-child-record' }, { company: this.data.profileInfo, profile: profile });
                                    profile.id = res.id;
                                    for (var k in res.record) { profile[k] = res.record[k]; }

                                    if (!this.data.profileInfo.profiles) { this.data.profileInfo.profiles = table.data; }
                                    if (this.data.profileInfo.profiles.indexOf(profile) < 0) { this.data.profileInfo.profiles.unshift(profile); }
                                    table.render(this.data.profileInfo.profiles, true)

                                    dlg.close();
                                } catch (error) {
                                    dialog.waitClose(dlg);
                                    dialog.error(error);
                                }

                            }, 150)

                            return false;

                        } catch (error) {
                            dialog.error(error);
                            return false;
                        }
                    })



                } catch (error) {
                    dialog.error(error);
                }
            }

            manageFile(companyFile, table) {
                try {
                    if (!companyFile) { companyFile = {}; }
                    if (this.deleteRecord(companyFile, table)) {
                        this.postSync({ action: 'save-child-record' }, { company: this.data.profileInfo, document: companyFile });
                        return;
                    }

                    var res = this.postSync({ action: 'child-record' }, { company: this.data.profileInfo, document: companyFile, isInsurance: table.options.label.toLowerCase().indexOf('insurance') >= 0 })
                    var form = twcUIPanel.ui(res.ui);
                    form.getControl('upload-file').on('change', e => {
                        e.target.readFile(file => {
                            companyFile.fileObject = file;
                            companyFile.name = file.name;
                            form.getControl(twcFile.Fields.NAME).value = file.name;
                        })
                    });
                    // @@NOTE: the Status list is the type's allowed statuses (custrecord_twc_file_type_statuses) pre-set with its default status
                    //         (a new document has no type yet: the server sends an empty list, it was never filled, client issue), same as ui/js/oTWC_spaceRequest.js
                    form.getControl(twcFile.Fields.R_TYPE).on('change', e => {
                        var statusCtrl = form.getControl(twcFile.Fields.STATUS);
                        statusCtrl.setDataSource(e.target.valueObj?.allowedStatues || []);
                        if (e.target.valueObj?.defaultStatus) {
                            statusCtrl.value = e.target.valueObj.defaultStatus;
                        } else if (e.target.valueObj?.allowedStatues?.length == 1) {
                            statusCtrl.value = e.target.valueObj.allowedStatues[0].value;
                        } else {
                            statusCtrl.value = null;
                        }
                    })

                    dialog.confirm({ title: companyFile.id ? 'manage company document' : 'new company document', message: form.ui, width: '750px', height: '410px' }, (dlg) => {
                        try {
                            var obj = form.getValues(true);
                            for (var k in obj) {
                                if (k == 'name') { continue; }
                                if (obj[k]?.value !== undefined) {
                                    companyFile[k] = obj[k].value;
                                    companyFile[k + '_name'] = obj[k].text;
                                } else {
                                    companyFile[k] = obj[k];
                                }
                            }

                            if (!companyFile.id && !companyFile.fileObject) { throw new Error('You need to pick a file'); }

                            dialog.wait(dlg);
                            window.setTimeout(() => {
                                try {
                                    var res = this.postSync({ action: 'save-child-record' }, { company: this.data.profileInfo, document: companyFile });
                                    if (!companyFile.id) { companyFile.created = (new Date()).format(); }
                                    companyFile.id = res.id;
                                    companyFile.preview_link = twcUtils.getFilePreviewLink(res.fileId);
                                    for (var k in res.record) { companyFile[k] = res.record[k]; }
                                    if (!this.data.profileInfo.files) { this.data.profileInfo.files = table.data; }
                                    if (this.data.profileInfo.files.indexOf(companyFile) < 0) { this.data.profileInfo.files.unshift(companyFile); }
                                    table.render(this.data.profileInfo.files, true)
                                    dlg.close();
                                } catch (error) {
                                    dialog.waitClose(dlg);
                                    dialog.error(error);
                                }
                            }, 150)

                            return false;
                        } catch (error) {
                            dialog.error(error);
                            return false;
                        }
                    })

                } catch (error) {
                    dialog.error(error);
                }
            }

            supersedeFile(companyFile, table) {
                try {
                    this.postSync({ action: 'supersede-file' }, { company: { id: this.data.profileInfo.id }, file: companyFile.id });
                    // @@NOTE: the table does not list Superseded files (data/oTWC_companyUI.js)
                    table.data.splice(table.data.indexOf(companyFile), 1);
                    table.render(table.data, true);
                } catch (error) {
                    dialog.error(error);
                }
            }

            deleteRecord(companyRecord, table) {
                if (companyRecord.delete) {
                    table.data.splice(table.data.indexOf(companyRecord), 1);
                    table.render(table.data, true);
                    return true;
                }
            }


            async onSave() {
                try {
                    this.wait();

                    if (!this.dirty) { throw new Error('The record has not changed'); }

                    var payload = this.#changes;
                    payload.id = this.data.profileInfo.id;

                    await this.post({ action: 'save' }, payload);
                    this.dirty = false;
                    location.href = location.href.replace('&edit=T', '');

                } catch (error) {
                    await dialog.errorAsync(error);
                } finally {
                    this.waitClose();
                }

            }

            test() {
                viewCertsHistory(4250)
            }

        }


        function viewCertsHistory(profile, certCode) {
            try {

                window.twcPreviewFile = (id) => {
                    //dialog.error(`UNDER DEV (${id})`)
                    twcPageBase.previewFile(id);
                }

                var tbl = jQuery(twcProfileUI.getCertFileHistory({ profile: profile, certCode: certCode }));
                var ui = twcUI.init({}, tbl);
                ui.ui.find('#file_history').css('display', 'table')
                ui.controls[0].onInitEvents = (tbl) => {
                    tbl.ui.find('#file_history').css('display', 'table')
                }
                dialog.message({
                    title: 'Cert File History',
                    message: ui.ui,
                    size: { width: '70%', height: '500px' }
                })

            } catch (error) {
                dialog.error(error);
            }
        }

        return {
            viewCertsHistory: viewCertsHistory,
            init: function () {
                twcPageBase.init(new TWCCompanyProfilePage())
            }


        }
    });
