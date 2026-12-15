/**
 * @NApiVersion 2.1
 * @NModuleScope public
 */
define(['N/email', 'N/url', 'SuiteBundles/Bundle 548734/O/core.js', 'SuiteBundles/Bundle 548734/O/core.https.j.js', 'SuiteBundles/Bundle 548734/O/core.base64.js', '../../O/oTWC_themes.js', '../../data/oTWC_icons.js', '../../data/oTWC_config.js', '../../O/oTWC_dialogEx.js', '../../O/controls/oTWC_ui_ctrl.js', '../../O/controls/oTWC_ui_table.js', '../../data/oTWC_permissions.js', '../../data/oTWC_file.js', '../../O/controls/oTWC_ui_fieldPanel.js', '../../largeFiles/oTWC_largeFileUI.js', '../../O/controls/oTWC_ui_input.js'],
    (email, url, core, https, b64, twcThemes, twcIcons, twcConfig, dialog, twcUI, uiTable, permissions, twcFile, twcUIPanel, largeFileUI, uiInput) => {

        function base64ToBlob(base64, mimeType) {
            const base64Data = base64.includes(',') ? base64.split(',')[1] : base64;
            const byteChars = atob(base64Data);
            const byteArray = Uint8Array.from(byteChars, c => c.charCodeAt(0));
            return new Blob([byteArray], { type: mimeType });
        }


        class TWCPageBase {
            #options = null;
            #page = null;
            #data = null;
            #unHandledErrors = [];
            #ui = null;
            #waitPanel = null;
            #waitPanelMsg = null;
            #waitPanelProgress = null;
            constructor(options) {
                this.#options = options || {};
                this.#page = jQuery('.twc_page');
                this.resizeRightPane();

                var pageData = this.#page.find('#twc-page-data').html();
                if (pageData) { pageData = b64.decode(pageData); }
                if (pageData) { this.#data = JSON.parse(pageData || '{}'); }
                console.log(this.#data)

                // @@NOTE: non TL users cannot upload files bigger than twcConfig.MAX_UPLOAD_SIZE_MB_NON_TL (also checked on the server, O/oTWC_nsFileUtils.js: checkUploadSize)
                if (this.#data?.userInfo && !this.#data.userInfo.isEmployee) {
                    uiInput.setMaxFileSize(twcConfig.MAX_UPLOAD_SIZE_MB_NON_TL * 1024 * 1024, msg => { dialog.error(msg); });
                }



            }

            get page() { return this.#page; }
            get data() { return this.#data; }
            get ui() { return this.#ui; }
            get waitPanel() { return this.#waitPanel; }

            resizeRightPane() {
                var w = this.page.find('.twc-container-inner').innerWidth() - this.page.find('#twc-site-info-panel').parent().outerWidth() - 15;
                this.page.find('#twc-site-request-details-panel').width(w);
            }


            wait() {
                this.#waitPanel = jQuery(`
                    <div class="twc-overlay">
                        <span class="twc-wait-cursor">
                            ${twcIcons.ICONS.waitWheel}
                        </span>
                    </div>
                `)
                jQuery('body').append(this.#waitPanel)
            }
            waitMessage(msg, progress) {
                if (this.#waitPanel) {
                    if (!this.#waitPanelMsg) {
                        this.#waitPanelMsg = jQuery('<div class="twc-overlay-message"></div>');
                        this.#waitPanel.append(this.#waitPanelMsg);
                    }
                    this.#waitPanelMsg.html(msg);

                    if (progress) {
                        if (!this.#waitPanelProgress) {
                            this.#waitPanel.append(jQuery('<div class="twc-overlay-progress"><div></div></div>'));
                            this.#waitPanelProgress = this.#waitPanel.find('.twc-overlay-progress>div');
                        }
                        this.#waitPanelProgress.css('width', `${progress}%`);
                    }
                }
            }
            waitClose() {
                if (this.#waitPanel) {
                    this.#waitPanel.remove();
                }
            }

            waitIcon(ele, callFunc) {
                var display = ele.css('display');
                ele.css('display', 'none');
                var w = jQuery(twcIcons.wait());
                ele.parent().append(w);
                window.setTimeout(() => {
                    callFunc();
                    w.remove();
                    ele.css('display', display);
                }, 100)
            }

            init() {
                try {

                    if (window.NS.UI.Util.isRedwood) {
                        // @@REVIEW: this would take effect after few moments the page is loaded, which is ok but looks a bit ugly, can we do better here???
                        jQuery('#main_form').find('.uir-form-header').css('background-color', 'var(--main-bkgd-color)');
                        jQuery('#main_form').find('table').css('background-color', 'var(--main-bkgd-color)');
                        jQuery('#main_form').find('.page-title-menu').css('display', 'none');
                        // @@NOTE: no page data when the Suitelet threw an error (error message page), e.g. SRF page 'You need Full permission on Space Request to create an SRF'
                        if (!this.#data?.portlet) { jQuery('.twc_page').css('margin-top', '-39px'); }
                    }



                    if (this.#data?.portlet) {
                        //jQuery('.twc_page').css('height', twcConfig.PORTLET_STYLES_PROPS);
                        jQuery('.twc-container-outer').css('height', '99vh');
                        jQuery('.twc-container-outer').css('border', 'none');
                        jQuery('.twc_action_menu ').css('top', '5px');
                        jQuery('.twc_action_menu ').css('right', '5px');
                        jQuery('.twc_page').removeClass('twc_page_loading');
                    }
                    this.#ui = twcUI.init({}, this.page);

                    // @@REVIEW: this should apply to all tables on the UI
                    //           if it does not we can still overwrite this on the derived pageInit method
                    core.array.each(this.ui.controls, c => {
                        if (c.type == 'table') {
                            c.onColumnInit = (tbl, col) => {
                                // @@NOTE: if we have fxFields the framework would return the field_name (with id) and field_name_name (with BUILTIN.DF value)
                                //         we do not want to show the id
                                if (tbl.data.length > 0) {
                                    if (tbl.data[0][`${col.id}_name`] !== undefined) { return false; }
                                }
                            }
                        }
                    })

                    this.#initEventsInternal();

                    if (!this.#data) { return; }

                    // @@NOTE: this means the user has no permission so we will not continue as the page should not be interacted with anyway
                    if (this.#data.permission.lvl == 0) { return; }

                    if (this.initPage) { this.initPage(); }
                    if (this.initEvents) { this.initEvents(); }

                    var refreshButton = this.page.find('#twc-page-refresh');
                    refreshButton.click(e => {
                        var params = this.ui.getValues();
                        window.location.href = core.url.script(this.#options.scriptId, params);
                    })
                    this.ui.on('change', e => {
                        if (e.id == 'twc-navigation-select') {
                            var navigateTo = url.resolveScript({
                                scriptId: e.value,
                                deploymentId: 1,    // @@HARDCODED: we should only have one deployment per script
                            });
                            if (this.#data.portlet) {
                                window.open(navigateTo)
                            } else {
                                location.href = navigateTo;
                            }

                        } else {
                            refreshButton.addClass('twc-highlighted')
                        }
                    })

                    this.ui.on('click', e => {
                        if (e.id == 'edit-button') {
                            if (this.onEdit) {
                                this.onEdit(e);
                            } else {
                                location.href = location.href + "&edit=T";
                            }
                        } else if (e.id == 'save-button') {
                            // @@NOTE: we need this implemented as async
                        } else if (e.id == 'cancel-button') {
                            if (this.onCancel) {
                                this.onCancel(e);
                            } else {
                                location.href = location.href.replace('&edit=T', '');
                            }
                        }
                    })

                    this.ui.getControl('save-button')?.ui.on('click', async e => {
                        // @@NOTE: for save operations we rely on the derived class
                        if (this.onSave) {
                            await this.onSave(e);
                        } else {
                            await dialog.errorAsync(`<b>Developer Error</b>:<br /><br />function 'onSave' was not implemented in derived class`);
                        }
                    })



                } catch (error) {
                    throw error
                } finally {
                    jQuery('.twc-overlay').remove();
                }
            }

            #initEventsInternal() {
                window.onerror = (message, source, lineno, colno, error) => {
                    try {
                        this.#unHandledErrors.push({
                            error: error.message,
                            line: lineno,
                            column: colno,
                            stack: decodeURIComponent(error.stack).replaceAll('\n', '<br />').replaceAll('=/', '<br />&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;'),
                            message: message,
                            source: source,
                        });
                        jQuery('#twc-action-errors').css('display', 'inline-block');
                        jQuery('.uir-page-title-firstline-record').addClass('app-pulse-red')
                        window.setTimeout(() => { jQuery('.uir-page-title-firstline-record').removeClass('app-pulse-red') }, 30000)
                    } catch (error) {
                        console.log(error)
                    }
                };
                jQuery(window).bind('beforeunload', (e) => {
                    if (this.isDirty) {
                        if (this.isDirty()) {
                            e.preventDefault();
                            e.returnValue = 'cancel';
                            return 'cancel';
                        }
                    } else {
                        if (this.dirty) {
                            e.preventDefault();
                            e.returnValue = 'cancel';
                            return 'cancel';
                        }
                    }
                    //jQuery('dialog')[0]?.close();
                    jQuery('dialog').each((i, d) => { d.close(); })
                    jQuery('body').append(`
                        <div class="twc-overlay">
                            <span class="twc-wait-cursor">
                                ${twcIcons.ICONS.waitWheel}
                            </span>
                        </div>
                    `)

                })


                this.#page.find('.twc_action').click(e => {
                    try {
                        var action = jQuery(e.currentTarget).data('action');
                        if (action == 'user-pref') {
                            window.twc.userPref.open();
                        } else if (action == 'help') {
                            // @@NOTE: Nexus user help in a pop-up window (same window name: re-used and brought to front if already open)
                            var helpWidth = Math.min(1150, screen.availWidth - 40);
                            var helpHeight = Math.min(850, screen.availHeight - 80);
                            var helpLeft = Math.max(0, Math.round((screen.availWidth - helpWidth) / 2));
                            var helpTop = Math.max(0, Math.round((screen.availHeight - helpHeight) / 2));
                            var helpWindow = window.open(jQuery(e.currentTarget).data('url'), 'nexus_help', `popup=yes,width=${helpWidth},height=${helpHeight},left=${helpLeft},top=${helpTop},resizable=yes,scrollbars=yes`);
                            if (helpWindow) {
                                helpWindow.focus();
                            } else {
                                dialog.message('The help window was blocked, please allow pop-ups for this site.');
                            }
                        } else if (action == 'show-unhandled-errors') {
                            var html = '';
                            html = uiTable.render({}, this.#unHandledErrors);

                            var content = jQuery(`
                                <div>
                                    <span id="send-email" style="cursor: pointer; display: block; margin: 7px; text-decoration: underline;">email ossm with error report</span>
                                </div>
                                <div>
                                    ${html}
                                </div>
                            `);

                            content.find('#send-email').click(e => {
                                try {
                                    email.send({
                                        author: core.env.user(),
                                        recipients: 'giuseppegalligani@ossmcloud.ie',
                                        subject: 'OMT Page Error - ' + this.constructor.name,
                                        body: `
                                        <style>
                                            o-table {
                                                width: 100%;
                                                display: table;
                                                table-layout: auto;
                                                border-collapse: collapse;
                                            }
                                            o-table>div {
                                                display: table-row;
                                            }
                                            o-table>div>div {
                                                display: table-cell;
                                            }
                                        </style>
                                        URL: ${location.href}
                                        <hr />
                                        ${uiTable.renderPlainTable({}, this.#unHandledErrors)}
                                    `,
                                    });
                                    dialog.message('email has been sent');
                                } catch (error) {
                                    dialog.error(error);
                                }
                            })


                            dialog.open({
                                title: 'unhandled errors',
                                content: content,
                                size: { width: '75%', height: '75%' },
                            });

                        }
                    } catch (error) {
                        dialog.error(error);
                    }
                });
            }

            url(params) {
                return core.url.script(this.#options.scriptId, params || {});
            }

            post(params, body) {
                if (!this.#options.scriptId) { throw new Error('cannot post as this.#options.scriptId is empty'); }
                var url = core.url.script(this.#options.scriptId, params?.params || params || {});
                return new Promise(function (resolve, reject) {
                    https.promise.post({ url: url, body: params?.body || body || {} }).then(res => {
                        if (res.error) {
                            reject(res)
                        } else {
                            resolve(res);
                        }
                    }).catch(err => {
                        dialog.error(err);
                    })
                })
            }

            postSync(params, body) {
                if (!this.#options.scriptId) { throw new Error('cannot post as this.#options.scriptId is empty'); }
                var url = core.url.script(this.#options.scriptId, params?.params || params || {});
                var res = https.post({ url: url, body: params?.body || body || {} });
                if (res.error !== undefined) {
                    console.log(res);
                    throw res.error || 'NO ERROR MESSAGE';
                }
                return res;
            }

            // @@NOTE: equipment details dialog, opened by the (i) icon shown before the equipment id in the tables (data/oTWC_equipment.js: infoIconHtml / infoIconPrefix)
            //         data from oTWC_microSvc_sl.js action 'get-equipment-info' (data/oTWC_equipmentUI.js: getEquipmentInfo)
            async showEquipmentInfo(eqId) {
                return await TWCPageBase.showEquipmentInfoStatic(eqId);
            }
            static async showEquipmentInfoStatic(eqId) {
                var content = jQuery(`<div><span class="twc-wait-cursor">${twcIcons.get('waitWheel', 32)}</span></div>`);
                dialog.message({ title: 'Equipment Details', message: content, width: '700px', height: '75vh' });
                try {
                    var res = await https.promise.post({ url: core.url.script('otwc_microsvc_sl', { action: 'get-equipment-info' }), body: { id: eqId } });
                    if (res.error) { throw res; }

                    const esc = (v) => { return (v === null || v === undefined) ? '' : v.toString().replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('\n', '<br />'); };
                    var rows = (res.fields || []).map(f => {
                        var value = (f.value === '' || f.value === null || f.value === undefined) ? '<span style="color: var(--label-color); font-style: italic;">-</span>' : esc(f.value);
                        // @@NOTE: data-search holds property + value (lower case) for the search box below
                        var search = `${f.label || ''} ${f.value ?? ''}`.toLowerCase().replaceAll('"', '&quot;');
                        return `
                            <tr data-search="${search}">
                                <td style="padding: 4px 7px; color: var(--label-color); white-space: nowrap; vertical-align: top; border-bottom: 1px solid var(--grid-color);">${esc(f.label)}</td>
                                <td style="padding: 4px 7px; vertical-align: top; border-bottom: 1px solid var(--grid-color); overflow-wrap: anywhere;">${value}</td>
                            </tr>`;
                    }).join('');

                    // @@NOTE: equipment migrated from Radix (data_migration): badge next to the equipment id (same as the SRF page, oTWC_spaceRequest_sl.js)
                    var radixMigratedBadge = !res.radixMigrated ? '' : `<span class="twc-record-status" style="padding: 0px 11px; background-color: magenta; color: white; white-space: nowrap;" title="This equipment was migrated from Radix${res.radixId ? ` (Radix Id: ${esc(res.radixId).replaceAll('"', '&quot;')})` : ''}">Migrated from Radix</span>`;

                    // @@NOTE: the header (eq. id + search box) sticks to the top while the properties scroll
                    content.html(`
                        <div style="position: sticky; top: -7px; z-index: 10; background-color: var(--main-bkgd-color); display: flex; align-items: center; gap: 11px; padding: 3px 7px 9px 7px; border-bottom: 1px solid var(--grid-color);">
                            <div style="font-size: 18px; font-weight: bold; white-space: nowrap;">${esc(res.name)}</div>
                            ${radixMigratedBadge}
                            <div style="flex: 1; text-align: right;">
                                <input type="text" class="twc twc-eq-info-search" placeholder="search property or value" style="width: 100%; max-width: 300px;" />
                            </div>
                        </div>
                        <table class="twc-eq-info-table" style="width: 100%; border-collapse: collapse;">${rows}</table>
                        <div class="twc-eq-info-no-match" style="display: none; padding: 7px; color: var(--label-color); font-style: italic;">no matching properties</div>
                    `);

                    // @@NOTE: filter while typing, matches property name or value (case insensitive)
                    content.find('.twc-eq-info-search').on('input', e => {
                        var text = (jQuery(e.currentTarget).val() || '').trim().toLowerCase();
                        var visible = 0;
                        content.find('.twc-eq-info-table tr').each((idx, tr) => {
                            var match = !text || (jQuery(tr).attr('data-search') || '').indexOf(text) >= 0;
                            jQuery(tr).css('display', match ? '' : 'none');
                            if (match) { visible++; }
                        });
                        content.find('.twc-eq-info-no-match').css('display', visible == 0 ? 'block' : 'none');
                    }).trigger('focus');
                } catch (error) {
                    content.html(`<div style="color: red; padding: 7px;">${error.error || error.message || error}</div>`);
                }
            }

            async previewFile(file, e, getHtml) {
                return await TWCPageBase.previewFileStatic(file, e, getHtml);
            }
            static async previewFileStatic(file, e, getHtml) {
                var icon = '';
                if (e) {
                    icon = jQuery(e.currentTarget).html();
                    jQuery(e.currentTarget).html(`<span class="twc-wait-cursor">${twcIcons.get('waitWheel', 16)}</span>`);
                }

                var url = core.url.script('otwc_microsvc_sl', { action: 'view-file' });


                var res = await https.promise.post({ url: url, body: { file: file, getUrl: e?.ctrlKey } });
                if (res.error) {
                    console.log(res);
                    dialog.error(res);
                    return;
                }
                // @@NOTE: large file (> 10MB, saved in chunks): the content is loaded chunk by chunk (ctrl+click: res.url = page that rebuilds the file)
                if (res.largeFile && !e?.ctrlKey) {
                    try {
                        res.fileContent = await largeFileUI.loadContent(res.largeFile.chunks);
                    } catch (error) {
                        if (e) { jQuery(e.currentTarget).html(icon); }
                        dialog.error(error.message || error);
                        return;
                    }
                }

                if (e?.ctrlKey) {
                    jQuery(e.currentTarget).html(icon);
                    window.open(res.url);
                    return;
                }

                // var dataType = `application/${res.type.toLowerCase()}`;
                // var blob = base64ToBlob(res.fileContent, dataType)
                // var blobUrl = URL.createObjectURL(blob);

                // var html = `<object style="width: 100%;height: 100%;" data="${blobUrl}"></object>`;
                // if (res.type.indexOf('IMAGE') > 0) {
                //     dataType = `data:image/${res.type.toLowerCase().replace('image', '')}`;
                //     html = `<img style="width: 100%; border: 1px solid var(--grid-color);" src="${blobUrl}" />`;
                // }

                var dataType = (res.type.indexOf('IMAGE') > 0) ? `data:image/${res.type.toLowerCase().replace('image', '')}` : res.type.toLowerCase();
                if (dataType.indexOf('/') < 0) { dataType = `application/${dataType}`; }
                if (res.omtFile?.file_type == 'mp4') { dataType = 'video/mp4'; }

                var blob = null; var blobUrl = '';
                if (res.fileContent) {
                    blob = base64ToBlob(res.fileContent, dataType)
                    blobUrl = URL.createObjectURL(blob);
                } else {
                    blobUrl = res.url;
                }

                var dialogSize = { width: '1000px', height: '95vh' };
                var fileName = res.name;
                var html = ``; var dialogHeight = '95vh';
                if (res.type.toUpperCase().indexOf('IMAGE') > 0) {
                    html = `<img style="width: 100%; border: 1px solid var(--grid-color);" src="${blobUrl}" />`;
                } else if (res.type.toUpperCase().indexOf('PDF') >= 0 || res.type.toUpperCase().indexOf('VIDEO') >= 0) {
                    html = `<object style="width: 100%;height: 100%;" data="${blobUrl}"><p>The object cannot be displayed.</p></object>`;
                } else {
                    dialogSize = { width: '650px', height: '400px' };
                    var target = '';
                    html = `<b>No preview is supported for ths file type: ${res.type}</b>`;
                    html += `
                        <br /><br />
                        <a id="download_file" href="${blobUrl}" ${target} download="${fileName}">click here to download: <b>${res.name}</b></a>
                    `;
                    dialogHeight = '450px';
                }



                if (e) {
                    jQuery(e.currentTarget).html(icon);
                }

                if (getHtml) { return html; }

                dialog.message({
                    title: res.name,
                    message: html,
                    size: dialogSize
                })
            }

            // @@NOTE: downloads a file (same payload as previewFile: NS file id or { twcFile: id }) saving it as 'fileName' (default: the NS file name)
            async downloadFile(file, fileName, e) {
                return await TWCPageBase.downloadFileStatic(file, fileName, e);
            }
            static async downloadFileStatic(file, fileName, e) {
                var icon = '';
                if (e) {
                    icon = jQuery(e.currentTarget).html();
                    jQuery(e.currentTarget).html(`<span class="twc-wait-cursor">${twcIcons.get('waitWheel', 16)}</span>`);
                }
                try {
                    var res = await https.promise.post({ url: core.url.script('otwc_microsvc_sl', { action: 'view-file' }), body: { file: file } });
                    if (res.error) {
                        console.log(res);
                        dialog.error(res);
                        return;
                    }
                    // @@NOTE: large file (> 10MB, saved in chunks): the content is loaded chunk by chunk
                    if (res.largeFile) { res.fileContent = await largeFileUI.loadContent(res.largeFile.chunks); }

                    var dataType = res.type.toLowerCase();
                    if (dataType.indexOf('/') < 0) { dataType = `application/${dataType}`; }
                    var blobUrl = URL.createObjectURL(base64ToBlob(res.fileContent, dataType));

                    var link = document.createElement('a');
                    link.href = blobUrl;
                    link.download = fileName || res.name;
                    document.body.appendChild(link);
                    link.click();
                    document.body.removeChild(link);
                    setTimeout(() => { URL.revokeObjectURL(blobUrl); }, 1000);
                } catch (error) {
                    dialog.error(error.message || error);
                } finally {
                    if (e) { jQuery(e.currentTarget).html(icon); }
                }
            }

            async uploadFile(options, callback) {
                return await TWCPageBase.uploadFileStatic(options, callback);
            }
            static async uploadFileStatic(options, callback) {

                try {
                    var fileObject = null;

                    var url = core.url.script('otwc_microsvc_sl', { action: 'upload-file-ui' });
                    var res = await https.promise.post({ url: url, body: { options: options } });
                    if (res.error) { throw new Error(res.error); }

                    var form = twcUIPanel.ui(res);
                    form.on('change', e => {
                        if (e.id == 'upload-file') {
                            e.target.readFile(file => {
                                fileObject = file;
                                form.getControl('name').value = file.name;
                            })
                        } else if (e.id == twcFile.Fields.R_TYPE) {
                            form.getControl(twcFile.Fields.STATUS).setDataSource(e.target.valueObj?.allowedStatues || []);
                            if (e.target.valueObj?.defaultStatus) {
                                form.getControl(twcFile.Fields.STATUS).value = e.target.valueObj.defaultStatus;
                            } else if (e.target.valueObj?.allowedStatues.length == 1) {
                                form.getControl(twcFile.Fields.STATUS).value = e.target.valueObj.allowedStatues[0].value;
                            } else {
                                form.getControl(twcFile.Fields.STATUS).value = null;
                            }
                        }

                    });

                    dialog.confirm({ title: 'upload file', message: form.ui, width: '600px', height: '410px' }, (dlg) => {
                        try {
                            if (!fileObject) { throw new Error('Please pick a file from your PC'); }
                            var obj = form.getValues(true);
                            obj.fileObject = fileObject;
                            obj[twcFile.Fields.RECORD_TYPE] = options.recordType;
                            obj[twcFile.Fields.RECORD_ID] = options.recordId;
                            obj[twcFile.Fields.R_TYPE] = obj[twcFile.Fields.R_TYPE]?.value;
                            obj[twcFile.Fields.STATUS] = obj[twcFile.Fields.STATUS]?.value;

                            dialog.saving(dlg, 'uploading file...<br />this may take some time depending of the file size.<br />Please do not close this pop-up, this browser tab or refresh the page')

                            var url = core.url.script('otwc_microsvc_sl', { action: 'upload-file' });
                            https.promise.post({ url: url, body: obj }).then(res => {
                                if (res.error) {
                                    dialog.savingError(dlg, res.error);
                                } else {
                                    dlg.close();
                                }
                                if (callback) { callback(obj, res); }
                            }).catch(err => {
                                dialog.savingError(dlg, err);
                            })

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

            async viewFiles(options) {
                return await TWCPageBase.viewFilesStatic(options);
            }
            static async viewFilesStatic(options) {

                var waitPanel = jQuery(`
                    <div class="twc-overlay">
                        <span class="twc-wait-cursor">
                            ${twcIcons.ICONS.waitWheel}
                        </span>
                    </div>
                `)
                jQuery('body').append(waitPanel)

                try {
                    var url = core.url.script('otwc_microsvc_sl', { action: 'view-files' });
                    var res = await https.promise.post({ url: url, body: { filters: options.filters || options } });
                    if (res.error) { throw new Error(res.error); }

                    var tableContainer = jQuery('<div></div>')
                    var fileTable = new uiTable.TableControl(
                        tableContainer,
                        (tbl, col) => {
                            if (col.id == 'preview_link') {
                                col.sortIdx = 10;
                                col.styles = { width: '30px', 'text-align': 'center' }
                                col.title = '';
                                col.noFilter = true;
                                col.noSort = true;

                            } else if (col.id == 'name') {
                                col.sortIdx = 20;
                                col.addCount = true;

                            } else if (col.id == (twcFile.Fields.R_TYPE + '_name')) {
                                col.styles = { width: '150px', 'text-align': 'center' }
                                col.title = 'type';
                                col.sortIdx = 25;

                            } else if (col.id == (twcFile.Fields.STATUS + '_name')) {
                                col.styles = { width: '150px', 'text-align': 'center' }
                                col.title = 'status';
                                col.sortIdx = 30;

                            } else if (col.id == twcFile.Fields.REVISION) {
                                col.styles = { width: '75px', 'text-align': 'center' }
                                col.title = 'Rev';
                                col.sortIdx = 40;

                            } else if (col.id == twcFile.Fields.DESCRIPTION) {
                                col.sortIdx = 50;
                                col.title = 'description';

                            } else if (col.id == (twcFile.Fields.UPLOADED_BY + '_name')) {
                                // @@NOTE: the profile name (BUILTIN.DF, data/oTWC_utils.js: getFiles), the plain field is the internal id
                                col.styles = { width: '175px' }
                                col.title = 'Uploaded By';
                                col.sortIdx = 80;

                            } else if (col.id == 'file_size_mb') {
                                // @@NOTE: custrecord_twc_file_size is in bytes, data/oTWC_utils.js: getFiles returns it in MB (blank on files uploaded before the field existed)
                                col.type = 'float';
                                col.styles = { width: '90px', 'text-align': 'right' }
                                col.title = 'Size (MB)';
                                col.nullText = '';
                                col.sortIdx = 85;

                            } else if (col.id == 'created') {
                                col.type = 'datetime';
                                col.styles = { width: '135px', 'text-align': 'center' }
                                col.sortIdx = 90;
                            } else {
                                // @@NOTE: if we have fxFields the framework would return the field_name (with id) and field_name_name (with BUILTIN.DF value)
                                //         we do not want to show the id
                                if (tbl.data.length > 0) {
                                    if (tbl.data[0][`${col.id}_name`] !== undefined) { return false; }
                                }
                                return false;
                            }
                        },
                        {
                            id: 'omt_files',
                            fitScreen: true
                        }
                    );
                    var form = twcUI.init({}, tableContainer);
                    var dlg = dialog.open({ title: 'Files', content: form.ui, width: '85%', height: '70hv' });
                    fileTable.refresh(res.files, true);

                    const resizeTable = () => {
                        tableContainer.find('ossm').height(dlg.dialog.find('#o-dialog_content').innerHeight() - 15);
                        tableContainer.find('#omt_files').css('display', 'table');
                        tableContainer.find('#omt_files').css('table-layout', 'fixed');
                        tableContainer.find('.twc-preview-file').click(e => {
                            TWCPageBase.previewFileStatic(jQuery(e.currentTarget).data('file'), e);
                        })

                    }
                    // fileTable.table.filtersApplied = resizeTable;
                    fileTable.table.onInitEvents = resizeTable;
                    resizeTable();


                } catch (error) {
                    dialog.error(res);
                } finally {
                    waitPanel.remove();
                }

            }
        }

        function initPageData(context, data) {
            // @@NOTE: we have no context on portlets, main reason we need a context is for context.request.parameters.script which determines the permissions
            //         so the portlet will ust send the portlet id and we'll create a dummy context object 
            if (context?.constructor.name == 'String') { context = { request: { parameters: { script: twcConfig.getScriptId(context) } } } }

            //throw new Error(JSON.stringify(context))

            var userInfo = twcConfig.userInfo(context);

            return {
                userInfo: userInfo,
                permission: userInfo.permission,
                options: {},
                themes: twcThemes.get(),
                userPref: twcConfig.getUserPref(userInfo),
                data: data || {},
                icons: twcIcons.ICONS,
                recId: context.request.parameters.recId,
                siteId: context.request.parameters.siteId,
                editMode: context.request.parameters.edit == 'T',
            }
        }


        return {
            TWCPageBase: TWCPageBase,
            initPageData: initPageData,
            // initView: initView,

            async previewFile(file, e, getHtml) {
                return await TWCPageBase.previewFileStatic(file, e, getHtml)
            },

            async uploadFile(options, callback) {
                return await TWCPageBase.uploadFileStatic(options, callback)
            },

            async viewFiles(options) {
                return await TWCPageBase.viewFilesStatic(options)
            },

            underMaintenance(userInfo) {
                if (!(core.me() || userInfo?.profile == 4039)) {
                    throw new Error(`
                        <div style="display: flex; align-items: center;">
                            <div>
                                ${twcIcons.get('gear', 128, 'red')}
                            </div>
                            <div style="color: black !important; margin-left: 17px;">
                                <h1 style="margin-top: 0px;">This page is currently under active development and cannot be accessed at the moment.</h1>
                                <div>
                                    <span style="font-size: 24px;">The estimated date/time for this functionality to be back on line is:</span>
                                    <span style="font-size: 24px; font-weight: bold; font-decoration: underlined; color: blue;">Monday the 21st @ 09.00</span>
                                </div>
                                <div style="margin-top: 11px;">
                                    We are sorry for the inconvenience.
                                </div>
                            </div>
                        <div>
                    `)
                }
            }

        }
    });
