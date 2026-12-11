/**
 * @NApiVersion 2.1
 * @NModuleScope public
 */
define(['N/runtime', 'SuiteBundles/Bundle 548734/O/core.js', 'SuiteBundles/Bundle 548734/O/core.sql.js', './oTWC_icons.js', './oTWC_utils.js', './oTWC_site.js', './oTWC_lock.js', './oTWC_infrastructure.js', './oTWC_siteLevel.js', '../O/controls/oTWC_ui_ctrl.js', './oTWC_configUIFields.js', './oTWC_planning.js', './oTWC_siteRow.js', './oTWC_powerSupply.js', './oTWC_land.js', './oTWC_saf.js', './oTWC_safCrew.js', './oTWC_safAction.js', './oTWC_safTimeBlock.js', './oTWC_safLog.js', './oTWC_file.js', './oTWC_srfItem.js', './oTWC_equipAction.js', './oTWC_company.js', './oTWC_profile.js', './oTWC_equipment.js', './oTWC_config.js'],
    (runtime, core, coreSQL, twcIcons, twcUtils, twcSite, twcLock, twcInfra, twcSiteLevel, twcUI, configUIFields, twcPlan, twcRow, twcPowerSupply, twcLand, twcSaf, twcSafCrew, twcSafAction, twcSafTimeBlock, twcSafLog, twcFile, twcSrfItem, twcEqAct, twcCompany, twcProfile, twcEq, twcConfig) => {
        var _safUrl = null;
        var _allowedSafTypes = null;
        function getSafUrl() {
            if (!_safUrl) {
                _safUrl = core.url.script('otwc_siteaccess_sl');
            }
            return _safUrl;
        }

        function getSafLink(saf) {
            if (saf.id == 'new') {
                return '<span style="font-weight: bold; color: magenta">reserved</span>';
            } else if (saf.id == null) {
                // @@NOTE: a SAF this user cannot see (oTWC_config.js: getSafAccessFilter), client wording: 'unavailable' (it was 'slot used')
                return '<span style="font-weight: bold; color: silver">unavailable</span>';
            }
            if (saf.code == 'SAF') { return saf.code; }
            return `<a class="twc" href="${getSafUrl()}&recId=${saf.id}" target="_blank">${saf.code}</a>`
        }

        // @@NOTE: SAF calendar day colour (server: getSAFInfoPanels_Builder_Step_0, client: ui/js/oTWC_siteAccess.js when a block is reserved / removed)
        //         amber = some time blocks of the day are booked, red = all of them, null = none (the day keeps its default colour)
        //         dayTimeBlocks: getAllSafTimeBlocks()[date] ({ blocksCount, <saf key>: { blocks: [ { block: { id } } ] } }), totalBlocks: number of time blocks in a day
        //         distinct block ids are counted (it was 'more than 3 bookings')
        function getCalendarDayCss(dayTimeBlocks, totalBlocks) {
            if (!dayTimeBlocks) { return null; }
            var booked = [];
            for (var k in dayTimeBlocks) {
                if (k == 'blocksCount' || !dayTimeBlocks[k]?.blocks) { continue; }
                core.array.each(dayTimeBlocks[k].blocks, b => {
                    var blockId = b?.block?.id;
                    if (blockId != null && booked.indexOf(`${blockId}`) < 0) { booked.push(`${blockId}`); }
                });
            }
            if (booked.length == 0) { return null; }
            return (totalBlocks > 0 && booked.length >= totalBlocks) ? 'o-calendar-red' : 'o-calendar-orange';
        }

        function renderTimeBlocks(options) {
            if (!options) { options = {}; }
            var blocks = options.defaultTimeBlocks || twcUtils.getSafTimeBlocks();
            var html = '<div class="twc-div-table-r">';
            core.array.each(blocks, tb => {

                var srfBlock = null; var textStyle = '';
                for (var saf in options.timeBlocks) {
                    if (saf == 'blocksCount') { continue; }
                    srfBlock = options.timeBlocks[saf].blocks.find(sb => { return sb.block.id == tb.value });
                    if (srfBlock) {
                        textStyle = ' color: var(--input-color-disabled);'
                        srfBlock = {
                            id: srfBlock.id,
                            saf: options.timeBlocks[saf].saf
                        }
                        break;
                    }
                }

                var availableLink = 'available';
                if (options.disabled) {
                    availableLink = options.disabled;
                } else if (options.editable) {
                    availableLink = `<span class="twc-link-like" data-action="reserve" style="color: green;">${availableLink}</span>`
                }

                html += `
                    <div data-block-date="${options?.date || ''}" data-block-id="${tb.value}" data-block-text="${tb.text}" data-saf-block-id="${srfBlock?.id || ''}">
                        <div style="width: 125px; white-space: nowrap;${textStyle}">
                            ${tb.text}
                        </div>
                        <div style="width: 100px; white-space: nowrap;">
                            ${srfBlock ? getSafLink(srfBlock.saf) : availableLink}
                        </div>
                    </div>
                `
            })

            html += '</div>';
            return html;
        }

        function getSafTableFields() {
            // @@IMPORTANT: make sure some fields are there as they are needed by the ui:
            //      id, name
            //      lat/lng
            //      site address
            var safFields = [
                { field: twcSaf.Fields.R_TYPE },
                { field: twcSaf.Fields.CREATED, label: 'Submitted' },
                { field: twcSaf.Fields.SAF_AUTHOR },
                { field: twcSaf.Fields.CUSTOMER },
                { field: twcSaf.Fields.PRIMARY_CONTRACTOR },
                { field: twcSaf.Fields.PICW },
                { field: twcSaf.Fields.STATUS },
                { field: twcSaf.Fields.START_TIME_BLOCK },
                { field: twcSaf.Fields.END_TIME_BLOCK },
                { field: twcSaf.Fields.MAST_ACCESS },
                { field: twcSaf.Fields.TL_BUILDING_ACCESS },
                { field: twcSaf.Fields.ROOFTOP_ACCESS },
                { field: twcSaf.Fields.CRANE__CHERRYPICKER },
                { field: twcSaf.Fields.ELECTRICAL_WORKS },
                { field: twcSaf.Fields.DRONE_SURVEY },


            ];
            return safFields;
        }

        // @@NOTE: re-use (dataSource.reUse): the crew of the original SAF is re-used only if the person is still accredited (profile Accredited + valid Safe Pass,
        //         i.e. twcUtils.getProfiles attendAs not empty), the others are removed and listed in 'removed' (shown on Step 4)
        //         re-used rows have NO id: they are new crew records for the new SAF and the original ones must never be touched (edit / delete)
        function getSafCrew(dataSource, removed) {
            var safCrews = [];
            if (dataSource.id) {
                coreSQL.each(`
                    select  crew.id, prof.custrecord_twc_prof_company as saf_crew_vendor, BUILTIN.DF(prof.custrecord_twc_prof_company) as saf_crew_vendor_name, 
                            crew.custrecord_twc_saf_crew_member as saf_crew_member, BUILTIN.DF(crew.custrecord_twc_saf_crew_member) as saf_crew_member_name,
                            crew.custrecord_twc_saf_crew_attend_as as saf_crew_attend
                    from    customrecord_twc_saf_crew crew
                    join    customrecord_twc_prof prof on prof.id = crew.custrecord_twc_saf_crew_member
                    where   custrecord_twc_saf_crew_saf = ${dataSource.id}
                `, crew => {
                    var safCrew = {};
                    safCrew.id = crew.id;
                    safCrew['saf-crew-vendor'] = crew.saf_crew_vendor;
                    safCrew['saf-crew-vendor_name'] = crew.saf_crew_vendor_name;
                    safCrew['saf-crew-member'] = crew.saf_crew_member;
                    safCrew['saf-crew-member_name'] = crew.saf_crew_member_name;
                    safCrew['saf-crew-attend-as'] = crew.saf_crew_attend;
                    safCrews.push(safCrew);
                })

                if (dataSource.reUse && safCrews.length > 0) {
                    var profiles = twcUtils.getProfiles({ id: safCrews.map(c => { return parseInt(c['saf-crew-member']); }).filter(i => { return !isNaN(i); }) });
                    safCrews = safCrews.filter(c => {
                        var profile = profiles.find(p => { return p.value == c['saf-crew-member']; });
                        if (!profile || profile.attendAs.length == 0) {
                            if (removed) { removed.push(`Crew member <b>${c['saf-crew-member_name']}</b> is no longer accredited`); }
                            return false;
                        }
                        delete c.id;
                        // @@NOTE: certificates as of today (same format as the crew dialog, ui/js/oTWC_siteAccess.js: manageVisitor)
                        c['saf-crew-attend-as'] = profile.attendAsText.replaceAll(', ', '\n');
                        return true;
                    });
                }
            }
            return safCrews;
        }

        // @@NOTE: SAF equipment actions tables, SRF column link (TL employees only, null for everyone else): opens the SRF page (view mode) in a new tab
        //         custrecord_twc_srf_itm_srf (SRF id) is returned by twcUtils.getSafActions / getSrfActions
        function getSafEqActionSrfLink(userInfo) {
            if (!userInfo?.isEmployee) { return null; }
            return { url: core.url.script('otwc_spacerequest_sl') + '&recId=${' + twcSrfItem.Fields.SRF + '}', valueField: twcSrfItem.Fields.SRF, target: '_blank' };
        }

        function getSafEqAction(dataSource) {
            var safActions = [];
            if (dataSource.id && !dataSource.reUse) {
                safActions = twcUtils.getSafActions(dataSource);
            }
            return safActions;
        }

        var _primaryContractors = null;
        function getPrimaryContractors(userInfo, dataSource) {
            if (!_primaryContractors) {
                _primaryContractors = [];
                if (userInfo.isEmployee) {
                    _primaryContractors = twcUtils.getVendors(userInfo);
                    if (dataSource[twcSaf.Fields.PRIMARY_CONTRACTOR]) {
                        // @@NOTE: this happens if a Customer (that is only a customer) has entered the SAF as they will be the primary contractor no matter what
                        if (!_primaryContractors.find(c => { return c.value == dataSource[twcSaf.Fields.PRIMARY_CONTRACTOR] })) {
                            _primaryContractors.unshift({
                                value: dataSource[twcSaf.Fields.PRIMARY_CONTRACTOR],
                                text: dataSource[twcSaf.Fields.PRIMARY_CONTRACTOR + '_name'] || '???'
                            })
                        }
                    }
                } else {
                    if (!userInfo.canEnterSAF) {
                        throw new Error(`Your accreditation status [<b>${userInfo.companyProfile.accreditation_status_name}</b>] does not allow for this action`);
                    }
                    _primaryContractors.push({
                        value: userInfo.companyProfile.id,
                        text: userInfo.companyProfile.name
                    })
                }
            }
            return _primaryContractors
        }


        function getSAFInfoPanels_Builder(dataSource, userInfo, options) {
            _allowedSafTypes = twcUtils.getSafTypes(dataSource, userInfo.isEmployee);
            if (_allowedSafTypes.length == 0) {
                var fieldGroup = { id: 'site-access-step-1', title: 'Step 1 of 5 : SAF SETUP', collapsed: false, controls: [] };
                var errorInfo = { id: 'site-access-error', collapsed: false, fields: [] };
                fieldGroup.controls.push(errorInfo);
                errorInfo.fields.push({ id: 'no-saf-access', type: twcUI.CTRL_TYPE.PANEL, title: `CANNOT PROCEED`, content: `This site does not allow Access of any type`, styles: { width: '750px' } });
                configUIFields.formatPanelFields(dataSource, fieldGroup);
                return fieldGroup;
            }

            var fieldGroups = [];
            fieldGroups.push(getSAFInfoPanels_Builder_Step_0(dataSource, userInfo, options));
            fieldGroups.push(getSAFInfoPanels_Builder_Step_1(dataSource, userInfo, options));
            fieldGroups.push(getSAFInfoPanels_Builder_Step_2(dataSource, userInfo, options));
            fieldGroups.push(getSAFInfoPanels_Builder_Step_3(dataSource, userInfo, options));
            fieldGroups.push(getSAFInfoPanels_Builder_Step_4(dataSource, userInfo, options));
            fieldGroups.push(getSAFInfoPanels_Builder_Step_5(dataSource, userInfo, options));
            fieldGroups.push(getSAFInfoPanels_Builder_Step_6(dataSource, userInfo, options));
            return fieldGroups;
        }
        function getSAFInfoPanels_Builder_Step_0(dataSource, userInfo, options) {
            var fieldGroup = { id: 'site-access-builder-0', title: 'Create New Site Access', collapsed: false, controls: [] };

            var calenderInfo = { id: 'site-access-saf-builder', collapsed: false, renderAsTable: true, fields: [] };
            fieldGroup.controls.push(calenderInfo);

            var specialDates = {}; var datesContent = {};
            if (options?.siteTimeBlocks) {
                var totalBlocks = twcUtils.getSafTimeBlocks().length;
                for (var k in options.siteTimeBlocks) {
                    datesContent[k] = [];
                    var dayCss = getCalendarDayCss(options.siteTimeBlocks[k], totalBlocks);
                    if (dayCss) { specialDates[k] = { css: dayCss }; }
                    for (var ks in options.siteTimeBlocks[k]) {
                        if (ks == 'blocksCount') { continue; }
                        // @@NOTE: a SAF with no ID means the saf exists but this user cannot see it: nothing is written on the day, the day colour (amber / red) is enough
                        //         (client request, it used to show 'n slots used'), the time block list says 'unavailable' (getSafLink)
                        if (options.siteTimeBlocks[k][ks].saf.id) {
                            datesContent[k].push(`${getSafLink(options.siteTimeBlocks[k][ks].saf)}`);
                        }
                    }
                }
            }
            calenderInfo.fields.push({ id: 'saf-calendar', type: twcUI.CTRL_TYPE.CALENDAR, dayClass: 'o-calendar-green', specialDates: specialDates, datesContent: datesContent })
            calenderInfo.fields.push({
                id: 'saf-calendar-panel', type: twcUI.CTRL_TYPE.PANEL,
                title: `<div id="saf-cal-selection-title">${twcUtils.formatLongDate()}</div>`,
                content: `<div id="saf-cal-selection-body">${renderTimeBlocks()}</div>`,
                styles: { 'margin-left': '5px' }
            })

            configUIFields.formatPanelFields(dataSource, fieldGroup);
            return fieldGroup;
        }
        function getSAFInfoPanels_Builder_Step_1(dataSource, userInfo, options) {
            var isExistingSaf = dataSource.id !== undefined;
            var fieldGroup = { id: 'site-access-step-1', title: 'Step 1 of 5 : SAF SETUP', collapsed: false, controls: [] };

            var step1Info = { id: 'site-access-step-1a', fields: [] };
            fieldGroup.controls.push(step1Info);

            var safType = dataSource[twcSaf.Fields.R_TYPE] || (_allowedSafTypes.length == 1 ? _allowedSafTypes[0].value : null);
            step1Info.fields.push({ type: twcUI.CTRL_TYPE.DROPDOWN, id: 'saf-template', label: 'Template', hide: isExistingSaf, allowAll: false, dataSource: [{ value: 'new', text: 'Create new SAF' }, { value: 'reuse', text: 'Reuse previous SAF' }] })
            step1Info.fields.push({ type: twcUI.CTRL_TYPE.DROPDOWN, id: 'saf-type', label: 'Type', hide: !isExistingSaf, allowAll: false, value: safType, dataSource: _allowedSafTypes });
            step1Info.fields.push({ type: twcUI.CTRL_TYPE.DROPDOWN, id: 'saf-reuse', label: 'S.A.F.', hide: !dataSource.reUse, value: dataSource.id, noAutoSelect: true, allowAll: false, dataSource: twcUtils.getSafDropDown(userInfo) });

            configUIFields.formatPanelFields(dataSource, fieldGroup);
            return fieldGroup;
        }
        function getSAFInfoPanels_Builder_Step_2(dataSource, userInfo, options) {
            var isExistingSaf = dataSource.id !== undefined;
            var fieldGroup = { id: 'site-access-step-2', title: 'Step 2 of 5 : Access Requirements', hide: !isExistingSaf, collapsed: false, controls: [] };

            var siteInfraStructures = twcUtils.getInfraStructures(dataSource, userInfo.isEmployee);
            var siteStructures = siteInfraStructures.filter(s => { return s.type == twcUtils.InfraType.Structure })
            var accommodationStructure = siteInfraStructures.filter(s => { return s.type == twcUtils.InfraType.Accommodation })

            var step2Info = { id: 'site-access-step-2a', fields: [] };
            fieldGroup.controls.push(step2Info);

            var siteTypeInfo = twcUtils.getSiteTypeInfo(dataSource);
            // @@@NOTE: Mast Access
            if (siteTypeInfo.mast) {
                var infraHightShow = false;
                if (isExistingSaf) {
                    var infra = siteInfraStructures.find(i => { return i.id == dataSource[twcSaf.Fields.STRUCTURE]; })
                    infraHightShow = (infra?.height > twcUtils.HEIGH_LIMIT_FOR_1_CLIMBER);
                }
                step2Info.fields.push({ type: twcUI.CTRL_TYPE.DROPDOWN, id: 'saf-mast-access', label: 'Mast Access', width: '150px', value: dataSource[twcSaf.Fields.MAST_ACCESS], allowAll: false, dataSource: siteTypeInfo.mast });
                step2Info.fields.push({ type: twcUI.CTRL_TYPE.DROPDOWN, id: 'saf-mast-access-height', label: `Climb Over ${twcUtils.HEIGH_LIMIT_FOR_1_CLIMBER}m`, width: '150px', hide: !infraHightShow, value: dataSource[twcSaf.Fields.MAST_ACCESS_ABOVE_60M], allowAll: false, dataSource: twcUtils.getYesNoOptions() });
            }

            // @@@NOTE: TL Building Access
            if (accommodationStructure.length > 0) {
                step2Info.fields.push({ type: twcUI.CTRL_TYPE.DROPDOWN, id: 'saf-building-access', label: 'TL Building Access', width: '150px', value: dataSource[twcSaf.Fields.TL_BUILDING_ACCESS], allowAll: false, dataSource: twcUtils.getYesNoOptions() });
            }
            // @@@NOTE: Rooftop Access
            if (siteTypeInfo.rooftop) {
                step2Info.fields.push({ type: twcUI.CTRL_TYPE.DROPDOWN, id: 'saf-rooftop-access', label: 'Rooftop Access', width: '150px', value: dataSource[twcSaf.Fields.ROOFTOP_ACCESS], allowAll: false, dataSource: siteTypeInfo.rooftop });
            }
            // @@@NOTE: Electrical required
            if (siteTypeInfo.electrical) {
                step2Info.fields.push({ type: twcUI.CTRL_TYPE.DROPDOWN, id: 'saf-electrical-access', label: 'Electrical Work', width: '150px', value: dataSource[twcSaf.Fields.ELECTRICAL_WORKS], allowAll: false, dataSource: siteTypeInfo.electrical });
            }
            // @@@NOTE: Crane/Cherrypick
            if (siteTypeInfo.mewp) {
                step2Info.fields.push({ type: twcUI.CTRL_TYPE.DROPDOWN, id: 'saf-crane-access', label: 'Crane / Cherrypicker', width: '150px', value: dataSource[twcSaf.Fields.CRANE__CHERRYPICKER], allowAll: false, dataSource: siteTypeInfo.mewp });
            }
            // @@@NOTE: Drone
            if (siteTypeInfo.drone) {
                step2Info.fields.push({ type: twcUI.CTRL_TYPE.DROPDOWN, id: 'saf-drone-survey', label: 'Drone Use', width: '150px', value: dataSource[twcSaf.Fields.DRONE_SURVEY], allowAll: false, lineBreak: true, dataSource: siteTypeInfo.drone });
            }

            // @@@NOTE: if Mast Access then ask what structure 
            if (siteTypeInfo.mast) {
                step2Info.fields.push({ type: twcUI.CTRL_TYPE.DROPDOWN, id: 'saf-structure', label: 'Structure', width: '250px', allowAll: false, value: dataSource[twcSaf.Fields.STRUCTURE], hide: !isExistingSaf, dataSource: siteStructures });
            }
            // @@@NOTE: if TL Building access than ask what building
            if (accommodationStructure.length > 0) {
                step2Info.fields.push({ type: twcUI.CTRL_TYPE.DROPDOWN, id: 'saf-accommodation', label: 'Accommodation', width: '250px', allowAll: false, value: dataSource[twcSaf.Fields.ACCOMMODATION], hide: !isExistingSaf, dataSource: accommodationStructure });
            }

            configUIFields.formatPanelFields(dataSource, fieldGroup);
            return fieldGroup;
        }
        function getSAFInfoPanels_Builder_Step_3(dataSource, userInfo, options) {
            var isExistingSaf = dataSource.id !== undefined;
            var requiresSrf = isExistingSaf ? twcUtils.getSafType(dataSource[twcSaf.Fields.R_TYPE])?.requires_srf == 'T' : false;
            var fieldGroup = { id: 'site-access-step-3', title: 'Step 3 of 5 : Access Details', hide: !isExistingSaf, controls: [] };

            var customers = twcUtils.getCustomers(userInfo);
            var customer = dataSource[twcSaf.Fields.CUSTOMER] || (customers.length == 1 ? customers[0].value : null);

            var primaryContractors = getPrimaryContractors(userInfo, dataSource);
            var primaryContractor = dataSource[twcSaf.Fields.PRIMARY_CONTRACTOR] || (primaryContractors.length == 1 ? primaryContractors[0].value : null);

            // @@NOTE: editing an existing SAF: the saved customer / primary contractor must be in their drop down lists, otherwise the value is lost
            //         and the SAF cannot be re-submitted (e.g. external user editing a SAF whose customer / contractor is not in the companies they can act for)
            if (isExistingSaf) {
                const ensureOption = (list, value, text) => {
                    if (value && !list.find(c => { return c.value == value; })) { list.unshift({ value: value, text: text || '???' }); }
                }
                ensureOption(customers, dataSource[twcSaf.Fields.CUSTOMER], dataSource[twcSaf.Fields.CUSTOMER + '_name']);
                ensureOption(primaryContractors, dataSource[twcSaf.Fields.PRIMARY_CONTRACTOR], dataSource[twcSaf.Fields.PRIMARY_CONTRACTOR + '_name']);
            }

            var step3Info = { id: 'site-access-step-3a', fields: [] };
            fieldGroup.controls.push(step3Info);
            step3Info.fields.push({ type: twcUI.CTRL_TYPE.DROPDOWN, id: 'saf-customer', label: 'Customer', allowAll: false, value: customer, dataSource: customers });
            step3Info.fields.push({ type: twcUI.CTRL_TYPE.DROPDOWN, id: 'saf-vendor', label: 'Primary Contractor', allowAll: false, value: primaryContractor, dataSource: primaryContractors, lineBreak: true });
            step3Info.fields.push({ type: twcUI.CTRL_TYPE.TEXTAREA, id: 'saf-work-summary', label: 'Summary of Work', rows: 3, value: dataSource[twcSaf.Fields.SUMMARY_OF_WORKS], width: '100%', lineBreak: true });

            if (userInfo.isEmployee) {
                // @@NOTE: the SAF value is shown (it was always empty, so a TL edit cleared it), empty = default delay (twcConfig.SAF_PHOTO_REQ_DELAY_DEFAULT)
                var photoDelay = dataSource[twcSaf.Fields.WORKS_PHOTOS_REQ_DELAY];
                step3Info.fields.push({ type: twcUI.CTRL_TYPE.NUMBER, id: 'saf-photo-delay', label: 'Photo Req. Delay (days)', value: (photoDelay === null || photoDelay === undefined) ? '' : photoDelay, hint: `default ${twcConfig.SAF_PHOTO_REQ_DELAY_DEFAULT}`, hide: !requiresSrf, allowAll: false, lineBreak: true });
            }

            var eqActionsVisible = false;
            if (isExistingSaf) {
                eqActionsVisible = _allowedSafTypes.find(t => { return t.value == dataSource[twcSaf.Fields.R_TYPE] })?.requires_srf == 'T';
            }
            //
            var step3CInfo = { id: 'site-access-step-3c', title: 'Equipment Actions', hide: !eqActionsVisible, fields: [] };
            // @@NOTE: equipment actions tables: the ID column and the SRF link are for TL employees only (see getSafEqActionSrfLink)
            var srfLink = getSafEqActionSrfLink(userInfo);
            fieldGroup.controls.push(step3CInfo);
            var eqActionTableControl = {
                id: `saf-eq-action-table`,
                type: twcUI.CTRL_TYPE.TABLE,
                label: 'Equipment Actions',
                columns: [
                    { id: 'ea_id', title: 'ID', styles: { width: '50px' }, noFilter: true, noSort: true, hide: !userInfo.isEmployee },
                    { id: twcSrfItem.Fields.SRF + '_name', title: 'SRF', styles: { width: '125px' }, link: srfLink, nullText: '' },
                    { id: twcEqAct.Fields.EA_EQUIPMENT + '_name', title: 'Equipment', prefix: twcEq.infoIconPrefix(twcEqAct.Fields.EA_EQUIPMENT) },
                    // @@NOTE: equipment TME Group / make / model (Issue 201: TME Group replaced the parent TME column, client request, see twcUtils.getSafActions / getSrfActions)
                    { id: 'eq_tme_group', title: 'TME Group', nullText: '' },
                    { id: 'eq_make', title: 'Make', nullText: '' },
                    { id: 'eq_model', title: 'Model', nullText: '' },
                    { id: twcSrfItem.Fields.STEP_TYPE + '_name', title: 'Class' },
                    { id: twcSrfItem.Fields.ITEM_TYPE + '_name', title: 'Type' },
                    { id: twcSrfItem.Fields.DESCRIPTION, title: 'Description' },
                    { id: twcSrfItem.Fields.HEIGHT_ON_TOWER, title: 'Height on Tower', nullText: '' },
                    { id: twcSrfItem.Fields.AZIMUTH, title: 'Azimuth', nullText: '' },
                    { id: twcSrfItem.Fields.FEEDER_TYPE + '_name', title: 'Feeder Type', nullText: '' },
                    { id: twcSrfItem.Fields.B_END, title: 'B-End', nullText: '' },
                    // @@NOTE: 'Action' = SRF item request type (Install / Remove / Swap, via custrecord_twc_eq_action_srf_item, see twcUtils.getSafActions), 'Type' is the equipment (item) type column
                    { id: twcSrfItem.Fields.REQUEST_TYPE + '_name', title: 'Action' },
                    { id: twcSafAction.Fields.SAF_ACTION_STATUS + '_name', title: 'Status' },
                    { id: 'saf-detach', title: '', styles: { 'width': '50px', 'text-align': 'center', 'padding': '0px' }, noSort: true, noFilter: true },
                ],
                dataSource: getSafEqAction(dataSource),
                showToolbar: true,
                showEditDelete: false,
                newToolBarButton: `
                    <div class="twc-table-toolbar-button">
                        <div style="vertical-align: bottom; padding-bottom: 1px;">
                            ${twcIcons.get('addNew', 16)}
                        </div>
                        <div>
                            ADD EQUIPMENT ACTIONS
                        </div>
                    </div>
                `

            }
            step3CInfo.fields.push(eqActionTableControl);

            configUIFields.formatPanelFields(dataSource, fieldGroup);

            return fieldGroup;
        }
        function getSAFInfoPanels_Builder_Step_4(dataSource, userInfo, options) {
            var primaryContractors = getPrimaryContractors(userInfo);

            var isExistingSaf = dataSource.id !== undefined;

            var picwInfo = null; var picwContractorStaff = []; var attendAsText = '';
            var reUseRemoved = [];
            if (isExistingSaf && dataSource.reUse) {
                // @@NOTE: re-use: the PICW list is the primary contractor's (as for edit), the original PICW is kept only if still in the list (PICW acceptable + valid Safe Pass)
                //         and accredited (attendAs not empty, twcUtils.getProfiles), otherwise it must be entered anew
                if (dataSource[twcSaf.Fields.PRIMARY_CONTRACTOR]) { picwInfo = { contractor: dataSource[twcSaf.Fields.PRIMARY_CONTRACTOR] }; }

            } else if (isExistingSaf) {

                picwInfo = coreSQL.first('select id, custrecord_twc_prof_company as contractor, custrecord_twc_prof_phone as phone from customrecord_twc_prof where id = ' + dataSource[twcSaf.Fields.PICW]);
                // @@NOTE: a profile can be linked to multiple companies (customrecord_twc_profilec), so the PICW staff list must be the SAF primary contractor's staff, not the PICW home company's
                if (picwInfo && dataSource[twcSaf.Fields.PRIMARY_CONTRACTOR]) { picwInfo.contractor = dataSource[twcSaf.Fields.PRIMARY_CONTRACTOR]; }

            } else if (!isExistingSaf && primaryContractors.length == 1) {
                // @@NOTE: this is to manage SAF entered by clients, they will be the only primary contractor
                //          so we'll only have 1 primary contractor in the list (pre-selected)
                //          in which case we need populate the staff drop down here as that would happen when the primary contractor is selected on UI which won';'t happen if we only have one (as it is pre-selected)
                picwInfo = { contractor: primaryContractors[0].value }
            }

            if (picwInfo) {
                picwContractorStaff = twcUtils.getProfiles({
                    company: picwInfo.contractor,
                    filters: {
                        'custrecord_twc_prof_picw_acceptable': 'T',
                        'custrecord_twc_prof_safe_pass_cert_exp': { op: '>', value: 'CURRENT_DATE' }
                    }
                });
            }

            if (isExistingSaf && dataSource.reUse && picwInfo && dataSource[twcSaf.Fields.PICW]) {
                var oldPicw = picwContractorStaff.find(s => { return s.value == dataSource[twcSaf.Fields.PICW] });
                if (oldPicw && oldPicw.attendAs.length > 0) {
                    picwInfo.id = oldPicw.value;
                    picwInfo.phone = oldPicw.phone;
                } else {
                    var oldPicwName = coreSQL.first(`select name from customrecord_twc_prof where id = ${parseInt(dataSource[twcSaf.Fields.PICW]) || 0}`)?.name;
                    reUseRemoved.push(`PICW <b>${oldPicwName || dataSource[twcSaf.Fields.PICW]}</b> is no longer accredited / valid for PICW, please select a new PICW`);
                }
            }

            if (isExistingSaf) {
                attendAsText = picwContractorStaff.find(s => { return s.value == picwInfo?.id })?.attendAsText
            }


            var fieldGroup = { id: 'site-access-step-4', title: 'Step 4 of 5 : Crews Visitors', hide: !isExistingSaf, collapsed: false, controls: [] };

            var crewTableControl = {
                id: `saf-crew-table`,
                type: twcUI.CTRL_TYPE.TABLE,
                label: 'crews and visitors',
                columns: [
                    { id: 'saf-crew-vendor', title: 'Contractor', hide: true },
                    { id: 'saf-crew-vendor_name', title: 'Contractor' },
                    { id: 'saf-crew-member', title: 'Visitor', hide: true },
                    { id: 'saf-crew-member_name', title: 'Visitor' },
                    { id: 'saf-crew-attend-as', title: 'Certificates' },
                ],
                dataSource: getSafCrew(dataSource, reUseRemoved),
                showToolbar: true,
                showEditDelete: { after: false },
                newToolBarButton: `
                    <div class="twc-table-toolbar-button">
                        <div style="vertical-align: bottom; padding-bottom: 1px;">
                            ${twcIcons.get('addNew', 16)}
                        </div>
                        <div>
                            ADD CREW MEMBER
                        </div>
                    </div>
                `
            }
            var step4Info = { id: 'site-access-step-4a', fields: [] };

            // @@NOTE: re-use: tell the user which PICW / crew members of the original SAF were not re-used (no longer accredited)
            if (reUseRemoved.length > 0) {
                step4Info.fields.push({ id: 'saf-reuse-removed', type: twcUI.CTRL_TYPE.PANEL, title: 'Not re-used from the original SAF', content: `<ul class="twc">${reUseRemoved.map(r => { return `<li>${r}</li>`; }).join('')}</ul>`, styles: { width: '100%' }, lineBreak: true });
            }

            // step4Info.fields.push({ type: twcUI.CTRL_TYPE.DROPDOWN, id: 'saf-picw', label: 'PICW', allowAll: false, value: picwInfo?.contractor, dataSource: primaryContractors, noAutoSelect: true });
            step4Info.fields.push({ type: twcUI.CTRL_TYPE.DROPDOWN, id: 'saf-picw-staff', label: 'PICW', value: picwInfo?.id, dataSource: picwContractorStaff, allowAll: false });
            step4Info.fields.push({ type: twcUI.CTRL_TYPE.TEXT, id: 'saf-picw-staff-phone', label: 'Phone', value: picwInfo?.phone, readOnly: true });
            step4Info.fields.push({ type: twcUI.CTRL_TYPE.TEXT, id: 'saf-picw-staff-certs', label: 'Certificates', value: attendAsText, readOnly: true, width: 'calc(100% - 410px);' });
            step4Info.fields.push(crewTableControl);

            fieldGroup.controls.push(step4Info);

            configUIFields.formatPanelFields(dataSource, fieldGroup);
            return fieldGroup;
        }
        function getSAFInfoPanels_Builder_Step_5(dataSource, userInfo, options) {
            var isExistingSaf = dataSource.id !== undefined;
            var fieldGroup = { id: 'site-access-step-5', title: 'Step 5 of 5 : Documentation', hide: !isExistingSaf, collapsed: false, controls: [] };

            var step5Info = { id: 'site-access-step-5a', fields: [] };
            fieldGroup.controls.push(step5Info);
            step5Info.fields.push({ id: 'site-access-step-5a-content', type: twcUI.CTRL_TYPE.PANEL, title: ``, content: 'no documentation available', styles: { width: '500px' }, lineBreak: true });

            configUIFields.formatPanelFields(dataSource, fieldGroup);
            return fieldGroup;
        }
        function getSAFInfoPanels_Builder_Step_6(dataSource, userInfo, options) {
            var isExistingSaf = dataSource.id !== undefined;
            var fieldGroup = { id: 'site-access-step-6', hide: !isExistingSaf, collapsed: false, controls: [] };

            var step6Info = { id: 'site-access-step-6a', fields: [] };
            fieldGroup.controls.push(step6Info);
            step6Info.fields.push({ type: twcUI.CTRL_TYPE.BUTTON, id: 'saf-submit', value: 'Submit' });


            configUIFields.formatPanelFields(dataSource, fieldGroup);
            return fieldGroup;
        }



        // @@NOTE: client request: SAF lists show the SRF(s) each SAF relates to (a SAF can cover several SRFs)
        //         there is no SAF -> SRF field: SAF action -> equipment action -> SRF item -> SRF (same join as twcUtils.getSafActions)
        //         sets on each row: saf_srfs (names, comma separated: plain text, sortable) and saf_srfs_html (TL employees: each SRF links to the SRF page,
        //         same rule as the SRF link on the SAF equipment actions table, getSafEqActionSrfLink; everybody else: plain text)
        //         SAFs with no equipment actions (e.g. surveys) get null
        function addSafSrfs(safs, userInfo) {
            if (!safs || safs.length == 0) { return safs; }
            var srfUrl = userInfo?.isEmployee ? core.url.script('otwc_spacerequest_sl') : null;

            var safIds = safs.map(s => { return parseInt(s.id); }).filter(id => { return id > 0; });
            var srfsBySaf = {};
            // @@NOTE: chunks of 900 ids (SuiteQL 'in' list limit is 1000)
            for (var i = 0; i < safIds.length; i += 900) {
                coreSQL.each(`
                    select  distinct sa.custrecord_twc_saf_a_saf as saf_id, srfi.custrecord_twc_srf_itm_srf as srf_id,
                            BUILTIN.DF(srfi.custrecord_twc_srf_itm_srf) as srf_name
                    from    customrecord_twc_saf_action sa
                    join    customrecord_twc_eq_action a on a.id = sa.custrecord_twc_saf_a_ea
                    join    customrecord_twc_srf_itm srfi on srfi.id = a.custrecord_twc_eq_action_srf_item
                    where   sa.custrecord_twc_saf_a_saf in (${safIds.slice(i, i + 900).join(',')})
                    and     srfi.custrecord_twc_srf_itm_srf is not null
                    order by srf_name
                `, r => {
                    if (!srfsBySaf[r.saf_id]) { srfsBySaf[r.saf_id] = []; }
                    srfsBySaf[r.saf_id].push(r);
                });
            }

            core.array.each(safs, s => {
                var srfs = srfsBySaf[s.id] || [];
                s.saf_srfs = srfs.length ? srfs.map(r => { return r.srf_name; }).join(', ') : null;
                s.saf_srfs_html = srfs.length ? srfs.map(r => {
                    return srfUrl ? `<a class="o-table-link" href="${srfUrl}&recId=${r.srf_id}" target="_blank">${r.srf_name}</a>` : r.srf_name;
                }).join('<br />') : null;
            });
            return safs;
        }

        function getSAFInfoPanels_Existing(dataSource, userInfo) {
            var safLink = core.url.script('otwc_siteaccess_sl');

            var whereClause = `where ${twcSaf.Fields.SITE} = ${dataSource.siteId} `;
            var orderBy = `${twcSaf.Fields.CREATED} desc`;

            if (!userInfo.isEmployee) {
                if (userInfo.companyProfile?.isBoth) {
                    whereClause += `and (
                       ${twcSaf.Fields.PRIMARY_CONTRACTOR} = ${userInfo.companyProfile.id || 0}
                    or ${twcSaf.Fields.CUSTOMER} = ${userInfo.companyProfile.id || 0}
                )`;
                } else if (userInfo.companyProfile?.isVendor) {
                    whereClause += `and ${twcSaf.Fields.PRIMARY_CONTRACTOR} = ${userInfo.companyProfile.id || 0}`;
                } else if (userInfo.companyProfile?.isCustomer) {
                    whereClause += `and ${twcSaf.Fields.CUSTOMER} = ${userInfo.companyProfile.id || 0}`;
                }
            }

            var safList = twcSaf.select({ where: whereClause, orderBy: orderBy, useNames: true })
            addSafSrfs(safList, userInfo);

            var safDetails = { id: 'site-access-existing-safs', title: 'Existing SAFs', collapsed: true, fields: [] };
            safDetails.fields.push({
                id: `${twcSaf.Type}`, label: 'Saf Details',
                fields: {
                    [twcSaf.Fields.NAME]: { title: 'SAF ID', link: { url: safLink + '&recId=${id}', valueField: 'id' } },
                    [twcSaf.Fields.R_TYPE]: 'Type',
                    ['saf_srfs']: { title: 'SRF(s)', nullText: '' },     // @@NOTE: see addSafSrfs
                    [twcSaf.Fields.CUSTOMER]: 'Customer',
                    [twcSaf.Fields.PRIMARY_CONTRACTOR]: 'Contractor',
                    [twcSaf.Fields.PICW]: 'PICW',
                    [twcSaf.Fields.STATUS]: 'Status',
                    [twcSaf.Fields.START_TIME_BLOCK]: 'Start Time',
                    [twcSaf.Fields.END_TIME_BLOCK]: 'End Time',
                    [twcSaf.Fields.MAST_ACCESS]: 'Mast',
                    [twcSaf.Fields.TL_BUILDING_ACCESS]: 'Building',
                    [twcSaf.Fields.ROOFTOP_ACCESS]: 'Rooftop',
                    [twcSaf.Fields.CRANE__CHERRYPICKER]: 'Crane/Cherryicker',
                    [twcSaf.Fields.ELECTRICAL_WORKS]: 'Electrical',
                    [twcSaf.Fields.DRONE_SURVEY]: 'Drone Survey',

                },
                dataSource: safList,
                FieldsInfo: twcSaf.FieldsInfo,
                readOnly: true
            });

            configUIFields.formatPanelFields(dataSource, safDetails);

            return safDetails;
        }



        function getSAFInfoPanels(dataSource, userInfo, options) {
            if (!dataSource) { dataSource = {}; }
            dataSource.Type = twcSaf.Type;

            var fieldGroups = [];
            if (options.editMode) {
                var fieldGroups = getSAFInfoPanels_Builder(dataSource, userInfo, options); //@@NOTE commented this and added below lien to fix issue with fieldGroups.push() is not function
                if (!Array.isArray(fieldGroups)) {
                    fieldGroups = [fieldGroups];
                }


            } else {
                var requiresSrf = twcUtils.getSafType(dataSource[twcSaf.Fields.R_TYPE])?.requires_srf == 'T';
                fieldGroups.push(getSAFInfoPanels_Info(dataSource, userInfo, requiresSrf));

                if (requiresSrf) {
                    if (userInfo.isEmployee) { fieldGroups.push(getSAFInfoPanels_WorkFlowInfo(dataSource, userInfo)); }
                    fieldGroups.push(getSAFInfoPanels_WorkFlowInfo_Images(dataSource, userInfo));
                    // @@NOTE: completion photos process log (PHOTOS category) in its own table
                    fieldGroups.push(getSAFInfoPanels_WorkFlowInfo_Logs(dataSource, userInfo, twcSafLog.LogCategory.Photos));
                }

                // @@NOTE: MS / H&S documents: not shown to external users who did not raise the SAF (unless primary contractor), see ui/oTWC_siteAccess_sl.js showContractorFiles (Issue 316)
                if (options.showContractorFiles !== false) { fieldGroups.push(getSAFInfoPanels_WorkFlowInfo_Files(dataSource, userInfo)); }

                // @@NOTE: external users see the log too, limited to status changes and comments (see getSAFInfoPanels_WorkFlowInfo_Logs)
                fieldGroups.push(getSAFInfoPanels_WorkFlowInfo_Logs(dataSource, userInfo));

            }
            fieldGroups.push(getSAFInfoPanels_Existing(dataSource, userInfo));
            return fieldGroups;
        }



        function getSafCrewRecord(saf, childRecord, userInfo) {
            var vendors = twcUtils.getVendors(userInfo);

            // @@NOTE: on a SAF crew members can also be from the customer, however, some customers can also be already in the vendor list (if they are also contractors)
            var safCustomer = saf['saf-customer'];
            if (safCustomer && !vendors.find(v => { return v.value == safCustomer })) {
                vendors.push(...twcUtils.getCompanies({ cid: safCustomer }));
            }

            var vendorProfiles = [];
            if (vendors.length == 1) {
                vendorProfiles = twcUtils.getProfiles({ company: vendors[0].value, canAttend: true })
            }

            var fieldGroup = { id: 'saf-item', collapsed: false, fields: [] };
            fieldGroup.fields.push({ id: 'saf-crew-vendor', label: 'Contractor', type: twcUI.CTRL_TYPE.DROPDOWN, allowAll: false, dataSource: vendors, mandatory: true });
            fieldGroup.fields.push({ id: 'saf-crew-member', label: 'Person', type: twcUI.CTRL_TYPE.DROPDOWN, allowAll: false, dataSource: vendorProfiles, noAutoSelect: true, mandatory: true });
            fieldGroup.fields.push({ id: 'saf-crew-attend-as', label: 'Certificates', type: twcUI.CTRL_TYPE.TEXTAREA, readOnly: true, width: '100%', rows: 7, mandatory: true });
            configUIFields.formatPanelFields(childRecord, fieldGroup);
            return fieldGroup;
        }

        function getSafActionRecord(saf, childRecord, userInfo) {
            var fieldGroup = { id: 'saf-action', collapsed: false, fields: [] };
            fieldGroup.fields.push({ id: 'saf-action-srf', label: 'S.R.F', type: twcUI.CTRL_TYPE.DROPDOWN, allowAll: false, noAutoSelect: true, dataSource: twcUtils.getSrfDropDown(saf), mandatory: true, width: '350px', lineBreak: true });

            var checkAllInput = `<input id="srf-actions-check-all" type="checkbox" />`;
            var eqActions = {
                id: `srf-actions`,
                type: twcUI.CTRL_TYPE.TABLE,
                label: 'Equipment Actions',
                columns: [
                    { id: 'expand', title: '', noExport: true, noSort: true, noFilter: true, nullText: '', styles: { width: '30px', 'text-align': 'center', padding: '0px' } },
                    { id: 'select', title: checkAllInput, noSort: true, noFilter: true, styles: { width: '50px', 'text-align': 'center', 'padding': '0px' } },
                    // @@NOTE: the ID column and the SRF link are for TL employees only (see getSafEqActionSrfLink)
                    { id: 'ea_id', title: 'ID', styles: { width: '50px' }, noFilter: true, noSort: true, hide: !userInfo?.isEmployee },
                    { id: twcSrfItem.Fields.SRF + '_name', title: 'SRF', link: getSafEqActionSrfLink(userInfo), nullText: '' },
                    // @@NOTE: equipment id / TME Group / make / model (Issue 201: TME Group replaced the parent TME column, client request, to identify the kit, see twcUtils.getSrfActions)
                    { id: twcEqAct.Fields.EA_EQUIPMENT + '_name', title: 'Equip ID', nullText: '' },
                    { id: 'eq_tme_group', title: 'TME Group', nullText: '' },
                    { id: 'eq_make', title: 'Make', nullText: '' },
                    { id: 'eq_model', title: 'Model', nullText: '' },
                    { id: twcSrfItem.Fields.STEP_TYPE + '_name', title: 'Class' },
                    { id: twcSrfItem.Fields.ITEM_TYPE + '_name', title: 'Eq. Type' },
                    { id: 'srf_eq_action_type', title: 'Type' },
                    { id: twcSrfItem.Fields.DESCRIPTION, title: 'Description', nullText: '' },
                    { id: 'lwd', title: 'L/W/D', nullText: '' },
                    { id: twcSrfItem.Fields.HEIGHT_ON_TOWER, title: 'HtC', nullText: '' },
                    { id: twcSrfItem.Fields.AZIMUTH, title: 'Az', nullText: '' },
                    { id: twcSrfItem.Fields.B_END, title: 'B-End', nullText: '' },
                ],
                dataSource: [],
                showToolbar: true,
                showEditDelete: false,
                readOnly: true,

            }
            fieldGroup.fields.push(eqActions);

            configUIFields.formatPanelFields(childRecord, fieldGroup);
            return fieldGroup;
        }


        function getSafActionList(saf, userInfo) {
            var fieldGroup = { id: 'saf-action', collapsed: false, controls: [] };
            var eqActionsLists = getSAFInfoPanels_Info_Actions(saf, userInfo);
            eqActionsLists.fields[0].readOnly = true;
            fieldGroup.controls.push(eqActionsLists)
            configUIFields.formatPanelFields(saf, fieldGroup);
            return fieldGroup;
        }


        function getSAFInfoPanels_Info(dataSource, userInfo) {
            var fieldGroup = { id: 'site-access-details', title: 'SAF info', collapsed: false, controls: [] };

            var detailsInfo = { id: 'site-access-details', fields: [] };
            fieldGroup.controls.push(detailsInfo);

            detailsInfo.fields.push({ id: twcSaf.Fields.NAME, label: 'SAF ID' })
            detailsInfo.fields.push({ id: twcSaf.Fields.SAF_AUTHOR, label: 'Author' })
            detailsInfo.fields.push({ id: twcSaf.Fields.CREATED, label: 'Submitted On', width: '175px' })
            detailsInfo.fields.push({ id: twcSaf.Fields.START_TIME_BLOCK, label: 'Start' })
            detailsInfo.fields.push({ id: twcSaf.Fields.END_TIME_BLOCK, label: 'End', lineBreak: true })

            detailsInfo.fields.push({ id: twcSaf.Fields.SITE, label: 'Site' })
            detailsInfo.fields.push({ id: twcSaf.Fields.R_TYPE, label: 'Type' });
            detailsInfo.fields.push({ id: twcSaf.Fields.STATUS, label: 'Status', lineBreak: true })

            detailsInfo.fields.push({ id: twcSaf.Fields.CUSTOMER, label: 'Customer' })
            detailsInfo.fields.push({ id: twcSaf.Fields.PRIMARY_CONTRACTOR, label: 'Primary Contractor' })
            detailsInfo.fields.push({ id: twcSaf.Fields.PICW, label: 'PICW', lineBreak: true });


            detailsInfo.fields.push({ id: twcSaf.Fields.MAST_ACCESS, label: 'Mast Access' })
            detailsInfo.fields.push({ id: twcSaf.Fields.MAST_ACCESS_ABOVE_60M, label: `Climb above ${twcUtils.HEIGH_LIMIT_FOR_1_CLIMBER}m` })
            detailsInfo.fields.push({ id: twcSaf.Fields.TL_BUILDING_ACCESS, label: 'TL Building Access' })
            detailsInfo.fields.push({ id: twcSaf.Fields.ROOFTOP_ACCESS, label: 'Rooftop Access' })
            detailsInfo.fields.push({ id: twcSaf.Fields.ELECTRICAL_WORKS, label: 'Electrical Works' })
            detailsInfo.fields.push({ id: twcSaf.Fields.CRANE__CHERRYPICKER, label: 'Crane / Cherrypicker' })
            detailsInfo.fields.push({ id: twcSaf.Fields.DRONE_SURVEY, label: 'Drone Survey', lineBreak: true })

            var siteInfraStructures = twcUtils.getInfraStructures(dataSource, userInfo.isEmployee);
            if (dataSource[twcSaf.Fields.MAST_ACCESS] == 'T') { detailsInfo.fields.push({ id: twcSaf.Fields.STRUCTURE, label: 'Structure', dataSource: siteInfraStructures.filter(s => { return s.type == twcUtils.InfraType.Structure }) }) }
            if (dataSource[twcSaf.Fields.TL_BUILDING_ACCESS] == 'T') { detailsInfo.fields.push({ id: twcSaf.Fields.ACCOMMODATION, label: 'Accommodation', dataSource: siteInfraStructures.filter(s => { return s.type == twcUtils.InfraType.Accommodation }), lineBreak: true }); }
            detailsInfo.fields.push({ id: twcSaf.Fields.SUMMARY_OF_WORKS, label: 'Summary of Works', width: '100%', rows: 5, lineBreak: true });

            var requiresSrf = twcUtils.getSafType(dataSource[twcSaf.Fields.R_TYPE])?.requires_srf == 'T';
            if (!requiresSrf) {
                detailsInfo.fields.push({ id: twcSaf.Fields.REVIEW_COMMENT, width: '100%', rows: 5, label: 'Review Comment', lineBreak: true })
            }

            var infoLists = { id: 'site-access-lists', collapsed: false, renderAsTable: { width: '100%' }, fields: [] };
            fieldGroup.controls.push(infoLists);

            var profileLink = core.url.record(twcProfile.Type);
            var companyLink = core.url.record(twcCompany.Type);
            infoLists.fields.push({
                id: `${twcSafCrew.Type}`, label: 'Crew / Visitors',
                fields: {
                    contractor_name: { title: 'Contractor', link: { url: companyLink + '&id=${contractor}', valueField: 'contractor' } },
                    [twcSafCrew.Fields.MEMBER]: { title: 'Name', link: { url: profileLink + '&id=${' + twcSafCrew.Fields.MEMBER + '}', valueField: twcSafCrew.Fields.MEMBER } },
                    [twcSafCrew.Fields.ATTEND_AS]: 'Role',
                },
                dataSource: twcSafCrew.getSafCrew(dataSource),
                FieldsInfo: twcSafCrew.FieldsInfo,
                styles: { width: '100%', 'padding-left': '0px' },
                onColumnInit: (tbl, col) => {
                    if (col.id == twcSafCrew.Fields.ATTEND_AS) {
                        col.formatValue = (v) => {
                            return twcUtils.Certs[v]?.attendAsText || v;
                        }
                    }
                }
            });


            if (requiresSrf) {
                fieldGroup.controls.push(getSAFInfoPanels_Info_Actions(dataSource, userInfo));
            }

            configUIFields.formatPanelFields(dataSource, fieldGroup);

            return fieldGroup;
        }

        function getSAFInfoPanels_Info_Actions(dataSource, userInfo) {
            var eqActionsLists = { id: 'site-access-eq-actions', collapsed: false, renderAsTable: { width: '100%' }, fields: [] };

            // @@NOTE: showSelect = completion photos review / approval dialogs (ui/js/oTWC_siteAccess.js: photosReviewed / approveReview, the only ones passing it)
            //         Issue 320 (client request): there, no link to the NetSuite EA / equipment records (the reviewer / approver may not edit them, the (i) equipment details icon stays)
            //         and no detach (TL detach from the SAF page, customers when attaching the action to a new SAF)
            var isReviewDialog = !!dataSource.showSelect;
            var eaActionLink = (userInfo.isEmployee && !isReviewDialog) ? { url: core.url.record(twcEqAct.Type) + '&id=${ea_id}', valueField: 'ea_id' } : null;
            var equipLink = (userInfo.isEmployee && !isReviewDialog) ? { url: core.url.record(twcEq.Type) + '&id=${' + twcEqAct.Fields.EA_EQUIPMENT + '}', valueField: twcEqAct.Fields.EA_EQUIPMENT } : null;

            var fields = {};
            if (dataSource.showSelect) {
                fields['select'] = { title: '', nullText: '', noSort: true, noFilter: true, styles: { width: '50px', 'text-align': 'center', 'padding': '0px' } };
            }

            fields['expand'] = { title: '', noExport: true, noSort: true, noFilter: true, nullText: '', styles: { width: '30px', 'text-align': 'center', padding: '0px' } };
            // @@NOTE: the ID column and the SRF link are for TL employees only (see getSafEqActionSrfLink)
            fields['ea_id'] = { title: 'ID', styles: { width: '50px' }, link: eaActionLink, noFilter: true, noSort: true, hide: !userInfo.isEmployee };
            fields[twcSrfItem.Fields.SRF + '_name'] = { title: 'SRF', styles: { width: '125px' }, link: getSafEqActionSrfLink(userInfo), nullText: '' };
            // @@NOTE: (i) icon => equipment details dialog
            fields[twcEqAct.Fields.EA_EQUIPMENT + '_name'] = { title: 'Equipment', link: equipLink, prefix: twcEq.infoIconPrefix(twcEqAct.Fields.EA_EQUIPMENT) };
            // @@NOTE: equipment TME Group / make / model (Issue 201: TME Group replaced the parent TME column, client request, see twcUtils.getSafActions)
            fields['eq_tme_group'] = { title: 'TME Group', nullText: '' };
            fields['eq_make'] = { title: 'Make', nullText: '' };
            fields['eq_model'] = { title: 'Model', nullText: '' };
            fields[twcSrfItem.Fields.STEP_TYPE + '_name'] = { title: 'Class' };
            fields[twcSrfItem.Fields.ITEM_TYPE + '_name'] = { title: 'Type' };
            fields[twcSrfItem.Fields.DESCRIPTION] = { title: 'Description' };
            fields[twcSrfItem.Fields.HEIGHT_ON_TOWER] = { title: 'Height on Tower', nullText: '' };
            fields[twcSrfItem.Fields.AZIMUTH] = { title: 'Azimuth', nullText: '' };
            fields[twcSrfItem.Fields.FEEDER_TYPE + '_name'] = { title: 'Feeder Type', nullText: '' };
            fields[twcSrfItem.Fields.B_END] = { title: 'B-End', nullText: '' };
            // @@NOTE: 'Action' = SRF item request type (Install / Remove / Swap, via custrecord_twc_eq_action_srf_item, see twcUtils.getSafActions), 'Type' is the equipment (item) type column
            fields[twcSrfItem.Fields.REQUEST_TYPE + '_name'] = { title: 'Action' };
            fields[twcSafAction.Fields.SAF_ACTION_STATUS + '_name'] = { title: 'Status', styles: { width: '120px', 'text-align': 'center' } };
            // @@NOTE: TL can detach a pending action from the SAF in view mode, whatever the SAF status (no edit / re-submit, the SAF status does not change)
            //         the cell is built by twcUtils.getSafActions (pending actions only), handled by oTWC_siteAccess.js: TWCSiteAccessPage.detachSafActionTL
            //         FULL permission (it was EDIT, client request: NEXUS role permissions), also enforced on the server (oTWC_siteAccessUtils.js: detachSafActionTL)
            if (userInfo.isEmployee && !isReviewDialog && twcConfig.hasPermissionLevel(userInfo.permission, twcConfig.PERMISSION_LEVEL.FULL)) {
                fields['saf-detach'] = { title: '', nullText: '', noExport: true, styles: { width: '50px', 'text-align': 'center', 'padding': '0px' } };
            }

            // @@REVIEW: we need to fix filters sorting (on table ui) with child rows before we can show
            for (var k in fields) {
                fields[k].noSort = true;
                fields[k].noFilter = true;
            }

            eqActionsLists.fields.push({
                id: `${twcSafAction.Type}`,
                label: 'Equipment Actions',
                fields: fields,
                dataSource: getSafEqAction(dataSource),
                FieldsInfo: twcSafAction.FieldsInfo,
                styles: { width: '100%', 'padding-left': '0px' },
                onColumnInit: (tbl, col) => {
                    if (col.id == twcSafAction.Fields.SAF_ACTION_STATUS + '_name') {
                        col.formatValue = (v) => {
                            return twcSafAction.getStatusHtml(v);
                        }
                    }
                },
                onRowInit: (table, row) => {
                    if (row.data.child) { row.cssClass += 'o-row-child o-row-hidden'; }
                }
            });

            return eqActionsLists;
        }

        function getSAFInfoPanels_WorkFlowInfo(dataSource, userInfo) {
            var fieldGroup = { id: 'site-access-workflow', title: 'Workflow info', collapsed: false, controls: [] };
            var workFlowInfo = { id: 'site-access-workflow-info', collapsed: false, fields: [] };
            fieldGroup.controls.push(workFlowInfo);

            workFlowInfo.fields.push({ id: twcSaf.Fields.WORKS_PHOTOS_REQ_DELAY, label: 'Works Photos Req. Delay' })
            workFlowInfo.fields.push({ id: twcSaf.Fields.COMPLETION_REVIEWER, label: 'Completion Reviewer' })
            workFlowInfo.fields.push({ id: twcSaf.Fields.COMPLETION_PHOTOS_REQUESTED, label: 'Photos Requested' })
            workFlowInfo.fields.push({ id: twcSaf.Fields.COMPLETION_PHOTOS_RECEIVED, label: 'Photos Received', lineBreak: true })
            workFlowInfo.fields.push({ id: twcSaf.Fields.REVIEW_COMMENT, width: '100%', rows: 5, label: 'Review Comment', lineBreak: true })
            // @@NOTE: completion photos review approval step (ui/modules/oTWC_siteAccessUtils.js: setSafReviewed / approveSafReview)
            workFlowInfo.fields.push({ id: twcSaf.Fields.REVIEW_PENDING_APPROVAL, label: 'Review Pending Approval' })
            workFlowInfo.fields.push({ id: twcSaf.Fields.REVIEW_APPROVED_BY, label: 'Review Approved By' })
            workFlowInfo.fields.push({ id: twcSaf.Fields.REVIEW_APPROVED_DATE, label: 'Review Approved Date', lineBreak: true })
            workFlowInfo.fields.push({ id: twcSaf.Fields.PROPOSED_REVIEW_COMMENT, width: '100%', rows: 5, label: 'Proposed Review Comment (reviewer)', lineBreak: true })

            configUIFields.formatPanelFields(dataSource, fieldGroup);
            return fieldGroup;
        }

        function getSAFInfoPanels_WorkFlowInfo_Images(dataSource, userInfo) {

            var fieldGroup = { id: 'site-access-workflow-images', title: 'Completion Photos', collapsed: false, controls: [] };
            var workFlowLogsInfo = { id: 'site-access-logs', collapsed: false, fields: [] };
            fieldGroup.controls.push(workFlowLogsInfo);

            if (!userInfo.isEmployee) {
                // workFlowLogsInfo.fields.push({ id: twcSaf.Fields.REVIEW_COMMENT, width: '100%', rows: 5, label: 'Review Comment', lineBreak: true })
            }

            workFlowLogsInfo.fields.push({
                id: `${twcFile.Type}`, label: 'Completion Photos',
                fields: {
                    [twcFile.Fields.CREATED]: 'Uploaded Date',
                    [twcFile.Fields.NAME]: 'File Name',
                    [twcFile.Fields.R_TYPE + '_name']: 'Type',
                    [twcFile.Fields.DESCRIPTION]: { title: 'Description', nullText: '' },
                    ['preview_link']: { title: '', noFilter: true, styles: { width: '50px' } }
                },
                dataSource: twcUtils.getSafImages(dataSource),
                FieldsInfo: twcSafLog.FieldsInfo,
                showToolbar: false,
            });
            configUIFields.formatPanelFields(dataSource, fieldGroup);
            return fieldGroup;
        }

        function getSAFInfoPanels_WorkFlowInfo_Files(dataSource, userInfo) {
            var fieldGroup = { id: 'site-access-workflow-files', title: 'Contractor Files', collapsed: false, controls: [] };
            var workFlowLogsInfo = { id: 'site-access-files', collapsed: false, fields: [] };
            fieldGroup.controls.push(workFlowLogsInfo);
            workFlowLogsInfo.fields.push({
                id: `${twcFile.Type}`, label: 'Contractor Files',
                fields: {
                    [twcFile.Fields.CREATED]: 'Uploaded Date',
                    [twcFile.Fields.NAME]: 'File Name',
                    [twcFile.Fields.R_TYPE + '_name']: 'Type',
                    [twcFile.Fields.DESCRIPTION]: { title: 'Description', nullText: '' },
                    ['preview_link']: { title: '', noFilter: true, styles: { width: '50px' } }
                },
                dataSource: twcUtils.getSafContractorFiles(dataSource),
                FieldsInfo: twcFile.FieldsInfo,
                showToolbar: false,
            });
            configUIFields.formatPanelFields(dataSource, fieldGroup);
            return fieldGroup;
        }


        // @@NOTE: category: empty = main SAF Log (everything but the PHOTOS category), twcSafLog.LogCategory.Photos = Completion Photos Log
        function getSAFInfoPanels_WorkFlowInfo_Logs(dataSource, userInfo, category) {
            var isPhotos = category == twcSafLog.LogCategory.Photos;
            var fieldGroup = { id: isPhotos ? 'site-access-photos-logs' : 'site-access-workflow-logs', title: isPhotos ? 'Completion Photos Log' : 'SAF Logs', collapsed: false, controls: [] };

            var where = `where ${twcSafLog.Fields.SAF} = ${parseInt(dataSource.id) || 0}`;
            if (isPhotos) {
                where += `
 and ${twcSafLog.Fields.CATEGORY} = '${twcSafLog.LogCategory.Photos}'`;
            } else {
                where += `
 and (${twcSafLog.Fields.CATEGORY} is null or ${twcSafLog.Fields.CATEGORY} != '${twcSafLog.LogCategory.Photos}')`;
            }

            // @@NOTE: TL users see the full log, external users only see status changes, comments and edit / re-submit entries (with their comment)
            //         errors (stack traces), reviewer assignments / reviews / approvals, detach notes, etc. stay TL only
            if (!userInfo.isEmployee) {
                // @@NOTE: the message field is a long text (CLOB) in NetSuite, 'in' / '=' do not work on it in SuiteQL, 'like' does (no wildcards = exact match)
                var msg = twcSafLog.LogMessage;
                var msgFilter = [msg.StatusChanged, msg.Comment, msg.Edited].map(m => { return `${twcSafLog.Fields.MESSAGE} like '${m}'`; }).join(' or ');
                where += `
 and (${msgFilter})
                         and ${twcSafLog.Fields.LOG_TYPE} in ('${twcSafLog.LogType.INFO}', '${twcSafLog.LogType.WARNING}')`;
            }

            var workFlowLogsInfo = { id: isPhotos ? 'site-access-photos-logs-info' : 'site-access-logs', collapsed: false, fields: [] };
            fieldGroup.controls.push(workFlowLogsInfo);
            workFlowLogsInfo.fields.push({
                // @@NOTE: the table control id must be unique on the page (two log tables), the record type is then taken from recordType
                id: isPhotos ? `${twcSafLog.Type}_photos` : `${twcSafLog.Type}`,
                recordType: twcSafLog.Type,
                fields: {
                    [twcSafLog.Fields.LOG_TYPE]: { title: 'Type', styles: { width: '100px' } },
                    [twcSafLog.Fields.CREATED]: { title: 'Date/Time', styles: { width: '120px' } },
                    [twcSafLog.Fields.PROFILE]: { title: 'Profile', styles: { width: '100px' } },
                    [twcSafLog.Fields.MESSAGE]: { title: 'Message', styles: { width: '100px' } },
                    [twcSafLog.Fields.ADDITIONAL_INFO]: { title: 'Info', nullText: '', wrap: true },

                },
                where: where,
                // @@NOTE: newest first, id as tie-break: the rows of one change are written in the same second (it was by created only, so their order was random)
                //         a change always shows its comment row above its status change row (the status change is written first, see oTWC_siteAccessUtils.js)
                orderBy: `${twcSafLog.Fields.CREATED} desc, id desc`,
                showToolbar: false,
                FieldsInfo: twcSafLog.FieldsInfo,
                onColumnInit: (tbl, col) => {
                    if (col.id == twcSafLog.Fields.LOG_TYPE) {
                        col.formatValue = (v) => {
                            return twcSafLog.getStatusHtml(v)
                        }
                    }
                }
            });

            configUIFields.formatPanelFields(dataSource, fieldGroup);

            return fieldGroup;
        }



        return {
            getSafCrewRecord: getSafCrewRecord,
            getSafActionRecord: getSafActionRecord,
            getSafActionList: getSafActionList,
            getSafTableFields: getSafTableFields,
            addSafSrfs: addSafSrfs,
            getSAFInfoPanels: getSAFInfoPanels,
            renderTimeBlocks: renderTimeBlocks,
            getCalendarDayCss: getCalendarDayCss,

            getSafListPanel: getSAFInfoPanels_Existing
        }
    });

