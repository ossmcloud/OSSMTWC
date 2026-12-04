/**
 * @NApiVersion 2.1
 * @NModuleScope public
 * @NAmdConfig  /SuiteBundles/Bundle 548734/O/config.json
 */
define(['SuiteBundles/Bundle 548734/O/core.js', 'SuiteBundles/Bundle 548734/O/core.sql.js', 'SuiteBundles/Bundle 548734/O/core.base64.js', './oTWC_pageBase.js', '../../data/oTWC_utils.js', '../../data/oTWC_config.js', './oTWC_googleMap.js', '../../O/oTWC_dialogEx.js', './oTWC_siteInfoPanel.js', './oTWC_siteLocatorPanel.js', '../../O/controls/oTWC_ui_ctrl.js', '../../O/controls/oTWC_ui_table.js', '../../data/oTWC_site.js', '../../data/oTWC_srf.js', '../../data/oTWC_srfItem.js', '../../O/controls/oTWC_ui_fieldPanel.js', '../../data/oTWC_file.js', '../../data/oTWC_equipmentLibUI.js', '../../data/oTWC_equipmentUI.js', '../../data/oTWC_equipment.js', '../../modules/oTWC_srfWorkflowEngineUI.js.js', '../../modules/oTWC_sdsEngineUI.js', '../../data/oTWC_icons.js', '../../data/oTWC_equipAction.js', '../../data/oTWC_safAction.js'],
    (core, coreSql, b64, twcPageBase, twcUtils, twcConfig, googleMap, dialog, twcSiteInfoPanel, twcSiteLocatorPanel, twcUI, uiTable, twcSite, twcSrf, twcSrfItem, twcUIPanel, twcFile, twcEqLibUI, twcEqUI, twcEquipment, twcSrfWorkflowEngineUI, twcSdsEngineUI, twcIcons, twcEqAct, twcSafAct) => {

        const DEV = core.me();

        // @@TODO: remove once framework upgraded over v2.0.65
        Number.prototype.percentOf = function (total, decimals, asString) {
            if (decimals == undefined) { decimals = 2; }
            if (!total) { return Infinity; }
            var pc = (this / total * 100).roundNumber(decimals);
            if (asString) { return `${pc}%`; }
            return pc;
        }


        function copySrfItem(srfItem) {
            var srfItemCopy = JSON.parse(JSON.stringify(srfItem));
            srfItemCopy.id = null;
            // @@NOTE:
            
            srfItemCopy[twcSrfItem.Fields.EQUIPMENT_ID] = null;
            srfItemCopy[twcSrfItem.Fields.EQUIPMENT_ID + '_name'] = 'TBA';

            if (srfItemCopy.relatedItems) {
                srfItemCopy.relatedItems.map(i => {
                    i.id = null;
                    i.dirty = true;
                    // i[twcSrfItem.Fields.TMI_ID_SRF] = null;
                    i[twcSrfItem.Fields.EQUIPMENT_ID] = null;
                    // i[twcSrfItem.Fields.EQUIPMENT_ID + '_name'] = 'TBA';
                })
            }
            return srfItemCopy;
        }

        // @@NOTE: step tables showing parent / child rows (see oTWC_srfUI.js: flattenSrfItems and TWCSpaceRequestPage.renderStepTable)
        const TREE_STEP_TYPES = [twcSrfItem.StepType.TME, twcSrfItem.StepType.ATME, twcSrfItem.StepType.FEEDER];

        function isSwapSrfItemField(k) {
            var swapFields = [
                twcSrfItem.Fields.SRF,
                twcSrfItem.Fields.REQUEST_TYPE,
                twcSrfItem.Fields.STEP_TYPE,
                `${twcSrfItem.Fields.STEP_TYPE}_name`,
                twcSrfItem.Fields.ITEM_TYPE,
                `${twcSrfItem.Fields.ITEM_TYPE}_name`,
                twcSrfItem.Fields.TME_ID,
                `${twcSrfItem.Fields.TME_ID}_name`,
                twcSrfItem.Fields.STRUCTURE,
                twcSrfItem.Fields.EQUIPMENT_ID
            ]

            return swapFields.indexOf(k) >= 0;
        }


        class TWCSiteSrfTable {
            #page = null;
            #table = null;
            constructor(page) {
                this.#page = page;

                var safLink = core.url.script('otwc_spacerequest_sl');
                var unboundCols = [];
                // unboundCols.push({
                //     id: 'open_new_srf', title: 'S.R.F.', unbound: true,
                //     styles: { 'text-align': 'center' },
                //     noSort: true,
                //     sortIdx: 999,
                //     initValue: (d) => {
                //         return `<a href="${safLink}&siteId=${d.site_id}">new</a>`;
                //     }
                // })
                this.#table = new uiTable.TableControl(jQuery('#twc_sites_table'), this.colInit, {
                    id: 'omt_sites',
                    unboundCols: unboundCols,
                });
            }

            get table() { return this.#table.table; }

            colInit(tbl, col) {
                if (col.id == 'id') { return false; }
                if (col.id == 'record_id') { return false; }
                if (col.id == 'site_id') { return false; }
                if (col.id == twcSite.Fields.ADDRESS_COUNTY || col.id == twcSite.Fields.SITE_TYPE || col.id == twcSite.Fields.SITE_PORTFOLIO || col.id == 'cust_submit_by_company') { return false; }
                if (col.id == 'name') {
                    col.title = 'SRF ID';
                    col.addCount = true;
                    col.link = {
                        url: core.url.script('otwc_spacerequest_sl') + '&recId=${id}',
                        valueField: 'id'
                    }
                }

                var uf = window.twc.page.data.data.srfInfo.userFields.find(f => { return f.field == col.id.replace('_text', '') });
                if (uf) {
                    if (uf.label) { col.title = uf.label; }
                    if (uf.listRecord && !col.id.endsWith('_text')) { return false; }
                    col.type = uf.type?.toLowerCase() || '';
                }

                if (col.id == 'site_id_text') {
                    col.title = 'Site';
                    col.link = {
                        url: core.url.script('otwc_siteinfo_sl') + '&recId=${site_id}',
                        valueField: 'site_id'
                    }
                }

                if (col.id == `${twcSrf.Fields.SRF_STATUS}_text`) {
                    col.styles = { 'text-align': 'center', width: '150px' }
                    col.formatValue = (v) => {
                        return twcSrf.getSrfStatusHtml(v, 'twc-record-status-row');
                    }
                }
                // @@NOTE: Works Permitted flag (works permitted date set on the SRF Workflow), see oTWC_siteLocatorUtils.js: getSiteSrf
                if (col.id == 'works_permitted') {
                    col.title = 'Works Permitted';
                    col.nullText = '';
                    col.styles = { 'text-align': 'center', width: '130px' }
                    col.formatValue = (v) => {
                        return twcSrf.getSrfWorksPermittedHtml(v, 'twc-record-status-row');
                    }
                    // @@NOTE: show it right after the SRF Status column (columns are sorted by sortIdx, assigned in steps of 10 in data order and the status column comes first)
                    var statusCol = tbl.columns.find(c => { return c.id == `${twcSrf.Fields.SRF_STATUS}_text`; });
                    if (statusCol && statusCol.sortIdx != null) { col.sortIdx = statusCol.sortIdx + 5; }
                }
                if (col.id == twcSrf.Fields.OPERATOR_SITE_ID) { col.nullText = ''; }

                if (col.id == twcSite.Fields.SITE_LATITUDE || col.id == twcSite.Fields.SITE_LONGITUDE) { col.styles = { 'text-align': 'right' }; }

                if (col.id == 'cust_submit_by_company_name') { col.title = 'SRF Submitted By Company'; }
            }

            refresh(data) {
                var resetCols = (this.#table.table?.data.length == 0)
                this.#table.refresh(data, resetCols);
            }



        }


        class TWCSpaceRequestItemForm {
            #page = null;
            #srfItem = null;
            #descReadOnlyInit = null;
            #form = null;
            #mode = null;
            #isEdit = false;
            #isCopy = false;
            #relatedEqTable = null;
            #addAndCopyButton = null;
            #noFeederAck = false;

            constructor(page, srfItem, mode) {
                this.#page = page;
                this.#srfItem = srfItem;
                this.#mode = mode || 'open';
                this.#isEdit = mode == 'edit';
                this.#isCopy = mode == 'copy';


            }

            get data() { return this.#page.data; }

            initRelatedEqTable() {
                if (!this.#relatedEqTable) { return; }
                core.array.each(this.#relatedEqTable.options.columns, col => {
                    if (col.id == 'toggle') {
                        col.formatValue = (value, formattedValue, data, column) => {
                            return `<input type="checkbox" style="padding: 0px !important; width: 10px; min-width: 10px; transform: scale(2);" data-eq-id="${data.id}" ${data.swapItem ? 'checked' : ''} />`
                        }
                    } else {
                        col.formatValue = (value, formattedValue, data, column) => {
                            if (data.swapItem && data.swapItem[column.id] != value) {
                                return `
                                        <div style="text-decoration: line-through; color: var(--label-color);">${formattedValue}</div>
                                        <div style="font-weight: bold; color: var(--accent-fore-color);">${data.swapItem[column.id] || ''}</div>
                                    `
                            }
                            return formattedValue;
                        }
                    }
                })

                this.#relatedEqTable.onColumnInit = (tbl, col) => {
                    if (col.id == 'toggle') {
                        var reqType = this.#form.getControl(twcSrfItem.Fields.REQUEST_TYPE).value;
                        return reqType == twcSrfItem.RequestType.SWAP;
                    }
                }

                this.#relatedEqTable.onToolbarClick = e => {
                    var srfNewRelatedItem = null;
                    if (e.action == 'add-new') {
                        var eqClass = jQuery(e.evt.target).closest('.twc-table-toolbar-button').data('eq-class');
                        srfNewRelatedItem = {};
                        srfNewRelatedItem.dirty = true;
                        srfNewRelatedItem.child = true;
                        srfNewRelatedItem[twcSrfItem.Fields.REQUEST_TYPE] = this.#form.getControl(twcSrfItem.Fields.REQUEST_TYPE).value;
                        srfNewRelatedItem[twcSrfItem.Fields.STEP_TYPE] = eqClass;
                        srfNewRelatedItem[twcSrfItem.Fields.STEP_TYPE + '_name'] = (eqClass == twcEqUI.EqClass.ATME) ? 'ATME' : 'FEEDER';
                        srfNewRelatedItem[twcSrfItem.Fields.STRUCTURE] = this.#form.getControl(twcSrfItem.Fields.STRUCTURE).value;
                        this.manageSRFSubItem(srfNewRelatedItem, 'open');
                    } else if (e.action == 'edit') {
                        srfNewRelatedItem = e.rowData;
                        this.manageSRFSubItem(srfNewRelatedItem, 'edit');
                    } else if (e.action == 'delete') {
                        dialog.confirm('Are you sure you wish to delete this record', () => {
                            srfNewRelatedItem = e.rowData;
                            if (!this.#srfItem.relatedItemsDelete) { this.#srfItem.relatedItemsDelete = []; }
                            this.#srfItem.relatedItemsDelete.push(srfNewRelatedItem);
                            this.#srfItem.relatedItems.splice(this.#srfItem.relatedItems.indexOf(srfNewRelatedItem), 1);
                            this.#relatedEqTable.render(this.#srfItem.relatedItems, true)
                        })
                    }

                }

                this.#relatedEqTable.onInitEvents = () => {
                    this.#relatedEqTable.ui.find('input[type="checkbox"]').click(e => {
                        var tableRow = jQuery(e.currentTarget).closest('.o-row');
                        if (jQuery(e.currentTarget).is(':checked')) {
                            this.#page.waitIcon(jQuery(e.currentTarget), () => {
                                tableRow.find('.o-table-action[data-action="edit"]').click();
                            })
                        } else {
                            this.#relatedEqTable.getDataRows()[tableRow.data('idx')].data.swapItem = null;
                            this.#relatedEqTable.render(this.#srfItem.relatedItems, false);
                        }
                    })
                    var reqType = this.#form.getControl(twcSrfItem.Fields.REQUEST_TYPE).value;
                    this.#relatedEqTable.ui.find('.o-table-action[data-action="delete"]').css('display', (reqType == twcSrfItem.RequestType.SWAP) ? 'none' : 'inline');
                    this.highlightRelatedEqButtons();
                }


            }

            // @@NOTE: client request: Radix users added the TME in step 1, its ATME in step 2 and its Feeders in step 3, in Nexus the ATME / Feeders of a new TME are added in the TME dialog
            //         TME install only: shows a reminder above the related equipment table and highlights ADD ATME / ADD FEEDER until at least one of each was added
            //         every TME should have a Feeder but not all have ATME, so nothing is mandatory (see also the no Feeder reminder on OK, render)
            isTmeInstall() {
                return this.#srfItem[twcSrfItem.Fields.STEP_TYPE] == twcSrfItem.StepType.TME && this.#form?.getControl(twcSrfItem.Fields.REQUEST_TYPE)?.value == twcSrfItem.RequestType.INSTALL;
            }
            hasRelatedItem(stepType) {
                return !!(this.#srfItem.relatedItems || []).find(ri => { return ri[twcSrfItem.Fields.STEP_TYPE] == stepType; });
            }
            highlightRelatedEqButtons() {
                if (!this.#form || this.#srfItem[twcSrfItem.Fields.STEP_TYPE] != twcSrfItem.StepType.TME) { return; }
                var isTmeInstall = this.isTmeInstall();

                var msg = this.#form.ui.find('#srf-related-eq-msg');
                msg.html(isTmeInstall ? `${twcIcons.get('info', 16)} Please add any associated <b>ATME</b> and <b>Feeders</b> for this TME here, using the <b>ADD ATME</b> / <b>ADD FEEDER</b> buttons below (ATME and Feeders of a new TME are not added in the ATME / Feeder steps). Every TME should have at least one Feeder.` : '');
                msg.parent().css('display', isTmeInstall ? 'block' : 'none');

                this.#form.ui.find(`.twc-table-toolbar-button[data-eq-class="${twcSrfItem.StepType.ATME}"]`).toggleClass('twc-srf-btn-attention', isTmeInstall && !this.hasRelatedItem(twcSrfItem.StepType.ATME));
                this.#form.ui.find(`.twc-table-toolbar-button[data-eq-class="${twcSrfItem.StepType.FEEDER}"]`).toggleClass('twc-srf-btn-attention', isTmeInstall && !this.hasRelatedItem(twcSrfItem.StepType.FEEDER));
            }


            manageSRFSubItem(srfNewRelatedItem, mode) {
                var swapParentItem = null;
                if (this.#form.getControl(twcSrfItem.Fields.REQUEST_TYPE).value == twcSrfItem.RequestType.SWAP) {
                    if (!srfNewRelatedItem.swapItem) {
                        srfNewRelatedItem.swapItem = {
                            isRelatedItem: true,            // @@NOTE: we need this to disable the request type on the sub-item form if we have a swap we can only swap the ATME/FEEDER related
                            isNew: true                     // @@NOTE: we need this to know if the user opened the sub item dialog the 1st time but cancelled it without doing anything
                        };
                        for (var k in srfNewRelatedItem) {
                            if (isSwapSrfItemField(k)) {
                                srfNewRelatedItem.swapItem[k] = srfNewRelatedItem[k];
                            } else if (k == 'name' || k == (twcSrfItem.Fields.EQUIPMENT_ID + '_name')) {
                                srfNewRelatedItem.swapItem[k] = 'TBA';
                            } else {
                                srfNewRelatedItem.swapItem[k] = null;
                            }
                        }
                    }
                    swapParentItem = srfNewRelatedItem;
                    srfNewRelatedItem = srfNewRelatedItem.swapItem;
                }

                TWCSpaceRequestItemForm[mode](this.#page, srfNewRelatedItem,
                    (srfRelatedItem, addAndCopy) => {
                        if (mode == 'open' || mode == 'copy') {
                            if (!this.#srfItem.relatedItems) { this.#srfItem.relatedItems = []; }
                            this.#srfItem.relatedItems.push(srfNewRelatedItem);
                        } else {
                            srfRelatedItem.dirty = true;
                        }
                        if (swapParentItem) { swapParentItem.dirty = true; }
                        this.#relatedEqTable.render(this.#srfItem.relatedItems, true);
                        if (addAndCopy) { this.manageSRFSubItem(copySrfItem(srfNewRelatedItem), 'copy'); }
                    },
                    () => {
                        if (srfNewRelatedItem.isNew) {
                            swapParentItem.swapItem = undefined;
                            this.#relatedEqTable.render(this.#srfItem.relatedItems, true);
                        }
                    }
                );
            }

            render(callback, closeCallBack) {
                var res = this.#page.postSync({ action: 'child-record' }, { srf: this.data.siteRequestInfo, item: this.#srfItem })

                if (this.#srfItem[twcSrfItem.Fields.STEP_TYPE] == twcSrfItem.StepType.TME && this.#srfItem[twcSrfItem.Fields.REQUEST_TYPE] == twcSrfItem.RequestType.SWAP && this.#srfItem[twcSrfItem.Fields.EQUIPMENT_ID]) {
                    var resChildern = this.#page.postSync({ action: 'get-equipment-children' }, { eq: this.#srfItem[twcSrfItem.Fields.EQUIPMENT_ID] })
                    core.array.each(resChildern.data, eq => {
                        if (!this.#srfItem.relatedItems.find(ri => { return ri[twcSrfItem.Fields.EQUIPMENT_ID] == eq[twcSrfItem.Fields.EQUIPMENT_ID] })) {
                            eq[twcSrfItem.Fields.REQUEST_TYPE] = this.#srfItem[twcSrfItem.Fields.REQUEST_TYPE];
                            this.#srfItem.relatedItems.push(eq);
                        }
                    })
                    console.log(resChildern.data);
                }



                this.#form = twcUIPanel.ui(res);

                // @@NOTE: edit / duplicate: keep the library entry of the item (hidden control), or it is cleared on OK (the form values are copied back on the item)
                var eqLibCtrl = this.#form.getControl(twcSrfItem.Fields.EQUIPMENT_LIBRARY);
                var eqLibValue = this.#srfItem[twcSrfItem.Fields.EQUIPMENT_LIBRARY];
                if (eqLibValue?.value !== undefined) { eqLibValue = eqLibValue.value; }
                if (eqLibCtrl && !eqLibCtrl.value && eqLibValue) { eqLibCtrl.value = eqLibValue; }

                this.#form.on('change', e => { this.setFormState(e); })
                this.setFormState();

                if (this.#srfItem.isRelatedItem) {
                    var reqType = this.#form.getControl(twcSrfItem.Fields.REQUEST_TYPE).value;
                    this.#form.getControl(twcSrfItem.Fields.REQUEST_TYPE).readOnly = (reqType == twcSrfItem.RequestType.SWAP);
                }


                this.#form.getControl('srf-pick-from-library').on('click', e => {
                    var itemType = this.#form.getControl(twcSrfItem.Fields.ITEM_TYPE).value;
                    this.pickFromLibrary(this.#srfItem[twcSrfItem.Fields.STEP_TYPE], itemType, (pickedEqLib) => { this.setFormEqLibState(pickedEqLib.e.rowsData[0]) })
                })

                this.#form.getControl('srf-pick-equipment').on('click', e => {
                    // @@NOTE: this is fired when 'remove' or 'swap' is selcted
                    this.pickEquipment(this.#srfItem[twcSrfItem.Fields.STEP_TYPE], (pickedEq) => { this.setFormEqState(pickedEq); })
                })

                this.#form.getControl('srf-pick-tme-equipment')?.on('click', e => {
                    this.pickEquipment(twcEqUI.EqClass.TME, (pickedEq) => { this.setFormTmeEqState(pickedEq); })
                })

                this.#relatedEqTable = this.#form.getControl('srf-related-eq-table');
                if (this.#relatedEqTable) {
                    this.initRelatedEqTable();
                    // @@NOTE: we call the render now because we want to make sure the .data property of table "this.#relatedEqTable" is populated with a "reference" to this.#srfItem.relatedItems
                    //         this is because, for an exiting SRF, the 1st time this pop-up is loaded the table is rendered on the server so the 'table.data' collection is not the same s what's in memory
                    this.#relatedEqTable.render(this.#srfItem.relatedItems, true);
                }
                this.highlightRelatedEqButtons();

                var dlgTitle = 'Add new SRF Item';
                if (this.#mode == 'edit') { dlgTitle = 'Edit SRF Item'; }
                if (this.#mode == 'copy') { dlgTitle = 'Copy SRF Item'; }
                var dlg = dialog.confirm({ title: dlgTitle, message: this.#form.ui, width: '75%', height: '80vh' }, () => {
                    try {

                        var addAndCopy = dlg.dialog.find('#o-dialog_ok').data('add-and-copy');
                        // @@NOTE: we clear the add-and-copy flag in case this function fails and subsequently the user clicks ok instead of add and copy
                        if (addAndCopy) { dlg.dialog.find('#o-dialog_ok').data('add-and-copy', false); }


                        var reqType = this.#form.getControl(twcSrfItem.Fields.REQUEST_TYPE).value;

                        // @@NOTE: client request: every TME should have a Feeder, a TME install without one gets a reminder (not mandatory, OK saves it anyway)
                        //         the reminder's OK re-clicks this OK (add and duplicate flag restored), closing it leaves the user on the TME dialog to add the Feeder
                        if (this.isTmeInstall() && !this.hasRelatedItem(twcSrfItem.StepType.FEEDER) && !this.#noFeederAck) {
                            dialog.confirm({
                                title: 'no feeder',
                                message: `<div style="padding: 7px;">This TME has no <b>Feeder</b>.<br /><br />Every TME should have a Feeder (and any associated ATME), please add them using the <b>ADD FEEDER</b> / <b>ADD ATME</b> buttons in the Related Equipment section.<br /><br />Click OK to save the TME without a Feeder anyway.</div>`,
                                width: '550px', height: '320px'
                            }, () => {
                                this.#noFeederAck = true;
                                if (addAndCopy) { dlg.dialog.find('#o-dialog_ok').data('add-and-copy', true); }
                                window.setTimeout(() => { dlg.dialog.find('#o-dialog_ok').click(); }, 0);
                            });
                            return false;
                        }

                        if (this.getLLibCfg(this.#srfItem[twcSrfItem.Fields.STEP_TYPE], this.#form.getControl(twcSrfItem.Fields.ITEM_TYPE).value)?.pick_from_library == 'T') {
                            if (!this.#form.getControl(twcSrfItem.Fields.EQUIPMENT_LIBRARY).value) {
                                // @@TODO: this should not be necessary
                                if (this.#mode == 'open') { throw new Error(`You must pick an item from the library`) }
                            }
                        }

                        // @@NOTE: if we have a remove the other panels with controls re not show but if we enforce the validations we'll get all the error about mandatory fields
                        //         this is because the UI mandatory validation checks if the field is hidden, readonly or disabled to avoid validating a field that cannot be edited
                        //         however, it does not check whether the 'container' is visible or not so in this case we skip validation and implement it manually
                        var obj = this.#form.getValues(true, reqType == twcSrfItem.RequestType.REMOVE);

                        if (reqType == twcSrfItem.RequestType.REMOVE) {
                            if (!this.#srfItem[twcSrfItem.Fields.EQUIPMENT_ID]) {
                                throw new Error(`field: <b>Equipment</b> cannot be empty<br />`)
                            }
                        } else {

                            for (var k in obj) {
                                if (obj[k]?.value !== undefined) {
                                    this.#srfItem[k] = obj[k].value;
                                    this.#srfItem[k + '_name'] = obj[k].text;
                                } else {
                                    this.#srfItem[k] = obj[k];
                                }
                            }

                        }

                        // @@NOTE: we use isNew to detect if this is a new swapped item
                        //         if we are confirming this we just flag it as dirty but no loner new, this is needed in case the user cancels the operation
                        this.#srfItem.isNew = false;
                        this.#srfItem.dirty = true;
                        this.#page.dirty = true

                        callback(this.#srfItem, addAndCopy);

                    } catch (error) {
                        dialog.error(error);
                        return false;
                    }
                })

                var text = 'add and duplicate';
                if (this.#mode == 'edit') { text = 'save and duplicate'; }

                var addAndCopyButtonDisplay = 'none';
                if (this.#mode == 'copy' || this.#form.getControl(twcSrfItem.Fields.REQUEST_TYPE).value == twcSrfItem.RequestType.INSTALL) {
                    addAndCopyButtonDisplay = 'inline-block';
                }

                this.#addAndCopyButton = jQuery(`<button id="o-dialog_ok_copy" style="display: ${addAndCopyButtonDisplay};">${text}</button>`);
                dlg.dialog.find('#o-dialog_buttons').prepend(this.#addAndCopyButton);
                this.#addAndCopyButton.click(e => {
                    dlg.dialog.find('#o-dialog_ok').data('add-and-copy', true);
                    dlg.dialog.find('#o-dialog_ok').click();
                })

                if (this.#mode == 'copy') {
                    var popUpMessage = jQuery(`
                        <div style="position: absolute; top: 125px; width: 50%; height: 50px; background-color: var(--accent-bkgd-color); color: var(--accent-fore-color);; z-index: 999; left: 25%; border-radius: 7px; border: 3px solid var(--accent-fore-color); text-align: center; line-height: 45px;transition: opacity 0.5s ease;">
                            Duplicate Item Added
                        </div>
                    `)
                    dlg.dialog.append(popUpMessage);
                    window.setTimeout(() => {
                        popUpMessage.css('opacity', 0);
                        window.setTimeout(() => { popUpMessage.remove(); }, 750)
                    }, 1500)
                }

                if (closeCallBack) {
                    dlg.dialog.find('#o-dialog_close, #o-dialog_title_x').click(e => { closeCallBack(); });
                }

            }


            setFormState(e) {
                if (e === undefined || e.id == twcSrfItem.Fields.REQUEST_TYPE) {
                    var reqType = e === undefined ? this.#form.getControl(twcSrfItem.Fields.REQUEST_TYPE).value : e.value;
                    this.#form.getControl('srf-equipment').hide = (!reqType || reqType == twcSrfItem.RequestType.INSTALL);
                    this.#form.getControl('srf-equipment').mandatory = !(!reqType || reqType == twcSrfItem.RequestType.INSTALL);
                    this.#form.getControl('srf-pick-equipment').hide = (!reqType || reqType == twcSrfItem.RequestType.INSTALL);
                    this.#form.getControl(twcSrfItem.Fields.ITEM_TYPE).hide = (!reqType || reqType == twcSrfItem.RequestType.REMOVE);
                    // @@NOTE: a removal has nothing to describe: the description is the picked equipment's (read only)
                    //         any other request type restores the control's original state (e.g. the form opened read only)
                    var descCtrl = this.#form.getControl(twcSrfItem.Fields.DESCRIPTION);
                    if (descCtrl) {
                        if (this.#descReadOnlyInit === null) { this.#descReadOnlyInit = !!descCtrl.readOnly; }
                        descCtrl.readOnly = (reqType == twcSrfItem.RequestType.REMOVE) ? true : this.#descReadOnlyInit;
                    }
                    this.#addAndCopyButton?.css('display', reqType == twcSrfItem.RequestType.INSTALL ? 'inline-block' : 'none');

                    if (this.#srfItem[twcSrfItem.Fields.STEP_TYPE] == twcEqUI.EqClass.ATME) {
                        if (this.#form.getControl('srf-tme-equipment')) {
                            this.#form.getControl('srf-tme-equipment').hide = (!reqType || reqType == twcSrfItem.RequestType.REMOVE);
                            this.#form.getControl('srf-tme-equipment').mandatory = !(!reqType || reqType == twcSrfItem.RequestType.REMOVE);
                        }
                    }
                    // @@NOTE: ATME / FEEDER picked from the existing equipment (remove / swap): the TME comes from the picked equipment (field read only), no TME picker
                    if (this.#srfItem[twcSrfItem.Fields.STEP_TYPE] == twcEqUI.EqClass.ATME || this.#srfItem[twcSrfItem.Fields.STEP_TYPE] == twcEqUI.EqClass.FEEDER) {
                        if (this.#form.getControl('srf-pick-tme-equipment')) {
                            this.#form.getControl('srf-pick-tme-equipment').hide = (!reqType || reqType == twcSrfItem.RequestType.REMOVE || reqType == twcSrfItem.RequestType.SWAP);
                        }
                    }
                }

                if (e === undefined || e?.id == twcSrfItem.Fields.REQUEST_TYPE || e?.id == twcSrfItem.Fields.ITEM_TYPE) {
                    var reqType = this.#form.getControl(twcSrfItem.Fields.REQUEST_TYPE).value;
                    var itemType = this.#form.getControl(twcSrfItem.Fields.ITEM_TYPE).value;
                    var showPanels = (reqType && reqType != twcSrfItem.RequestType.REMOVE && itemType);

                    var cfg = null; var pickFromLb = false;
                    if (showPanels) {
                        cfg = this.getLLibCfg(this.#srfItem[twcSrfItem.Fields.STEP_TYPE], itemType);
                        showPanels = cfg?.pick_from_library != 'T';
                    }

                    var pickFromLb = cfg?.pick_from_library == 'T';
                    this.#form.ui.find('#srf-pick-from-library-msg').html(cfg?.user_notes || '')
                    this.#form.ui.find('#srf-pick-from-library-msg').parent().css('display', cfg?.user_notes ? 'block' : 'none');

                    this.#form.getControl('srf-pick-from-library').hide = !pickFromLb || (reqType == twcSrfItem.RequestType.REMOVE);

                    this.#form.ui.find('#srf-item-dimension').css('display', showPanels ? 'block' : 'none');
                    this.#form.ui.find('#srf-item-spec').css('display', showPanels ? 'block' : 'none');
                    this.#form.ui.find('#srf-related-eq').css('display', showPanels ? 'block' : 'none');

                    if (this.#srfItem[twcSrfItem.Fields.STEP_TYPE] == twcEqUI.EqClass.GIE) {
                        this.#form.getControl(twcSrfItem.Fields.STRUCTURE).hide = (this.#form.getControl(twcSrfItem.Fields.ITEM_TYPE).valueObj?.no_infra == 'T');
                    }
                }


                if (e === undefined || e?.id == twcSrfItem.Fields.ITEM_TYPE) {
                    // @@NOTE: this needs to fire if we change the item type
                    this.setFormEqState();
                    this.setFormTmeEqState();
                    this.setFormEqLibState();
                }

                if (e === undefined || e?.id == twcSrfItem.Fields.REQUEST_TYPE) { this.highlightRelatedEqButtons(); }
            }

            setFormEqLibState(pickedEqLib) {
                if (pickedEqLib) { this.#form.getControl(twcSrfItem.Fields.EQUIPMENT_LIBRARY).value = pickedEqLib.id; }

                var reqType = this.#form.getControl(twcSrfItem.Fields.REQUEST_TYPE).value;
                if (reqType == twcSrfItem.RequestType.REMOVE) { return; }

                var itemType = this.#form.getControl(twcSrfItem.Fields.ITEM_TYPE).value;
                var cfg = this.getLLibCfg(this.#srfItem[twcSrfItem.Fields.STEP_TYPE], itemType);
                if (!cfg) { return; }

                if (pickedEqLib || this.#isEdit || this.#isCopy) {
                    this.#form.ui.find('#srf-item-dimension').css('display', 'block');
                    this.#form.ui.find('#srf-item-spec').css('display', 'block');
                    this.#form.ui.find('#srf-related-eq').css('display', 'block');
                }

                var fieldMaps = twcEqLibUI.getLibToEquipmentFieldMap();
                cfg = JSON.parse(cfg.configurations || '[]');
                core.array.each(fieldMaps, fieldMap => {
                    if (fieldMap.tmeOnly && this.#srfItem[twcSrfItem.Fields.STEP_TYPE] != twcEqUI.EqClass.TME) { return; }

                    var fieldCfg = cfg.find(c => { return c.field == fieldMap.eqField; })

                    var eqField = this.#form.getControl(fieldMap.eqField);
                    if (!eqField) { return; }
                    eqField.visible = true;
                    if (fieldCfg || fieldMap.libField == null) {
                        if (fieldCfg?.hide) {
                            eqField.visible = false;
                        } else {
                            eqField.mandatory = !fieldCfg?.notMandatory;
                        }

                        if (fieldCfg?.label) { eqField.label = fieldCfg?.label; }

                        if (fieldCfg?.readOnly !== undefined) {
                            eqField.readOnly = fieldCfg?.readOnly;
                        }
                        if (fieldCfg?.disabled !== undefined) {
                            eqField.disabled = fieldCfg?.disabled;
                            if (!eqField.disabled && fieldCfg?.readOnly === undefined) {
                                eqField.readOnly = false;
                            }
                        }

                    } else {
                        eqField.mandatory = fieldMap.canEdit ? !fieldMap.notMandatory : false;
                        eqField.readOnly = !fieldMap.canEdit;

                    }
                    if (pickedEqLib) {
                        if (!eqField.value || eqField.readOnly) {
                            eqField.value = pickedEqLib[fieldMap.libField];
                        }
                    }
                })
            }

            setFormEqState(pickedEq) {
                if (pickedEq) {

                    this.#srfItem.relatedItems = pickedEq.relatedItems;
                    // this.#srfItem[twcSrfItem.Fields.EQUIPMENT_LIBRARY] = pickedEq.id;
                    this.#srfItem[twcSrfItem.Fields.REQUEST_TYPE] = this.#form.getControl(twcSrfItem.Fields.REQUEST_TYPE).value;
                    this.#srfItem[twcSrfItem.Fields.REQUEST_TYPE + '_name'] = this.#form.getControl(twcSrfItem.Fields.REQUEST_TYPE).valueObj.text;
                    this.#srfItem[twcSrfItem.Fields.TME_ID] = pickedEq[twcEquipment.Fields.PARENT_TME_ID];
                    this.#srfItem[twcSrfItem.Fields.TME_ID + '_name'] = pickedEq[twcEquipment.Fields.PARENT_TME_ID + '_name'];

                    if (this.#form.getValue(twcSrfItem.Fields.REQUEST_TYPE) == twcSrfItem.RequestType.SWAP) {
                        //this.#srfItem[twcSrfItem.Fields.EQUIPMENT_ID] = pickedEq.id;
                        this.#srfItem[twcSrfItem.Fields.EQUIPMENT_ID + '_name'] = 'TBA';
                        if (!this.#srfItem.swappedItem) {
                            this.#srfItem.swappedItem = {};
                            for (var k in this.#srfItem) {
                                if (k == 'relatedItems' || k == 'swappedItem') { continue; }

                                this.#srfItem.swappedItem[k] = this.#srfItem[k];
                            }
                        }
                    }
                    var srfItem = this.#srfItem.swappedItem || this.#srfItem;
                    srfItem[twcSrfItem.Fields.EQUIPMENT_ID] = pickedEq.id;
                    srfItem[twcSrfItem.Fields.EQUIPMENT_ID + '_name'] = pickedEq[twcEquipment.Fields.NAME];
                    srfItem[twcSrfItem.Fields.ITEM_TYPE] = pickedEq[twcEquipment.Fields.EQUIPMENT_TYPE];
                    srfItem[twcSrfItem.Fields.ITEM_TYPE + '_name'] = pickedEq[twcEquipment.Fields.EQUIPMENT_TYPE + '_name'];
                    srfItem[twcSrfItem.Fields.DESCRIPTION] = pickedEq[twcEquipment.Fields.DESCRIPTION];
                    srfItem[twcSrfItem.Fields.MAKE] = pickedEq[twcEquipment.Fields.MAKE];
                    srfItem[twcSrfItem.Fields.MODEL] = pickedEq[twcEquipment.Fields.MODEL];
                    srfItem[twcSrfItem.Fields.HEIGHT_ON_TOWER] = pickedEq[twcEquipment.Fields.HEIGHT_ON_TOWER_M];
                    srfItem[twcSrfItem.Fields.LENGTH_MM] = pickedEq[twcEquipment.Fields.LENGTH_MM];
                    srfItem[twcSrfItem.Fields.WIDTH_MM] = pickedEq[twcEquipment.Fields.WIDTH_MM];
                    srfItem[twcSrfItem.Fields.DEPTH_MM] = pickedEq[twcEquipment.Fields.HEIGHTDEPTH_MM];
                    srfItem[twcSrfItem.Fields.WEIGHT_KG] = pickedEq[twcEquipment.Fields.WEIGHT_KG];
                    // @@NOTE: equipment location fields (see ui/modules/oTWC_siteRequestUtils.js: getEquipment)
                    srfItem[twcSrfItem.Fields.MODIFIED_ANTENNA_LOCATION] = pickedEq[twcEquipment.Fields.MODIFIED_ANTENNA_LOCATION];
                    srfItem[twcSrfItem.Fields.MODIFIED_ANTENNA_LOCATION + '_name'] = pickedEq[twcEquipment.Fields.MODIFIED_ANTENNA_LOCATION + '_name'];
                    srfItem[twcSrfItem.Fields.GIE_LOCATION] = pickedEq[twcEquipment.Fields.GIE_LOCATION];

                    if (pickedEq.relatedItems) {
                        core.array.each(pickedEq.relatedItems, i => {
                            i[twcSrfItem.Fields.REQUEST_TYPE] = this.#form.getControl(twcSrfItem.Fields.REQUEST_TYPE).value;
                            i.dirty = true;
                        })
                    }
                }
                this.#form.getControl('srf-equipment').value = this.#srfItem[twcSrfItem.Fields.EQUIPMENT_ID + '_name'] || '';
                this.#form.setValue('srf-tme-equipment', this.#srfItem[twcSrfItem.Fields.TME_ID + '_name'] || '');

                if (pickedEq && this.#form.getValue(twcSrfItem.Fields.REQUEST_TYPE) == twcSrfItem.RequestType.SWAP) {
                    this.#form.setValue(twcSrfItem.Fields.ITEM_TYPE, pickedEq[twcEquipment.Fields.EQUIPMENT_TYPE]);
                }

                this.setFormEqChildren(pickedEq);
            }

            setFormTmeEqState(pickedEq) {
                if (pickedEq) {
                    this.#srfItem[twcSrfItem.Fields.TME_ID] = pickedEq.id;
                    this.#srfItem[twcSrfItem.Fields.TME_ID + '_name'] = pickedEq[twcEquipment.Fields.NAME];
                    // @@NOTE: the structure comes from the SRF (read-only), the TME picker is already filtered by it
                    if (!this.#form.getControl(twcSrfItem.Fields.STRUCTURE).readOnly) {
                        this.#form.getControl(twcSrfItem.Fields.STRUCTURE).value = pickedEq[twcEquipment.Fields.INFRASTRUCTURE];
                    }
                }
                this.#form.setValue('srf-tme-equipment', this.#srfItem[twcSrfItem.Fields.TME_ID + '_name'] || '');
            }

            setFormEqChildren(pickedEq) {
                // if (!pickedEq) { return; }

                var reqType = this.#form.getControl(twcSrfItem.Fields.REQUEST_TYPE).value;
                if (reqType != twcSrfItem.RequestType.REMOVE && reqType != twcSrfItem.RequestType.SWAP) { return; }

                // var relatedEqTable = this.#form.getControl('srf-related-eq-table');
                if (this.#relatedEqTable) {
                    this.#relatedEqTable.render(pickedEq?.relatedItems || this.#srfItem.relatedItems, true);
                    this.#relatedEqTable.ui.find('#srf-related-eq-table_toolBar').css('display', 'none')
                    this.#form.ui.find('#srf-related-eq').css('display', 'block');
                }
            }

            getLLibCfg(eqClass, eqType) {
                return this.data.libCfg.find(c => {
                    return c.equipment_class == eqClass && c.equipment_type == eqType;
                })
            }

            pickFromLibrary(eqClass, eqType, callback) {
                try {
                    var fields = twcEqLibUI.getLibTableFields()
                    const onColumnInit = (tbl, col) => {
                        var cf = fields.find(cf => { return cf.field == col.id });
                        if (!cf) { return false; }
                        if (cf.hide) { return false; }
                        for (var k in cf) { col[k] = cf[k]; }
                        col.nullText = '';
                    }

                    var container = jQuery(`
                        <div>
                            <div style="padding: 7px; border: 1px solid var(--grid-color);">
                                ${twcIcons.get('info', 16)} To pick the library item, select an item from the list and click 'Add' or simply double click on the desired item.
                            </div>
                            ${twcUI.render({ type: twcUI.CTRL_TYPE.TEXT, id: 'twc_eq_lib_search', width: '100%', hint: 'type to search library' })}
                        </div>
                    `);

                    var dlg = dialog.open({
                        title: 'pick item from library', content: container, size: { width: '70%', height: '70vh' },
                        ok: () => {
                            try {
                                var selectedRows = eqLibTable.table.getSelectedRows();
                                if (selectedRows.rowsData.length == 0) { throw new Error(`Please, select an item from the list`); }
                                callback({ e: selectedRows })
                                return true;
                            } catch (error) {
                                dialog.error(error);
                                return false;
                            }
                        }
                    });
                    dlg.dialog.find('#o-dialog_ok').html('add')

                    var tblContainer = jQuery(`<div style="height: calc(70vh - 190px); overflow: auto;"></div>`);
                    var eqLibTable = new uiTable.TableControl(tblContainer, onColumnInit, { id: 'twc_eq_lib', fitContainer: false, fitScreen: false, singleRowSelect: true })
                    eqLibTable.init(this.data.eqLib.filter(el => { return el[twcEqLibUI.Fields.EQUIPMENT_CLASS] == eqClass && el[twcEqLibUI.Fields.EQUIPMENT_TYPE] == eqType }))
                    eqLibTable.table.on('dblclick', e => {
                        try {
                            callback(e);
                            dlg.close();
                        } catch (error) {
                            dialog.error(error);
                        }
                    })
                    container.append(tblContainer);
                    eqLibTable.table.ui.css('overflow', 'unset')

                    container.find('#twc_eq_lib_search').on('input', e => {
                        eqLibTable.table.filter({ src: jQuery(e.currentTarget).val() })
                    })

                } catch (error) {
                    dialog.error(error);
                }
            }

            // @@NOTE: ids of the equipment already referenced by the SRF items (all item tables, related / child items included)
            //         the item being edited is skipped so its own equipment can be picked again
            getSrfUsedEquipment() {
                var used = [];
                const add = (id) => { id = parseInt(id); if (id && used.indexOf(id) < 0) { used.push(id); } };
                const scan = (rows) => {
                    core.array.each(rows || [], row => {
                        if (row === this.#srfItem || (row.id && row.id == this.#srfItem.id)) { return; }
                        add(row[twcSrfItem.Fields.EQUIPMENT_ID]);
                        add(row.swappedItem?.[twcSrfItem.Fields.EQUIPMENT_ID]);
                        scan(row.relatedItems);
                    });
                }
                for (var k in twcEquipment.StepType) {
                    scan(this.#page.ui.getControl(`${twcSrfItem.Type}_${twcEquipment.StepType[k]}`)?.data);
                }
                return used;
            }

            pickEquipment(eqClass, callback) {
                try {
                    if (!this.data.siteRequestInfo[twcSrf.Fields.CUSTOMER]) {
                        // @@NOTE: this is in case we open the form with pre-selected customer
                        // @@TODO: we should not have to do this but populate this.data.siteRequestInfo on load
                        this.data.siteRequestInfo[twcSrf.Fields.CUSTOMER] = this.#page.ui.getControl(twcSrf.Fields.CUSTOMER).value
                    }

                    if (!this.data.siteRequestInfo[twcSrf.Fields.CUSTOMER]) { throw new Error('You need to specify a customer'); }

                    var reqType = this.#form.getControl(twcSrfItem.Fields.REQUEST_TYPE).value;
                    var res = this.#page.postSync({ action: 'get-equipment' }, {
                        site: this.data.siteInfo.site.id,
                        customer: this.data.siteRequestInfo[twcSrf.Fields.CUSTOMER],
                        eqClass: eqClass,
                        reqType: reqType,
                        // @@NOTE: TME / ATME / FEEDER can only be picked from the structure selected on the SRF
                        structure: (eqClass == twcEqUI.EqClass.GIE) ? null : this.data.siteRequestInfo[twcSrf.Fields.STRUCTURE]
                    })

                    // @@NOTE: remove / swap: equipment already on this SRF (saved or not) cannot be picked again (the server lists the Licenced equipment with a pick note, see getEquipment)
                    if (reqType == twcSrfItem.RequestType.REMOVE || reqType == twcSrfItem.RequestType.SWAP) {
                        var usedEq = this.getSrfUsedEquipment();
                        res.data = res.data.filter(eq => { return usedEq.indexOf(parseInt(eq.id)) < 0; });
                    }


                    var fields = twcEqUI.getInventoryTableFields()

                    // @@NOTE: Issue 307 rev. 2 - remove / swap: all Licenced equipment is listed, the 'Note' column says why a row cannot be picked (red)
                    //         or what the user must confirm (amber: never installed), see ui/modules/oTWC_siteRequestUtils.js: applyPickInfo
                    var isRemoveSwap = reqType == twcSrfItem.RequestType.REMOVE || reqType == twcSrfItem.RequestType.SWAP;
                    if (isRemoveSwap) {
                        fields.push({
                            field: 'pick_note', title: 'Note', wrap: true,
                            formatValue: (v, fv, data) => {
                                if (!v) { return ''; }
                                var color = data.pick_blocked == 'T' ? 'red' : 'darkorange';
                                return `<span style="color: ${color}; font-weight: bold;">${v}</span>`;
                            }
                        });
                    }

                    // @@NOTE: TME / ATME / FEEDER: show the TME Group column (right after the 'Eq. ID' column, column order = row key order)
                    //         Issue 201 (client request): it was the parent TME column (ATME / FEEDER only), replaced by the TME Group everywhere
                    //         the parent TME id / name are still returned (ui/modules/oTWC_siteRequestUtils.js: getEquipment), not shown: they are copied on the SRF item when picked
                    if (eqClass == twcEqUI.EqClass.TME || eqClass == twcEqUI.EqClass.ATME || eqClass == twcEqUI.EqClass.FEEDER) {
                        var tmeKey = twcEquipment.Fields.TME_GROUP;
                        fields.splice(1, 0, { field: twcEquipment.Fields.TME_GROUP, title: 'TME Group' });
                        res.data = res.data.map(eq => {
                            var row = {};
                            for (var k in eq) {
                                if (k == tmeKey) { continue; }
                                row[k] = eq[k];
                                if (k == 'name') { row[tmeKey] = eq[tmeKey]; }
                            }
                            return row;
                        });
                    }

                    const onColumnInit = (tbl, col) => {
                        if (col.id == 'id') { return false; }
                        if (!col.id.endsWith('_name')) { if (tbl.columns.find(c => { return c.id == `${col.id}_name`; })) { return false; } }
                        var cf = fields.find(cf => { return cf.field == col.id.replace('_name', '') });
                        if (!cf) { return false; }
                        if (cf.field == twcEquipment.Fields.EQUIPMENT_LICENCE_STATUS) { return false; }
                        if (cf.hide) { return false; }
                        for (var k in cf) { col[k] = cf[k]; }
                        col.nullText = '';
                        // @@NOTE: feeders: the 'Type' column shows the feeder type (same as the site equipment tables), the equipment type name is left on the row (copied on the SRF item when picked)
                        if (eqClass == twcEqUI.EqClass.FEEDER && col.id == `${twcEquipment.Fields.EQUIPMENT_TYPE}_name`) {
                            col.formatValue = (v, fv, data) => { return data[`${twcEquipment.Fields.FEEDER_TYPE}_name`] || ''; };
                        }
                        if (col.id == 'name') {
                            col.addCount = true;
                            // @@NOTE: (i) icon => equipment details dialog (the icon click does not pick the row)
                            col.prefix = twcEquipment.infoIconPrefix('id');
                        }
                    }

                    var container = jQuery(`
                        <div>
                            ${twcUI.render({ type: twcUI.CTRL_TYPE.TEXT, id: 'twc_eq_search', width: '100%', hint: 'type to search the installed equipment' })}
                        </div>
                    `);


                    var dlg = dialog.open({ title: 'pick item from list', content: container, size: { width: '60%', height: '70vh' } });
                    var tblContainer = jQuery(`<div style="height: calc(70vh - 150px); overflow: auto;"></div>`);
                    var eqTable = new uiTable.TableControl(tblContainer, onColumnInit, { id: 'twc_equipment', fitContainer: false, fitScreen: false })
                    //eqTable.init(this.data.eqLib.filter(el => { return el[twcEqLibUI.Fields.EQUIPMENT_CLASS] == eqClass  }))
                    eqTable.init(res.data);
                    const pick = async (pickedEq) => {
                        try {
                            if (eqClass == twcEqUI.EqClass.TME) {
                                var res = await this.#page.post({ action: 'get-equipment-children' }, { eq: pickedEq.id })
                                pickedEq.relatedItems = res.data;

                            }

                            callback(pickedEq);
                            dlg.close();
                        } catch (error) {
                            dialog.error(error);
                        }
                    }
                    eqTable.table.on('dblclick', async e => {
                        var pickedEq = e.e.rowsData[0];
                        if (!pickedEq) { return; }
                        // @@NOTE: blocked (open removal / outstanding SAF): cannot be picked, warning (never installed): the user confirms (checked again on save)
                        if (isRemoveSwap && pickedEq.pick_blocked == 'T') {
                            dialog.error(`<b>${pickedEq.name}</b> cannot be selected: ${pickedEq.pick_note}`);
                            return;
                        }
                        if (isRemoveSwap && pickedEq.pick_warn == 'T') {
                            dialog.confirm(`<b>${pickedEq.name}</b>: ${pickedEq.pick_note}.<br />Do you want to select it anyway?`, () => { pick(pickedEq); });
                            return;
                        }
                        pick(pickedEq);
                    })
                    container.append(tblContainer);
                    eqTable.table.ui.css('overflow', 'unset')

                    container.find('#twc_eq_search').on('input', e => {
                        eqTable.table.filter({ src: jQuery(e.currentTarget).val() })
                    })

                } catch (error) {
                    dialog.error(error);
                }
            }


            static open(page, srfItem, callback, closeCallBack) {
                var form = new TWCSpaceRequestItemForm(page, srfItem);
                form.render(callback, closeCallBack);
            }
            static edit(page, srfItem, callback, closeCallBack) {
                var form = new TWCSpaceRequestItemForm(page, srfItem, 'edit');
                form.render(callback, closeCallBack);
            }
            static copy(page, srfItem, callback, closeCallBack) {
                var form = new TWCSpaceRequestItemForm(page, srfItem, 'copy');
                form.render(callback, closeCallBack);

            }

        }


        // @@NOTE: 'Reviews' button (TL employees only): all the SRF Review records of the SRF, latest on top (server: ui/modules/oTWC_siteRequestUtils.js: getSrfReviews)
        //         the table columns follow the keys of the rows built in render() (in order), text columns are wrapped
        class TWCSrfReviewsForm {
            #page = null;
            #srf = null;
            constructor(page, srf) {
                this.#page = page;
                this.#srf = srf;
            }

            // @@NOTE: comments are free text entered by users, so escape them before rendering as html
            static textHtml(value) {
                if (value === null || value === undefined || value === '') { return ''; }
                return value.toString().replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('\n', '<br />');
            }

            static checksHtml(r) {
                var checks = [
                    { name: 'Space', pass: r.space_pass, com: r.space_com },
                    { name: 'Facilities', pass: r.fac_pass, com: r.fac_com },
                    { name: 'Estates', pass: r.est_pass, com: r.est_com },
                    { name: 'Accounts', pass: r.acc_pass, com: r.acc_com },
                ];
                var html = '';
                core.array.each(checks, c => {
                    if (c.pass != 'T' && !c.com) { return; }
                    html += `<div style="margin-bottom: 3px;">${c.pass == 'T' ? '&#9989;' : '&#10060;'} <b>${c.name}</b>${c.com ? ': ' + TWCSrfReviewsForm.textHtml(c.com) : ''}</div>`;
                });
                return html;
            }

            render() {
                var form = jQuery(`<div>${twcIcons.wait({ size: 64, message: 'loading...' })}</div>`);
                dialog.message({ title: 'SRF Reviews', message: form, width: '90%', height: '80vh' });

                this.#page.post({ action: 'get-reviews' }, { srf: this.#srf.id })
                    .then(res => {
                        var rows = (res.data || []).map(r => {
                            return {
                                id: r.id,
                                iteration: r.iteration,
                                submitted: r.submitted,
                                submitted_by: r.submitted_by,
                                customer_comments: TWCSrfReviewsForm.textHtml(r.customer_comments),
                                tl_result: r.tl_result,
                                tl_review_date: r.tl_review_date,
                                tl_comments: TWCSrfReviewsForm.textHtml(r.tl_comments),
                                checks: TWCSrfReviewsForm.checksHtml(r),
                                new_licence_fee: r.new_licence_fee,
                                fee_breakdown: TWCSrfReviewsForm.textHtml(r.fee_breakdown),
                            }
                        });

                        if (rows.length == 0) {
                            form.html('<div style="padding: 7px;">no reviews found for this SRF</div>');
                            return;
                        }

                        const COLUMNS = {
                            iteration: { title: '#', styles: { width: '40px', 'text-align': 'center' } },
                            submitted: { title: 'Submitted', type: 'date' },
                            submitted_by: { title: 'Submitted By' },
                            customer_comments: { title: 'Customer Comments', wrap: true, styles: { 'min-width': '250px' } },
                            tl_result: { title: 'TL Result' },
                            tl_review_date: { title: 'TL Review Date', type: 'date' },
                            tl_comments: { title: 'TL Comments', wrap: true, styles: { 'min-width': '250px' } },
                            checks: { title: 'Checks', wrap: true, styles: { 'min-width': '250px' } },
                            new_licence_fee: { title: 'New Licence Fee', type: 'float' },
                            fee_breakdown: { title: 'Fee Breakdown', wrap: true, styles: { 'min-width': '200px' } },
                        };
                        const onColumnInit = (table, col) => {
                            var c = COLUMNS[col.id];
                            if (!c) { return false; }
                            for (var k in c) { col[k] = c[k]; }
                            col.nullText = '';
                            col.noFilter = true;
                            col.noSort = true;
                        }

                        form.html('');
                        var tblContainer = jQuery(`<div style="height: calc(80vh - 120px); overflow: auto;"></div>`);
                        form.append(tblContainer);
                        var table = new uiTable.TableControl(tblContainer, onColumnInit, { id: 'twc_srf_reviews', fitContainer: false, fitScreen: false, showFooter: false });
                        table.init(rows);
                        table.table.ui.css('overflow', 'unset');
                    }).catch(err => {
                        form.html('');
                        dialog.error(err);
                    });
            }

            static open(page, srf) {
                var form = new TWCSrfReviewsForm(page, srf);
                form.render();
            }
        }

        class TWCEquipmentActionsForm {
            #page = null;
            #srf = null;
            constructor(page, srf) {
                this.#page = page;
                this.#srf = srf;
            }

            render() {
                var safLinkBase = core.url.script('otwc_siteaccess_sl');

                var form = jQuery(`<div>${twcIcons.wait({ size: 64, message: 'loading...' })}</div>`);

                dialog.message({ title: 'View Equipment Actions', message: form, width: '80%', height: '70vh' });

                this.#page.post({ action: 'get-equipment-actions' }, { srf: this.#srf.id })
                    .then(res => {
                        console.log(res);
                        var html = jQuery(`
                            <div class="twc-div-table-r twc-div-table-rh">
                                <div style="position: sticky; top: -7px;">
                                    <div style="width: 30px; text-align: center; padding: 0px;"><span class="twc-srf-item-expand-all" data-collapsed="false">-</span></div>
                                    <div>Equipment</div>
                                    <div>Class</div>
                                    <div>Type</div>
                                    <div>Make</div>
                                    <div>Model</div>
                                    <div>Height on Tower</div>
                                    <div>Azimuth</div>
                                    <div>Feeder Type</div>
                                    <div>B-End</div>
                                    <div>Action</div>
                                    <div>Status</div>
                                    <div>SAF</div>
                                    <div>SAF Detach Reason</div>
                                </div>
                            </div>
                        `);

                        // @@NOTE: header / child collapse: a header is an equipment action on a TME / GIE (or on an ATME / Feeder whose parent has no action in this SRF)
                        //         its children are the following ATME / Feeder actions of the same group (same sort_idx) and all the SAF action rows of the group
                        //         rows are tagged with data-eqa-group, children also get 'twc-eqa-child' (hidden via 'o-row-hidden')
                        var sortIdx = '';
                        var groupId = 0;
                        var hasHeader = false;
                        core.array.each(res.eqActions, eqAction => {
                            if (sortIdx != eqAction.sort_idx) {
                                html.append(`<div style="border-top: 1px solid var(--grid-color); height: 11px;"></div>`);
                                sortIdx = eqAction.sort_idx;
                                hasHeader = false;
                            }
                            var isChild = hasHeader && !!eqAction[twcEquipment.Fields.PARENT_TME_ID];
                            if (!isChild) { groupId++; hasHeader = true; }
                            var safLink = '';
                            // if (eqAction[twcEqAct.Fields.EA_SAF]) {
                            //     safLink = `${safLinkBase}&recId=${eqAction[twcEqAct.Fields.EA_SAF]}`;
                            //     safLink = `<a href="${safLink}" target="_blank">${eqAction[twcEqAct.Fields.EA_SAF + '_name']}</a>`
                            // }
                            var padding = eqAction[twcEquipment.Fields.PARENT_TME_ID] ? 'style="padding-left: 27px; font-style: italic; color: silver;"' : '';
                            var icon = eqAction[twcEqAct.Fields.EA_STATUS] == twcUtils.EqActionStatus.Complete ? twcIcons.get('checkBox', 16, 'lime') : '';
                            var eqActionHtml = jQuery(`
                                <div class="${isChild ? 'twc-eqa-child' : 'twc-eqa-header'}" data-eqa-group="${groupId}">
                                    <div class="twc-eqa-toggle" style="width: 30px; text-align: center; padding: 0px;"></div>
                                    <div ${padding}>${icon}${twcEquipment.infoIconHtml(eqAction[twcEqAct.Fields.EA_EQUIPMENT])}${eqAction[twcEqAct.Fields.EA_EQUIPMENT + '_name']}</div>
                                    <div>${eqAction[twcEquipment.Fields.EQUIPMENT_CLASS]}</div>
                                    <div>${eqAction[twcEquipment.Fields.EQUIPMENT_TYPE]}</div>
                                    <div>${eqAction[twcEquipment.Fields.MAKE] || ''}</div>
                                    <div>${eqAction[twcEquipment.Fields.MODEL] || ''}</div>
                                    <div>${eqAction[twcEquipment.Fields.HEIGHT_ON_TOWER_M] ?? ''}</div>
                                    <div>${eqAction[twcEquipment.Fields.AZIMUTH] ?? ''}</div>
                                    <div>${eqAction[twcEquipment.Fields.FEEDER_TYPE] || ''}</div>
                                    <div>${eqAction[twcEquipment.Fields.B_END] || ''}</div>
                                    <div>${eqAction[twcEqAct.Fields.EA_TYPE + '_name']}</div>
                                    <div>${eqAction[twcEqAct.Fields.EA_STATUS + '_name']}</div>
                                    <div>${safLink}</div>
                                </div>
                            `)
                            html.append(eqActionHtml);

                            var safActions = res.safActions.filter(a => { return a[twcSafAct.Fields.SAF_ACTION_EA] == eqAction.id });
                            core.array.each(safActions, safAction => {
                                var safLink = '';
                                if (safAction[twcSafAct.Fields.SAF]) {
                                    safLink = `${safLinkBase}&recId=${safAction[twcSafAct.Fields.SAF]}`;
                                    safLink = `<a href="${safLink}" target="_blank">${safAction[twcSafAct.Fields.SAF + '_name']}</a>`
                                }

                                var icon = '';
                                if (safAction[twcSafAct.Fields.SAF_ACTION_STATUS] == twcUtils.SafActionStatus.Complete) {
                                    icon = twcIcons.get('checkBox', 16, 'lime');
                                } else if (safAction[twcSafAct.Fields.SAF_ACTION_STATUS] == twcUtils.SafActionStatus.Detached) {
                                    icon = twcIcons.get('sadFace', 16, 'red');
                                }
                                var safActionHtml = jQuery(`
                                    <div class="twc-eqa-child" data-eqa-group="${groupId}">
                                        <div></div>
                                        <div></div>
                                        <div></div>
                                        <div></div>
                                        <div></div>
                                        <div></div>
                                        <div></div>
                                        <div></div>
                                        <div></div>
                                        <div></div>
                                        <div>${icon}<span style="font-style: italic; color: silver;">SAF Action</span></div>
                                        <div>${safAction[twcSafAct.Fields.SAF_ACTION_STATUS + '_name']}</div>
                                        <div>${safLink}</div>
                                        <div>${safAction[twcSafAct.Fields.DETACH_REASON + '_name'] || ''}</div>
                                    </div>
                                `)
                                html.append(safActionHtml);
                            })

                            // if (safActions.length > 0) {
                            // if (!eqAction[twcEquipment.Fields.PARENT_TME_ID]) {
                            //     html.append(`<div style="border-top: 1px solid var(--grid-color); height: 11px;"></div>`);
                            // }
                            // }
                        })

                        // @@NOTE: only headers that actually have children get the +/- toggle (expanded by default)
                        html.find('.twc-eqa-header').each((idx, el) => {
                            var header = jQuery(el);
                            if (html.find(`.twc-eqa-child[data-eqa-group="${header.data('eqa-group')}"]`).length > 0) {
                                header.find('.twc-eqa-toggle').html(`<span class="twc-srf-item-expand" data-collapsed="false">-</span>`);
                            }
                        });

                        html.find('.twc-srf-item-expand').click(e => {
                            e.preventDefault();
                            e.stopPropagation();
                            var toggle = jQuery(e.currentTarget);
                            var collapse = !(toggle.data('collapsed') || false);
                            toggle.data('collapsed', collapse);
                            toggle.html(collapse ? '+' : '-');
                            var group = toggle.closest('.twc-eqa-header').data('eqa-group');
                            html.find(`.twc-eqa-child[data-eqa-group="${group}"]`).toggleClass('o-row-hidden', collapse);
                        });

                        html.find('.twc-srf-item-expand-all').click(e => {
                            e.preventDefault();
                            e.stopPropagation();
                            var toggle = jQuery(e.currentTarget);
                            var collapse = !(toggle.data('collapsed') || false);
                            toggle.data('collapsed', collapse);
                            toggle.html(collapse ? '+' : '-');
                            html.find('.twc-srf-item-expand').data('collapsed', collapse).html(collapse ? '+' : '-');
                            html.find('.twc-eqa-child').toggleClass('o-row-hidden', collapse);
                        });

                        form.html(html)

                    }).catch(err => {
                        form.html(twcIcons.get('sadFace', 64, 'red'));
                        dialog.error(err);
                    });
            }

            static open(page, srf) {
                var form = new TWCEquipmentActionsForm(page, srf);
                form.render();
            }
        }

        class TWCSpaceRequestPage extends twcPageBase.TWCPageBase {
            #map = null;
            #sitesTable = null;
            #sitePanel = null;
            #workflowForm = null;
            #srfStructure = null;
            #srfParentRefs = {};
            constructor() {
                super({ scriptId: 'otwc_spaceRequest_sl' });
            }

            // resizeRightPane() {
            //     var w = this.page.find('.twc-container-inner').innerWidth() - this.page.find('#twc-site-info-panel').parent().outerWidth() - 15;
            //     this.page.find('#twc-site-request-details-panel').width(w);
            // }

            initPage() {
                console.log('TWCSpaceRequestPage => InitPage')
                if (this.data.siteRequestInfo) {

                    // @@NOTE: this is record view/edit mode
                    this.#sitePanel = twcSiteInfoPanel.get({ page: this, data: window.twc.page.data.siteInfo.site });

                    if (this.data.isWorkflowView) {
                        this.#workflowForm = twcSrfWorkflowEngineUI.getForm(this, { srf: this.data.siteRequestInfo.id })
                        this.#workflowForm.render(this.page.find('#twc-site-request-details-panel'));

                        this.ui.getControl('open-srf').on('click', e => {
                            location.href = core.url.script('otwc_spacerequest_sl', { recId: this.data.siteRequestInfo.id });
                        })

                        // @@NOTE: developer only (button rendered only if core.me())
                        this.ui.getControl('test-sds-equipment')?.on('click', e => {
                            twcSdsEngineUI.testSDSEquipment(this, this.data.siteRequestInfo);
                        })

                    } else {
                        this.ui.getControl('open-workflow-button')?.on('click', e => {
                            this.#workflowForm = twcSrfWorkflowEngineUI.getForm(this, { srf: this.data.siteRequestInfo.id })
                            this.#workflowForm.popUp();
                        });

                        this.ui.getControl('view-workflow-button')?.on('click', e => {
                            window.open(core.url.script('otwc_spacerequest_sl', { recId: this.data.siteRequestInfo.id, wkf: 'T' }));
                        })

                        this.ui.getControl('attach-file')?.on('click', e => {
                            this.uploadFile({ showParent: true, recordType: twcSrf.Type, recordId: this.data.siteRequestInfo.id, srf: this.data.siteRequestInfo }, (file, res) => {
                                location.reload();
                            })
                        })

                        this.ui.getControl('view-reviews-button')?.on('click', e => {
                            TWCSrfReviewsForm.open(this, this.data.siteRequestInfo);
                        })

                        this.ui.getControl('view-equipment-actions')?.on('click', e => {
                            TWCEquipmentActionsForm.open(this, this.data.siteRequestInfo);
                        })

                        //
                        this.ui.getControl('save-srf-button')?.on('click', e => {
                            this.onSave(e);
                        })

                        this.ui.getControl('submit-button')?.on('click', e => {
                            this.askSubmitComment(comment => {
                                this.wait();
                                this.post({ action: 'submit' }, { srf: this.data.siteRequestInfo.id, submitComment: comment })
                                    .then(res => {
                                        location.reload();
                                    }).catch(err => {
                                        dialog.error(err);
                                        this.waitClose();
                                    });
                            });
                        });
                        this.ui.getControl('edit-submit-button')?.on('click', e => {
                            location.href = location.href + "&edit=T";
                        })
                        this.ui.getControl('submit-srf-button')?.on('click', e => {
                            this.askSubmitComment(comment => {
                                this.data.siteRequestInfo.submitComment = comment;
                                this.data.siteRequestInfo.submitOnSave = true;
                                this.data.siteRequestInfo.dirty = true;
                                this.dirty = true;
                                this.onSave(e);
                            });
                        });

                        this.ui.getControl('accept-srf-approval')?.on('click', e => {
                            dialog.confirmAsync('Are you sure you want to accept this request?').then(() => {
                                this.wait();
                                this.post({ action: 'accept-srf-approval' }, { srf: this.data.siteRequestInfo.id })
                                    .then(res => {
                                        location.reload();
                                    }).catch(err => {
                                        dialog.error(err);
                                        this.waitClose();
                                    });
                            });

                        });

                        //this.ui.getControl('cancel-srf-button')?.on('click', e => {
                        // @@NOTE: SRF cancellation goes through its own action (permission check + clean-up, oTWC_srfWorkflowEngine.js: cancelSrf), NOT through save
                        //         a new SRF never saved has nothing to clean up: just leave the page
                        this.page.find('[id="cancel-srf-button"]').on('click', e => {
                            if (!this.data.siteRequestInfo.id) {
                                dialog.confirmAsync('Are you sure you wish to cancel this SRF?').then(() => {
                                    this.dirty = false;
                                    location.href = core.url.script('otwc_spacerequest_sl');
                                });
                                return;
                            }
                            // @@NOTE: a comment (reason) is mandatory, saved on the SRF 'Submission Notes' with who cancelled it (oTWC_srfWorkflowEngine.js: cancelSrf)
                            this.askCancelComment(async comment => {
                                this.wait();
                                try {
                                    // @@NOTE: the server returns keepGoing when it is running low on units, every call carries on from where the previous one stopped
                                    var res = null; var calls = 0;
                                    do {
                                        if (++calls > 50) { throw new Error('SRF cancellation did not complete, please try again'); }
                                        res = await this.post({ action: 'cancel-srf' }, { srf: this.data.siteRequestInfo.id, comment: comment });
                                    } while (res?.keepGoing);
                                    this.dirty = false;
                                    location.reload();
                                } catch (err) {
                                    this.waitClose();
                                    dialog.error(err);
                                }
                            });
                        });

                        // @@NOTE: Radix data migration: build the workflow of a migrated SRF that has none (power users, modules/oTWC_srfWorkflowRadix.js)
                        this.page.find('[id="build-radix-workflow-button"]').on('click', e => {
                            dialog.confirmAsync('This SRF was migrated from Radix and has no workflow.<br />Build the workflow at the current SRF status now?').then(async () => {
                                this.wait();
                                try {
                                    await this.post({ action: 'build-radix-workflow' }, { srf: this.data.siteRequestInfo.id });
                                    this.dirty = false;
                                    location.reload();
                                } catch (err) {
                                    this.waitClose();
                                    dialog.error(err);
                                }
                            });
                        });

                        this.ui.getControl('print-sds')?.on('click', e => { twcSdsEngineUI.printSDS(this, this.data.siteRequestInfo, true) })
                        this.ui.getControl('sign-sds')?.on('click', e => { twcSdsEngineUI.signSDS(this, this.data.siteRequestInfo) })
                        this.ui.getControl('sign-sds-tl')?.on('click', e => { twcSdsEngineUI.signSDSTL(this, this.data.siteRequestInfo) })

                        this.ui.on('change', e => {
                            if (e.id.startsWith('twc-navigation')) { return; }
                            if (e.target.type != 'table') {
                                this.data.siteRequestInfo[e.id] = e.value;
                                this.dirty = true
                            }
                            if (e.id == twcSrf.Fields.CUSTOMER) {
                                this.post({ action: 'get-customer-site-id' }, { site: this.data.siteRequestInfo[twcSrf.Fields.SITE], customer: e.value }).then(res => {
                                    if (DEV && !res) { res = '999' }
                                    this.ui.getControl(twcSrf.Fields.OPERATOR_SITE_ID).value = res;
                                })
                            }
                            if (e.id == twcSrf.Fields.STRUCTURE) {
                                this.onStructureChange(e);
                            }
                        })
                        core.array.each(this.ui.controls, c => {
                            if (c.type !== 'table') { return; }

                            // @@NOTE: function formatValue for each table column is replicated on the backend (FileCabinet\SuiteScripts\OSSMTWC\data\oTWC_srfItemUI.js)
                            //         any change here needs to be reflected there
                            core.array.each(c.options.columns, col => {
                                col.formatValue = (value, formattedValue, data, column) => {
                                    // @@NOTE: single L/W/D column (built from the length / width / depth fields), same swap display as the other columns
                                    if (column.id == twcSrfItem.Fields.LENGTH_MM) {
                                        const lwd = (d) => { return twcUtils.formatLWD(d[twcSrfItem.Fields.LENGTH_MM], d[twcSrfItem.Fields.WIDTH_MM], d[twcSrfItem.Fields.DEPTH_MM]); };
                                        var lwdValue = lwd(data);
                                        if (data.swappedItem && lwd(data.swappedItem) != lwdValue) {
                                            return `
                                                <div style="text-decoration: line-through; color: var(--label-color);">${lwd(data.swappedItem) || '&nbsp;'}</div>
                                                <div style="font-weight: bold; color: var(--accent-fore-color);">${lwdValue || '-'}</div>
                                            `
                                        }
                                        if (data.swapItem && lwd(data.swapItem) != lwdValue) {
                                            return `
                                                <div style="text-decoration: line-through; color: var(--label-color);">${lwdValue || '-'}</div>
                                                <div style="font-weight: bold; color: var(--accent-fore-color);">${lwd(data.swapItem) || '&nbsp;'}</div>
                                            `
                                        }
                                        return lwdValue || '-';
                                    }
                                    // @@NOTE: TME table: feeder rows (related items) show the feeder type under the 'Description' column
                                    if (c.id == `${twcSrfItem.Type}_${twcSrfItem.StepType.TME}` && column.id == twcSrfItem.Fields.DESCRIPTION && data[twcSrfItem.Fields.STEP_TYPE] == twcSrfItem.StepType.FEEDER) {
                                        const feederType = (d) => { return d[twcSrfItem.Fields.FEEDER_TYPE + '_name'] || ''; };
                                        var feederTypeValue = feederType(data);
                                        if (data.swappedItem && feederType(data.swappedItem) != feederTypeValue) {
                                            return `
                                                <div style="text-decoration: line-through; color: var(--label-color);">${feederType(data.swappedItem) || '&nbsp;'}</div>
                                                <div style="font-weight: bold; color: var(--accent-fore-color);">${feederTypeValue || '-'}</div>
                                            `
                                        }
                                        if (data.swapItem && feederType(data.swapItem) != feederTypeValue) {
                                            return `
                                                <div style="text-decoration: line-through; color: var(--label-color);">${feederTypeValue || '-'}</div>
                                                <div style="font-weight: bold; color: var(--accent-fore-color);">${feederType(data.swapItem) || '&nbsp;'}</div>
                                            `
                                        }
                                        return feederTypeValue || '-';
                                    }
                                    if (data.swappedItem && data.swappedItem[column.id] != value) {
                                        return `
                                            <div style="text-decoration: line-through; color: var(--label-color);">${data.swappedItem[column.id] || '&nbsp;'}</div>
                                            <div style="font-weight: bold; color: var(--accent-fore-color);">${formattedValue}</div>
                                        `
                                    }
                                    // @@NOTE: edit mode TME related items (child rows): the old values are on the item, the new ones on 'swapItem'
                                    if (data.swapItem && data.swapItem[column.id] != value) {
                                        return `
                                            <div style="text-decoration: line-through; color: var(--label-color);">${formattedValue}</div>
                                            <div style="font-weight: bold; color: var(--accent-fore-color);">${data.swapItem[column.id + '_name'] || data.swapItem[column.id] || '&nbsp;'}</div>
                                        `
                                    }
                                    return formattedValue;
                                }
                            })

                            if (TREE_STEP_TYPES.find(st => { return c.id == `${twcSrfItem.Type}_${st}`; })) {
                                // @@NOTE: same as onRowInit in oTWC_srfUI.js: getStepFields, needed when the table is re-rendered on the client
                                c.onRowInit = (table, row) => {
                                    if (row.data.parentRef) { row.cssClass += ' o-row-ref'; }
                                    if (row.data.childRow) { row.cssClass += ' o-row-child'; }
                                }
                                c.onInitEvents = (table) => { initTreeTable(c); }
                            }

                            c.onToolbarClick = e => {
                                var manageMethod = e.table.id == twcFile.Type ? 'manageSRFFile' : 'manageSRFItem';
                                if (e.action == 'add-new') {
                                    this[manageMethod](null, e.table);

                                } else if (e.action == 'edit') {
                                    this[manageMethod](e.rowData, e.table, 'edit');

                                } else if (e.action == 'delete') {
                                    dialog.confirm('Are you sure you wish to delete this record', () => {
                                        e.rowData.delete = true;
                                        this[manageMethod](e.rowData, e.table);
                                    })

                                } else if (e.action == 'supersede' && e.table.id == twcFile.Type) {
                                    // @@NOTE: client request (NEXUS permissions): SRF files are not deleted, they are set to Superseded (when the SRF is saved)
                                    dialog.confirm('Are you sure you wish to set this file to Superseded? It will no longer be listed', () => {
                                        this.supersedeSRFFile(e.rowData, e.table);
                                    })

                                }
                            }
                        })

                        if (!this.data.siteRequestInfo[twcSrf.Fields.CUSTOMER] && this.ui.getControl(twcSrf.Fields.CUSTOMER).value) {
                            // @@NOTE: this is in case we open the form with pre-selected customer
                            this.data.siteRequestInfo[twcSrf.Fields.CUSTOMER] = this.ui.getControl(twcSrf.Fields.CUSTOMER).value
                        }
                        if (!this.data.siteRequestInfo[twcSrf.Fields.STRUCTURE] && this.ui.getControl(twcSrf.Fields.STRUCTURE)?.value) {
                            // @@NOTE: same as above, in case the structure drop down auto-selected a value (i.e.: the site has only one structure)
                            this.data.siteRequestInfo[twcSrf.Fields.STRUCTURE] = this.ui.getControl(twcSrf.Fields.STRUCTURE).value
                        }
                        this.#srfStructure = this.data.siteRequestInfo[twcSrf.Fields.STRUCTURE] || null;


                        // @@NOTE: this is a bit of a stretch for the ui table control Ihave as that does not support grouping (i.e.: it should but it does not)
                        //         this bit works only thanks to stuff done on the server side:
                        //              FileCabinet\SuiteScripts\OSSMTWC\data\oTWC_srfUI.js     : func: getSrfItems             => here we populate the 'expand' field with <span class="twc-srf-item-expand">
                        //                                                                      : func: flattenSrfItems         => here we flatten the items into parent / child rows (TME => related items, ATME / FEEDER => grayed out existing TME)
                        //                                                                      : func: getStepFields           => here we add onRowInit function to flag child / parent ref rows
                        //              FileCabinet\SuiteScripts\OSSMTWC\data\oTWC_srfItemUI.js : func: getStepTableUIControl   => here we add the 'expand' column to the table
                        //         in edit mode the tables are re-rendered on the client with renderStepTable (same logic as flattenSrfItems)
                        //         here we need a function: initTreeTable because we need to call this at first load but also every time the table is re-render (filter selected)
                        const initTreeTable = (table) => {
                            var collapsed = table.columns[0].title.indexOf('>+<') > 0;
                            core.array.each(table.getDataRows(), row => {
                                if (row.data?.parentRef) { row.ui().addClass('o-row-ref'); }
                                if (row.data?.childRow) {
                                    row.ui().addClass('o-row-child')
                                    if (collapsed) { row.ui().addClass('o-row-hidden') }
                                }
                                // @@NOTE: the grayed out parent rows are not part of the SRF and the TME related items are edited from the TME dialog (related equipment) so no edit / delete
                                if (row.data?.parentRef || (row.data?.childRow && row.data?.child)) {
                                    row.ui().find('.o-table-action').remove();
                                }
                            })

                            table.ui.find('.twc-srf-item-expand-all').click(e => {
                                e.preventDefault();
                                e.stopPropagation();

                                var collapse = jQuery(e.currentTarget).data('collapsed') || false;
                                collapse = !collapse;
                                jQuery(e.currentTarget).data('collapsed', collapse);
                                jQuery(e.currentTarget).html(collapse ? '+' : '-');
                                table.ui.find('.twc-srf-item-expand').data('collapsed', collapse);
                                table.ui.find('.twc-srf-item-expand').html(collapse ? '+' : '-');
                                var dataRows = table.getDataRows();
                                for (var x = 0; x < dataRows.length; x++) {
                                    if (dataRows[x].data.childRow) {
                                        if (collapse) {
                                            dataRows[x].ui().addClass('o-row-hidden')
                                        } else {
                                            dataRows[x].ui().removeClass('o-row-hidden')
                                        }
                                    }
                                }
                            });

                            table.ui.find('.twc-srf-item-expand').click(e => {
                                e.preventDefault();
                                e.stopPropagation();

                                var rowIndex = jQuery(e.currentTarget).closest('.o-row').data('idx');
                                var collapse = jQuery(e.currentTarget).data('collapsed') || false;
                                collapse = !collapse;
                                jQuery(e.currentTarget).data('collapsed', collapse);
                                jQuery(e.currentTarget).html(collapse ? '+' : '-');

                                var dataRows = table.getDataRows();
                                for (var x = (rowIndex + 1); x < dataRows.length; x++) {
                                    if (!dataRows[x].data.childRow) { return; }
                                    if (collapse) {
                                        dataRows[x].ui().addClass('o-row-hidden')
                                    } else {
                                        dataRows[x].ui().removeClass('o-row-hidden')
                                    }
                                }

                            })

                            table.ui.find('.twc-srf-item-create-lib').click(e => {
                                e.preventDefault();
                                e.stopPropagation();
                                var rowIndex = jQuery(e.currentTarget).closest('.o-row').data('idx');
                                var dataRow = table.getDataRows()[rowIndex];
                                console.log(dataRow.data);
                                var url = core.url.record(twcEqLibUI.Type, dataRow.data[twcSrfItem.Fields.EQUIPMENT_LIBRARY]);
                                window.open(`${url}&srfItem=${dataRow.data.id}`);

                            })
                        }
                        core.array.each(TREE_STEP_TYPES, stepType => {
                            var table = this.ui.getControl(`${twcSrfItem.Type}_${stepType}`);
                            if (table) { initTreeTable(table); }
                        })


                        if (this.data.siteRequestInfo[twcSrf.Fields.CUSTOMER] && !this.data.siteRequestInfo.id) {
                            this.ui.getControl(twcSrf.Fields.CUSTOMER).value = this.data.siteRequestInfo[twcSrf.Fields.CUSTOMER];
                        }

                        // @@TODO: test only
                        if (DEV) {
                            if (this.data.editMode && !this.data.siteRequestInfo.id) {
                                this.ui.getControl(twcSrf.Fields.CUSTOMER).value = 2;
                            }
                        }

                    }

                } else {
                    // @@NOTE: this is site locator mode
                    this.#sitesTable = new TWCSiteSrfTable(this);
                    this.#sitePanel = twcSiteLocatorPanel.get({ page: this, table: this.#sitesTable, data: this.data.data.srfInfo.sites, tableData: this.data.data.srfInfo.srfs });

                }
            }


            // @@NOTE: the structure is picked at SRF level and copied on all the TME / ATME / FEEDER items (GIE items have their own accommodation)
            //         if we have items already we ask the user to confirm and update them, otherwise we revert to the previous value
            onStructureChange(e) {
                var structure = e.value || null;
                var structureName = e.target.valueObj?.text || '';

                var tables = [];
                var itemsCount = 0;
                core.array.each(TREE_STEP_TYPES, stepType => {
                    var table = this.ui.getControl(`${twcSrfItem.Type}_${stepType}`);
                    if (!table || !table.data?.length) { return; }
                    tables.push({ table: table, stepType: stepType });
                    // @@NOTE: table.data has the flattened rows (child / parent ref rows) we need the srf items only
                    core.array.each(this.getStepItems(table), item => { itemsCount += 1 + (item.relatedItems?.length || 0); });
                })

                if (itemsCount == 0) {
                    this.#srfStructure = structure;
                    return;
                }

                const setItemStructure = (item) => {
                    item[twcSrfItem.Fields.STRUCTURE] = structure;
                    item[twcSrfItem.Fields.STRUCTURE + '_name'] = structureName;
                    item.dirty = true;
                    // @@NOTE: swapItem is the new item of a swapped related item (swappedItem is the old one and must not change)
                    if (item.swapItem) {
                        item.swapItem[twcSrfItem.Fields.STRUCTURE] = structure;
                        item.swapItem[twcSrfItem.Fields.STRUCTURE + '_name'] = structureName;
                    }
                    core.array.each(item.relatedItems || [], ri => { setItemStructure(ri); })
                }

                var confirmed = false;
                var dlg = dialog.confirm(`The structure will be updated on ${itemsCount} SRF item(s) (TME / ATME / Feeders).<br />Do you want to continue?`, () => {
                    confirmed = true;
                    this.#srfStructure = structure;
                    core.array.each(tables, t => {
                        core.array.each(this.getStepItems(t.table), item => { setItemStructure(item); })
                        this.renderStepTable(t.table);
                    })
                    this.dirty = true;
                })
                dlg.dialog.find('#o-dialog_close, #o-dialog_title_x').click(() => {
                    if (confirmed) { return; }
                    this.data.siteRequestInfo[twcSrf.Fields.STRUCTURE] = this.#srfStructure;
                    this.ui.setValue(twcSrf.Fields.STRUCTURE, this.#srfStructure, true);
                })
            }

            // @@IMPORTANT: the collection 'items_<step type>' is what gets saved, it must only have the srf items of the step (TME related items are in 'relatedItems')
            //              table.data has the flattened rows (child rows / grayed out parent rows) so it must never be used as that collection
            getStepItems(table) {
                var stepType = table.id.replace(`${twcSrfItem.Type}_`, '');
                var itemList = `items_${stepType}`;
                if (!this.data.siteRequestInfo[itemList]) {
                    this.data.siteRequestInfo[itemList] = (table.data || []).filter(r => { return !r.parentRef && !r.child; });
                }
                return this.data.siteRequestInfo[itemList];
            }

            // @@IMPORTANT: same logic as FileCabinet\SuiteScripts\OSSMTWC\data\oTWC_srfUI.js: flattenSrfItems any change here needs to be reflected there
            renderStepTable(table) {
                var stepType = table.id.replace(`${twcSrfItem.Type}_`, '');
                var items = this.getStepItems(table);
                if (!TREE_STEP_TYPES.find(st => { return st == stepType; })) {
                    table.render(items, true);
                    return;
                }

                const EXPAND_HTML = '<span class="twc-srf-item-expand" data-collapsed="false">-</span>';
                var rows = [];
                core.array.each(items, item => {
                    delete item.childRow;
                    delete item.expand;
                })

                if (stepType == twcSrfItem.StepType.TME) {
                    core.array.each(items, item => {
                        if (item.relatedItems?.length) { item.expand = EXPAND_HTML; }
                        rows.push(item);
                        core.array.each(item.relatedItems || [], ri => {
                            ri.childRow = true;
                            rows.push(ri);
                        })
                    })

                } else {
                    // @@NOTE: cache the parent rows we already have and load the missing ones (i.e.: item attached to a TME not shown yet)
                    core.array.each(table.data, r => { if (r.parentRef) { this.#srfParentRefs[r[twcSrfItem.Fields.EQUIPMENT_ID]] = r; } })
                    var tmeIds = [];
                    core.array.each(items, item => {
                        var tmeId = item[twcSrfItem.Fields.TME_ID];
                        if (tmeId && tmeIds.indexOf(tmeId.toString()) < 0) { tmeIds.push(tmeId.toString()); }
                    })
                    var missingTmeIds = tmeIds.filter(tmeId => { return !this.#srfParentRefs[tmeId]; });
                    if (missingTmeIds.length > 0) {
                        var res = this.postSync({ action: 'get-srf-parent-refs' }, { tmeIds: missingTmeIds });
                        core.array.each(res.data, r => { this.#srfParentRefs[r[twcSrfItem.Fields.EQUIPMENT_ID]] = r; })
                    }

                    // @@NOTE: no TME (or TME not found) => plain row
                    core.array.each(items, item => {
                        if (!this.#srfParentRefs[item[twcSrfItem.Fields.TME_ID]]) { rows.push(item); }
                    })
                    core.array.each(tmeIds, tmeId => {
                        var parentRef = this.#srfParentRefs[tmeId];
                        if (!parentRef) { return; }
                        parentRef.expand = EXPAND_HTML;
                        rows.push(parentRef);
                        core.array.each(items, item => {
                            if (item[twcSrfItem.Fields.TME_ID] != tmeId) { return; }
                            item.childRow = true;
                            rows.push(item);
                        })
                    })
                }

                table.render(rows, true);
            }

            // @@NOTE: the file is set to Superseded on save (ui/modules/oTWC_siteRequestUtils.js: supersedeSitesSrfFile), a new file (not saved yet) is just removed
            supersedeSRFFile(srfFile, table) {
                if (srfFile.id) {
                    if (!this.data.siteRequestInfo.files_superseded) { this.data.siteRequestInfo.files_superseded = []; }
                    this.data.siteRequestInfo.files_superseded.push({ id: srfFile.id });
                }
                table.data.splice(table.data.indexOf(srfFile), 1);
                table.render(table.data, true);
                this.dirty = true;
            }

            deleteRecord(srfRecord, table) {
                var deleteRecordCollectionName = table.id == twcFile.Type ? 'files_deleted' : 'items_deleted';
                if (srfRecord.delete) {
                    if (srfRecord.id) {
                        if (!this.data.siteRequestInfo[deleteRecordCollectionName]) { this.data.siteRequestInfo[deleteRecordCollectionName] = []; }
                        this.data.siteRequestInfo[deleteRecordCollectionName].push(srfRecord);
                    }
                    if (table.id == twcFile.Type) {
                        table.data.splice(table.data.indexOf(srfRecord), 1);
                        table.render(table.data, true);
                    } else {
                        // @@NOTE: srf items: remove from the collection that gets saved (table.data has the flattened rows)
                        var items = this.getStepItems(table);
                        items.splice(items.indexOf(srfRecord), 1);
                        this.renderStepTable(table);
                    }
                    this.dirty = true
                    return true;
                }
            }


            manageSRFFile(srfFile, table) {
                try {
                    if (!srfFile) { srfFile = {}; }
                    if (this.deleteRecord(srfFile, table)) { return; }

                    var res = this.postSync({ action: 'child-record' }, { srf: this.data.siteRequestInfo, file: srfFile })
                    var form = twcUIPanel.ui(res);
                    form.on('change', e => {
                        if (e.id == 'upload-file') {
                            e.target.readFile(file => {
                                srfFile.fileObject = file;
                                srfFile.name = file.name;
                                form.getControl('name').value = srfFile.name;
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

                    dialog.confirm({ title: 'manage file', message: form.ui, width: '600px', height: '410px' }, () => {
                        try {
                            var obj = form.getValues(true);
                            for (var k in obj) {
                                //if (k == 'name') { continue; }
                                if (obj[k]?.value !== undefined) {
                                    srfFile[k] = obj[k].value;
                                    srfFile[k + '_name'] = obj[k].text;
                                } else {
                                    srfFile[k] = obj[k];
                                }
                            }
                            srfFile.dirty = true;

                            if (!this.data.siteRequestInfo.files) { this.data.siteRequestInfo.files = table.data; }
                            if (this.data.siteRequestInfo.files.indexOf(srfFile) < 0) { this.data.siteRequestInfo.files.push(srfFile); }
                            table.render(this.data.siteRequestInfo.files, true)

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


            manageSRFItem(srfItem, table, mode) {
                try {
                    if (!this.ui.getControl(twcSrf.Fields.CUSTOMER).value) { throw new Error('You need to specify a customer'); }

                    if (!srfItem) { srfItem = {}; }
                    if (this.deleteRecord(srfItem, table)) { return; }

                    srfItem[twcSrfItem.Fields.STEP_TYPE] = table.id.replace('customrecord_twc_srf_itm_', '');

                    // @@NOTE: TME / ATME / FEEDER items take the structure from the SRF so it must be selected first (GIE items pick their own accommodation)
                    if (srfItem[twcSrfItem.Fields.STEP_TYPE] != twcSrfItem.StepType.GIE && !this.data.siteRequestInfo[twcSrf.Fields.STRUCTURE]) {
                        throw new Error('You need to select a structure');
                    }

                    var method = mode || 'open';
                    TWCSpaceRequestItemForm[method](this, srfItem, (i, addAndCopy) => {
                        // @@NOTE: if we have anew item then add it to the collection
                        var items = this.getStepItems(table);
                        if (items.indexOf(srfItem) < 0) { items.push(srfItem); }
                        this.renderStepTable(table);

                        if (addAndCopy) {
                            this.manageSRFItem(copySrfItem(srfItem), table, 'copy');
                        }

                    })

                } catch (error) {
                    dialog.error(error);
                }
            }


            // @@NOTE: submit / re-submit (after feedback issued) => the user must enter a comment, it is stored on the SRF Review record of the iteration
            //         and on the SRF 'Submission Notes' field (see modules/oTWC_srfWorkflowEngine.js: initWorkFlow)
            // @@NOTE: cancel SRF => the user must enter a comment (reason), stored on the SRF 'Submission Notes' preceded by who cancelled it (modules/oTWC_srfWorkflowEngine.js: cancelSrf)
            askCancelComment(callback) {
                var form = twcUI.init({
                    controls: [
                        { type: twcUI.CTRL_TYPE.TEXTAREA, id: 'cancel_comment', width: '100%', rows: 12, mandatory: true, label: 'Please enter the reason for cancelling this SRF' }
                    ]
                });
                dialog.confirm({ title: 'Are you sure you wish to cancel this SRF?', message: form.ui, width: '700px', height: '450px' }, dlg => {
                    try {
                        var comment = (form.getValues().cancel_comment || '').trim();
                        if (!comment) { throw new Error('Please, enter the reason for cancelling the SRF'); }
                        callback(comment);
                    } catch (error) {
                        dialog.error(error);
                        return false;
                    }
                });
            }

            askSubmitComment(callback) {
                var isResubmit = this.data.siteRequestInfo[twcSrf.Fields.SRF_STATUS] == twcUtils.SrfStatus.FeedbackIssued;
                var form = twcUI.init({
                    controls: [
                        {
                            type: twcUI.CTRL_TYPE.TEXTAREA, id: 'submit_comment', width: '100%', rows: 12, mandatory: true,
                            label: isResubmit ? 'Please enter a comment describing the changes made to this SRF' : 'Please enter a comment for this submission'
                        }
                    ]
                });
                var title = isResubmit ? 'Are you sure you wish to re-submit this SRF?' : 'Are you sure you wish to submit this SRF?';
                dialog.confirm({ title: title, message: form.ui, width: '700px', height: '450px' }, dlg => {
                    try {
                        var comment = (form.getValues().submit_comment || '').trim();
                        if (!comment) { throw new Error('Please, enter a comment'); }
                        callback(comment);
                    } catch (error) {
                        dialog.error(error);
                        return false;
                    }
                });
            }

            async onSave(e) {
                // @@NOTE: id of the SRF once created (1st save call creates it in Draft), so on an error the user is taken to it instead of a blank form
                //         (client issue: after a stuck save the user refreshed, got a blank form and the SRF was already there in Draft)
                var savedSrfId = this.data.siteRequestInfo.id;
                var isNewSrf = !savedSrfId;
                try {
                    if (!this.dirty) { if (!confirm('The record has not changed, are you sure you want to submit it anyway?')) { return; } }

                    if (this.data.siteRequestInfo[twcSrf.Fields.SRF_STATUS] == twcUtils.SrfStatus.SRFCancelled && !this.data.siteRequestInfo.id) {
                        this.dirty = false;
                        location.href = core.url.script('otwc_spacerequest_sl');
                        return;
                    }

                    if (this.data.siteRequestInfo[twcSrf.Fields.SRF_STATUS] != twcUtils.SrfStatus.SRFCancelled) {
                        // @@NOTE: we use getValues just to detect missing mandatory fields
                        this.ui.getValues();

                        if (!DEV) {
                            if (!this.ui.getControl(twcFile.Type)?.data.length) { throw new Error('You need to attach at least one file'); }
                        }

                        var srfItemsCount = 0;
                        for (var k in twcEquipment.StepType) {
                            // @@NOTE: exclude the grayed out parent rows (not part of the SRF) and the TME related items (child rows)
                            srfItemsCount += (this.ui.getControl(`${twcSrfItem.Type}_${twcEquipment.StepType[k]}`)?.data.filter(r => { return !r.parentRef && !r.child; }).length || 0);
                        }
                        if (srfItemsCount == 0) { throw new Error(`You need to specify at least one item`); }
                    }

                    this.wait();
                    this.waitMessage('saving SRF, this may take few moments...', 0);

                    var res = await this.post({ action: 'save' }, this.data.siteRequestInfo);
                    // @@NOTE: the server saves in stages (ui/modules/oTWC_siteRequestUtils.js: saveSiteSrf), a stage is posted again when it runs out of units (it carries on where it stopped)
                    //         guard: a stage returned too many times in a row is stuck, stop instead of spinning forever
                    const MAX_STAGE_REPEATS = 25;
                    var lastStage = null; var stageRepeats = 0;
                    while (res.keepSaving) {
                        if (res.id) { savedSrfId = res.id; }
                        console.log(res.keepSaving);
                        if (res.keepSaving.stage == lastStage) {
                            stageRepeats++;
                            if (stageRepeats >= MAX_STAGE_REPEATS) { throw new Error(`The SRF could not be saved, the save did not progress (${res.keepSaving.stageName}). Please contact Towercom.`); }
                        } else {
                            lastStage = res.keepSaving.stage; stageRepeats = 0;
                        }
                        this.waitMessage(res.keepSaving.stageName, res.keepSaving.stage.percentOf(res.keepSaving.stageCount));
                        res = await this.post({ action: 'save' }, res);
                    }

                    this.dirty = false;

                    if (res.errors && res.errors.length > 0) {
                        var errorMsg = `Some error occurred while saving:<ul class="twc">`;
                        core.array.each(res.errors, err => {
                            errorMsg += `<li><b>${err.stage}</b><br>${err.error}</li>`;
                        })
                        errorMsg += '</ul>';
                        await dialog.errorAsync(errorMsg);
                    }

                    location.href = core.url.script('otwc_spacerequest_sl', { recId: res.id });

                } catch (error) {
                    if (isNewSrf && savedSrfId) {
                        // @@NOTE: the SRF was created (Draft) before the error: open it, so it can be checked and submitted (no duplicate SRF from saving the blank form again)
                        await dialog.errorAsync(`${error.message || error.error || error}<br><br>The SRF has been saved as <b>Draft</b>, it will now be opened: check it and submit it again.`);
                        this.dirty = false;
                        location.href = core.url.script('otwc_spacerequest_sl', { recId: savedSrfId });
                        return;
                    }
                    await dialog.errorAsync(error);
                } finally {
                    this.waitClose();
                }

            }

        }

        return {

            init: function () {
                twcPageBase.init(new TWCSpaceRequestPage())
            }


        }
    });



