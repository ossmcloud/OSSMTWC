/**
 * @NApiVersion 2.1
 * @NModuleScope public
 * @NAmdConfig  /SuiteBundles/Bundle 548734/O/config.json
 */
define(['SuiteBundles/Bundle 548734/O/core.js', 'SuiteBundles/Bundle 548734/O/core.sql.js', 'SuiteBundles/Bundle 548734/O/core.base64.js', './oTWC_pageBase.js', '../../data/oTWC_config.js', './oTWC_googleMap.js', '../../O/oTWC_dialogEx.js', './oTWC_siteInfoPanel.js', './oTWC_siteLocatorPanel.js', '../../O/controls/oTWC_ui_table.js', '../../data/oTWC_site.js', '../../data/oTWC_utils.js', '../../data/oTWC_saf.js', '../../data/oTWC_safAction.js', '../../data/oTWC_safUI.js', '../../data/oTWC_icons.js', '../../O/controls/oTWC_ui_fieldPanel.js', '../../O/controls/oTWC_ui_ctrl.js', '../../data/oTWC_file.js'],
    (core, coreSql, b64, twcPageBase, twcConfig, googleMap, dialog, twcSiteInfoPanel, twcSiteLocatorPanel, uiTable, twcSite, twcUtils, twcSaf, twcSafAction, twcSafUI, twcIcons, twcUIPanel, twcUI, twcFile) => {

        var _safLink = null;
        function safReuseLink(id, siteId) {
            if (!_safLink) { _safLink = core.url.script('otwc_siteaccess_sl'); }
            return `${_safLink}&recId=${id}&edit=T&reUse=T${siteId ? `&siteId=${siteId}` : ''}`
        }

        // @@NOTE: SAF Re-Use: Option A = keep the original site (pre-selected), Option B = pick a different site
        //         used by the SAF locator list ('re-use' link) and by the SAF page ('Re Use' button), saf = { id, name, site_id, site_id_text }
        function openReUseDialog(saf, sites) {
            sites = (sites || []).slice();
            // @@NOTE: the SAF site may not be in the list (e.g. non public site for non employees), make sure it is there so it can be preselected
            if (!sites.find(s => { return s.value == saf.site_id })) {
                sites.unshift({ value: saf.site_id, text: saf.site_id_text });
            }

            var formConfig = {
                controls: [
                    { type: twcUI.CTRL_TYPE.DROPDOWN, id: 'reuse-site', label: 'Site (keep the original site or select a different one)', dataSource: sites, value: saf.site_id, allowAll: false, width: '100%', mandatory: true, lineBreak: true },
                ]
            }
            var form = twcUI.init(formConfig);
            dialog.open({
                title: `Re-use SAF ${saf.name}`,
                content: form.ui,
                size: { width: '450px', height: '200px' },
                ok: () => {
                    try {
                        var values = form.getValues(true);
                        location.href = safReuseLink(saf.id, values['reuse-site'].value);
                        return true;
                    } catch (error) {
                        dialog.error(error);
                        return false;
                    }
                }
            });
        }

        class TWCSiteTable {
            #page = null;
            #table = null;
            constructor(page) {
                this.#page = page;

                var unboundCols = [];
                unboundCols.push({
                    id: 'open_saf', title: '', unbound: true,
                    styles: { 'text-align': 'center' },
                    noSort: true,
                    sortIdx: 0,
                    initValue: (d) => {
                        // @@NOTE: only the SAFs raised by the user's company can be re-used (can_reuse, oTWC_siteLocatorUtils.js: getSiteSaf, Issue 123)
                        if (!d.can_reuse) { return ''; }
                        return `<a href="#" class="twc-saf-reuse" data-id="${d.id}">re-use</a>`;
                    }
                })
                this.#table = new uiTable.TableControl(jQuery('#twc_sites_table'), this.colInit, {
                    id: 'omt_sites',
                    unboundCols: unboundCols,
                    fitScreen: true,
                    fitContainer: false
                });

                // @@NOTE: delegated so it survives table refresh / sort
                jQuery('#twc_sites_table').on('click', '.twc-saf-reuse', e => {
                    e.preventDefault();
                    var safId = jQuery(e.currentTarget).data('id');
                    var saf = this.#page.data.data.safInfo.safs.find(s => { return s.id == safId });
                    if (saf && saf.can_reuse) { this.reUseSaf(saf); }
                });

            }

            get table() { return this.#table.table; }

            reUseSaf(saf) {
                var sites = this.#page.data.data.safInfo.sites.map(s => { return { value: s.id, text: s.name } });
                openReUseDialog(saf, sites);
            }

            colInit(tbl, col) {
                if (col.id == 'id') { return false; }
                if (col.id == 'record_id') { return false; }
                if (col.id == 'site_id') { return false; }
                if (col.id == 'can_reuse') { return false; }
                if (col.id == 'saf_srfs_html') { return false; }
                if (col.id == twcSite.Fields.ADDRESS_COUNTY || col.id == twcSite.Fields.SITE_TYPE || col.id == twcSite.Fields.SITE_PORTFOLIO) { return false; }
                if (col.id == 'name') {
                    col.title = 'SAF ID';
                    col.addCount = true;
                    col.link = {
                        url: core.url.script('otwc_siteaccess_sl') + '&recId=${id}',
                        valueField: 'id'
                    }
                }

                var uf = window.twc.page.data.data.safInfo.userFields.find(f => { return f.field == col.id.replace('_text', '') });
                if (uf) {
                    col.title = uf.label;
                    if (uf.type) { col.type = uf.type; }
                    if (uf.listRecord && !col.id.endsWith('_text')) { return false; }
                }

                if (col.id == 'site_id_text') {
                    col.title = 'Site';
                    col.link = {
                        url: core.url.script('otwc_siteinfo_sl') + '&recId=${site_id}',
                        valueField: 'site_id'
                    }
                }

                if (col.id == `${twcSaf.Fields.STATUS}_text`) {
                    col.styles = { 'text-align': 'center', width: '150px' }
                    col.formatValue = (v) => {
                        return twcSaf.getSafStatusHtml(v, 'twc-record-status-row');
                    }
                }

                // @@NOTE: SRF(s) the SAF relates to (a SAF can cover several SRFs), oTWC_siteLocatorUtils.js: getSiteSaf / data/oTWC_safUI.js: addSafSrfs
                //         the value (plain text) is used to sort / filter, the cell shows saf_srfs_html (links to the SRFs for TL employees)
                if (col.id == 'saf_srfs') {
                    col.title = 'SRF(s)';
                    col.nullText = '';
                    col.formatValue = (v, formatted, data) => {
                        return data?.saf_srfs_html || formatted;
                    }
                    // @@NOTE: show it right after the SAF Type column (columns are sorted by sortIdx, same as works_permitted on oTWC_spaceRequest.js)
                    var typeCol = tbl.columns.find(c => { return c.id == `${twcSaf.Fields.R_TYPE}_text`; });
                    if (typeCol && typeCol.sortIdx != null) { col.sortIdx = typeCol.sortIdx + 5; }
                }

                if (col.id == twcSite.Fields.SITE_LATITUDE || col.id == twcSite.Fields.SITE_LONGITUDE) { col.styles = { 'text-align': 'right' }; }

                if (col.id == twcSaf.Fields.MAST_ACCESS || col.id == twcSaf.Fields.TL_BUILDING_ACCESS || col.id == twcSaf.Fields.CRANE__CHERRYPICKER || col.id == twcSaf.Fields.ROOFTOP_ACCESS || col.id == twcSaf.Fields.ELECTRICAL_WORKS || col.id == twcSaf.Fields.DRONE_SURVEY) {
                    col.title = col.title.replace(' Access', '');
                    col.styles = { 'min-width': '100px', 'max-width': '100px' }
                }


            }

            refresh(data) {
                var resetCols = (this.#table.table?.data.length == 0)
                this.#table.refresh(data, resetCols);
            }



        }


        class TWCSiteAccessBuilder {
            #page = null;
            #calendar = null;
            #calendarSelection = null;
            #calendarSelectionTitle = null;
            // #accessInfoSection = null;
            #accessConditionsSection = null;
            #accessRequirements = null;
            #vendorDocuments = null;

            constructor(page) {
                this.#page = page;
                this.init();
            }

            get page() { return this.#page; }
            get ui() { return this.#page.ui; }
            get data() { return this.#page.data; }

            init() {
                if (!this.ui.getControl('saf-template')) { return; }

                const manageVendorDropDown = (dropDownId, e) => {
                    if (!this.data.userInfo.isEmployee) { return; }
                    // @@NOTE: the customer selected may be the primary contractor/PICW too so we need to add it to the drop down
                    //         however, if they change the customer it should be removed from the primary contractor/PICW drop down (and unselected if it si selected)
                    var primaryContractors = this.ui.getControl(dropDownId).getDataSource();
                    var thisCustomer = primaryContractors.find(ds => { return ds.safCustomer });
                    if (thisCustomer) {
                        primaryContractors.splice(primaryContractors.indexOf(thisCustomer), 1);
                        if (this.ui.getControl(dropDownId).value == thisCustomer.value) {
                            this.ui.getControl(dropDownId).value = null;
                        }
                    }
                    if (e.value) {
                        if (primaryContractors.find(ds => { return ds.value == e.value })) { return; }
                        thisCustomer = this.ui.getControl('saf-customer').getDataSource(e.value);
                        thisCustomer = JSON.parse(JSON.stringify(thisCustomer));
                        thisCustomer.safCustomer = true;
                        thisCustomer.text_render = `<span style="color: var(--accent-fore-color)">${thisCustomer.text}</span>`;
                        primaryContractors.unshift(thisCustomer);
                        this.ui.getControl(dropDownId).setDataSource(primaryContractors);

                    }
                }

                this.#calendar = this.ui.getControl('saf-calendar');
                this.#calendarSelectionTitle = this.ui.ui.find('#saf-cal-selection-title');
                this.#calendarSelection = this.ui.ui.find('#saf-cal-selection-body');
                this.#accessConditionsSection = this.ui.ui.find('#saf-access-condition-info-2');

                this.ui.getControl('saf-submit').on('click', e => {
                    // @@NOTE: external users editing / re-submitting a SAF must describe their changes, the comment goes on the SAF Log
                    //         (flag set server side in ui/oTWC_siteAccess_sl.js, pageData.userInfo is not available client side in production)
                    if (this.data.requireResubmitComment) {
                        var form = twcUI.init({
                            controls: [
                                { type: twcUI.CTRL_TYPE.TEXTAREA, id: 'resubmit_comment', label: 'Please describe the changes made to this SAF', width: '100%', rows: 10, mandatory: true }
                            ]
                        });
                        dialog.confirm({ title: 'Are you sure you wish to re-submit the Access Request?', message: form.ui, width: '650px', height: '400px' }, dlg => {
                            try {
                                var comment = (form.getValues().resubmit_comment || '').trim();
                                if (!comment) { throw new Error('Please, enter a comment'); }
                                this.submitForm(comment);
                            } catch (error) {
                                dialog.error(error);
                                return false;
                            }
                        });
                        return;
                    }
                    dialog.confirm('Are you sure you wish to submit the Access Request?', () => {
                        this.submitForm();
                    })
                })

                this.ui.getControl('saf-template').on('change', e => {
                    this.#page.dirty = true;
                    this.ui.getControl('saf-type').hide = e.value != 'new';
                    this.ui.getControl('saf-reuse').hide = e.value != 'reuse';
                })
                this.ui.getControl('saf-type').on('change', e => {
                    this.ui.find('#site-access-step-2').css('display', 'block');
                    this.refreshAccessRequirements();
                });
                this.ui.getControl('saf-reuse').on('change', e => {
                    if (e.value) {
                        this.#page.dirty = false;
                        // @@NOTE: re-use from a new SAF: the user already picked the target site, keep it (Option B when the original SAF is on another site)
                        //         it used to open the re-used SAF on its original site
                        location.href = safReuseLink(e.value, this.data.siteAccessInfo.siteId);
                    }
                })

                this.ui.getControl('saf-mast-access')?.on('change', e => { this.refreshAccessRequirements(); });
                this.ui.getControl('saf-mast-access-height')?.on('change', e => { this.refreshAccessRequirements(); });
                this.ui.getControl('saf-building-access')?.on('change', e => { this.refreshAccessRequirements(); });
                this.ui.getControl('saf-rooftop-access')?.on('change', e => { this.refreshAccessRequirements(); });
                this.ui.getControl('saf-electrical-access')?.on('change', e => { this.refreshAccessRequirements(); });
                this.ui.getControl('saf-crane-access')?.on('change', e => { this.refreshAccessRequirements(); });
                this.ui.getControl('saf-drone-survey')?.on('change', e => { this.refreshAccessRequirements(); });
                this.ui.getControl('saf-customer')?.on('change', e => {
                    manageVendorDropDown('saf-vendor', e);
                    // manageVendorDropDown('saf-picw', e);
                    this.refreshAccessRequirements();
                    this.#page.post({ action: 'get-vendor-docs' }, { vendor: this.ui.getControl('saf-vendor').value })
                        .then(res => {
                            this.refreshVendorDocuments(res.data);
                        })
                        .catch(err => { dialog.error(err); });
                });
                this.ui.getControl('saf-vendor')?.on('change', e => {
                    this.refreshAccessRequirements();
                    this.ui.getControl('saf-picw-staff').value = null;
                    this.ui.getControl('saf-picw-staff-phone').value = null;
                    this.#page.post({ action: 'get-vendor-picw' }, { vendor: e.value })
                        .then(res => {
                            this.ui.getControl('saf-picw-staff').setDataSource(res.data);
                            // this.ui.getControl('saf-picw-staff').hide = false;
                            // this.ui.getControl('saf-picw-staff-phone').hide = false;
                        })
                        .catch(err => { dialog.error(err); });
                });
                this.ui.getControl('saf-structure')?.on('change', e => { this.refreshAccessRequirements(); });
                this.ui.getControl('saf-accommodation')?.on('change', e => { this.refreshAccessRequirements(); });

                // this.ui.getControl('saf-picw').on('change', e => {
                //     this.ui.getControl('saf-picw-staff').value = null;
                //     this.ui.getControl('saf-picw-staff-phone').value = null;
                //     this.#page.post({ action: 'get-vendor-picw' }, { vendor: e.value })
                //         .then(res => {
                //             this.ui.getControl('saf-picw-staff').setDataSource(res.data);
                //             this.ui.getControl('saf-picw-staff').hide = false;
                //             this.ui.getControl('saf-picw-staff-phone').hide = false;
                //         })
                //         .catch(err => { dialog.error(err); });

                // });
                this.ui.getControl('saf-picw-staff').on('change', e => {
                    this.ui.getControl('saf-picw-staff-phone').value = e.object?.phone || ''
                    this.ui.getControl('saf-picw-staff-certs').value = e.object?.attendAsText || ''
                })
                this.ui.getControl('saf-vendor').on('change', e => {
                    this.#page.post({ action: 'get-vendor-docs' }, { vendor: e.value })
                        .then(res => {
                            this.refreshVendorDocuments(res.data);
                        })
                        .catch(err => { dialog.error(err); });
                });


                core.array.each(this.ui.controls, c => {
                    if (c.type !== 'table') { return; }
                    if (c.id == 'saf-crew-table') {
                        c.onToolbarClick = e => {
                            if (e.action == 'add-new') {
                                this.manageVisitor(null, e.table);
                            } else if (e.action == 'edit') {
                                this.manageVisitor(e.rowData, e.table);
                            } else if (e.action == 'delete') {
                                dialog.confirm('Are you sure you wish to remove this crew member', () => {
                                    e.rowData.delete = true;
                                    this.manageVisitor(e.rowData, e.table);
                                })
                            }
                        }
                    } else if (c.id == 'saf-eq-action-table') {
                        c.onToolbarClick = e => {
                            if (e.action == 'add-new') {
                                this.manageEqAction(null, e.table);
                                // } else if (e.action == 'edit') {
                                //     this.manageEqAction(e.rowData, e.table);
                            } else if (e.action == 'delete') {
                                dialog.confirm('Are you sure you wish to remove this action', () => {
                                    e.rowData.delete = true;
                                    this.manageEqAction(e.rowData, e.table);
                                })
                            } else if (e.action == 'detach') {
                                this.detachEqAction(e.rowData, e.table);
                            }
                        }
                    }
                })

                this.#calendar.on('change', e => {
                    this.#calendarSelectionTitle.html(twcUtils.formatLongDate(e.value))

                    var editable = this.#accessRequirements != null;

                    this.#calendarSelection.html(twcSafUI.renderTimeBlocks({
                        defaultTimeBlocks: this.data.timeBlocks,
                        date: e.value.format(),
                        timeBlocks: this.data.siteTimeBlocks[e.value.format()],
                        editable: editable,
                        disabled: e.target.isPast ? 'not available' : ''
                    }));

                    this.#calendarSelection.find('span[data-action="reserve"]').click(e => {
                        var timeBlockRow = jQuery(e.currentTarget).closest('div[data-block-id]');
                        var timeBlockDate = timeBlockRow.data('block-date');
                        var timeBlock = this.data.siteTimeBlocks[timeBlockDate];
                        if (!timeBlock) {
                            this.data.siteTimeBlocks[timeBlockDate] = { blocksCount: 0 }
                            timeBlock = this.data.siteTimeBlocks[timeBlockDate];
                        }
                        timeBlock.blocksCount++;

                        // @@NOTE: amber = some time blocks booked, red = all of them (data/oTWC_safUI.js: getCalendarDayCss)
                        this.#calendar.specialDates[timeBlockDate] = { css: twcSafUI.getCalendarDayCss(timeBlock, (this.data.timeBlocks || []).length) || 'o-calendar-orange' }

                        if (!timeBlock['t']) {
                            timeBlock['t'] = {
                                blocks: [],
                                saf: { id: 'new', code: 'TBA' }
                            };
                        }

                        timeBlock['t'].blocks.push({
                            id: 'new',
                            date: timeBlockDate,
                            block: {
                                id: timeBlockRow.data('block-id'),
                                name: timeBlockRow.data('block-text'),
                            }
                        })

                        if (!this.#accessRequirements.timeBlocks) {
                            this.#accessRequirements.timeBlocks = {};
                            this.#accessRequirements.timeBlocksAllocated = 0;
                        }
                        if (!this.#accessRequirements.timeBlocks[timeBlockDate]) { this.#accessRequirements.timeBlocks[timeBlockDate] = {}; }
                        this.#accessRequirements.timeBlocks[timeBlockDate] = timeBlock;
                        this.#accessRequirements.timeBlocksAllocated++;

                        if (!this.#calendar.datesContent[timeBlockDate]) {
                            this.#calendar.datesContent[timeBlockDate] = [];
                        }
                        if (!this.#calendar.datesContent[timeBlockDate].find(datesContent => { return datesContent.indexOf('SAF') >= 0; })) {
                            this.#calendar.datesContent[timeBlockDate].push('SAF');
                        }

                        this.#calendar.refresh();
                        this.#calendar.on('change', e);

                        this.refreshInfo();

                    })

                })
                this.#calendar.on('change', {});

                this.initExisting();

                // @@NOTE: primary contractor documents (H&S / Method Statement) loaded on open when the contractor is already set:
                //         existing SAF (edit / re use, the SAF ones are ticked) or new SAF with a pre-populated drop down (e.g. only one customer / contractor)
                //         they were only loaded when the customer / contractor drop down changed, so the section showed 'no documentation available'
                this.loadVendorDocuments();
            }

            loadVendorDocuments() {
                var vendor = this.ui.getControl('saf-vendor')?.value;
                if (!vendor) { return; }
                this.#page.post({ action: 'get-vendor-docs' }, { vendor: vendor })
                    .then(res => { this.refreshVendorDocuments(res.data); })
                    .catch(err => { dialog.error(err); });
            }

            initExisting() {
                if (!this.data.siteAccessInfo.id) { return; }
                this.#accessRequirements = {};
                this.#accessRequirements.conditions = [];
                this.#accessRequirements.timeBlocks = this.data.siteTimeBlocks;
                this.#accessRequirements.timeBlocksAllocated = 0;

                for (var d in this.data.siteTimeBlocks) {
                    for (var saf in this.data.siteTimeBlocks[d]) {
                        if (saf == 't') {
                            this.#accessRequirements.timeBlocksAllocated += this.data.siteTimeBlocks[d][saf].blocks.length;
                        }
                    }
                }
                this.refreshAccessRequirements();
                if (!this.data.siteAccessInfo.actions) { this.data.siteAccessInfo.actions = this.#page.ui.getControl('saf-eq-action-table').data; }

                //this.ui.getControl('saf-vendor').on('change');
                //this.ui.getControl('saf-type').value = this.data.siteAccessInfo[twcSaf.Fields.R_TYPE];
            }

            refreshAccessRequirements() {
                if (this.data.siteInfo.site[twcSite.Fields.SITE_TYPE] == twcSite.SiteType.STRUCTURE_ON_ROOFTOP) {
                    if (this.ui.getControl('saf-mast-access') && this.ui.getControl('saf-mast-access').value == 'T') {
                        this.ui.getControl('saf-rooftop-access').setValue('T');
                    }
                }

                if (this.ui.getControl('saf-mast-access')) {
                    var structure = this.ui.getControl('saf-structure').valueObj;
                    var show = this.ui.getControl('saf-mast-access').value == 'T' && structure?.overHeightLimit;
                    this.ui.getControl('saf-mast-access-height').hide = !show;
                }

                var showStep3 = true;
                if (this.ui.getControl('saf-mast-access') && this.ui.getControl('saf-mast-access').value == '') { showStep3 = false; }
                if (this.ui.getControl('saf-mast-access-height') && !this.ui.getControl('saf-mast-access-height').hide && this.ui.getControl('saf-mast-access-height').value == '') { showStep3 = false; }
                if (this.ui.getControl('saf-building-access') && this.ui.getControl('saf-building-access').value == '') { showStep3 = false; }
                if (this.ui.getControl('saf-rooftop-access') && this.ui.getControl('saf-rooftop-access').value == '') { showStep3 = false; }
                if (this.ui.getControl('saf-electrical-access') && this.ui.getControl('saf-electrical-access').value == '') { showStep3 = false; }
                if (this.ui.getControl('saf-crane-access') && this.ui.getControl('saf-crane-access').value == '') { showStep3 = false; }
                if (this.ui.getControl('saf-drone-survey') && this.ui.getControl('saf-drone-survey').value == '') { showStep3 = false; }
                if (this.ui.getControl('saf-structure')) { this.ui.getControl('saf-structure').hide = this.ui.getControl('saf-mast-access')?.value != 'T' }
                if (this.ui.getControl('saf-accommodation')) { this.ui.getControl('saf-accommodation').hide = this.ui.getControl('saf-building-access')?.value != 'T' }


                var requiresSrf = this.ui.getControl('saf-type').valueObj?.requires_srf == 'T';
                var photoDelay = this.ui.getControl('saf-photo-delay');
                if (photoDelay) { photoDelay.hide = !requiresSrf }
                this.ui.find('#site-access-step-3c').css('display', requiresSrf ? 'block' : 'none');
                this.ui.find('#site-access-step-3').css('display', showStep3 ? 'block' : 'none');
                this.ui.find('#site-access-step-4').css('display', showStep3 ? 'block' : 'none');
                this.ui.find('#site-access-step-5').css('display', showStep3 ? 'block' : 'none');
                this.ui.find('#site-access-step-6').css('display', showStep3 ? 'block' : 'none');

                this.#accessConditionsSection.html(`<span class="twc-wait-cursor">${twcIcons.get('waitWheel', 24)}</span><span>gathering data...</span>`);

                var payload = this.ui.getValues();
                payload.siteId = this.data.siteAccessInfo.siteId;
                payload.safType = this.ui.getControl('saf-type').value;
                console.log(payload)
                this.#page.post({ action: 'get-access-requirements' }, payload).then(res => {
                    //this.#accessRequirements = res;#
                    if (!this.#accessRequirements) { this.#accessRequirements = {}; }
                    for (var k in res) {
                        this.#accessRequirements[k] = res[k];
                    }
                    this.refreshInfo();
                    this.#calendar.on('change', null)
                }).catch(err => {
                    dialog.error(err);
                });

            }

            refreshInfo(forSave) {
                var htmlCond = jQuery('<div></div>');
                if (!this.#accessRequirements) {
                    htmlCond.append('<b>Select SAF Setup & Access Requirements to begin</b>');
                } else {
                    var safTypeErrorStructure = '';
                    if (this.ui.getControl('saf-structure')) {
                        var structure = this.ui.getControl('saf-structure').valueObj;
                        if (structure?.saf_types) {
                            if (structure.saf_types.indexOf(this.ui.getControl('saf-type').value) < 0) {
                                safTypeErrorStructure = `<div style="padding: 3px; border-bottom: 1px solid var(--grid-color); color: red; font-weight: bold;">The selected structure does not allow for the selected SAF type</div>`;
                            }
                        }
                    }
                    htmlCond.append(safTypeErrorStructure);

                    var safTypeErrorAccommodation = '';
                    if (this.ui.getControl('saf-accommodation')) {
                        var structure = this.ui.getControl('saf-accommodation').valueObj;
                        if (structure?.saf_types) {
                            if (structure.saf_types.indexOf(this.ui.getControl('saf-type').value) < 0) {
                                safTypeErrorAccommodation = `<div style="padding: 3px; border-bottom: 1px solid var(--grid-color); color: red; font-weight: bold;">The selected accommodation does not allow for the selected SAF type</div>`;
                            }
                        }
                    }
                    htmlCond.append(safTypeErrorAccommodation);

                    if (this.#accessRequirements.autoApprove) {
                        htmlCond.append(`
                            <div style="padding: 3px; border-bottom: 1px solid var(--grid-color); color: limegreen; font-weight: bold;">
                                This request will be automatically approved
                            </div>
                        `);
                    }

                    var colorStyle = '';
                    if (this.#accessRequirements.timeBlocksAllocated == this.#accessRequirements.timeBlocksRequired) {
                        colorStyle = ' color: limegreen; font-weight: bold;';
                    } else if (this.#accessRequirements.timeBlocksAllocated > this.#accessRequirements.timeBlocksRequired) {
                        colorStyle = ' color: red; font-weight: bold;';
                    }
                    htmlCond.append(`
                        <div style="padding: 3px; border-bottom: 1px solid var(--grid-color);${colorStyle}">
                            ${this.#accessRequirements.timeBlocksRequired} Time-Blocks Limit (${this.#accessRequirements.timeBlocksAllocated || 0} Allocated)
                        </div>
                    `);

                    if (!forSave) {
                        var allocatedBlocksTable = jQuery('<div class="twc-div-table-r" style="border-bottom: 1px solid var(--grid-color);"></div>');
                        htmlCond.append(allocatedBlocksTable);
                        for (var k in this.#accessRequirements.timeBlocks) {
                            if (!this.#accessRequirements.timeBlocks[k]['t']) { continue; }
                            core.array.each(this.#accessRequirements.timeBlocks[k]['t'].blocks, b => {
                                var allocatedBlocksTableRow = jQuery(`
                                        <div>
                                            <div data-action="remove" class="twc-clickable" style="width: 20px; text-align: center;">${twcIcons.get('trash', 16, 'red')}</div>
                                            <div style="padding: 7px;">${b.block.name} - ${k}</div>
                                        </div>
                                    `);
                                allocatedBlocksTable.append(allocatedBlocksTableRow);
                                allocatedBlocksTableRow.find('[data-action="remove"]').click(e => {
                                    console.log(b.date, this.#accessRequirements.timeBlocks[b.date]['t'], b)

                                    this.#accessRequirements.timeBlocksAllocated--;
                                    this.#accessRequirements.timeBlocks[b.date].blocksCount--;
                                    this.#accessRequirements.timeBlocks[b.date]['t'].blocks.splice(this.#accessRequirements.timeBlocks[b.date]['t'].blocks.indexOf(b), 1);

                                    if (this.#accessRequirements.timeBlocks[b.date]['t'].blocks.length == 0) {
                                        delete this.#accessRequirements.timeBlocks[b.date]['t'];
                                        var idx = this.#calendar.datesContent[b.date].indexOf('SAF');
                                        if (idx >= 0) { this.#calendar.datesContent[b.date].splice(idx, 1) }
                                    }

                                    // @@NOTE: amber = some time blocks booked, red = all of them, none => default colour (data/oTWC_safUI.js: getCalendarDayCss)
                                    var dayCss = twcSafUI.getCalendarDayCss(this.#accessRequirements.timeBlocks[b.date], (this.data.timeBlocks || []).length);
                                    if (dayCss) {
                                        this.#calendar.specialDates[b.date] = { css: dayCss };
                                    } else {
                                        delete this.#calendar.specialDates[b.date]
                                    }

                                    this.refreshInfo();
                                    this.#calendar.refresh();
                                    this.#calendar.on('change', e);
                                })

                            })
                        }
                    }

                    core.array.each(this.#accessRequirements.conditions, cond => {
                        var number = cond.quantity;
                        if (cond.quantity == 'all') {
                            number = `<span style="color: var(--accent-fore-color); font-weight: bold;">All Crew</span>`
                        } else if (cond.quantity == 'all-climber') {
                            number = `<span style="color: var(--accent-fore-color); font-weight: bold;">All Climbers</span>`
                        }
                        htmlCond.append(`
                            <div style="padding: 3px;">${cond.prefix || ''}${number} ${cond.name} Required</div>
                        `)
                    })
                }

                if (forSave) { return htmlCond.html(); }

                this.#accessConditionsSection.html(htmlCond);

            }

            refreshVendorDocuments(documents, what) {

                // @@NOTE: the SAF H&S / Method Statement files are ticked (multiselect values: array or comma separated string, either may be empty)
                //         it used to concatenate the raw values ('null' when one was empty), so the saved documents were not always ticked
                const toIds = (v) => { return (Array.isArray(v) ? v : (v ? v.toString().split(',') : [])).map(i => { return parseInt(`${i}`.trim()); }).filter(i => { return !isNaN(i); }); };
                var safFiles = toIds(this.data.siteAccessInfo[twcSaf.Fields.HEALTH__AND__SAFETY]).concat(toIds(this.data.siteAccessInfo[twcSaf.Fields.METHOD_STATEMENT]));


                var html = jQuery(`<div></div>`);
                core.array.each(documents, d => {
                    var docSection = jQuery(`<div class=""><label>${d.title}</label></div>`)
                    var docSectionFiles = jQuery(`<div class="twc-div-table-r" style="width: auto"></div>`);
                    docSection.append(docSectionFiles);
                    core.array.each(d.files, f => {
                        var checked = safFiles.indexOf(f.id) >= 0;
                        docSectionFiles.append(`
                            <div data-file="${f.id}" data-file-id="${f.file_id}">
                                <div style="width: 35px;">${twcUI.render({ type: twcUI.CTRL_TYPE.TOGGLE, id: `file_toggle_${f.id}`, value: checked, small: true })}</div>
                                <div class="twc-clickable toggle-file">${f.name}</div>
                                <div>${f[twcFile.Fields.DESCRIPTION] || ''}</div>
                                <div style="width: 20px; text-align: center;" class="twc-clickable view-file">${twcIcons.get('download', 20)}</div>
                            </div>
                        `)
                    })
                    html.append(docSection)
                })

                this.ui.find('#site-access-step-5').find('.twc-control-panel-fields').html(html)

                var ui = twcUI.init({}, html);
                this.#vendorDocuments = ui;

                html.find('.toggle-file').click(e => {
                    var fileId = jQuery(e.currentTarget).closest('div[data-file]').data('file');
                    ui.getControl(`file_toggle_${fileId}`).value = !ui.getControl(`file_toggle_${fileId}`).value;
                })

                html.find('.view-file').click(async e => {
                    var fileId = jQuery(e.currentTarget).closest('div[data-file-id]').data('file-id');
                    await this.#page.previewFile(fileId, e);
                })

                // @@TODO: @@REVIEW: the 1st time I call the routine the events do not seem to be handled (in fact the DOM is refreshed but events do not work)
                if (!what) { this.refreshVendorDocuments(documents, true) };

            }

            manageVisitor(safCrew, table) {
                try {
                    var isNew = safCrew == null;
                    if (!safCrew) { safCrew = {}; }
                    if (this.deleteRecord(safCrew, table)) { return; }

                    var picw = this.ui.getControl('saf-picw-staff').value;
                    if (!picw) { throw new Error(`Please, specify a PICW before adding crew members`); }

                    if (!safCrew.ui) {
                        this.data.siteAccessInfo['saf-customer'] = this.ui.getControl('saf-customer').value;
                        safCrew.ui = this.#page.postSync({ action: 'saf-crew-record' }, { saf: this.data.siteAccessInfo, crew: safCrew })
                    }

                    var form = twcUIPanel.ui(safCrew.ui);
                    form.getControl('saf-crew-vendor').on('change', e => {
                        form.getControl('saf-crew-member').value = null;
                        form.getControl('saf-crew-attend-as').value = null;

                        this.#page.post({ action: 'get-vendor-persons' }, { vendor: e.value })
                            .then(res => {
                                // @@NOTE: remove the PICW from the list
                                var picwIdx = res.data.find(s => { return s.value == picw; })
                                if (picwIdx) { res.data.splice(res.data.indexOf(picwIdx), 1); }
                                form.getControl('saf-crew-member').setDataSource(res.data);
                                safCrew.ui.controls.find(c => { return c.id == 'saf-crew-member' }).dataSource = res.data;
                            })
                            .catch(err => { dialog.error(err); });
                    })
                    form.getControl('saf-crew-member').on('change', e => {
                        form.getControl('saf-crew-attend-as').value = e.object?.attendAsText.replaceAll(', ', '\n');

                    });

                    dialog.confirm({ title: 'manage visitor', message: form.ui, width: '300px', height: '425px' }, () => {
                        try {
                            var obj = form.getValues(true);
                            for (var k in obj) {
                                if (obj[k]?.value !== undefined) {
                                    safCrew[k] = obj[k].value;
                                    safCrew[k + '_name'] = obj[k].text;
                                } else {
                                    safCrew[k] = obj[k];
                                }
                            }
                            safCrew.dirty = true;

                            if (isNew) {
                                if (table.data.find(c => { return c['saf-crew-member'] == safCrew['saf-crew-member'] })) {
                                    throw new Error('The member is already in the crew list');
                                }
                            }

                            safCrew.ui.controls.find(c => { return c.id == 'saf-crew-vendor' }).value = safCrew['saf-crew-vendor'];
                            safCrew.ui.controls.find(c => { return c.id == 'saf-crew-member' }).value = safCrew['saf-crew-member'];
                            safCrew.ui.controls.find(c => { return c.id == 'saf-crew-attend-as' }).value = safCrew['saf-crew-attend-as'];

                            safCrew['saf-crew-attend-as'] = safCrew['saf-crew-attend-as'].replaceAll('\n', ', ');

                            if (!this.data.siteAccessInfo.crews) { this.data.siteAccessInfo.crews = table.data; }
                            if (this.data.siteAccessInfo.crews.indexOf(safCrew) < 0) { this.data.siteAccessInfo.crews.push(safCrew); }
                            table.render(this.data.siteAccessInfo.crews, true)

                            this.dirty = true
                        } catch (error) {
                            dialog.error(error);
                            return false;
                        }
                    })

                } catch (error) {
                    dialog.error(error);
                }
            }

            detachEqAction(safActions, table) {
                try {
                    TWCDetachActionForm.open(this.page, values => {

                        safActions[twcSafAction.Fields.SAF_ACTION_STATUS] = twcUtils.SafActionStatus.Detached;
                        safActions[twcSafAction.Fields.SAF_ACTION_STATUS + '_name'] = 'Detached';
                        safActions[twcSafAction.Fields.DETACH_REASON] = values.reason;
                        safActions[twcSafAction.Fields.DETACH_COMMENT] = values.comment;
                        safActions['saf-detach'] = '';
                        table.render(table.data, true)

                        return true;

                    })


                } catch (error) {
                    dialog.error(error);
                }
            }

            manageEqAction(safActions, table) {
                TWCEqActionForm.open(this, safActions, table);
            }

            deleteRecord(safRecord, table) {
                var deleteRecordCollectionName = table.id == 'saf-crew-table' ? 'crews_deleted' : 'actions_deleted';
                if (safRecord.delete) {
                    if (safRecord.id) {
                        if (!this.data.siteAccessInfo[deleteRecordCollectionName]) { this.data.siteAccessInfo[deleteRecordCollectionName] = []; }
                        this.data.siteAccessInfo[deleteRecordCollectionName].push(safRecord);
                    }
                    table.data.splice(table.data.indexOf(safRecord), 1);
                    table.render(table.data, true);
                    this.dirty = true
                    return true;
                }
            }


            submitForm(resubmitComment) {
                try {

                    this.#page.wait();

                    var values = this.ui.getValues();
                    var saf = this.data.siteAccessInfo;
                    for (var k in values) { saf[k] = values[k]; }
                    if (resubmitComment) { saf.resubmitComment = resubmitComment; }
                    saf['saf-picw-staff-name'] = this.ui.getControl('saf-picw-staff').valueObj?.text;

                    if (this.#vendorDocuments) { saf.documents = this.#vendorDocuments.getValues(); }
                    if (!saf.crews) { saf.crews = this.#page.ui.getControl('saf-crew-table').data; }
                    if (!saf.actions) { saf.actions = this.#page.ui.getControl('saf-eq-action-table').data; }

                    console.log(saf);
                    console.log(this.#accessRequirements);


                    this.#page.post({ action: 'save-new-saf' }, { saf: saf, accessRequirements: this.#accessRequirements, conditionsOfAccessHtml: b64.encode(this.refreshInfo(true)) }).then(resp => {
                        if (resp.error) {
                            dialog.error(resp.error);
                            return;
                        }



                        this.#page.dirty = false;
                        window.location.href = this.#page.url({ recId: resp.id, err: resp.errors ? 'T' : undefined });

                    }).catch(err => {
                        dialog.error(err);
                        this.#page.waitClose();
                    });

                } catch (error) {
                    dialog.error(error);
                }
            }

        }

        class TWCDetachActionForm {
            #page = null;
            constructor(page) {
                this.#page = page;
            }

            render(callback) {
                var formConfig = { controls: [] };
                formConfig.controls.push({ type: twcUI.CTRL_TYPE.SELECT, id: 'reason', label: 'Detach Reason', dataSource: this.#page.data.safActionDetachReason, width: '250px', mandatory: true });
                formConfig.controls.push({ type: twcUI.CTRL_TYPE.TEXTAREA, id: 'comment', label: 'Detach Comment', width: '100%', rows: 7, mandatory: true });

                var form = twcUI.init(formConfig);
                form.getControl('reason').on('change', e => {
                    form.getControl('comment').mandatory = form.getControl('reason').valueObj?.force_comm == 'T';
                })

                dialog.confirm({ title: 'detach action from SAF', message: form.ui, width: '600px', height: '350px' }, dlg => {
                    try {
                        var values = form.getValues();

                        return callback(values, dlg);

                    } catch (error) {
                        dialog.error(error);
                        return false;
                    }
                })

            }

            static open(page, callback) {
                var form = new TWCDetachActionForm(page);
                form.render(callback);
            }
        }

        class TWCSafActionTable {
            #table = null;
            constructor(table) {
                this.#table = table;
            }

            get table() { return this.#table; }
            get data() { return this.#table.data; }
            get ui() { return this.#table.ui; }

            init() {
                this.#table.ui.find('input[type="checkbox"]').on('click', e => {
                    var checkBox = jQuery(e.currentTarget);
                    var checked = checkBox.is(':checked') ? 'checked' : '';
                    this.#table.ui.find(`input[data-srf-parent-id=${checkBox.data('srf-id')}]`).prop('checked', checked);
                })
                this.#table.ui.find('#srf-actions-check-all').on('click', e => {
                    var checked = jQuery(e.currentTarget).is(':checked') ? 'checked' : '';
                    this.#table.ui.find('input[type="checkbox"]').prop('checked', checked);
                })
                this.#table.ui.find('.twc-srf-item-expand').click(e => {
                    e.preventDefault();
                    e.stopPropagation();

                    var rowIndex = jQuery(e.currentTarget).closest('.o-row').data('idx');
                    var collapse = !(jQuery(e.currentTarget).data('collapsed') || false);
                    jQuery(e.currentTarget).data('collapsed', collapse);
                    jQuery(e.currentTarget).html(collapse ? '+' : '-');

                    var dataRows = this.#table.getDataRows();
                    for (var x = (rowIndex + 1); x < dataRows.length; x++) {
                        if (!dataRows[x].data.child) { return; }
                        if (collapse) {
                            dataRows[x].ui().addClass('o-row-hidden')
                        } else {
                            dataRows[x].ui().removeClass('o-row-hidden')
                        }
                    }
                })

                this.#table.onRowInit = (table, row) => {
                    if (row.data.child) {
                        row.cssClass += 'o-row-child o-row-hidden';
                    }
                }
                this.#table.onColumnInit = (tbl, col) => {
                    if (col.id == twcSafAction.Fields.SAF_ACTION_STATUS + '_name') {
                        col.formatValue = (v) => {
                            return twcSafAction.getStatusHtml(v);
                        }
                    }
                }

                this.#table.onInitEvents = (table) => {
                    this.init();
                }
            }

            render(data) {
                this.#table.render(data, true);
                // this.init();
            }

            checked() {
                var actions = this.ui.find('input[data-id]:checked');
                actions = actions.map(function () { return jQuery(this).data('id'); }).get();
                return actions;
            }

            static get(table) {
                if (!table) { return null; }
                var tbl = new TWCSafActionTable(table);
                tbl.init();
                return tbl;
            }
        }


        class TWCEqActionForm {
            #safBuilder = null;
            #form = null;
            #safActionsTable = null;
            #waitPanel = null;
            // @@NOTE: detach from another SAF is not immediate: it is kept here and handed to the SAF (actions_detach_other) when the dialog is confirmed
            //         the detach is then applied when the SAF is saved (see oTWC_siteAccessUtils.js: save, before the actions are attached)
            #pendingDetaches = [];
            constructor(safBuilder) {
                this.#safBuilder = safBuilder;
                this.#pendingDetaches = [...(this.data.siteAccessInfo?.actions_detach_other || [])];
            }

            get page() { return this.#safBuilder.page; }
            get data() { return this.#safBuilder.data; }
            get ui() { return this.#safBuilder.ui; }

            waitShow() {
                this.#waitPanel = this.#safActionsTable.ui.parent().find('#wait-panel');
                if (this.#waitPanel.length == 0) {
                    this.#waitPanel = jQuery(`
                            <div id="wait-panel" style="margin-top: 17px;">
                                <div>loading...</div>
                                <span class="twc-wait-cursor">
                                    ${twcIcons.ICONS.waitWheel}
                                </span>
                            </div>
                        `);
                    this.#safActionsTable.ui.parent().append(this.#waitPanel);
                }
                this.#waitPanel.css('display', 'block');
                this.#safActionsTable.ui.css('display', 'none');
            }
            waitClose() {
                this.#waitPanel.css('display', 'none');
                this.#safActionsTable.ui.css('display', 'block');
            }

            initSrfTable() {
                this.#safActionsTable = TWCSafActionTable.get(this.#form.getControl('srf-actions'));
                // this.#safActionsTable = this.#form.getControl('srf-actions');
                // this.#safActionsTable.onRowInit = (table, row) => {
                //     if (row.data.child) { row.cssClass += 'o-row-child o-row-hidden'; }
                // }
            }
            selectSrf() {
                this.waitShow();
                // @@NOTE: re-use: siteAccessInfo.id is the ORIGINAL SAF, the new SAF has no id yet: its actions must be offered as 'detach from <original SAF>'
                //         (Issue 123: they were treated as already on this SAF, so they were never detached from the original nor properly attached to the new one)
                var thisSaf = this.data.siteAccessInfo?.reUse ? null : this.data.siteAccessInfo?.id;
                this.page.post({ action: 'get-srf-actions' }, { srf: this.#form.getControl('saf-action-srf').value, thisSaf: thisSaf }).then(res => {
                    core.array.each(res.data, action => { this.applyPendingDetach(action); });
                    this.#safActionsTable.render(res.data, true);
                    // this.#safActionsTable.ui.find('.twc-srf-item-expand').click(e => {
                    //     e.preventDefault();
                    //     e.stopPropagation();

                    //     var rowIndex = jQuery(e.currentTarget).closest('.o-row').data('idx');
                    //     var collapse = !(jQuery(e.currentTarget).data('collapsed') || false);
                    //     jQuery(e.currentTarget).data('collapsed', collapse);
                    //     jQuery(e.currentTarget).html(collapse ? '+' : '-');

                    //     var dataRows = this.#safActionsTable.getDataRows();
                    //     for (var x = (rowIndex + 1); x < dataRows.length; x++) {
                    //         if (!dataRows[x].data.child) { return; }
                    //         if (collapse) {
                    //             dataRows[x].ui().addClass('o-row-hidden')
                    //         } else {
                    //             dataRows[x].ui().removeClass('o-row-hidden')
                    //         }
                    //     }

                    // })
                    // this.#safActionsTable.ui.find('input[type="checkbox"]').on('click', e => {
                    //     var checkBox = jQuery(e.currentTarget);
                    //     var checked = checkBox.is(':checked') ? 'checked' : '';
                    //     this.#safActionsTable.ui.find(`input[data-srf-parent-id=${checkBox.data('srf-id')}]`).prop('checked', checked);
                    // })
                    // this.#safActionsTable.ui.find('#srf-actions-check-all').on('click', e => {
                    //     var checked = jQuery(e.currentTarget).is(':checked') ? 'checked' : '';
                    //     this.#safActionsTable.ui.find('input[type="checkbox"]').prop('checked', checked);
                    // })
                    this.bindDetachOtherSaf();
                    this.waitClose();
                }).catch(err => {
                    dialog.error(err);
                    this.waitClose();
                })
            }

            bindDetachOtherSaf() {
                this.#safActionsTable.ui.find('span[data-action="detach"]').on('click', e => {
                    this.detachOtherSaf(e);
                })
            }

            // @@NOTE: an action attached to another SAF that is pending detach can be selected (checkbox) like a free one
            applyPendingDetach(action) {
                var pending = this.#pendingDetaches.find(d => { return d.id == action.ea_id; });
                if (!pending) { return false; }
                action.select = `
                    <input data-id="${action.ea_id}" data-srf-id="${action.srf_item}" data-srf-parent-id="${action.parent_srf_item || ''}" type="checkbox" />
                    <div style="font-size: 0.8em; font-style: italic; color: var(--accent-fore-color);">detach from<br />${action['custrecord_twc_eq_action_saf_name'] || ''}<br />on save</div>
                `;
                return true;
            }

            detachOtherSaf(e) {
                var eaId = jQuery(e.currentTarget).data('id');
                var safId = jQuery(e.currentTarget).data('saf');

                TWCDetachActionForm.open(this.page, (values, dlg) => {
                    values.saf = safId;
                    values.id = eaId;

                    // @@NOTE: not saved now, applied when the SAF is saved
                    this.#pendingDetaches = this.#pendingDetaches.filter(d => { return d.id != eaId; });
                    this.#pendingDetaches.push({ saf: values.saf, id: values.id, reason: values.reason, comment: values.comment });

                    var action = this.#safActionsTable.data.find(a => { return a.ea_id == eaId; });
                    if (action) { this.applyPendingDetach(action); }
                    this.#safActionsTable.render(this.#safActionsTable.data, true);
                    this.bindDetachOtherSaf();

                    return true;
                })
            }

            render(safActions, table) {
                try {
                    if (!safActions) { safActions = {}; }
                    if (this.#safBuilder.deleteRecord(safActions, table)) { return; }

                    if (!safActions.ui) {
                        this.data.siteAccessInfo[twcSaf.Fields.CUSTOMER] = this.ui.getControl('saf-customer').value;
                        if (!this.data.siteAccessInfo[twcSaf.Fields.CUSTOMER]) { throw new Error('Please, specify a customer'); }

                        safActions.ui = this.page.postSync({ action: 'saf-action-record' }, { saf: this.data.siteAccessInfo, action: safActions })
                        safActions.ui.getControl = function (id) {
                            return this.controls.find(c => { return c.id == id })
                        }
                    }

                    this.#form = twcUIPanel.ui(safActions.ui);
                    this.#form.getControl('saf-action-srf').on('change', e => { this.selectSrf(); })

                    this.initSrfTable();

                    dialog.confirm({ title: 'manage action', message: this.#form.ui, width: '1250px', height: '750px' }, () => {
                        try {
                            // @@NOTE: detaching from another SAF only (no action selected) is allowed
                            if (this.#safActionsTable.ui.find('input[data-id]:checked').length == 0 && this.#pendingDetaches.length == 0) { throw new Error('No actions selected'); }
                            this.data.siteAccessInfo.actions_detach_other = this.#pendingDetaches;

                            var tableActions = this.#safActionsTable.ui.find('input[data-id]').toArray();
                            if (!this.data.siteAccessInfo.actions) { this.data.siteAccessInfo.actions = []; }
                            core.array.each(tableActions, tableAction => {
                                var eaId = jQuery(tableAction).data('id')
                                var srfAction = this.#safActionsTable.data.find(a => { return a.ea_id == eaId; })
                                var safAction = this.data.siteAccessInfo.actions.find(a => { return a.ea_id == eaId; })
                                if (jQuery(tableAction).is(':checked')) {
                                    if (!safAction) { this.data.siteAccessInfo.actions.push(srfAction); }
                                } else {
                                    if (safAction) { this.data.siteAccessInfo.actions.splice(this.data.siteAccessInfo.actions.indexOf(safAction), 1); }
                                }
                            })

                            table.render(this.data.siteAccessInfo.actions, true)

                            this.#safBuilder.dirty = true
                        } catch (error) {
                            dialog.error(error);
                            return false;
                        }
                    })

                } catch (error) {
                    dialog.error(error);
                }
            }

            static open(safBuilder, safActions, table) {
                var form = new TWCEqActionForm(safBuilder)
                form.render(safActions, table);
            }
        }



        class TWCSiteAccessPage extends twcPageBase.TWCPageBase {
            #sitesTable = null;
            #sitePanel = null;
            #safBuilder = null;
            #safActionTable = null;
            constructor() {
                super({ scriptId: 'otwc_siteAccess_sl' });
            }

            initPage() {
                if (this.data.siteAccessInfo) {
                    this.#sitePanel = twcSiteInfoPanel.get({ page: this, data: window.twc.page.data.siteInfo.site });
                    if (this.data.editMode) {
                        this.#safBuilder = new TWCSiteAccessBuilder(this);
                    } else {
                        this.initSafMode();
                    }
                } else {
                    this.initLocatorMode();
                }
            }

            initLocatorMode() {
                this.#sitesTable = new TWCSiteTable(this);
                this.#sitePanel = twcSiteLocatorPanel.get({ page: this, table: this.#sitesTable, data: this.data.data.safInfo.sites, tableData: this.data.data.safInfo.safs });
            }

            initSafMode() {
                // @@NOTE: TL detach (the column is only rendered for TL, data/oTWC_safUI.js: getSAFInfoPanels_Info_Actions)
                //         capture phase listener on the document: the table row click handler stops the propagation (O/controls/oTWC_ui_table.js: initEvents, '.o-row' click)
                //         so a bubbling / delegated handler never gets the click; this also survives the table re-render
                //         bound first so nothing failing below can skip it
                //         view mode only (initSafMode): the builder (edit mode) has its own detach handling (TWCSiteAccessBuilder.detachEqAction)
                if (!this._safDetachBound) {
                    this._safDetachBound = true;
                    document.addEventListener('click', e => {
                        var span = e.target?.closest ? e.target.closest('span.o-table-action[data-action="detach"]') : null;
                        if (!span) { return; }
                        e.preventDefault();
                        e.stopPropagation();
                        this.detachSafActionTL(jQuery(span).data('id'));
                    }, true);
                }

                this.ui.find('.twc-preview-file').click(async e => {
                    var file = jQuery(e.currentTarget).data('file')
                    await this.previewFile(file, e)
                })
                // @@NOTE: SAF Re-Use: same site picker as the SAF locator (Option A same site / Option B different site), it used to always re-use on the same site
                this.ui.getControl('re-use-button')?.on('click', e => {
                    try {
                        var info = this.data.siteAccessInfo;
                        var sites = this.postSync({ action: 'get-reuse-sites' }, {}).data;
                        openReUseDialog({ id: info.id, name: info.name, site_id: info.siteId, site_id_text: this.data.siteInfo?.site?.name || info.siteId }, sites);
                    } catch (error) {
                        dialog.error(error);
                    }
                });
                this.ui.getControl('upload-photos-button')?.on('click', e => { this.uploadPhotos(); })
                this.ui.getControl('change-status-button')?.on('click', e => { this.changeStatus(); })
                this.ui.getControl('assign-reviewer-button')?.on('click', e => { this.assignReviewer(); })
                this.ui.getControl('review-completion-button')?.on('click', e => { this.photosReviewed(); })
                this.ui.getControl('approve-review-button')?.on('click', e => { this.approveReview(); })

                this.#safActionTable = TWCSafActionTable.get(this.ui.getControl(twcSafAction.Type));
                // var safActionsTable = this.ui.getControl(twcSafAction.Type);
                // if (safActionsTable) {
                //     safActionsTable.ui.find('.twc-srf-item-expand').click(e => {
                //         e.preventDefault();
                //         e.stopPropagation();

                //         var rowIndex = jQuery(e.currentTarget).closest('.o-row').data('idx');
                //         var collapse = !(jQuery(e.currentTarget).data('collapsed') || false);
                //         jQuery(e.currentTarget).data('collapsed', collapse);
                //         jQuery(e.currentTarget).html(collapse ? '+' : '-');

                //         var dataRows = safActionsTable.getDataRows();
                //         for (var x = (rowIndex + 1); x < dataRows.length; x++) {
                //             if (!dataRows[x].data.child) { return; }
                //             if (collapse) {
                //                 dataRows[x].ui().addClass('o-row-hidden')
                //             } else {
                //                 dataRows[x].ui().removeClass('o-row-hidden')
                //             }
                //         }

                //     })
                // }
            }

            // @@NOTE: TL detach of a pending equipment action from the SAF view page: immediate, no edit / re-submit, the SAF status does not change
            //         server: ui/modules/oTWC_siteAccessUtils.js: detachSafActionTL
            detachSafActionTL(eqActionId) {
                if (!eqActionId) { dialog.error('Equipment action not found'); return; }
                TWCDetachActionForm.open(this, values => {
                    this.wait();
                    this.post({ action: 'detach-saf-action' }, { saf: this.data.siteAccessInfo.id, id: eqActionId, reason: values.reason, comment: values.comment }).then(resp => {
                        if (resp?.error) {
                            this.waitClose();
                            dialog.error(resp.error);
                            return;
                        }
                        // @@NOTE: related ATME / Feeders (of a TME) not pending are not detached, the server reports them
                        if (resp?.skipped?.length > 0) {
                            this.waitClose();
                            dialog.error(`The action was detached, but these related actions are not pending and were not detached:<br /><b>${resp.skipped.join('<br />')}</b>`, () => { location.reload(); });
                            return;
                        }
                        location.reload();
                    }).catch(err => {
                        this.waitClose();
                        dialog.error(err);
                    });
                    return true;
                });
            }

            // @@NOTE: customers / contractors cancelling their own SAF ('Cancel SAF' button, ui/oTWC_siteAccess_sl.js: externalCanCancel)
            //         no status drop down: the status is always Cancelled (the only allowed status), the comment (reason) is mandatory (checked again on the server)
            cancelSafExternal() {
                var form = twcUI.init({
                    controls: [
                        { type: twcUI.CTRL_TYPE.TEXTAREA, id: 'comment', label: 'Please enter the reason for cancelling this SAF', value: '', width: '100%', rows: 7, mandatory: true },
                    ]
                });
                dialog.open({
                    title: 'Cancel SAF',
                    content: form.ui,
                    size: { width: '500px', height: '300px' },
                    ok: () => {
                        try {
                            var comment = (form.getValues().comment || '').trim();
                            if (!comment) { throw new Error('Please, specify the reason for cancelling the SAF'); }
                            this.wait();
                            this.post({ action: 'edit-saf-status' }, { saf: this.data.siteAccessInfo.id, status: this.data.allowedStatues[0].value, comment: comment }).then(resp => {
                                if (resp.error) {
                                    this.waitClose();
                                    dialog.error(resp.error);
                                    return;
                                }
                                location.reload();
                            }).catch(err => {
                                dialog.error(err);
                                this.waitClose();
                            });
                            return true;
                        } catch (error) {
                            this.waitClose();
                            dialog.error(error);
                            return false;
                        }
                    }
                })
            }

            // @@NOTE: 'Cancel' in edit mode (baseView 'cancel-button'): the default removes &edit=T from the url
            //         on a re-use draft (reUse=T) that left a view page of the ORIGINAL SAF shown as 'REUSE' with the status forced to Pending,
            //         where the status buttons acted on the original SAF (Issue 123): go back to the original SAF page instead (no reUse)
            onCancel(e) {
                if (this.data.siteAccessInfo?.reUse && this.data.siteAccessInfo?.id) {
                    location.href = this.url({ recId: this.data.siteAccessInfo.id });
                    return;
                }
                location.href = location.href.replace('&edit=T', '');
            }

            changeStatus() {
                if (this.data.externalCancel) { this.cancelSafExternal(); return; }
                var formConfig = {
                    controls: [
                        { type: twcUI.CTRL_TYPE.SELECT, id: 'status', dataSource: this.data.allowedStatues, value: this.data.siteAccessInfo[twcSaf.Fields.STATUS], lineBreak: true },
                        { type: twcUI.CTRL_TYPE.TEXTAREA, id: 'comment', value: '', width: '100%', rows: 7 },
                    ]
                }
                var form = twcUI.init(formConfig);
                // @@NOTE: statuses with forceComment (Feedback Issued, Cancelled) make the comment mandatory (checked again on OK and on the server)
                const setCommentMandatory = () => {
                    form.getControl('comment').mandatory = !!form.getControl('status').valueObj?.forceComment;
                }
                form.getControl('status').on('change', e => { setCommentMandatory(); });
                setCommentMandatory();
                dialog.open({
                    title: 'Change Status / Comment',
                    content: form.ui,
                    size: { width: '500px', height: '300px' },
                    ok: () => {
                        try {
                            this.wait();
                            var payload = form.getValues();
                            payload.saf = this.data.siteAccessInfo.id;
                            if (form.getControl('status').valueObj.forceComment) {
                                if (!(payload.comment || '').trim()) { throw new Error('Please, specify a comment'); }
                            }
                            this.post({ action: 'edit-saf-status' }, payload).then(resp => {
                                if (resp.error) {
                                    this.waitClose();
                                    dialog.error(resp.error);
                                    return;
                                }
                                location.reload();

                            }).catch(err => {
                                dialog.error(err);
                                this.waitClose();
                            });
                            return true;
                        } catch (error) {
                            this.waitClose();
                            dialog.error(error);
                            return false;
                        }
                    }
                })
            }

            uploadPhotos() {

                var html = jQuery(`
                    <div>
                        ${twcUI.render({ type: twcUI.CTRL_TYPE.BUTTON, id: 'upload-photo-button', value: 'Upload Photo' })}
                        ${twcUI.render({ type: twcUI.CTRL_TYPE.FILE, id: 'upload-photo', hide: true })}
                        <div id="upload-photo-list" class="twc-div-table-r">
                        </div>
                    </div>
                `)

                var photos = [];
                var photoList = html.find('#upload-photo-list');

                var form = twcUI.init({}, html);
                form.getControl('upload-photo-button').on('click', e => {
                    form.getControl('upload-photo').input.click()
                })

                form.getControl('upload-photo').on('change', e => {
                    // @@NOTE: noSizeLimit: the non TL upload size limit does not apply here, photos are resized to fit (max 7MB) before the upload
                    e.target.readFile(rawFile => {
                      // @@NOTE: photos too big for NetSuite are resized in the browser first (fitPhotoSize)
                      this.fitPhotoSize(rawFile).then(file => {
                        photos.push(file);

                        var photoListItem = jQuery(`
                            <div>
                                <div class="photo-upload-status" style="width: 35px;"></div>
                                <div style="width: 250px; white-space: nowrap;">${file.name}${file.resized ? ' <i>(resized)</i>' : ''}</div>
                                <div>
                                    ${twcUI.render({ type: twcUI.CTRL_TYPE.TEXT, id: 'upload-photo-' + photos.length, width: '100%', hint: 'enter some notes if required' })}
                                </div>
                                <div class="twc-clickable" style="width: 35px; text-align: center;">${twcIcons.get('trash', 20, 'red')}</div>
                            </div>
                        `);
                        photoListItem.find('.twc-clickable').click(e => {
                            photoListItem.remove();
                            file.deleted = true;
                        })
                        photoListItem.find('input').change(e => {
                            file.notes = jQuery(e.currentTarget).val().trim();
                        })

                        photoList.append(photoListItem);
                      }).catch(err => {
                        dialog.error(this.uploadErrorMessage(err));
                      });
                    }, { noSizeLimit: true })
                })

                dialog.open({
                    title: 'Upload Completion Photos',
                    content: form.ui,
                    size: { width: '1000px', height: '500px' },
                    ok: (dlg) => {
                        console.log(photos);

                        this.uploadPhoto(photoList, photos, 0, () => {
                            var errors = photos.filter(p => { return p.error !== undefined; })
                            if (errors.length > 0) {
                                var errorHtml = '';
                                core.array.each(errors, e => { errorHtml += `<b>${e.name}</b>: ${this.uploadErrorMessage(e.error)}<hr />`; });
                                dialog.error(errorHtml, () => { location.reload(); });
                                return;
                            }

                            // @@NOTE: the photos are uploaded at this point, a status change failure must not be reported as an upload failure
                            try {
                                this.postSync({ action: 'edit-saf-status' }, { saf: this.data.siteAccessInfo.id, status: twcSaf.Status.PhotosReceived });
                            } catch (error) {
                                dialog.error(`The photos were uploaded but the SAF status could not be changed to 'Photos Received': ${this.uploadErrorMessage(error)}`, () => { location.reload(); });
                                return;
                            }

                            dlg.close();
                            location.reload();
                        });


                        return false;
                    }
                });

            }

            // @@NOTE: client request (NEXUS permissions, '10Mb per photo'): the limit is NetSuite's (N/file, 10MB per file, same on LIVE, it cannot be raised)
            //         and the photo travels base64 encoded (+33%) in the upload request. A bigger photo is resized here, in the browser, before the upload:
            //              JPEG re-compressed (quality 0.85 down to 0.55), then scaled down (longest side max 4000px, then 75% at a time), until it fits PHOTO_MAX_BYTES
            //         only formats the browser can draw (JPEG / PNG / WebP / GIF / BMP), anything else too big is refused with a clear message
            //         resolves the file object as readFile returns it ({ name, size, type, content (base64) }), resized = true if it was changed
            fitPhotoSize(file) {
                const PHOTO_MAX_BYTES = 7 * 1024 * 1024;
                const MAX_SIDE = 4000;
                return new Promise((resolve, reject) => {
                    if ((parseInt(file.size) || 0) <= PHOTO_MAX_BYTES) { resolve(file); return; }
                    if (!/^image\/(jpeg|jpg|png|webp|gif|bmp)$/i.test(file.type || '')) {
                        reject(new Error(`${file.name} is larger than 7MB and cannot be resized automatically (only JPEG / PNG / WebP photos are), please reduce its size and try again`));
                        return;
                    }
                    var img = new Image();
                    img.onerror = () => { reject(new Error(`${file.name} could not be read as an image, please reduce its size and try again`)); };
                    img.onload = () => {
                        var canvas = document.createElement('canvas');
                        const attempt = (scale, quality) => {
                            canvas.width = Math.max(1, Math.round(img.width * scale));
                            canvas.height = Math.max(1, Math.round(img.height * scale));
                            var ctx = canvas.getContext('2d');
                            ctx.fillStyle = '#ffffff';                    // transparent PNG => white background in the JPEG
                            ctx.fillRect(0, 0, canvas.width, canvas.height);
                            ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
                            var content = canvas.toDataURL('image/jpeg', quality).split(',')[1];
                            var size = Math.floor(content.length * 3 / 4);
                            if (size <= PHOTO_MAX_BYTES) {
                                resolve({ name: file.name.replace(/\.[^.]+$/, '') + '.jpg', size: size, type: 'image/jpeg', content: content, resized: true, originalSize: file.size });
                            } else if (quality > 0.6) {
                                attempt(scale, quality - 0.15);
                            } else if (scale > 0.2) {
                                attempt(scale * 0.75, 0.85);
                            } else {
                                reject(new Error(`${file.name} is too large and could not be resized, please reduce its size and try again`));
                            }
                        }
                        attempt(Math.min(1, MAX_SIDE / Math.max(img.width, img.height)), 0.85);
                    };
                    img.src = `data:${file.type};base64,${file.content}`;
                });
            }

            uploadPhoto(photoList, photos, idx, callback) {
                if (photos[idx] === undefined) {
                    callback();
                    return;
                }

                var photoListItem = photoList.find('.photo-upload-status').eq(idx);
                photoListItem.html(`<span class="twc-wait-cursor">${twcIcons.get('waitWheel', 16)}</span>`);

                if (photos[idx].deleted) {
                    this.uploadPhoto(photoList, photos, idx + 1, callback);
                    return;
                }

                // @@NOTE: success / failure handlers passed to the same then() (not then().catch()): an exception thrown further down the chain
                //         (next upload or the final callback) must not be caught here and flag an uploaded photo as failed
                this.post({ action: 'upload-saf-photo' }, { saf: this.data.siteAccessInfo.id, photo: photos[idx] }).then(resp => {
                    if (resp.error) {
                        photoListItem.html(twcIcons.get('exclamation', 16, 'red'));
                        photos[idx].error = resp;
                    } else {
                        photoListItem.html(twcIcons.get('shieldCheck', 16, 'lime'));
                    }
                }, err => {
                    photoListItem.html(twcIcons.get('exclamation', 16, 'red'));
                    photos[idx].error = err;
                }).then(() => {
                    this.uploadPhoto(photoList, photos, idx + 1, callback);
                });
            }

            // @@NOTE: errors may come as the server response ({ error: ... }), an Error or a plain string
            uploadErrorMessage(err) {
                var e = (err && err.error !== undefined) ? err.error : err;
                if (e === undefined || e === null || e === '') { return 'unknown error'; }
                if (typeof e === 'string') { return e; }
                return e.message || JSON.stringify(e);
            }

            assignReviewer() {
                var resp = this.postSync({ action: 'saf-get-reviewers' }, { saf: this.data.siteAccessInfo.id });
                var formConfig = {
                    controls: [
                        { type: twcUI.CTRL_TYPE.DROPDOWN, id: 'reviewer', label: 'Completion photo reviewer', dataSource: resp.data, width: '100%', mandatory: true, lineBreak: true },
                    ]
                }
                var form = twcUI.init(formConfig);
                dialog.open({
                    title: 'Assign a completion photo reviewer',
                    content: form.ui,
                    size: { width: '350px', height: '200px' },
                    ok: () => {
                        try {
                            var values = form.getValues(true);

                            this.postSync({ action: 'saf-set-reviewer' }, { saf: this.data.siteAccessInfo.id, reviewer: values.reviewer });
                            location.reload();

                            return true;
                        } catch (error) {
                            dialog.error(error);
                            return false;
                        }

                    }
                });
            }

            photosReviewed() {
                try {
                    var list = this.postSync({ action: 'saf-action-list' }, { id: this.data.siteAccessInfo.id, actionStatus: [twcUtils.SafActionStatus.Pending, twcUtils.SafActionStatus.AwaitingPhotos], showSelect: true });
                    var formHtml = jQuery(`
                        <div style="padding: 3px 0px 7px 0px; color: var(--label-color); font-style: italic;">The review will be sent for approval before it is issued to the SAF submitter.</div>
                        ${twcUI.render({ type: twcUI.CTRL_TYPE.TEXTAREA, id: 'comment', label: 'Review Comment', width: '100%', rows: 5, value: this.data.siteAccessInfo[twcSaf.Fields.PROPOSED_REVIEW_COMMENT] || this.data.siteAccessInfo[twcSaf.Fields.REVIEW_COMMENT], mandatory: true, lineBreak: true })}
                        ${list}
                    `);
                    var form = twcUI.init({}, formHtml);
                    var safActionsTable = TWCSafActionTable.get(form.getControl(twcSafAction.Type));

                    dialog.open({
                        title: 'Completion photo reviewed (submit for approval)',
                        content: form.ui,
                        size: { width: '1000px', height: '70vh' },
                        ok: () => {
                            try {
                                var values = form.getValues();

                                // @@NOTE: no actions to select (Construction SAF raised by Towercom with no equipment): reviewed with no actions (also checked on the server)
                                var actions = safActionsTable ? safActionsTable.checked() : [];
                                var hasActions = (safActionsTable?.ui || form.ui).find('input[data-id]').length > 0;
                                if (actions.length == 0 && hasActions) { throw new Error('No action selected'); }

                                var res = this.postSync({ action: 'saf-set-reviewed' }, { saf: this.data.siteAccessInfo.id, comment: values.comment, actions: actions });
                                if (res?.error) { throw res; }
                                location.reload();
                                return true;
                            } catch (error) {
                                dialog.error(error);
                                return false;
                            }

                        }
                    });

                } catch (error) {
                    dialog.error(error);
                }
            }

            // @@NOTE: approver step of the completion photos review (employees with 'Can Approve SAF Photo Reviews' only, enforced on the server)
            //         approve (the comment can be amended) => actions completed, status changed, comment issued to the submitter
            //         send back => back to the reviewer with a note
            approveReview() {
                try {
                    var review = this.postSync({ action: 'saf-get-pending-review' }, { saf: this.data.siteAccessInfo.id });
                    if (review.error) { throw review; }

                    const esc = (v) => { return (v || '').toString().replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;'); };

                    // @@NOTE: same equipment actions table as the reviewer dialog (photosReviewed): pending actions, the ones marked as completed by the reviewer are ticked
                    //         Issue 320 (client request): the approver can change the selection (e.g. confirm a cabin / GIE the reviewer had no photo of),
                    //         the approval applies the approver's selection (oTWC_siteAccessUtils.js: approveSafReview). It used to be read only
                    var list = this.postSync({ action: 'saf-action-list' }, { id: this.data.siteAccessInfo.id, actionStatus: [twcUtils.SafActionStatus.Pending, twcUtils.SafActionStatus.AwaitingPhotos], showSelect: true });
                    var reviewedIds = (review.actions || []).map(a => { return parseInt(a.id); });

                    var formHtml = jQuery(`
                        <div>
                            <div style="padding-bottom: 7px;"><label>Reviewed by</label> ${esc(review.reviewer)}</div>
                            ${twcUI.render({ type: twcUI.CTRL_TYPE.TEXTAREA, id: 'comment', label: 'Review Comment (issued to the SAF submitter on approval, you can amend it)', width: '100%', rows: 7, value: review.comment, mandatory: true, lineBreak: true })}
                            <div style="padding: 7px 0px 3px 0px;"><label>Actions completed (ticked by the reviewer, you can change them)</label></div>
                            ${list}
                            <div style="padding-top: 7px;">${twcUI.render({ type: twcUI.CTRL_TYPE.BUTTON, id: 'send-back-review-button', value: 'Send Back to Reviewer' })}</div>
                        </div>
                    `);
                    var form = twcUI.init({}, formHtml);
                    var safActionsTable = TWCSafActionTable.get(form.getControl(twcSafAction.Type));
                    var tableUi = safActionsTable?.ui || form.ui;
                    tableUi.find('input[type="checkbox"]').each(function () {
                        var cb = jQuery(this);
                        cb.prop('checked', reviewedIds.indexOf(parseInt(cb.data('id'))) >= 0);
                    });

                    var dlg = dialog.open({
                        title: 'Approve completion photos review',
                        content: form.ui,
                        size: { width: '1000px', height: '70vh' },
                        ok: () => {
                            try {
                                var comment = (form.getValues().comment || '').trim();
                                if (!comment) { throw new Error('Please, specify a review comment'); }
                                var actions = safActionsTable ? safActionsTable.checked() : [];
                                // @@NOTE: no actions to select (Construction SAF raised by Towercom with no equipment): approved with no actions => Complete (also checked on the server)
                                if (actions.length == 0 && tableUi.find('input[data-id]').length > 0) { throw new Error('No action selected'); }
                                var res = this.postSync({ action: 'saf-approve-review' }, { saf: this.data.siteAccessInfo.id, comment: comment, actions: actions });
                                if (res?.error) { throw res; }
                                location.reload();
                                return true;
                            } catch (error) {
                                dialog.error(error);
                                return false;
                            }
                        }
                    });

                    form.ui.find('#send-back-review-button').on('click', e => {
                        e.preventDefault();
                        var noteForm = twcUI.init({ controls: [{ type: twcUI.CTRL_TYPE.TEXTAREA, id: 'note', label: 'Note for the reviewer', width: '100%', rows: 7, mandatory: true }] });
                        dialog.confirm({ title: 'Send review back to the reviewer', message: noteForm.ui, width: '600px', height: '350px' }, () => {
                            try {
                                var note = (noteForm.getValues().note || '').trim();
                                if (!note) { throw new Error('Please, specify a note for the reviewer'); }
                                var res = this.postSync({ action: 'saf-send-back-review' }, { saf: this.data.siteAccessInfo.id, note: note });
                                if (res?.error) { throw res; }
                                location.reload();
                            } catch (error) {
                                dialog.error(error);
                                return false;
                            }
                        });
                    });

                } catch (error) {
                    dialog.error(error);
                }
            }
        }

        return {

            init: function () {
                twcPageBase.init(new TWCSiteAccessPage())
            }


        }
    });
