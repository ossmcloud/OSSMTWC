
/**
 * @NApiVersion 2.1
 * @NModuleScope public
 */
define(['SuiteBundles/Bundle 548734/O/core.js', 'SuiteBundles/Bundle 548734/O/core.sql.js', 'SuiteBundles/Bundle 548734/O/data/rec.utils.js', '../../data/oTWC_utils.js', '../../data/oTWC_site.js', '../../data/oTWC_srf.js', '../../data/oTWC_srfItem.js', '../../data/oTWC_srfUI.js', '../../data/oTWC_file.js', '../../O/oTWC_nsFileUtils.js', '../../data/oTWC_config.js', '../../O/controls/oTWC_ui_ctrl.js', '../../data/oTWC_equipmentLib.js', '../../data/oTWC_equipAction.js', '../../data/oTWC_safAction.js', '../../data/oTWC_equipmentUI.js', '../../data/oTWC_equipment.js', '../../modules/oTWC_srfWorkflowEngine.js', '../../data/oTWC_srfReview.js'],
    (core, coreSQL, recu, twcUtils, twcSite, twcSrf, twcSrfItem, twcSrfUI, twcFile, nsFileUtils, twcConfig, twcUI, twcEqLib, twcEqAct, twcSafAction, twcEquipmentUI, twcEquipment, twcSrfWorkflowEngine, twcSrfReview) => {

        function renderSiteLocatorPanel(userInfo, featureId) {
            var html = `
                <script async defer src="https://maps.googleapis.com/maps/api/js?key=${twcConfig.cfg().GOOGLE_API_KEY}&loading=async"></script>
                <div style="max-height: 60vh; overflow: hidden;">
                <div id="site-finder-table" class="twc-div-table-t">
                    <div class="twc-border" style="width: 50%;">
                        <div id="twc-google-map-container" class="twc-animate-height">
                            
                        </div>
                    </div>
                    <div class="twc-border">
                        <div id="twc-google-map-filters"  class="twc-animate-height" style="max-height: 59vh; overflow: auto;">
                            <h3 class="twc">Space Request</h3>
                            <div class="twc-div-table-r">
                                <div>
                                    {FILTER_NAME}
                                </div>
                                <div>
                                    {FILTER_SRF_ID}
                                    {FILTER_SRF_STATUS}
                                </div>
                                <div>
                                    {FILTER_SRF_CUSTOMER}
                                    {FILTER_SRF_SUBMITTED_BY}
                                </div>
                                <div>
                                    {FILTER_COUNTIES}
                                </div>
                                
                            </div>

                            <h3 class="twc">Filter by Location</h3>
                            <div class="twc-div-table-r">
                                <div>
                                    {FILTER_LAT} {FILTER_LNG} {FILTER_RADIUS}
                                </div>
                            </div>


                            <h3 class="twc">Actions</h3>
                            <div class="twc-div-table-r">
                                <div>
                                    {ACTION_CLEAR_FILTERS}
                                    
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>`;

            html = html.replace('{FILTER_NAME}', twcUI.render({ type: twcUI.CTRL_TYPE.DROPDOWN, label: 'Name', width: '50%', id: 'site_id', noEmpty: true, dataSource: twcUtils.getSiteNames(userInfo) }));
            html = html.replace('{FILTER_SRF_ID}', twcUI.render({ type: twcUI.CTRL_TYPE.DROPDOWN, label: 'SRF ID', width: 'calc(25% - 2px)', multiSelect: true, id: 'record_id', noEmpty: true, dataSource: twcUtils.getSrfIds() }));
            html = html.replace('{FILTER_SRF_STATUS}', twcUI.render({ type: twcUI.CTRL_TYPE.DROPDOWN, label: 'SRF STATUS', width: 'calc(25% - 2px)', multiSelect: true, id: twcSrf.Fields.SRF_STATUS, noEmpty: true, dataSource: twcUtils.getSrfStatus() }));
            html = html.replace('{FILTER_SRF_CUSTOMER}', twcUI.render({ type: twcUI.CTRL_TYPE.DROPDOWN, label: 'Customer', width: 'calc(25% - 2px)', multiSelect: true, id: twcSrf.Fields.CUSTOMER, noEmpty: true, dataSource: twcUtils.getCustomers(userInfo), noAutoSelect: true }));
            html = html.replace('{FILTER_SRF_SUBMITTED_BY}', twcUI.render({ type: twcUI.CTRL_TYPE.DROPDOWN, label: 'Submitter Company', width: 'calc(25% - 2px)', multiSelect: true, id: 'cust_submit_by_company', noEmpty: true, dataSource: twcUtils.getCompaniesSrf(userInfo), noAutoSelect: true }));
            html = html.replace('{FILTER_COUNTIES}', twcUI.render({ type: twcUI.CTRL_TYPE.DROPDOWN, label: 'County', width: '50%', multiSelect: true, id: twcSite.Fields.ADDRESS_COUNTY, noEmpty: true, dataSource: twcUtils.getCounties() }));


            html = html.replace('{FILTER_LAT}', twcUI.render({ type: twcUI.CTRL_TYPE.NUMBER, label: 'Latitude', id: 'twc-coord-latitude', width: '250px' }));
            html = html.replace('{FILTER_LNG}', twcUI.render({ type: twcUI.CTRL_TYPE.NUMBER, label: 'Longitude', id: 'twc-coord-longitude', width: '250px' }));
            html = html.replace('{FILTER_RADIUS}', twcUI.render({ type: twcUI.CTRL_TYPE.NUMBER, label: 'Radius (Km)', id: 'twc-coord-radius', value: 5, width: '75px', min: 5, max: 300 }));

            html = html.replace('{ACTION_CLEAR_FILTERS}', twcUI.render({ type: twcUI.CTRL_TYPE.BUTTON, value: 'Clear Filters', id: 'twc-action-clear-filter' }));


            return html;
        }

        function getEquipment(options) {
            var fields = twcEquipmentUI.getInventoryTableFields();
            var fieldsSql = '';
            fields.map(f => {
                if (f.field == twcEquipment.Fields.INFRASTRUCTURE || f.field == twcEquipment.Fields.EQUIPMENT_INSTALL_STATUS || f.field == twcEquipment.Fields.CUSTOMER || f.field == twcEquipment.Fields.EQUIPMENT_TYPE) {
                    fieldsSql += `BUILTIN.DF(eq.${f.field}) as ${f.field}_name, eq.${f.field}, `
                } else {
                    fieldsSql += `eq.${f.field}, `
                }
            });

            // @@IMPORTANT: equipment that can be picked for Remove / Swap (client rules, Issue 307 rev. 2, same for both):
            //                  - ALL Licenced equipment is listed (a swap no longer requires the equipment to be Installed)
            //                  - each row gets pick_blocked / pick_warn / pick_note (getPickInfoSql / applyPickInfo): blocked rows are shown but cannot be picked,
            //                    warnings (never installed) are confirmed by the user (ui/js/oTWC_spaceRequest.js: pickEquipment)
            //              the same equipment picked twice on the SRF being edited is excluded client side (ui/js/oTWC_spaceRequest.js: pickEquipment)
            //              and everything is checked again on save (validateSrfEquipmentPicks)
            //              the parent TME picker (ATME install) uses this function with reqType Install: no filter
            var isRemoveSwap = options.reqType == twcSrfItem.RequestType.REMOVE || options.reqType == twcSrfItem.RequestType.SWAP;
            var removeFilter = '';
            var pickInfoSql = '';
            if (isRemoveSwap) {
                removeFilter = `and    eq.${twcEquipment.Fields.EQUIPMENT_LICENCE_STATUS} = ${twcUtils.EqLicenseStatus.Licenced}`;
                pickInfoSql = `${getPickInfoSql('eq.id')},`;
            }

            // @@NOTE: TME / ATME / FEEDER are filtered by the structure selected on the SRF (the client does not pass it for GIE)
            var structureFilter = '';
            if (options.structure) {
                structureFilter = `and    eq.${twcEquipment.Fields.INFRASTRUCTURE} = ${parseInt(options.structure)}`;
            }

            // @@NOTE: feeder type name: feeders show the feeder type under the picker 'Type' column (ui/js/oTWC_spaceRequest.js: pickEquipment)
            //         the equipment type name is still returned as it is (copied on the SRF item when picked)
            var sql = `
                    select  eq.id, ${fieldsSql},
                            ${twcEquipment.Fields.DESCRIPTION},  
                            ${twcEquipment.Fields.PARENT_TME_ID}, BUILTIN.DF(${twcEquipment.Fields.PARENT_TME_ID}) as ${twcEquipment.Fields.PARENT_TME_ID}_name,
                            eq.${twcEquipment.Fields.TME_GROUP},
                            eq.${twcEquipment.Fields.MODIFIED_ANTENNA_LOCATION}, BUILTIN.DF(eq.${twcEquipment.Fields.MODIFIED_ANTENNA_LOCATION}) as ${twcEquipment.Fields.MODIFIED_ANTENNA_LOCATION}_name,
                            eq.${twcEquipment.Fields.GIE_LOCATION},
                            BUILTIN.DF(eq.${twcEquipment.Fields.FEEDER_TYPE}) as ${twcEquipment.Fields.FEEDER_TYPE}_name,
                            ${pickInfoSql}

                    from    ${twcEquipment.Type} eq
                    left join customrecord_twc_infra infra on infra.id = eq.custrecord_twc_equip_str
                    where  eq.custrecord_twc_equip_customer = ${parseInt(options.customer) || 0}
                    and    eq.custrecord_twc_equip_class = ${parseInt(options.eqClass) || 0}
                    and    (eq.custrecord_twc_equip_site = ${parseInt(options.site) || 0} or infra.custrecord_twc_infra_site = ${parseInt(options.site) || 0})
                    ${structureFilter}
                    ${removeFilter}
                    order by eq.name
                `
            // @@NOTE: left join on the infrastructure + equipment site: GIE may have no infrastructure (it used to be an inner join, so those GIE could never be picked)

            var rows = coreSQL.run(sql);
            if (isRemoveSwap) {
                core.array.each(rows, r => { applyPickInfo(r, r[twcEquipment.Fields.EQUIPMENT_INSTALL_STATUS]); });
            }
            return rows;
        }

        // @@IMPORTANT: Issue 307 - can a Licenced equipment be picked for Remove / Swap (client rules, same for both):
        //                  blocked: an open removal EA (Remove / Swap Unlicence in Pending, Already Removed, Never Installed) on any SRF
        //                           a Pending install EA (Licence / Swap Licence) with a SAF action (not Detached): outstanding SAF, the user must contact TL
        //                  warning: never installed (Pending install EA with no SAF action, or install status Not Installed): selectable, on save
        //                           the install EA is Released and the removal EA is Never Installed (saveEqAction)
        //              used by the picker (getEquipment) and the save validation (validateSrfEquipmentPicks) so they always agree
        //              getPickInfoSql: the sub-select columns for the equipment expression eqIdSql (e.g. 'eq.id'), applyPickInfo: sets pick_blocked / pick_warn ('T'/'F') and pick_note
        function getPickInfoSql(eqIdSql) {
            var removalTypes = `${twcUtils.EqActionType.Unlicence}, ${twcUtils.EqActionType.SwapUnlicence}`;
            var installTypes = `${twcUtils.EqActionType.Licence}, ${twcUtils.EqActionType.SwapLicence}`;
            var openRemoval = `${twcUtils.EqActionStatus.Pending}, ${twcUtils.EqActionStatus.AlreadyRemoved}, ${twcUtils.EqActionStatus.NeverInstalled}`;
            return `
                (select count(*) from ${twcEqAct.Type} x where x.${twcEqAct.Fields.EA_EQUIPMENT} = ${eqIdSql} and x.${twcEqAct.Fields.EA_TYPE} in (${removalTypes}) and x.${twcEqAct.Fields.EA_STATUS} in (${openRemoval})) as pick_open_removals,
                (select max(s.name) from ${twcEqAct.Type} x join ${twcSrf.Type} s on s.id = x.${twcEqAct.Fields.EA_SRF}
                    where x.${twcEqAct.Fields.EA_EQUIPMENT} = ${eqIdSql} and x.${twcEqAct.Fields.EA_TYPE} in (${removalTypes}) and x.${twcEqAct.Fields.EA_STATUS} in (${openRemoval})) as pick_removal_srf,
                (select count(*) from ${twcEqAct.Type} x where x.${twcEqAct.Fields.EA_EQUIPMENT} = ${eqIdSql} and x.${twcEqAct.Fields.EA_TYPE} in (${installTypes}) and x.${twcEqAct.Fields.EA_STATUS} = ${twcUtils.EqActionStatus.Pending}) as pick_pending_installs,
                (select count(*) from ${twcEqAct.Type} x join customrecord_twc_saf_action sa on sa.custrecord_twc_saf_a_ea = x.id
                    where x.${twcEqAct.Fields.EA_EQUIPMENT} = ${eqIdSql} and x.${twcEqAct.Fields.EA_TYPE} in (${installTypes}) and x.${twcEqAct.Fields.EA_STATUS} = ${twcUtils.EqActionStatus.Pending}
                    and sa.custrecord_twc_saf_a_status != ${twcUtils.SafActionStatus.Detached}) as pick_install_safs,
                (select max(sf.name) from ${twcEqAct.Type} x join customrecord_twc_saf_action sa on sa.custrecord_twc_saf_a_ea = x.id join customrecord_twc_saf sf on sf.id = sa.custrecord_twc_saf_a_saf
                    where x.${twcEqAct.Fields.EA_EQUIPMENT} = ${eqIdSql} and x.${twcEqAct.Fields.EA_TYPE} in (${installTypes}) and x.${twcEqAct.Fields.EA_STATUS} = ${twcUtils.EqActionStatus.Pending}
                    and sa.custrecord_twc_saf_a_status != ${twcUtils.SafActionStatus.Detached}) as pick_install_saf
            `;
        }
        function applyPickInfo(row, installStatus) {
            row.pick_blocked = 'F'; row.pick_warn = 'F'; row.pick_note = '';
            if (parseInt(row.pick_open_removals) > 0) {
                row.pick_blocked = 'T';
                row.pick_note = `already selected for removal / swap${row.pick_removal_srf ? ` on ${row.pick_removal_srf}` : ''}`;
            } else if (parseInt(row.pick_install_safs) > 0) {
                row.pick_blocked = 'T';
                row.pick_note = `there is an outstanding SAF${row.pick_install_saf ? ` (${row.pick_install_saf})` : ''} against this equipment, please contact TL`;
            } else if (parseInt(row.pick_pending_installs) > 0 || installStatus == twcUtils.EqInstallStatus.NotInstalled) {
                row.pick_warn = 'T';
                row.pick_note = 'this equipment was never installed';
            }
            return row;
        }

        // @@NOTE: server side check of the equipment picked for Remove / Swap on NEW SRF items (same rules as getEquipment: getPickInfoSql / applyPickInfo), runs before anything is saved
        //         the equipment picked directly: Licenced, not blocked, not picked twice
        //         the related equipment (ATME / Feeders following a removed / swapped TME): only the 'outstanding SAF' rule, so an install EA a SAF is working on is never released
        //         (a swap no longer requires the equipment to be Installed, Issue 307 rev. 2)
        function validateSrfEquipmentPicks(payload) {
            var picks = []; var related = [];
            core.array.each(Object.values(twcSrfItem.StepType), stepType => {
                core.array.each(payload[`items_${stepType}`] || [], item => {
                    if (item.id) { return; }
                    var reqType = item[twcSrfItem.Fields.REQUEST_TYPE];
                    if (reqType != twcSrfItem.RequestType.REMOVE && reqType != twcSrfItem.RequestType.SWAP) { return; }
                    var eqId = parseInt((reqType == twcSrfItem.RequestType.SWAP) ? item.swappedItem?.[twcSrfItem.Fields.EQUIPMENT_ID] : item[twcSrfItem.Fields.EQUIPMENT_ID]);
                    if (eqId) { picks.push({ eqId: eqId, reqType: reqType }); }
                    core.array.each(item.relatedItems || [], ri => {
                        var riEqId = parseInt(ri[twcSrfItem.Fields.EQUIPMENT_ID]);
                        if (riEqId && !ri.id) { related.push(riEqId); }
                    });
                });
            });
            if (picks.length == 0 && related.length == 0) { return; }

            var eqIds = picks.map(p => { return p.eqId; });
            var dup = eqIds.find((id, idx) => { return eqIds.indexOf(id) != idx; });
            var allIds = eqIds.concat(related);

            var eqInfo = coreSQL.run(`
                select  eq.id, eq.name,
                        eq.${twcEquipment.Fields.EQUIPMENT_LICENCE_STATUS} as licence_status,
                        eq.${twcEquipment.Fields.EQUIPMENT_INSTALL_STATUS} as install_status,
                        ${getPickInfoSql('eq.id')}
                from    ${twcEquipment.Type} eq
                where   eq.id in (${allIds.join(',')})
            `);
            core.array.each(eqInfo, eq => { applyPickInfo(eq, eq.install_status); });

            var errors = [];
            if (dup) { errors.push(`equipment <b>${eqInfo.find(e => { return e.id == dup; })?.name || dup}</b> is selected more than once`); }
            core.array.each(picks, p => {
                var eq = eqInfo.find(e => { return e.id == p.eqId; });
                if (!eq) { errors.push(`equipment ${p.eqId} not found`); return; }
                if (eq.licence_status != twcUtils.EqLicenseStatus.Licenced) { errors.push(`equipment <b>${eq.name}</b> is not Licenced`); }
                if (eq.pick_blocked == 'T') { errors.push(`equipment <b>${eq.name}</b>: ${eq.pick_note}`); }
            });
            core.array.each(related, eqId => {
                var eq = eqInfo.find(e => { return e.id == eqId; });
                if (eq && parseInt(eq.pick_install_safs) > 0) { errors.push(`related equipment <b>${eq.name}</b>: there is an outstanding SAF${eq.pick_install_saf ? ` (${eq.pick_install_saf})` : ''} against this equipment, please contact TL`); }
            });
            if (errors.length > 0) { throw new Error(`The equipment selected for removal / swap is not valid:<br />${errors.join('<br />')}`); }
        }
        function getEquipmentChildren(options) {
            var fields = twcEquipmentUI.getInventoryTableFields();
            var fieldsSql = '';
            fields.map(f => { fieldsSql += `eq.${f.field}, ` });
            var sql = `
                    select  eq.id as ${twcSrfItem.Fields.EQUIPMENT_ID}, eq.name as ${twcSrfItem.Fields.EQUIPMENT_ID}_name, ${fieldsSql}, 
                            eq.${twcEquipment.Fields.EQUIPMENT_CLASS} as ${twcSrfItem.Fields.STEP_TYPE}, BUILTIN.DF(eq.${twcEquipment.Fields.EQUIPMENT_CLASS}) as ${twcSrfItem.Fields.STEP_TYPE}_name,
                            eq.${twcEquipment.Fields.EQUIPMENT_TYPE} as ${twcSrfItem.Fields.ITEM_TYPE},BUILTIN.DF(eq.${twcEquipment.Fields.EQUIPMENT_TYPE}) as ${twcSrfItem.Fields.ITEM_TYPE}_name,
                            eq.${twcEquipment.Fields.MAKE} ${twcSrfItem.Fields.MAKE},
                            eq.${twcEquipment.Fields.MODEL} as ${twcSrfItem.Fields.MODEL},
                            eq.${twcEquipment.Fields.DESCRIPTION} as ${twcSrfItem.Fields.DESCRIPTION},
                            eq.${twcEquipment.Fields.HEIGHT_ON_TOWER_M} as ${twcSrfItem.Fields.HEIGHT_ON_TOWER},
                            eq.${twcEquipment.Fields.LENGTH_MM} as ${twcSrfItem.Fields.LENGTH_MM},
                            eq.${twcEquipment.Fields.WIDTH_MM} as ${twcSrfItem.Fields.WIDTH_MM},
                            eq.${twcEquipment.Fields.HEIGHTDEPTH_MM} as ${twcSrfItem.Fields.DEPTH_MM},
                            eq.${twcEquipment.Fields.WEIGHT_KG} as ${twcSrfItem.Fields.WEIGHT_KG},
                            eq.${twcEquipment.Fields.INVENTORY_FLAG} as ${twcSrfItem.Fields.INVENTORY_FLAG},
                            eq.${twcEquipment.Fields.FEEDER_TYPE} as ${twcSrfItem.Fields.FEEDER_TYPE},BUILTIN.DF(eq.${twcEquipment.Fields.FEEDER_TYPE}) as ${twcSrfItem.Fields.FEEDER_TYPE}_name,
                            eq.${twcEquipment.Fields.PARENT_TME_ID} as ${twcSrfItem.Fields.TME_ID}, BUILTIN.DF(eq.${twcEquipment.Fields.PARENT_TME_ID}) as ${twcSrfItem.Fields.TME_ID}_name,
                            eq.${twcEquipment.Fields.MODIFIED_ANTENNA_LOCATION} as ${twcSrfItem.Fields.MODIFIED_ANTENNA_LOCATION}, BUILTIN.DF(eq.${twcEquipment.Fields.MODIFIED_ANTENNA_LOCATION}) as ${twcSrfItem.Fields.MODIFIED_ANTENNA_LOCATION}_name,
                            eq.${twcEquipment.Fields.GIE_LOCATION} as ${twcSrfItem.Fields.GIE_LOCATION},

                    from    ${twcEquipment.Type} eq
                    left join   customrecord_twc_infra infra on infra.id = eq.custrecord_twc_equip_str
                    where  eq.custrecord_twc_equip_parent_tme_id = ${options.eq}
                    order by eq.name
                `
            return coreSQL.run(sql);
        }

        function getAssignToEmployees(options) {
            return coreSQL.run(`
                select  id as value, entityid as text, custentity_twc_can_execute_pack as can_execute_pack
                from    employee
                where   isinactive = 'F'
                order by entityid
            `);
        }



        var _savingErrors = [];
        const SAVE_MIN_UNITS = 150;
        function saveSiteSrf_validateUnits(customLimit) {
            if (core.env.units() < (customLimit || SAVE_MIN_UNITS)) {
                throw new Error('KEEP_SAVING');
            }
        }
        function saveSiteSrf(userInfo, payload) {
            try {
                // @@NOTE: an SRF cannot be cancelled by saving it with status 'SRF Cancelled', cancellation has its own action (permission check + clean-up)
                //         post 'cancel-srf' => oTWC_srfWorkflowEngine.js: cancelSrf
                if (payload[twcSrf.Fields.SRF_STATUS] == twcSrf.Status.SRFCancelled) { throw new Error('Use the "Cancel SRF" button to cancel an SRF'); }
                // @@NOTE: 1st call only (nothing saved yet): equipment picked for remove / swap must still be valid
                if (!payload.keepSaving) { validateSrfEquipmentPicks(payload); }
                var submitInfo = {};
                submitInfo[twcSrf.Type] = { id: payload.id, fields: [], values: [] };
                for (var k in payload) {
                    if (k == 'id') { continue; }
                    // @@NOTE: fields with '___' means they are linked record fields, we first update the site info, then the linked records
                    var fieldPath = k.split('___');
                    if (fieldPath.length == 1) {

                        var fValue = payload[k];
                        if (fValue && fValue.length == 10 && fValue.split('-').length == 3) { fValue = twcUtils.fromJsToNs(fValue); }

                        submitInfo[twcSrf.Type].fields.push(k);
                        submitInfo[twcSrf.Type].values.push(fValue)
                    }
                }

                if (!payload.keepSaving) {
                    if (payload.id) {
                        recu.submit(twcSrf.Type, payload.id, submitInfo[twcSrf.Type].fields, submitInfo[twcSrf.Type].values);

                    } else {
                        var newSrf = twcSrf.get();
                        newSrf.sRFStatus = twcSrf.Status.Draft;
                        newSrf.sRFRequestedDate = (new Date()).addHours(12);    // @@NOTE: to account for the GMT difference of US servers
                        newSrf.sRFSubmittedBy = userInfo.profile || null;
                        // @@NOTE: default licence mechanism (the field is employee only, so customers / contractors never send it); overridden below if in the payload
                        newSrf.licenceMechanism = twcUtils.SrfLicenceMechanism.Online;
                        core.array.each(submitInfo[twcSrf.Type].fields, (field, idx) => {
                            if (!newSrf.hasField(field)) { return; }
                            newSrf.set(field, submitInfo[twcSrf.Type].values[idx]);
                        })

                        payload.id = newSrf.save();
                    }

                    payload.keepSaving = { stage: 1, stageCount: 8, stageName: 'saving files...', errors: [] };
                    return payload;
                }

                if (payload.keepSaving.stage == 1) {
                    saveSiteSrfFile(payload);
                    payload.keepSaving.stage = 2;
                    payload.keepSaving.stageName = 'preparing to save items...';
                    payload.keepSaving.errors.push(..._savingErrors);
                    return payload;
                }
                if (payload.keepSaving.stage == 2) {
                    deleteSitesSrfItem(payload.items_deleted, payload);
                    // @@NOTE: client request (NEXUS permissions): SRF files are never deleted from NEXUS (deleteSitesSrfFile no longer called), they are set to Superseded
                    if (payload.files_deleted?.length > 0) { throw new Error('SRF files cannot be deleted from NEXUS, set them to Superseded instead'); }
                    supersedeSitesSrfFile(payload);
                    payload.keepSaving.stage = 3;
                    payload.keepSaving.stageName = 'saving items (TME)...';
                    payload.keepSaving.errors.push(..._savingErrors);
                    return payload;
                }
                if (payload.keepSaving.stage == 3) {
                    saveSiteSrfItems(payload, payload[`items_${twcSrfItem.StepType.TME}`] || []);
                    payload.keepSaving.stage = 4;
                    payload.keepSaving.stageName = 'saving items (ATME)...';
                    payload.keepSaving.errors.push(..._savingErrors);
                    return payload;
                }
                if (payload.keepSaving.stage == 4) {
                    saveSiteSrfItems(payload, payload[`items_${twcSrfItem.StepType.ATME}`] || []);
                    payload.keepSaving.stage = 5;
                    payload.keepSaving.stageName = 'saving items (GIE)...';
                    payload.keepSaving.errors.push(..._savingErrors);
                    return payload;
                }
                if (payload.keepSaving.stage == 5) {
                    saveSiteSrfItems(payload, payload[`items_${twcSrfItem.StepType.GIE}`] || []);
                    payload.keepSaving.stage = 6;
                    payload.keepSaving.stageName = 'saving items (FEEDERS)...';
                    payload.keepSaving.errors.push(..._savingErrors);
                    return payload;
                }
                if (payload.keepSaving.stage == 6) {
                    saveSiteSrfItems(payload, payload[`items_${twcSrfItem.StepType.FEEDER}`] || []);
                    payload.keepSaving.stage = 7;
                    payload.keepSaving.stageName = 'finalizing...';
                    payload.keepSaving.errors.push(..._savingErrors);
                    return payload;
                }
                if (payload.keepSaving.stage == 7) {
                    // @@NOTE: client issue (SRF submit spinning for minutes, SRF left in Draft): this stage required 930 units (saveSiteSrf_validateUnits(930), the worst case:
                    //         150 equipment actions) but it always runs alone in its own request and every request first spends units on the user info / access checks
                    //         (suiteLet.post): with less than 930 left it threw KEEP_SAVING, the page posted the same stage again and again, forever (the SRF stayed in Draft)
                    //         retrying can never give more units, so no unit check here: initEquipment checks the units it needs against the units left
                    //         (modules/oTWC_srfWorkflowEngine.js) and throws a clear error before saving anything if the SRF is too big
                    core.logDebug('SAVE-SRF-STAGE-7', `units: ${core.env.units()}`);

                    if (payload.submitOnSave) {
                        submitSiteSrf(userInfo, { srf: payload.id, submitComment: payload.submitComment });
                    } else {
                        var s = recu.lookUp(twcSrf.Type, payload.id, twcSrf.Fields.SRF_STATUS).value;
                        if (s == twcSrf.Status.Submitted || s == twcSrf.Status.UnderReview || s == twcSrf.Status.FeedbackIssued || s == twcSrf.Status.Resubmitted) {
                            twcSrfWorkflowEngine.initEquipment({ srf: payload.id });
                        }
                    }
                    payload.keepSaving.stage = 8;
                    payload.keepSaving.stageName = 'almost there...';
                    payload.keepSaving.errors.push(..._savingErrors);
                    return payload;
                }



                return { id: payload.id, errors: payload.keepSaving.errors };

            } catch (error) {
                core.logError('SAVE-SRF-ERROR', error.message);
                if (error.message.indexOf('KEEP_SAVING') < 0) {
                    core.logError('SAVE-SRF-STACK', error.stack);
                    throw error;
                }
                return payload;
            }
        }
        function saveSiteSrfItems(payload, items, parentItem) {
            core.logDebug('SAVE-SRF-ITEMS-START', `Stage: ${payload.keepSaving?.stage || 'NONE'} - Units Starts: ${core.env.units()}`);
            core.array.each(items, item => {
                saveSiteSrfItem(item, payload, parentItem);
            })
            core.array.each(items, item => {
                saveEqActions(item, payload);
            });

            core.array.each(items, item => {
                if (item.relatedItems) {
                    saveSiteSrfItems(payload, item.relatedItems, item);
                }
                if (item.relatedItemsDelete) {
                    deleteSitesSrfItem(item.relatedItemsDelete, payload);
                }
            })
            core.logDebug('SAVE-SRF-ITEMS-END', `Stage: ${payload.keepSaving?.stage || 'NONE'} - Units End: ${core.env.units()}`);
        }

        function saveEqActions(item, payload) {
            try {
                // @@NOTE: equipment action are only created when the SRF Item is created
                //         this is because no value can be changed from the SRF form 
                //         when a draft SRF item is edited the request type cannot change 
                //         once submitted / workflow started it cannot be edited either, only status changes
                if (!item.isNew) { return; }

                if (item.ss_actionSaved) { return; }

                var requestType = item[twcSrfItem.Fields.REQUEST_TYPE];

                var equipmentId = item[twcSrfItem.Fields.EQUIPMENT_ID];
                if (requestType == twcSrfItem.RequestType.SWAP && item.swappedItem) {
                    equipmentId = item.swappedItem[twcSrfItem.Fields.EQUIPMENT_ID];
                }

                var eqActionType = null;
                if (requestType == twcSrfItem.RequestType.SWAP) {
                    // SWAP (REMOVE + INSTALL)
                    eqActionType = twcUtils.EqActionType.SwapUnlicence;
                } else if (requestType == twcSrfItem.RequestType.INSTALL) {
                    eqActionType = twcUtils.EqActionType.Licence;
                } else {
                    eqActionType = twcUtils.EqActionType.Unlicence;
                }

                saveEqAction(item, payload, equipmentId, eqActionType)
                // SWAP (REMOVE + INSTALL)
                if (requestType == twcSrfItem.RequestType.SWAP) { saveEqAction(item, payload, null, twcUtils.EqActionType.SwapLicence); }

            } catch (e) {
                _savingErrors.push({
                    stage: 'Saving Equipment Action',
                    error: e.message,
                    stack: e.stack,
                    reference: {
                        type: twcSrfItem.Type,
                        id: item.id,
                    }
                })
            } finally {
                item.ss_actionSaved = true;
            }
            saveSiteSrf_validateUnits();
        }
        function saveEqAction(item, payload, equipmentId, requestType) {
            // @@NOTE: removing (or swapping out, Issue 307 rev. 2) equipment that is not on site: the EA is not Pending so it can never be picked by a SAF
            //              install status Not Installed => EA 'Never Installed', Removed => EA 'Already Removed'
            //         never installed: the Pending install EA of its original licence is Released (oTWC_srfWorkflowEngine.js: releasePendingInstallEa)
            var eaStatus = twcUtils.EqActionStatus.Pending;
            if ((requestType == twcUtils.EqActionType.Unlicence || requestType == twcUtils.EqActionType.SwapUnlicence) && equipmentId) {
                var installStatus = coreSQL.first(`select ${twcEquipment.Fields.EQUIPMENT_INSTALL_STATUS} as s from ${twcEquipment.Type} where id = ${parseInt(equipmentId)}`)?.s;
                if (installStatus == twcUtils.EqInstallStatus.NotInstalled) {
                    eaStatus = twcUtils.EqActionStatus.NeverInstalled;
                } else if (installStatus == twcUtils.EqInstallStatus.Removed) {
                    eaStatus = twcUtils.EqActionStatus.AlreadyRemoved;
                }
            }

            var eqAction = twcEqAct.get();
            eqAction.set(twcEqAct.Fields.EA_SRF, payload.id)
            eqAction.set(twcEqAct.Fields.EA_SRF_ITEM, item.id)
            eqAction.set(twcEqAct.Fields.EA_EQUIPMENT, equipmentId)
            eqAction.set(twcEqAct.Fields.EA_TYPE, requestType);
            eqAction.set(twcEqAct.Fields.EA_STATUS, eaStatus);
            eqAction.save();

            if (eaStatus == twcUtils.EqActionStatus.NeverInstalled) { twcSrfWorkflowEngine.releasePendingInstallEa(equipmentId); }
        }


        function saveSiteSrfItem(item, payload, parentItem) {
            if (!item.dirty) { return; }
            if (item.ss_saved) { return; }

            try {
                if (parentItem) {
                    // @@NOTE: if we have a swap sub-item we must also have a swapItem attached to it or it means the sub item was not set
                    if (item[twcSrfItem.Fields.REQUEST_TYPE] == twcSrfItem.RequestType.SWAP) { if (!item.swapItem) { return; } }
                    item[twcSrfItem.Fields.TMI_ID_SRF] = parentItem.id;
                }

                var srfItem = twcSrfItem.get(item.id);
                srfItem.sRF = payload.id;
                srfItem.stepType = item[twcSrfItem.Fields.STEP_TYPE];
                for (var k in item) {
                    if (k == 'name') { continue; }
                    // @@IMPORTANT: field itemType is dependent on the stepType field
                    //              when stepTypeField is set the itemType is reset since we set the step type above make sure we skip it from here
                    if (k == twcSrfItem.Fields.STEP_TYPE) { continue; }
                    if (!srfItem.hasField(k)) { continue; }
                    srfItem.set(k, item[k])
                }

                if (item.swapItem) {
                    // @@NOTE: this is a related item that was swapped with a new one, the swap Item is tyhe new one
                    for (var k in item.swapItem) {
                        if (k == twcSrfItem.Fields.STEP_TYPE) { continue; }
                        if (!srfItem.hasField(k)) { continue; }
                        srfItem.set(k, item.swapItem[k])
                    }

                } else if (item.swappedItem) {
                    // @@NOTE this is a swapped item
                    srfItem.set(twcSrfItem.Fields.EQUIPMENT_ID, item.swappedItem[twcSrfItem.Fields.EQUIPMENT_ID]);
                }

                if (!item.id) { item.isNew = true; }
                item.id = srfItem.save();

                item.ss_saved = true;
            } catch (e) {
                _savingErrors.push({
                    stage: 'Save SRF Item Action',
                    error: e.message,
                    stack: e.stack,
                    reference: {
                        type: twcSrfItem.Type,
                        id: item.id,
                    }
                })

            }
            saveSiteSrf_validateUnits();
        }


        function deleteSitesSrfItem(items, payload) {
            if (!items) { return; }

            // @@NOTE: the SRF status decides what happens to a removed equipment's EA (see below), looked up once per save and kept on the payload
            if (payload && payload.id && payload.ss_srfStatus === undefined) {
                payload.ss_srfStatus = recu.lookUp(twcSrf.Type, payload.id, twcSrf.Fields.SRF_STATUS)?.value || null;
            }
            var srfIsDraft = !payload?.ss_srfStatus || payload.ss_srfStatus == twcSrf.Status.Draft;

            core.array.each(items, item => {
                try {
                    if (item.relatedItems) { deleteSitesSrfItem(item.relatedItems, payload); }

                    if (item.ss_deleted) { return; }

                    // @@NOTE: Deleting Eq. Action record first to avoid dependency issue on SRF Item record.
                    var srfItemId = item.id;
                    if (!srfItemId) { return; }
                    var eqActions = coreSQL.run(`
                        SELECT  ea.id, ea.${twcEqAct.Fields.EA_EQUIPMENT} as eq_id, ea.${twcEqAct.Fields.EA_TYPE} as type, ea.${twcEqAct.Fields.EA_STATUS} as status,
                                eq.${twcEquipment.Fields.ASSOCIATED_EQUIP_ACTIONS} as eq_assoc_ea
                        FROM    ${twcEqAct.Type} ea
                        LEFT JOIN ${twcEquipment.Type} eq on eq.id = ea.${twcEqAct.Fields.EA_EQUIPMENT}
                        WHERE   ea.${twcEqAct.Fields.EA_SRF_ITEM} = ${srfItemId}
                    `);
                    core.array.each(eqActions, action => {
                        try {
                            if (action.type == twcUtils.EqActionType.Unlicence || action.type == twcUtils.EqActionType.SwapUnlicence) {
                                // @@IMPORTANT: removal (or old side of a swap) taken off the SRF (client rules):
                                //                  the existing equipment goes back to Licenced
                                //                  Draft SRF       => the EA is deleted (nothing happened yet, same as the Draft cancel in oTWC_srfWorkflowEngine.js: cancelSrf)
                                //                  submitted SRF   => the EA is Cancelled and unlinked from the SRF item (kept as history)
                                //              the equipment ASSOCIATED_EQUIP_ACTIONS is only cleared if it points to THIS EA (it usually points to the install EA)
                                if (action.eq_id) {
                                    recu.submit(twcEquipment.Type, action.eq_id, twcEquipment.Fields.EQUIPMENT_LICENCE_STATUS, twcUtils.EqLicenseStatus.Licenced);
                                    // @@NOTE: Issue 201 - the removal EA is the equipment associated action once the SRF is submitted (oTWC_srfWorkflowEngine.js: initEquipment):
                                    //         the equipment goes back to its previous action (SRF), it used to be cleared (no SRF shown against the equipment)
                                    if (action.eq_assoc_ea == action.id) { twcSrfWorkflowEngine.restoreEquipmentAssociatedEa(action.eq_id, action.id); }
                                    // @@NOTE: Issue 307 - never installed equipment: its released install EA is pending again (oTWC_srfWorkflowEngine.js: releasePendingInstallEa)
                                    if (action.status == twcUtils.EqActionStatus.NeverInstalled) { twcSrfWorkflowEngine.restoreReleasedInstallEa(action.eq_id); }
                                }
                                if (srfIsDraft) {
                                    recu.del(twcEqAct.Type, action.id);
                                } else {
                                    recu.submit(twcEqAct.Type, action.id, [twcEqAct.Fields.EA_STATUS, twcEqAct.Fields.EA_SRF_ITEM], [twcUtils.EqActionStatus.Cancelled, null]);
                                }
                                return;
                            }

                            if (action.eq_id) {
                                // @@NOTE: if we have an existing equipment to delete the action we need to clear ASSOCIATED_EQUIP_ACTIONS on the eq. record
                                recu.submit(twcEquipment.Type, action.eq_id, twcEquipment.Fields.ASSOCIATED_EQUIP_ACTIONS, null);
                                recu.submit(twcSrfItem.Type, srfItemId, twcSrfItem.Fields.EQUIPMENT_ID, null);
                            }

                            recu.del(twcEqAct.Type, action.id);

                            if (action.eq_id) {
                                // @@NOTE: we can remove the equipment if this was an install action
                                if (action.type == twcUtils.EqActionType.Licence || action.type == twcUtils.EqActionType.SwapLicence) {
                                    recu.del(twcEquipment.Type, action.eq_id);
                                }
                            }
                        } catch (eqErr) {
                            log.error('Failed Deleting Eq Action', eqErr.message);

                            _savingErrors.push({
                                stage: 'Delete Equipment Action',
                                error: eqErr.message,
                                stack: eqErr.stack,
                                reference: {
                                    type: twcEqAct.Type,
                                    id: action.id,
                                }
                            })

                        }
                    });
                    recu.del(twcSrfItem.Type, srfItemId);
                } catch (e) {
                    log.error('Delete SRF Item Failed', e.message);

                    _savingErrors.push({
                        stage: 'Delete SRF Item Action',
                        error: e.message,
                        stack: e.stack,
                        reference: {
                            type: twcSrfItem.Type,
                            id: srfItemId,
                        }
                    })
                } finally {
                    item.ss_deleted = true;
                }

                saveSiteSrf_validateUnits();
            });
        }

        function saveSiteSrfFile(payload) {
            if (!payload.files) { return; }

            var srfInfo = coreSQL.first(`
                select  s.name, site.${twcSite.Fields.SITE_ID} as site_id
                from    ${twcSrf.Type} s
                join    ${twcSite.Type} site on site.id = s.${twcSrf.Fields.SITE}
                where   s.id = ${payload.id}
            `)

            var srfFolder = nsFileUtils.createFolderIfNotExist(`${twcUtils.ROOT_FILE_FOLDER}/${srfInfo.site_id}/SRF/${srfInfo.name}`);

            core.array.each(payload.files, file => {

                try {
                    if (!file.dirty) { return; }
                    if (file.ss_saved) { return; }
                    nsFileUtils.checkUploadSize(file.fileObject);

                    if (!file[twcFile.Fields.R_TYPE]) {
                        file[twcFile.Fields.R_TYPE] = twcUtils.SrfDeafultFileType.id;
                        file[twcFile.Fields.STATUS] = twcUtils.SrfDeafultFileType.status;
                    }
                    if (!file[twcFile.Fields.REVISION]) { file[twcFile.Fields.REVISION] = 1; }


                    var srfFile = twcFile.get(file.id);
                    srfFile.recordType = twcSrf.Type;
                    srfFile.recordID = payload.id;
                    for (var k in file) {
                        if (k == 'fileObject') { continue; }
                        if (!srfFile.hasField(k)) { continue; }
                        srfFile.set(k, file[k])
                    }


                    srfFile.save();

                    var nsFile = nsFileUtils.writeFile({
                        name: `${srfFile.id}_${file.fileObject.name}`,
                        fileType: nsFileUtils.getFileType(file.fileObject.type),
                        content: file.fileObject.content,
                        folder: srfFolder,
                        size: parseInt(file.fileObject.size) || null,
                    });
                    // @@NOTE: bytes, taken in the browser when the file is picked (readFile: File.size), accurate for large files too (custrecord_twc_file_size)
                    recu.submit(twcFile.Type, srfFile.id, [twcFile.Fields.FILE, twcFile.Fields.FILE_SIZE], [nsFile.fileId, parseInt(file.fileObject.size) || null]);

                    file.ss_saved = true;
                    delete file.fileObject;

                } catch (e) {
                    _savingErrors.push({
                        stage: 'Save SRF File',
                        error: e.message,
                        stack: e.stack,
                        reference: {
                            type: twcSrf.Type,
                            id: payload.id,
                        }
                    })
                }

                saveSiteSrf_validateUnits();


            })
        }
        // @@NOTE: 'Mark Superseded' on the SRF attachments (ui/js/oTWC_spaceRequest.js: supersedeSRFFile): status Superseded, only files attached to this SRF
        function supersedeSitesSrfFile(payload) {
            if (!payload.files_superseded) { return; }
            core.array.each(payload.files_superseded, file => {
                if (file.ss_superseded) { return; }
                try {
                    var srfFile = coreSQL.first(`select id from ${twcFile.Type} where id = ${parseInt(file.id) || 0} and ${twcFile.Fields.RECORD_TYPE} = '${twcSrf.Type}' and ${twcFile.Fields.RECORD_ID} = ${parseInt(payload.id) || 0}`);
                    if (!srfFile) { throw new Error('This file is not attached to this SRF'); }
                    recu.submit(twcFile.Type, srfFile.id, twcFile.Fields.STATUS, twcUtils.FileStatus.Superseded);
                    file.ss_superseded = true;
                } catch (e) {
                    _savingErrors.push({
                        stage: 'Supersede SRF File',
                        error: e.message,
                        stack: e.stack,
                        reference: {
                            type: twcFile.Type,
                            id: file.id,
                        }
                    })
                }
                saveSiteSrf_validateUnits();
            })
        }

        // @@NOTE: no longer used (client request, NEXUS permissions: SRF files are set to Superseded, see supersedeSitesSrfFile)
        function deleteSitesSrfFile(payload) {
            if (!payload.files_deleted) { return; }
            core.array.each(payload.files_deleted, file => {
                // @@TODO: delete actual file
                if (file.ss_deleted) { return; }

                try {
                    recu.del(twcFile.Type, file.id);
                    file.ss_deleted = true;

                } catch (e) {
                    _savingErrors.push({
                        stage: 'Delete SRF File',
                        error: e.message,
                        stack: e.stack,
                        reference: {
                            type: twcFile.Type,
                            id: file.id,
                        }
                    })

                }
                saveSiteSrf_validateUnits();
            })
        }



        // @@NOTE: all SRF Review records of an SRF (latest on top) for the 'Reviews' dialog (ui/js/oTWC_spaceRequest.js: TWCSrfReviewsForm), TL employees only
        //         the column order of the dialog table follows the select order
        function getSrfReviews(userInfo, payload) {
            if (!userInfo.isEmployee) { throw new Error('You do not have permissions to view the SRF reviews'); }
            if (!payload?.srf) { throw new Error('invalid parameters passed'); }
            var f = twcSrfReview.Fields;
            return coreSQL.run(`
                select  r.id, r.${f.REVIEW_ITERATION} as iteration,
                        TO_CHAR(NVL(r.${f.SUBMISSION_DATE}, r.${f.CREATED}), 'yyyy-MM-dd') as submitted,
                        BUILTIN.DF(r.${f.SUBMITTED_BY}) as submitted_by,
                        r.${f.CUSTOMER_SUBMISSION_COMMENTS} as customer_comments,
                        BUILTIN.DF(r.${f.TL_REVIEW_RESULT}) as tl_result,
                        TO_CHAR(r.${f.TL_REVIEW_COMPLETE}, 'yyyy-MM-dd') as tl_review_date,
                        r.${f.TL_REVIEW_COMMENTS} as tl_comments,
                        r.${f.SPACE_CHECK_PASSED} as space_pass, r.${f.SPACE_CHECK_COMMENTS} as space_com,
                        r.${f.FACILITIES_CHECK_PASSED} as fac_pass, r.${f.FACILITIES_CHECK_COMMENTS} as fac_com,
                        r.${f.ESTATES_CHECK_PASSED} as est_pass, r.${f.ESTATES_CHECK_COMMENTS} as est_com,
                        r.${f.CUSTOMER_ACCOUNTS_CHECK_PASSED} as acc_pass, r.${f.CUSTOMER_ACCOUNTS_CHECK_COMMENTS} as acc_com,
                        r.${f.NEW_LICENCE_FEE} as new_licence_fee,
                        r.${f.FEE_CHANGE_BREAKDOWN} as fee_breakdown
                from    ${twcSrfReview.Type} r
                where   r.${f.SRF} = ${parseInt(payload.srf)}
                order by r.${f.REVIEW_ITERATION} desc, r.${f.CREATED} desc
            `);
        }

        function submitSiteSrf(userInfo, payload) {
            payload.profile = userInfo.profile;
            twcSrfWorkflowEngine.initWorkFlow(payload);
        }

        function deleteSrf(srfId) {
            coreSQL.each(`select id, custrecord_twc_eq_action_eq as eq from customrecord_twc_eq_action where custrecord_twc_eq_action_srf = ${srfId}`, r => {

                var eq = coreSQL.first(`select id from customrecord_twc_equip where id = ${parseInt(r.eq) || 0} and custrecord_twc_equip_assoc_eq_action = ${r.id}`);
                if (eq) {
                    // @@NOTE: Issue 201 - back to the previous action of the equipment outside this SRF (e.g. a removal: the install action), null if none
                    twcSrfWorkflowEngine.restoreEquipmentAssociatedEa(eq.id, r.id, srfId);
                }

                recu.del('customrecord_twc_eq_action', r.id);
            })
            coreSQL.each(`select id from customrecord_twc_srf_itm where custrecord_twc_srf_itm_srf = ${srfId} order by id desc`, r => {
                recu.del('customrecord_twc_srf_itm', r.id);
            })
            // coreSQL.each(`select id from customrecord_twc_eq_action where custrecord_twc_eq_action_saf = ${safId}`, r => {
            //     recu.submit('customrecord_twc_eq_action', r.id, ['custrecord_twc_eq_action_saf', 'custrecord_twc_eq_action_sts'], [null, twcUtils.EqActionStatus.Pending]);
            // })
            recu.del('customrecord_twc_srf', srfId)
        }


        function getEquipmentActions(payload) {

            var actions = twcEqAct.select({
                where: { [twcEqAct.Fields.EA_SRF]: payload.srf },
                joins: {
                    type: 'left',
                    table: twcEquipment.Type,
                    fx: twcEqAct.Fields.EA_EQUIPMENT,
                    fields: [
                        { name: `BUILTIN.DF(${twcEquipment.Fields.EQUIPMENT_TYPE})`, alias: twcEquipment.Fields.EQUIPMENT_TYPE },
                        { name: `BUILTIN.DF(${twcEquipment.Fields.EQUIPMENT_CLASS})`, alias: twcEquipment.Fields.EQUIPMENT_CLASS },
                        { name: `BUILTIN.DF(${twcEquipment.Fields.PARENT_TME_ID})`, alias: twcEquipment.Fields.PARENT_TME_ID },
                        { name: twcEquipment.Fields.MAKE },
                        { name: twcEquipment.Fields.MODEL },
                        { name: twcEquipment.Fields.HEIGHT_ON_TOWER_M },
                        { name: twcEquipment.Fields.AZIMUTH },
                        // @@NOTE: feeder type is held in the equipment 'Type Opt' field (custrecord_twc_equip_opt_type)
                        { name: `BUILTIN.DF(${twcEquipment.Fields.FEEDER_TYPE})`, alias: twcEquipment.Fields.FEEDER_TYPE },
                        { name: twcEquipment.Fields.B_END },
                    ]
                },
                orderBy: ['id'],
                noAlias: true
            })

            var ids = [];
            actions.map(a => {
                a.sort_idx = a[twcEquipment.Fields.PARENT_TME_ID] || a[twcEqAct.Fields.EA_EQUIPMENT + '_name'] || 'Z'
                ids.push(a.id);
            })

            actions.sort((a, b) => {
                if (a.sort_idx > b.sort_idx) { return 1; }
                if (a.sort_idx < b.sort_idx) { return -1; }
                return 0;
            })

            var safActions = twcSafAction.select({ where: { [twcSafAction.Fields.SAF_ACTION_EA]: { values: ids } }, noAlias: true })



            return {
                eqActions: actions,
                safActions: safActions
            }
        }

        return {

            getSRFInfoPanels: twcSrfUI.getSRFInfoPanels,
            getSrfParentRefRows: twcSrfUI.getSrfParentRefRows,
            getSrfChildRecord: (options, userInfo) => {
                var srf = twcSrf.get(options.srf.id);
                srf.copyFromObject(options.srf);
                var childRecord = null;
                if (options.item) {
                    childRecord = twcSrfItem.get(options.item.id);
                    childRecord.copyFromObject(options.item);
                    // @@NOTE: fields itemType has a dependency with field stepType, copyFromObject sets itemType before it sets stepType as a result itemType is "lost"
                    childRecord.set(twcSrfItem.Fields.ITEM_TYPE, options.item[twcSrfItem.Fields.ITEM_TYPE]);

                    // @@NOTE: the "relatedItems" property exists if an ATME is being added to a new TME
                    childRecord.child = options.item.child;
                    childRecord.relatedItems = options.item.relatedItems;

                } else if (options.file) {
                    childRecord = twcFile.get(options.file.id);
                    childRecord.copyFromObject(options.file);
                } else {
                    throw new Error(`No Child Record Found in payload`)
                }


                return twcSrfUI.getSrfChildRecord(srf, childRecord, userInfo);
            },

            getSiteRequestInfo: (pageData) => {
                var srf = {};
                if (pageData.recId) {

                    var sql = twcSrf.select({ noAlias: true, getSql: true, where: { id: pageData.recId } });
                    srf = coreSQL.first(sql);
                    // srf = coreSQL.first(`
                    //     select *,
                    //     BUILTIN.DF(custrecord_twc_srf_lic_pack_sign_by) as pack_sign_by_name,
                    //     TO_CHAR(custrecord_twc_srf_lic_pack_signed, 'DD-MM-YYYY @ HH24:Mi:ss') pack_sign_by_date
                    //     from ${twcSrf.Type} 
                    //     where id = ${pageData.recId}
                    // `);
                    if (!srf) { throw new Error(`No SRF found using id ${pageData.recId}`) }
                    srf.siteId = srf[twcSrf.Fields.SITE];

                    // @@NOTE: licence pack signed by / date (display values) used by the SDS sign dialog (oTWC_sdsEngineUI.js: signSDS)
                    //         fetched separately: string-replacing into the generated select sql was not reliable (the columns were never added)
                    var packSign = coreSQL.first(`
                        select  BUILTIN.DF(${twcSrf.Fields.LICENCE_PACK_SIGNED_BY}) as pack_sign_by_name,
                                TO_CHAR(${twcSrf.Fields.LICENCE_PACK_SIGNED}, 'DD-MM-YYYY @ HH24:Mi:ss') as pack_sign_by_date
                        from    ${twcSrf.Type}
                        where   id = ${pageData.recId}
                    `);
                    srf.pack_sign_by_name = packSign?.pack_sign_by_name || 'UNKNOWN';
                    srf.pack_sign_by_date = packSign?.pack_sign_by_date || 'UNKNOWN';

                    // @@NOTE: customer / agent pass rules: oTWC_config.js: getSrfAccessFilter
                    if (!twcConfig.isUserAllowedSrf(pageData.userInfo, srf.id || pageData.recId)) {
                        throw new Error('You do not have access to see this SRF record');
                    }

                } else {
                    // this is a new SRF, if the logged in user is a customer then set the customer field
                    if (pageData.userInfo.isCustomer) { srf[twcSrf.Fields.CUSTOMER] = pageData.userInfo.companyProfile.id; }
                    srf[twcSrf.Fields.SITE] = pageData.siteId;

                }
                return srf;
            },

            getFile: (id) => {
                return coreSQL.first(`  
                    select id, ${twcFile.Fields.NAME}, ${twcFile.Fields.FILE} as file_id
                    from   ${twcFile.Type}
                    where   id = ${id}
                `)
            },

            saveSiteSrf: saveSiteSrf,
            renderSiteLocatorPanel: renderSiteLocatorPanel,
            getEquipment: getEquipment,
            getEquipmentChildren: getEquipmentChildren,
            getEquipmentActions: getEquipmentActions,
            submitSiteSrf: submitSiteSrf,
            getSrfReviews: getSrfReviews,

            getAssignToEmployees: getAssignToEmployees,

            deleteSrf: deleteSrf

        }

    });