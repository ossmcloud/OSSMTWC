/**
 * @NApiVersion 2.1
 * @NModuleScope public
 */
// define([], () => {
define(['N/record', 'SuiteBundles/Bundle 548734/O/core.js', 'SuiteBundles/Bundle 548734/O/core.sql.js', 'SuiteBundles/Bundle 548734/O/core.base64.js', 'SuiteBundles/Bundle 548734/O/data/rec.utils.js', '../../data/oTWC_site.js', '../../data/oTWC_config.js', '../../data/oTWC_icons.js', '../../O/controls/oTWC_ui_ctrl.js', '../../data/oTWC_utils.js', '../../data/oTWC_saf.js', '../../data/oTWC_safUI.js', '../../data/oTWC_safCrew.js', '../../data/oTWC_safAction.js', '../../data/oTWC_equipAction.js', '../../data/oTWC_equipment.js', '../../data/oTWC_safTimeBlock.js', '../../data/oTWC_safLog.js', '../../data/oTWC_file.js', '../../data/oTWC_fileType.js', '../../O/oTWC_nsFileUtils.js', '../../modules/oTWC_eqTmeGroup.js'],
    (record, core, coreSQL, b64, recu, twcSite, twcConfig, twcIcons, twcUI, twcUtils, twcSaf, twcSafUI, twcSafCrew, twcSafAction, twcEqAct, twcEquipment, twcSafTimeBlock, twcSafLog, twcFile, twcFileType, nsFileUtils, twcTmeg) => {

        function renderSiteAccessPanel(userInfo, featureId) {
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
                            <h3 class="twc">Site Access</h3>
                            <div class="twc-div-table-r">
                                <div>
                                    {FILTER_NAME}
                                </div>
                                <div>
                                    {FILTER_SAF_ID}
                                    {FILTER_STATUS}
                                </div>
                                <div>
                                    {FILTER_ACCESS_TYPE}
                                </div>
                                <div>
                                    {FILTER_CUSTOMER}
                                </div>
                                <div>
                                    {FILTER_CONTRACTOR}
                                </div>
                                <div>
                                    {FILTER_COUNTIES}
                                </div>
                                <div>
                                    {FILTER_START_DATE}
                                    {FILTER_END_DATE}
                                </div>
                                
                            </div>

                            <h3 class="twc">Site Actions</h3>
                            <div class="twc-div-table-r">
                                <div>
                                    {ACTION_CLEAR_FILTERS}
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>`;

            html = html.replace('{FILTER_NAME}', twcUI.render({ type: twcUI.CTRL_TYPE.DROPDOWN, label: 'Site', width: '50%', id: 'site_id', noEmpty: true, dataSource: twcUtils.getSiteNames(userInfo) }));
            html = html.replace('{FILTER_SAF_ID}', twcUI.render({ type: twcUI.CTRL_TYPE.DROPDOWN, label: 'SAF ID', width: 'calc(25% - 2px)', multiSelect: true, id: 'record_id', noEmpty: true, dataSource: twcUtils.getSafIds() })); // @@Note Free form field, filter not working
            html = html.replace('{FILTER_STATUS}', twcUI.render({ type: twcUI.CTRL_TYPE.DROPDOWN, label: 'Status', width: 'calc(25% - 2px)', multiSelect: true, id: twcSaf.Fields.STATUS, noEmpty: true, dataSource: twcUtils.getSafStatus() }));
            html = html.replace('{FILTER_ACCESS_TYPE}', twcUI.render({ type: twcUI.CTRL_TYPE.DROPDOWN, label: 'Access Type', width: '50%', multiSelect: true, id: twcSaf.Fields.R_TYPE, noEmpty: true, dataSource: twcUtils.getSafTypes() }));
            html = html.replace('{FILTER_CUSTOMER}', twcUI.render({ type: twcUI.CTRL_TYPE.DROPDOWN, label: 'Customer', width: '50%', multiSelect: true, id: twcSaf.Fields.CUSTOMER, noEmpty: true, dataSource: twcUtils.getCustomers(userInfo), noAutoSelect: true }));
            html = html.replace('{FILTER_CONTRACTOR}', twcUI.render({ type: twcUI.CTRL_TYPE.DROPDOWN, label: 'Contractor', width: '50%', multiSelect: true, id: twcSaf.Fields.PRIMARY_CONTRACTOR, noEmpty: true, dataSource: twcUtils.getVendors(userInfo), noAutoSelect: true }));
            html = html.replace('{FILTER_COUNTIES}', twcUI.render({ type: twcUI.CTRL_TYPE.DROPDOWN, label: 'Counties', width: '50%', multiSelect: true, id: twcSite.Fields.ADDRESS_COUNTY, noEmpty: true, dataSource: twcUtils.getCounties() }));
            html = html.replace('{FILTER_START_DATE}', twcUI.render({ type: twcUI.CTRL_TYPE.DATE, label: 'Start Date', id: twcSaf.Fields.START_TIME_BLOCK, width: '250px' }));
            html = html.replace('{FILTER_END_DATE}', twcUI.render({ type: twcUI.CTRL_TYPE.DATE, label: 'End Date', id: twcSaf.Fields.END_TIME_BLOCK, width: '250px' }));
            html = html.replace('{ACTION_CLEAR_FILTERS}', twcUI.render({ type: twcUI.CTRL_TYPE.BUTTON, value: 'Clear Filters', id: 'twc-action-clear-filter' }));
            return html;
        }


        function getAllSafTimeBlocks(options, userInfo) {
            var timeBlocks = {};

            // @@NOTE: the SAFs of the site the user can see (oTWC_config.js: getSafAccessFilter, customer / primary contractor / agent pass rules)
            //         any other SAF is shown as 'unavailable': no SAF number, no link (it used to follow the company ACL: agent pass users saw all the customer SAFs)
            var visibleSafs = null;
            if (!userInfo.isEmployee) {
                visibleSafs = coreSQL.run(`
                    select  s.id
                    from    customrecord_twc_saf s
                    where   s.custrecord_twc_saf_site = ${parseInt(options?.siteId) || 0}
                    ${twcConfig.getSafAccessFilter(userInfo, 's')}
                `).map(s => { return parseInt(s.id); });
            }
            var hiddenKeys = {}; var hiddenCount = 0;

            coreSQL.each(`
                select  b.id, b.custrecord_twc_saf_tm_blk_block as block_id, BUILTIN.DF(b.custrecord_twc_saf_tm_blk_block) as block_name, TO_CHAR(b.custrecord_twc_saf_tm_blk_date, 'yyyy-MM-dd') as block_date,
                        saf.id as saf_id, saf.name as saf_code, saf.custrecord_twc_saf_site as site_id, BUILTIN.DF(saf.custrecord_twc_saf_site) as site_name,
                        saf.custrecord_twc_saf_customer as saf_customer,
                from    customrecord_twc_saf_tm_blk b
                join    customrecord_twc_saf saf on saf.id = b.custrecord_twc_saf_tm_blk_saf
                where   saf.custrecord_twc_saf_site = ${options?.siteId || 0}
                and     (
                        saf.custrecord_twc_saf_status not in (${twcSaf.Status.Cancelled})
                    or  saf.id = ${options.id || 0}
                )
                
                order by b.custrecord_twc_saf_tm_blk_date desc
            `, tb => {
                var safId = tb.saf_id; var safCode = tb.saf_code;
                var isThisSaf = !options.reUse && safId == options.id;
                if (isThisSaf) {
                    safId = 't';
                    safCode = 'SAF';
                }
                var hidden = !isThisSaf && visibleSafs != null && visibleSafs.indexOf(parseInt(tb.saf_id)) < 0;
                if (hidden) {
                    // @@NOTE: a hidden SAF is keyed by a counter, not by its id (this goes to the client page)
                    if (!hiddenKeys[tb.saf_id]) { hiddenKeys[tb.saf_id] = `h${++hiddenCount}`; }
                    safId = hiddenKeys[tb.saf_id];
                }

                if (!timeBlocks[tb.block_date]) { timeBlocks[tb.block_date] = { blocksCount: 0 }; }
                if (!timeBlocks[tb.block_date][safId]) {

                    var safLink = hidden ? { id: null, code: 'unavailable' } : { id: tb.saf_id, code: safCode };


                    timeBlocks[tb.block_date][safId] = {
                        site: { id: tb.site_id, name: tb.site_name, },
                        saf: safLink,
                        blocks: []
                    }
                }
                timeBlocks[tb.block_date][safId].blocks.push({
                    id: hidden ? null : tb.id,
                    date: tb.block_date,
                    block: { id: tb.block_id, name: tb.block_name },
                })
                timeBlocks[tb.block_date].blocksCount++;
            })
            return timeBlocks;
        }

        function getAccessRequirements(options) {

            var siteTypeInfo = twcUtils.getSiteTypeInfo({ siteId: options.siteId });
            var infraInfo = twcUtils.getStructureTypeInfo({ siteId: options.siteId, id: options['saf-structure'] });
            var blocksRequired = coreSQL.first(`select custrecord_twc_saf_type_timeblocks as time_blocks from customrecord_twc_saf_type where id = ${options['saf-type']}`).time_blocks;

            var conditions = [];
            var climberCount = 0; var rescueCount = 0; var allRfCertified = false;
            if (options['saf-mast-access'] == 'T') {
                climberCount = options['saf-mast-access-height'] == 'T' ? 3 : 2;
                rescueCount = options['saf-mast-access-height'] == 'T' ? 2 : 1;
            }
            if (climberCount > 0) { conditions.push({ quantity: climberCount, name: 'Climber', cert: twcUtils.Certs.CLIMBER }) }
            if (rescueCount > 0) { conditions.push({ quantity: rescueCount, name: 'Rescue Climber', prefix: 'Of Which ', cert: twcUtils.Certs.RESCUE }) }
            if (options['saf-rooftop-access'] == 'T') {
                conditions.push({ quantity: 'all', name: 'Rooftop Certified', cert: twcUtils.Certs.ROOFTOP })
            } else {
                if (options['saf-crane-access'] == 'T') {
                    if (!siteTypeInfo.noStructure) {
                        allRfCertified = true;
                        conditions.push({ quantity: 'all', name: 'RF Certified', cert: twcUtils.Certs.RF })
                    }
                }
            }
            if (!allRfCertified) {
                if (options['saf-mast-access'] == 'T' || options['saf-rooftop-access'] == 'T') {
                    // @@NOTE: if we have a rooftop access then ALL must be RF certified, otherwise only the climbers
                    if (options['saf-rooftop-access'] == 'T') {
                        conditions.push({ quantity: 'all', name: 'RF Certified', cert: twcUtils.Certs.RF })
                    } else {
                        conditions.push({ quantity: 'all-climber', name: 'RF Certified', cert: twcUtils.Certs.RF })
                    }
                }
            }
            if (options['saf-electrical-access'] == 'T') { conditions.push({ quantity: 1, name: 'Electrician', cert: twcUtils.Certs.ELECTRICAL }) }
            if (options['saf-drone-survey'] == 'T') {
                conditions.push({ quantity: 1, name: 'Drone Certified', cert: twcUtils.Certs.DRONE })
            }

            var customer = options['saf-customer'];
            var vendor = options['saf-vendor'];

            // Whether a SAF can be Auto-Approved is dependent on:
            var autoApprove = false;
            if (customer && vendor) {
                autoApprove = true;
                // - if MEWP (Mobile Elevating Work Platform => Crane/Cherrypicker) then no auto approval
                if (options['saf-crane-access'] == 'T') { autoApprove = false; }
                // - the SAF Type allows Auto-Approve (see SAF Visit Types tab)
                if (!recu.lookUp('customrecord_twc_saf_type', options.safType, 'custrecord_twc_saf_type_autoapprove')) { autoApprove = false; }
                // - the Customer (the SAF Auto-Approve field for the Customer is YES)
                if (autoApprove) { if (!recu.lookUp('customrecord_twc_company', customer, 'custrecord_twc_co_saf_auto_approve')) { autoApprove = false; } }
                // - the Primary Contractor (the SAF Auto-Approve field for the Primary Contractor is YES)
                if (autoApprove) { if (!recu.lookUp('customrecord_twc_company', vendor, 'custrecord_twc_co_saf_auto_approve')) { autoApprove = false; } }
                // - the Site (the SAF Auto-Approve for the Site is YES)
                if (autoApprove) { if (!recu.lookUp('customrecord_twc_site', options.siteId, 'custrecord_twc_site_saf_auto_approve')) { autoApprove = false; } }
                // - the Structure, if one is selected  (the SAF Auto-Approve for the Structure is YES)
                if (autoApprove && options['saf-structure']) { if (!recu.lookUp('customrecord_twc_infra', options['saf-structure'], 'custrecord_twc_infra_saf_auto_apprv')) { autoApprove = false; } }
                // - the TL Accommodation, if one is selected  (the SAF Auto-Approve for the Accommodation is YES)
                if (autoApprove && options['saf-accommodation']) { if (!recu.lookUp('customrecord_twc_infra', options['saf-accommodation'], 'custrecord_twc_infra_saf_auto_apprv')) { autoApprove = false; } }
            }

            if (autoApprove) {
                // @@NOTE: the customer presence table will tell us weather we need to overwrite the auto approve
                //         the table will have more than one entry per customer/site as it has entries by structure
                //         however, the client stated that they want to check this table for auto-approve on a site level only 
                //         this means we my have more than one record per client/site which could state different things
                //         we agreed on getting the latest edited record for this purpose
                var customerPresence = coreSQL.first(`
                    select  NVL(custrecord_twc_cus_pre_cust_auto_approve, 'F') as auto_approve
                    from    customrecord_twc_cust_pres
                    where   custrecord_twc_cust_pres_site = ${options.siteId} 
                    AND     custrecord_twc_cust_pres_cust = ${customer}
                    order by lastmodified desc
                `);
                if (customerPresence && customerPresence.auto_approve == 'F') { autoApprove = false; }
            }

            var requiresSrf = recu.lookUp('customrecord_twc_saf_type', options.safType, 'custrecord_twc_saf_type_require_srf');
            return {
                autoApprove: autoApprove,
                requiresSrf: requiresSrf,
                timeBlocksRequired: blocksRequired,
                conditions: conditions,

            }
        }

        function getSafCrewRecord(options, userInfo) {
            var saf = twcSaf.get(options.saf.id);
            saf.copyFromObject(options.saf);

            // @@NOTE: new SAFs have different field names, we need saf-customer to include the customer in the list of companies were crew members can be selected from
            saf['saf-customer'] = options.saf['saf-customer']

            var childRecord = twcSafCrew.get(options.crew.id);
            childRecord.copyFromObject(options.crew);
            return twcSafUI.getSafCrewRecord(saf, childRecord, userInfo);
        }

        function getSafActionRecord(options, userInfo) {
            var saf = twcSaf.get(options.saf.id);
            saf.copyFromObject(options.saf);
            saf.siteId = options.saf.siteId;
            var childRecord = twcSafAction.get(options.action.id);
            childRecord.copyFromObject(options.action);
            return twcSafUI.getSafActionRecord(saf, childRecord, userInfo);
        }

        function getSafActionList(options, userInfo) {
            // var saf = twcSaf.get(options.saf.id);
            // saf.copyFromObject(options.saf);
            // saf.siteId = options.saf.siteId;
            if (!options.type) { options.type = twcSaf.Type; }
            return twcSafUI.getSafActionList(options, userInfo);
        }

        function getVendorDocs(options) {
            var files = twcUtils.getFiles({
                filters: {
                    [twcFile.Fields.RECORD_TYPE]: 'customrecord_twc_company',
                    [twcFile.Fields.RECORD_ID]: options.vendor,
                    [twcFile.Fields.STATUS]: twcUtils.FileStatus.Received,
                    [twcFileType.Fields.USE_IN_SAF]: 'T'

                }
            });

            var vendorFiles = [];
            core.array.each(files, f => {
                var section = vendorFiles.find(vf => { return vf.title == f.type });
                if (!section) {
                    section = { title: f.type, files: [] };
                    vendorFiles.push(section);
                }
                section.files.push(f);
            })
            return vendorFiles;
        }

        function saveNewSaf(options, userInfo) {

            var payload = options.saf;

            // @@NOTE: editing / re-using an existing SAF: same access rule as the SAF page (oTWC_config.js: getSafAccessFilter)
            if (payload.id && !twcConfig.isUserAllowedSaf(userInfo, payload.id)) { throw new Error('You do not have access to this SAF record'); }
            // @@NOTE: editing (not re-use): external users can only change the SAFs raised by their own company (Issue 316, same rule as the page: ui/oTWC_siteAccess_sl.js canEdit)
            if (payload.id && !payload.reUse && !twcConfig.isSafRaisedByUserCompany(userInfo, payload.id)) {
                throw new Error('This SAF was raised by another company and cannot be changed, please contact the person who raised it');
            }
            // @@NOTE: employees with EDIT (level 2) permission can only change the SAFs they authored, FULL can change any (twcConfig.canUserEditSaf, same rule as the page)
            if (payload.id && !payload.reUse && userInfo.isEmployee && !twcConfig.canUserEditSaf(userInfo, payload.id)) {
                throw new Error('You do not have permission to edit a SAF raised by someone else, please contact the person who raised it');
            }
            // @@NOTE: Issue 123: re-use is restricted the same way (only the SAFs raised by the user's company), see getSiteAccessInfo
            if (payload.id && payload.reUse && !twcConfig.isSafRaisedByUserCompany(userInfo, payload.id)) {
                throw new Error('This SAF was raised by another company and cannot be re-used');
            }

            var earliestDate = '2099-31-12'; var latestDate = '1900-01-01'; var blockCount = 0;
            for (var d in options.accessRequirements.timeBlocks) {
                for (var saf in options.accessRequirements.timeBlocks[d]) {
                    if (saf != 't') { continue; }
                    blockCount += options.accessRequirements.timeBlocks[d]['t'].blocks.length;
                    if (d < earliestDate) { earliestDate = d; }
                    if (d > latestDate) { latestDate = d; }
                }
            }

            var validationErrors = [];
            if (earliestDate == '2099-31-12') { validationErrors.push('Specify at least one time block'); }
            if (blockCount > options.accessRequirements.timeBlocksRequired) { validationErrors.push(`Too many time-blocks allocated (${blockCount}), max allowed: ${options.accessRequirements.timeBlocksRequired}`); }
            if (!payload['saf-customer']) { validationErrors.push(`Specify a customer`); }
            if (!payload['saf-vendor']) { validationErrors.push(`Specify a primary contractor`); }
            if (!payload['saf-work-summary']) { validationErrors.push(`Specify a summary of work comment`); }
            if (!payload['saf-picw-staff']) { validationErrors.push(`Specify a PICW`); }
            if (payload['saf-mast-access'] == 'T' && !payload['saf-structure']) { validationErrors.push(`Specify a structure`); }
            if (payload['saf-building-access'] == 'T' && !payload['saf-accommodation']) { validationErrors.push(`Specify an accommodation`); }
            // @@NOTE: external users must describe their changes when editing / re-submitting a SAF (logged on the SAF Log, see below)
            var resubmitComment = (payload.resubmitComment || '').trim();
            if (payload.id && !payload.reUse && !userInfo.isEmployee && !resubmitComment) { validationErrors.push(`Specify a comment describing the changes made to the SAF`); }


            const validateCompanyInsurance = (companyId) => {
                // @@NOTE: a missing customer / contractor is already reported above ('Specify a customer' / 'Specify a primary contractor'), the query below would fail without an id
                if (!parseInt(companyId)) { return; }
                var insuranceInfo = twcUtils.getCompanyInsuranceDetails(companyId);
                for (var k in twcUtils.Insurances) {
                    if (insuranceInfo[twcUtils.Insurances[k].field] == twcUtils.NoActiveExpired.Active) {
                        if (insuranceInfo[twcUtils.Insurances[k].fieldEx] < latestDate) {
                            // @@NOTE: TL Does not want to show insurance expiry details (unless the logged in user is the company)
                            if (userInfo.companyProfile.id == companyId) {
                                validationErrors.push(`<b>${insuranceInfo.name}:</b> ${k} Insurance will be expired by ${latestDate}`)
                            } else {
                                // @@NOTE: if the user is not the company we use a generic message and exit at the 1st failed validations otherwise the message will duplicate
                                validationErrors.push('A SAF for these dates cannot be processed for the Customer at this time. Please contact the Customer to resolve.')
                                return;
                            }
                        }
                    }
                }
            }

            // @@NOTE: new / re-used SAF: the customer and the primary contractor must be Accredited / ACA to be Renewed (the drop downs only list those, this is the server side check)
            //         not applied when editing an existing SAF: its saved companies are kept in the drop downs on purpose (data/oTWC_safUI.js: Step 3, ensureOption)
            if (!payload.id || payload.reUse) {
                core.array.each(getNotAccreditedCompanies([payload['saf-customer'], payload['saf-vendor']]), c => {
                    validationErrors.push(`<b>${c.name}</b> accreditation status is <b>${c.status_name || 'not set'}</b>, a SAF cannot be submitted`);
                });
            }

            validateCompanyInsurance(payload['saf-customer']);
            if (payload['saf-vendor'] != payload['saf-customer']) {
                validateCompanyInsurance(payload['saf-vendor']);
            }

            var crewIds = [payload['saf-picw-staff']];
            core.array.each(payload.crews, c => {
                if (payload['saf-picw-staff'] == c['saf-crew-member']) {
                    validationErrors.push(`The PICW [<b>${payload['saf-picw-staff-name']}</b>] cannot be in the crew list`);
                } else {
                    crewIds.push(c['saf-crew-member']);
                }
            })

            // @@NOTE: a missing PICW (e.g. editing a SAF whose PICW is no longer valid, so the drop down is empty) is already reported above ('Specify a PICW')
            //         remove empty ids, the profile query would fail with 'in (,x,y)'
            crewIds = crewIds.filter(id => { return !!parseInt(id); });
            var crew = twcUtils.getProfiles({ id: crewIds });

            // @@NOTE: SAF: wherever e have Climber and Rescue Climber they need to be same person
            //              i.e.: if I have 3 climber and 2 rescue the 2 rescue must be part fo the 3 climbers
            var climberCount = options.accessRequirements.conditions.find(cond => { return cond.cert?.code.toLowerCase() == twcUtils.Certs.CLIMBER.code })?.quantity;
            core.array.each(options.accessRequirements.conditions, cond => {
                var condQuantity = cond.quantity;
                if (cond.quantity == 'all') {
                    condQuantity = payload.crews.length;
                } else if (cond.quantity == 'all-climber') {
                    condQuantity = climberCount;
                }

                var certCount = crew.filter(c => {
                    return c.attendAs.find(cc => {
                        // @@NOTE: there are still few inconsistencies with casing here
                        return cc.value.toLowerCase() == cond.cert?.code.toLowerCase() && cc.exp >= latestDate;
                    });
                });

                var certExCount = crew.filter(c => {
                    return c.attendAs.find(cc => {
                        // @@NOTE: there are still few inconsistencies with casing here
                        return cc.value.toLowerCase() == cond.cert?.code.toLowerCase() && cc.exp < latestDate;
                    });
                });

                if (certCount.length < condQuantity) {
                    if (certCount.length == 0 && certExCount.length == 0) {
                        validationErrors.push(`${cond.quantity} ${cond.name}${cond.quantity == 1 ? '' : 's'} must be certified, there are none in the crew`);
                    } else if (certCount.length == 0 && certExCount.length > 0) {
                        var crewNames = certExCount.map(i => { return `<li>${i.text}</li>` }).join('');
                        validationErrors.push(`${cond.quantity} ${cond.name}${cond.quantity == 1 ? '' : 's'} must be certified, there ${certExCount.length == 1 ? 'is' : 'are'} only ${certExCount.length} compliant in the crew but the cert is expired: <ul class="twc">${crewNames}</ul>`);
                    } else {
                        var expiredCrews = '';
                        var crewNames = certCount.map(i => { return `<li>${i.text}</li>` }).join('');
                        if (certExCount.length > 0) {
                            expiredCrews = `
                                The following crew members have certification which is not valid for the duration of the SAF
                                <ul class="twc">
                                    ${certExCount.map(i => { return `<li> ${i.text}</li>` }).join('')}
                                </ul>
                            `;

                        }
                        //validationErrors.push(`${cond.quantity} ${cond.name} ${cond.quantity == 1 ? 'is' : 'are'} required, there ${certCount.length == 1 ? 'is' : 'are'} only ${certCount.length} compliant in the crew: <ul class="twc">${crewNames}</ul>${expiredCrews}`);
                        validationErrors.push(`${cond.quantity} ${cond.name}${cond.quantity == 1 ? '' : 's'} must be certified, there ${certCount.length == 1 ? 'is' : 'are'} only ${certCount.length} compliant in the crew: <ul class="twc">${crewNames}</ul>${expiredCrews}`);
                    }

                }
            })

            var requiresSrf = recu.lookUp('customrecord_twc_saf_type', payload['saf-type'], 'custrecord_twc_saf_type_require_srf');
            // @@NOTE: Towercom employees can raise a Construction SAF (type 'requires SRF') with no SRF / equipment actions (client request:
            //         access to install foundations, a new tower, ... no equipment work), the completion photos review then needs no actions (hasPendingSafActions)
            if (requiresSrf && !userInfo?.isEmployee) {
                if (!payload.actions || payload.actions.length == 0) { validationErrors.push(`Specify at least one action`); }
            }


            if (validationErrors.length > 0) {
                var errorHtml = 'The SAF cannot be saved:<ul class="twc">';
                core.array.each(validationErrors, e => {
                    errorHtml += `<li>${e}</li>`;
                })
                errorHtml += '</ul>';
                throw new Error(errorHtml);
            }


            var earliestBlock = 99;
            core.array.each(options.accessRequirements.timeBlocks[earliestDate]['t'].blocks, b => {
                if (b.block.id < earliestBlock) { earliestBlock = b.block.id; }
            })

            var latestBlock = 0;
            core.array.each(options.accessRequirements.timeBlocks[latestDate]['t'].blocks, b => {
                if (b.block.id > latestBlock) { latestBlock = b.block.id; }
            })

            // main SAF record
            var saf = twcSaf.get(payload.reUse ? null : payload.id);
            // @@NOTE: a cancelled (or old rejected) SAF cannot be edited / re-submitted, its actions have been detached. 'Re Use' (new SAF) is still allowed
            if (!payload.reUse && payload.id && (saf.status == twcSaf.Status.Cancelled || saf.status == twcSaf.Status.Rejected)) {
                throw new Error(`This SAF is ${saf.statusName} and cannot be changed, please use 'Re Use' to create a new SAF`);
            }
            // @@NOTE: keep the old status (edit only) to log the status change caused by the re-submit
            var oldStatus = (payload.id && !payload.reUse) ? saf.status : null;
            var oldStatusName = (payload.id && !payload.reUse) ? saf.statusName : null;
            saf.site = payload.siteId;
            saf.r_type = payload['saf-type'];
            saf.status = options.accessRequirements.autoApprove ? twcSaf.Status.Approved : twcSaf.Status.Pending;
            saf.mastAccess = payload['saf-mast-access'] == 'T';
            saf.mastAccessAbove60m = payload['saf-mast-access-height'] == 'T';
            saf.tLBuildingAccess = payload['saf-building-access'] == 'T';
            saf.craneCherrypicker = payload['saf-crane-access'] == 'T';
            saf.rooftopAccess = payload['saf-rooftop-access'] == 'T';
            saf.electricalWorks = payload['saf-electrical-access'] == 'T';
            saf.droneSurvey = payload['saf-drone-survey'] == 'T';
            saf.customer = payload['saf-customer'];
            saf.primaryContractor = payload['saf-vendor'];
            saf.summaryofWorks = payload['saf-work-summary'];
            saf.pICW = payload['saf-picw-staff'];
            saf.sAFAuthor = userInfo.profile;
            saf.accommodation = payload['saf-accommodation'];
            saf.structure = payload['saf-structure'];
            saf.startTimeBlock = twcUtils.parsesSAFDateTime(`${earliestDate} ${twcUtils.getTimeBlockTimeRange(earliestBlock).start}`);
            saf.endTimeBlock = twcUtils.parsesSAFDateTime(`${latestDate} ${twcUtils.getTimeBlockTimeRange(latestBlock).end}`);
            saf.conditionsofAccess = b64.decode(options.conditionsOfAccessHtml);
            // @@NOTE: photo req. delay: TL only field ('saf-photo-delay', data/oTWC_safUI.js), customers / contractors do not send it => keep the SAF value
            //         empty => null (the default delay applies, twcConfig.SAF_PHOTO_REQ_DELAY_DEFAULT), 0 is a valid value
            //         (it used to be always overwritten: an external save, or a TL edit with the empty field, cleared the delay)
            if (payload['saf-photo-delay'] !== undefined) {
                var photoDelay = parseInt(payload['saf-photo-delay']);
                saf.worksPhotosReqDelay = isNaN(photoDelay) ? null : photoDelay;
            }

            // @@NOTE: an existing SAF may still point to company documents that were deleted / replaced since (company file made inactive, oTWC_companyProfileUtils.js)
            //         NetSuite then refuses to save the SAF (invalid reference on H&S / Method Statement): the inactive files are dropped first
            if (payload.id && !payload.reUse) {
                saf.health_and_Safety = keepActiveFiles(saf.health_and_Safety);
                saf.methodStatement = keepActiveFiles(saf.methodStatement);
            }

            var safId = saf.save();

            // attachments
            // @@NOTE: payload.documents is only sent when the documents section was loaded (ui/js/oTWC_siteAccess.js: refreshVendorDocuments)
            //         so the selection is applied as is: nothing ticked => no H&S / Method Statement (it used to keep the old ones)
            if (payload.documents) {

                saf = twcSaf.get(safId);

                var docIds = [];
                for (var d in payload.documents) { if (payload.documents[d]) { docIds.push(parseInt(d.replace('file_toggle_', ''))); } }
                docIds = docIds.filter(i => { return !isNaN(i); });

                try {
                    var health_and_Safety = [];
                    var methodStatement = [];
                    if (docIds.length > 0) {
                        var sql = `
                            select  f.id, ft.custrecord_twc_file_type_hs as health_safety, ft.custrecord_twc_file_type_method as method_stat, ft.custrecord_twc_file_type_insurance as insurance
                            from    customrecord_twc_file f
                            join    customrecord_twc_file_type ft on ft.id = f.custrecord_twc_file_type
                            where   f.id in (${docIds.join(',')})
                            and     f.isinactive = 'F'
                        `;

                        coreSQL.each(sql, f => {
                            if (f.health_safety == 'T') { health_and_Safety.push(f.id); }
                            if (f.method_stat == 'T') { methodStatement.push(f.id); }
                        });
                    }
                    saf.health_and_Safety = health_and_Safety;
                    saf.methodStatement = methodStatement;
                    saf.save();
                } catch (error) {
                    saf.logEx('Error while attaching files', error);
                }
            }


            if (payload.id) {
                if (payload.reUse) {
                    saf.logInfo('SAF Reused from: ' + recu.lookUp(twcSaf.Type, payload.id, 'name'));
                } else {
                    // @@NOTE: SAF Log messages are filtered for external users, use the shared constants (data/oTWC_safLog.js: LogMessage)
                    //         the status change is written first, then the edit (with the comment): the log is newest first so the comment shows above the status change,
                    //         same as a TL status change / comment (editSafStatus), the order used to be reversed here (client request: consistent order)
                    if (oldStatus && oldStatus != saf.status) {
                        saf.logInfo(twcSafLog.LogMessage.StatusChanged, `status changed to: ${twcSaf.getSafStatusName(saf.status)} - old status: ${oldStatusName}`);
                    }
                    saf.logInfo(twcSafLog.LogMessage.Edited, resubmitComment || null);
                }
            } else {
                saf.logInfo('SAF Created');
            }

            var errors = false;

            // time blocks
            // @@NOTE: re-use: payload.id is the ORIGINAL SAF, its time blocks must not be touched (Issue 123: re-using a SAF removed the original SAF from the calendar)
            if (payload.id && !payload.reUse) {
                coreSQL.each(`select id from customrecord_twc_saf_tm_blk where custrecord_twc_saf_tm_blk_saf = ${payload.id}`, r => {
                    recu.del('customrecord_twc_saf_tm_blk', r.id);
                })
            }
            for (var d in options.accessRequirements.timeBlocks) {
                if (!options.accessRequirements.timeBlocks[d]['t']) { continue; }
                core.array.each(options.accessRequirements.timeBlocks[d]['t'].blocks, b => {
                    try {
                        //var tb = twcSafTimeBlock.get(b.id == 'new' ? null : b.id);
                        var tb = twcSafTimeBlock.get();
                        tb.sAF = safId;
                        tb.blockDate = (new Date(d)).addHours(12);
                        tb.block = b.block.id;
                        tb.save();
                    } catch (error) {
                        saf.logEx('Error while saving time block', error);
                        errors = true;
                    }
                });
            }


            // crews
            if (payload.crews) {
                core.array.each(payload.crews, c => {
                    try {

                        var crew = twcSafCrew.get(payload.reUse ? null : c.id);
                        crew.sAF = safId;
                        crew.member = c['saf-crew-member'];
                        crew.attendAs = c['saf-crew-attend-as'];
                        crew.save();
                    } catch (error) {
                        saf.logEx('Error while saving crew record', error);
                        errors = true;
                    }
                })
            }

            // @@NOTE: re-use: the crew rows belong to the original SAF, they must never be deleted (re-used crew rows have no id anyway, data/oTWC_safUI.js: getSafCrew)
            if (payload.crews_deleted && !payload.reUse) {
                core.array.each(payload.crews_deleted, c => {
                    try {
                        if (!c.id) { return; }
                        recu.del(twcSafCrew.Type, c.id);

                    } catch (error) {
                        saf.logEx('Error while deleting crew record', error);
                        errors = true;
                    }
                })
            }

            // @@NOTE: actions detached from another SAF while picking the actions (oTWC_siteAccess.js: TWCEqActionForm.detachOtherSaf)
            //         applied now (on save) and before the actions below are attached to this SAF
            if (payload.actions_detach_other) {
                core.array.each(payload.actions_detach_other, d => {
                    try {
                        detachSafAction(d);
                        saf.logInfo(`Eq. Action [${recu.lookUp(twcEqAct.Type, d.id, 'name')}] detached from SAF [${recu.lookUp(twcSaf.Type, d.saf, 'name')}]`);
                    } catch (error) {
                        saf.logEx('Error while detaching action from other SAF', error);
                        errors = true;
                    }
                })
            }

            if (payload.actions) {
                core.array.each(payload.actions, a => {
                    try {
                        // @@NOTE: a new SAF action can only be created for a Pending EA (completed / cancelled EAs cannot be picked, see twcUtils.getSrfActions)
                        if (payload.reUse || !a.id) {
                            var eaStatus = coreSQL.first(`select custrecord_twc_eq_action_sts as s, custrecord_twc_eq_action_saf as saf, BUILTIN.DF(custrecord_twc_eq_action_saf) as saf_name, name from customrecord_twc_eq_action where id = ${parseInt(a.ea_id)}`);
                            if (eaStatus?.s != twcUtils.EqActionStatus.Pending) {
                                throw new Error(`Eq. Action [${eaStatus?.name || a.ea_id}] is not pending, it cannot be added to the SAF`);
                            }
                            // @@NOTE: an EA still attached to another SAF must be detached from it first (actions_detach_other, applied above)
                            //         (Issue 123: on re-use the original SAF actions were attached to the new SAF without being detached from the original one)
                            if (eaStatus.saf && eaStatus.saf != safId) {
                                throw new Error(`Eq. Action [${eaStatus.name}] is attached to SAF [${eaStatus.saf_name}], it must be detached from it first`);
                            }
                        }
                        var action = twcSafAction.get(payload.reUse ? null : a.id);
                        action.sAF = safId;
                        action.sAF_ACTIONEA = a.ea_id;
                        if (a[twcSafAction.Fields.SAF_ACTION_STATUS]) {
                            action.sAF_ACTIONStatus = a[twcSafAction.Fields.SAF_ACTION_STATUS];
                        } else {
                            action.sAF_ACTIONStatus = twcUtils.SafActionStatus.Pending;
                        }
                        if (a[twcSafAction.Fields.DETACH_REASON]) {
                            action.detachReason = a[twcSafAction.Fields.DETACH_REASON];
                            action.detachComment = a[twcSafAction.Fields.DETACH_COMMENT];
                        }
                        action.save();

                        if (a[twcSafAction.Fields.SAF_ACTION_STATUS] == twcUtils.SafActionStatus.Detached) {
                            if (recu.lookUp(twcEqAct.Type, a.ea_id, twcEqAct.Fields.EA_SAF)?.value == safId) {
                                recu.submit(twcEqAct.Type, a.ea_id, twcEqAct.Fields.EA_SAF, null);
                            }
                            //
                        } else {
                            recu.submit(twcEqAct.Type, a.ea_id, twcEqAct.Fields.EA_SAF, safId);
                        }
                    } catch (error) {
                        saf.logEx('Error while saving action record', error);
                        errors = true;
                    }
                })
            }

            return { id: safId, errors: errors }

        }

        // @@NOTE: the companies (customer / primary contractor) whose accreditation status does not allow a SAF (only Accredited / ACA to be Renewed do)
        //         same rule as the SAF drop downs (twcUtils.getCompanies) and userInfo.canEnterSAF (oTWC_config.js)
        function getNotAccreditedCompanies(companyIds) {
            var ids = (companyIds || []).map(i => { return parseInt(i); }).filter(i => { return !isNaN(i); });
            if (ids.length == 0) { return []; }
            var allowed = [twcUtils.CompanyAccreditationStatus.Accredited, twcUtils.CompanyAccreditationStatus.ToBeRenewed];
            return coreSQL.run(`
                select  c.id, c.name, c.custrecord_twc_co_accred_status as status, BUILTIN.DF(c.custrecord_twc_co_accred_status) as status_name
                from    customrecord_twc_company c
                where   c.id in (${ids.join(',')})
            `).filter(c => { return allowed.indexOf(parseInt(c.status)) < 0; });
        }

        // @@NOTE: multiselect value (array or comma separated string) => the ids of the files still active (customrecord_twc_file), as an array
        function keepActiveFiles(value) {
            var ids = Array.isArray(value) ? value : (value ? value.toString().split(',') : []);
            ids = ids.map(i => { return parseInt(`${i}`.trim()); }).filter(i => { return !isNaN(i); });
            if (ids.length == 0) { return []; }
            var active = coreSQL.run(`select id from customrecord_twc_file where isinactive = 'F' and id in (${ids.join(',')})`).map(r => { return parseInt(r.id); });
            return ids.filter(i => { return active.indexOf(i) >= 0; });
        }

        // @@NOTE: customers / contractors (non employees) can cancel their own SAF only when it is Pending, Approved or Awaiting Photos (Issue 316: SAFs in the past)
        //         or Feedback Issued (they can edit it, so they can cancel it instead of re-submitting it first)
        //         own SAF = raised by the user's company (twcConfig.isSafRaisedByUserCompany, Issue 316: it was 'the user's company is the SAF customer or primary contractor'),
        //         the user also needs at least EDIT permission (VIEW is read-only)
        //         used by the page (ui/oTWC_siteAccess_sl.js: 'Cancel SAF' button) and enforced again on the server (editSafStatus)
        function canExternalCancelSaf(userInfo, safStatus, safId) {
            if (!userInfo || userInfo.isEmployee) { return false; }
            if (!twcConfig.hasPermissionLevel(userInfo.permission, twcConfig.PERMISSION_LEVEL.EDIT)) { return false; }
            if (safStatus != twcSaf.Status.Pending && safStatus != twcSaf.Status.Approved && safStatus != twcSaf.Status.AwaitingPhotos && safStatus != twcSaf.Status.FeedbackIssued) { return false; }
            return twcConfig.isSafRaisedByUserCompany(userInfo, safId);
        }

        // @@NOTE: customers / contractors (non employees) uploading completion photos move their own SAF to 'Photos Received'
        //         (from Awaiting Photos / Partially Complete, 'Upload Completion Photos' button, ui/js/oTWC_siteAccess.js: uploadPhotos)
        //         same ownership rules as canExternalCancelSaf, no comment allowed
        //         Upload Completion Photos needs EDIT permission like cancel (employees too, see ui/oTWC_siteAccess_sl.js, it was FULL, client request)
        function canExternalSetPhotosReceived(userInfo, options, saf) {
            if (!userInfo || userInfo.isEmployee) { return false; }
            if (options.status != twcSaf.Status.PhotosReceived || options.comment) { return false; }
            if (!twcConfig.hasPermissionLevel(userInfo.permission, twcConfig.PERMISSION_LEVEL.EDIT)) { return false; }
            if (saf.status != twcSaf.Status.AwaitingPhotos && saf.status != twcSaf.Status.PartiallyComplete) { return false; }
            var companyId = userInfo.companyProfile?.id;
            if (!companyId) { return false; }
            return saf.customer == companyId || saf.primaryContractor == companyId;
        }

        function editSafStatus(options, userInfo) {
            var saf = twcSaf.get(options.saf);
            try {
                var statusChanged = options.status ? saf.status != options.status : false;
                var commentCHanged = options.comment ? saf.reviewComment != options.comment : false;
                if (!statusChanged && !commentCHanged) { return; }

                // @@NOTE: non employees can only cancel their own SAF (Pending / Approved / Awaiting Photos / Feedback Issued) or set it to Photos Received after uploading completion photos,
                //         no other status change and no comment only change (see canExternalCancelSaf / canExternalSetPhotosReceived)
                // @@NOTE: employees need FULL permission ('Change Status / Comment' button, ui/oTWC_siteAccess_sl.js, it was EDIT, client request: NEXUS role permissions)
                if (userInfo?.isEmployee) { twcConfig.requirePermissionLevel(userInfo, twcConfig.PERMISSION_LEVEL.FULL, 'change the status of this SAF'); }
                if (!userInfo?.isEmployee) {
                    var externalAllowed = statusChanged && (
                        (options.status == twcSaf.Status.Cancelled && canExternalCancelSaf(userInfo, saf.status, options.saf)) ||
                        canExternalSetPhotosReceived(userInfo, options, saf)
                    );
                    if (!externalAllowed) {
                        throw new Error('You do not have permissions to change the status of this SAF');
                    }
                }

                // @@NOTE: 'Rejected' is no longer used (it had the same effect as 'Cancelled'), a cancelled (or old rejected) SAF cannot be re-opened
                if (statusChanged && options.status == twcSaf.Status.Rejected) { throw new Error(`The 'Rejected' status is no longer used, please use 'Cancelled'`); }
                if (statusChanged && (saf.status == twcSaf.Status.Cancelled || saf.status == twcSaf.Status.Rejected)) {
                    throw new Error(`This SAF is ${saf.statusName}, its status cannot be changed`);
                }
                // @@NOTE: a comment (the reason) is mandatory when cancelling a SAF
                if (statusChanged && options.status == twcSaf.Status.Cancelled && !(options.comment || '').trim()) {
                    throw new Error('Please, specify a comment (reason) to cancel the SAF');
                }
                // @@NOTE: 'Feedback Issued' sends the SAF back to the submitter: the comment (the feedback) is mandatory, the actions stay attached (unlike Cancelled)
                if (statusChanged && options.status == twcSaf.Status.FeedbackIssued && !(options.comment || '').trim()) {
                    throw new Error('Please, specify the feedback (comment) for the SAF submitter');
                }

                var safRequiresSrf = twcUtils.getSafType(saf.r_type)?.requires_srf == 'T';
                if (statusChanged && (options.status == twcSaf.Status.Cancelled || options.status == twcSaf.Status.Rejected)) {
                    if (safRequiresSrf) { validateAndDetachActions(options.saf); }
                }

                var logMsgStatus = ''; var infoStatus = '';
                if (statusChanged) {
                    logMsgStatus = twcSafLog.LogMessage.StatusChanged;
                    infoStatus = `status changed to: ${twcSaf.getSafStatusName(options.status)} - old status: ${saf.statusName}`;
                }

                if (options.status) {
                    saf.status = options.status;
                    if (options.status == twcSaf.Status.Approved) {
                        saf.worksEndDate = (new Date()).addHours(12);
                        // @@NOTE: no delay on the SAF => default delay (same as svc/oTWC_saf_sts_update_svc.js), an explicit 0 is kept
                        var photoDelay = parseInt(saf.worksPhotosReqDelay);
                        if (isNaN(photoDelay)) { photoDelay = parseInt(twcConfig.SAF_PHOTO_REQ_DELAY_DEFAULT) || 0; }
                        // @@NOTE: photos requested = the day the Awaiting Photos job moves the SAF: the day after the LAST time block + delay
                        //         (it was the approval date + delay), fallback: approval date + delay when the SAF has no time block
                        var lastBlockDate = coreSQL.first(`select TO_CHAR(MAX(custrecord_twc_saf_tm_blk_date), 'YYYY-MM-DD') as last_date from customrecord_twc_saf_tm_blk where custrecord_twc_saf_tm_blk_saf = ${parseInt(options.saf) || 0}`)?.last_date;
                        if (lastBlockDate) {
                            var p = lastBlockDate.split('-').map(x => { return parseInt(x); });
                            saf.completionPhotosRequested = (new Date(p[0], p[1] - 1, p[2], 12)).addDays(photoDelay + 1);
                        } else {
                            saf.completionPhotosRequested = saf.worksEndDate.addDays(photoDelay);
                        }
                    }
                }
                if (options.comment) { saf.reviewComment = options.comment; }

                var reviewReset = false;
                if (statusChanged && options.status == twcSaf.Status.PhotosReceived) {
                    saf.completionPhotosReceived = (new Date()).addHours(12);
                    // @@NOTE: new completion photos (e.g. a Partially Complete SAF, client request) = new review round: the reviewer must be assigned again
                    //         and the whole review / approval process repeated (Assign Reviewer -> Review Photos -> Approve Photos Review, see setSafReviewer)
                    //         the previous round stays in the Completion Photos Log, the issued review comment (REVIEW_COMMENT) is kept until the next approval
                    reviewReset = !!saf.completionReviewer || saf.reviewPendingApproval === true || !!saf.proposedReviewComment;
                    saf.completionReviewer = null;
                    saf.reviewPendingApproval = false;
                    saf.proposedReviewComment = null;
                    saf.proposedCompletedActions = null;
                }

                if (statusChanged && options.status == twcSaf.Status.Complete) {
                    validateAndCompleteActions(options.saf);
                    // @@NOTE: completed manually: any completion photos review still pending approval is no longer relevant
                    saf.reviewPendingApproval = false;
                    saf.proposedReviewComment = null;
                    saf.proposedCompletedActions = null;
                }

                saf.save();

                // @@NOTE: status changes / comments in the completion photos phase go to the Completion Photos Log (PHOTOS category)
                var logCategory = twcSafLog.isPhotoStatus(options.status || saf.status) ? twcSafLog.LogCategory.Photos : null;
                if (statusChanged) {
                    if (options.status == twcSaf.Status.Rejected) {
                        saf.logWarn(logMsgStatus, infoStatus, null, logCategory);
                    } else {
                        saf.logInfo(logMsgStatus, infoStatus, null, logCategory);
                    }
                }

                if (commentCHanged) {
                    saf.logInfo(twcSafLog.LogMessage.Comment, options.comment, null, logCategory);
                }
                if (reviewReset) {
                    // @@NOTE: TL only log entry (not StatusChanged / Comment, see twcSafLog.LogMessage)
                    saf.logInfo(twcSafLog.LogMessage.ReviewReset, 'the previous review (reviewer / pending approval) has been cleared, a reviewer must be assigned again', null, twcSafLog.LogCategory.Photos);
                }
            } catch (error) {
                saf.logEx('Error while changing status/comments', error);
                throw error;
            }
        }

        function validateAndDetachActions(saf) {
            var safActions = coreSQL.run(`
                select  sa.id saf_action_id, ea.id as ea_action_id, ea.name as eq_action, 
                        sa.custrecord_twc_saf_a_status as saf_status, BUILTIN.DF(sa.custrecord_twc_saf_a_status) as saf_status_name,
                        ea.custrecord_twc_eq_action_sts as ea_status, BUILTIN.DF(ea.custrecord_twc_eq_action_sts) as ea_status_name
                from    customrecord_twc_saf_action sa
                join    customrecord_twc_eq_action ea on ea.id = sa.custrecord_twc_saf_a_ea and ea.custrecord_twc_eq_action_saf = sa.custrecord_twc_saf_a_saf
                where   sa.custrecord_twc_saf_a_saf = ${saf}
            `);

            var anyNotPendingOrDetached = false;
            core.array.each(safActions, sa => {
                if (sa.saf_status != twcUtils.SafActionStatus.Pending && sa.saf_status != twcUtils.SafActionStatus.Detached) {
                    anyNotPendingOrDetached = true;
                    return false;
                }
            })

            if (anyNotPendingOrDetached) {
                throw new Error('In order to cancel or reject the SAF all actions must either be pending or detached');
            }

            core.array.each(safActions, sa => {
                recu.submit(twcSafAction.Type, sa.saf_action_id, twcSafAction.Fields.SAF_ACTION_STATUS, twcUtils.SafActionStatus.Detached);
                recu.submit(twcEqAct.Type, sa.ea_action_id, twcEqAct.Fields.EA_SAF, null);
            })
        }

        function validateAndCompleteActions(saf, actions) {
            // throw new Error(JSON.stringify(actions))

            var safActions = coreSQL.run(`
                select  sa.id saf_action_id, ea.id as ea_action_id, ea.name as eq_action, ea.custrecord_twc_eq_action_eq as equip_id, ea.custrecord_twc_eq_action_type as ea_type,
                        sa.custrecord_twc_saf_a_status as saf_status, BUILTIN.DF(sa.custrecord_twc_saf_a_status) as saf_status_name,
                        ea.custrecord_twc_eq_action_sts as ea_status, BUILTIN.DF(ea.custrecord_twc_eq_action_sts) as ea_status_name,
                        TO_CHAR(s.${twcSaf.Fields.WORKS_END_DATE}, 'yyyy-MM-dd') as works_end_date
                from    customrecord_twc_saf_action sa
                join    customrecord_twc_eq_action ea on ea.id = sa.custrecord_twc_saf_a_ea and ea.custrecord_twc_eq_action_saf = sa.custrecord_twc_saf_a_saf
                join    ${twcSaf.Type} s on s.id = sa.custrecord_twc_saf_a_saf
                where   sa.custrecord_twc_saf_a_saf = ${saf}
                and     sa.custrecord_twc_saf_a_status in (${twcUtils.SafActionStatus.Pending}, ${twcUtils.SafActionStatus.AwaitingPhotos})
            `);

            var actionSkipped = false;
            core.array.each(safActions, sa => {
                if (actions && actions.indexOf(parseInt(sa.saf_action_id)) < 0) {
                    actionSkipped = true;
                    return;
                }
                recu.submit(twcSafAction.Type, sa.saf_action_id, [twcSafAction.Fields.SAF_ACTION_STATUS, twcSafAction.Fields.SAF_ACTION_COMPLETE], [twcUtils.SafActionStatus.Complete, true]);
                recu.submit(twcEqAct.Type, sa.ea_action_id, twcEqAct.Fields.EA_STATUS, twcUtils.EaActionStatus.Complete);

                // @@NOTE: installed / removed date = SAF Works End Date (set when the SAF is approved), today if not set
                var worksEndDate = sa.works_end_date ? twcUtils.fromJsToNs(sa.works_end_date) : new Date();
                if (sa.ea_type == twcUtils.EqActionType.Licence || sa.ea_type == twcUtils.EqActionType.SwapLicence) {
                    recu.submit(twcEquipment.Type, sa.equip_id, [twcEquipment.Fields.EQUIPMENT_INSTALL_STATUS, twcEquipment.Fields.INSTALLED_DATE], [twcUtils.EqInstallStatus.Installed, worksEndDate])
                    if (sa.ea_type == twcUtils.EqActionType.SwapLicence) { moveAtmeToSwappedTme(sa.ea_action_id, sa.equip_id); }
                } else if (sa.ea_type == twcUtils.EqActionType.Unlicence || sa.ea_type == twcUtils.EqActionType.SwapUnlicence) {
                    recu.submit(twcEquipment.Type, sa.equip_id, [twcEquipment.Fields.EQUIPMENT_INSTALL_STATUS, twcEquipment.Fields.REMOVED_DATE], [twcUtils.EqInstallStatus.Removed, worksEndDate])
                }
            })
            return !actionSkipped;
        }

        // @@IMPORTANT: TME swap: the ATMEs and Feeders that are NOT swapped with it must move to the new TME (otherwise they stay on the removed panel)
        //              runs when the new TME is installed (its Swap Licence EA completed by the SAF, see validateAndCompleteActions)
        //                  old TME = equipment of the Swap Unlicence EA of the same SRF item
        //                  moved   = ATMEs / Feeders whose parent is the old TME, unless already removed or with an open removal / swap of their own (they go with the old TME)
        //              swapped ATMEs / Feeders need nothing: their new equipment is created with the new TME as parent (oTWC_srfWorkflowEngine.js: initEquipment)
        //              (the function name is kept for the existing call sites, it moves Feeders too)
        // @@NOTE: the moved children also get the TME Group (TMEG) of the new TME (modules/oTWC_eqTmeGroup.js), normally unchanged (a swap-in TME inherits the old TME TMEG): safety net
        //         if neither TME has a TMEG yet (data not backfilled) the swap-in TME would inherit fmt(old TME id), so that is used
        function moveAtmeToSwappedTme(eaId, newTmeId) {
            if (!eaId || !newTmeId) { return; }
            var swap = coreSQL.first(`
                select  old_ea.${twcEqAct.Fields.EA_EQUIPMENT} as old_tme, new_eq.${twcEquipment.Fields.EQUIPMENT_CLASS} as eq_class,
                        new_eq.${twcEquipment.Fields.TME_GROUP} as new_tme_group, old_eq.${twcEquipment.Fields.TME_GROUP} as old_tme_group
                from    ${twcEqAct.Type} new_ea
                join    ${twcEquipment.Type} new_eq on new_eq.id = new_ea.${twcEqAct.Fields.EA_EQUIPMENT}
                join    ${twcEqAct.Type} old_ea on old_ea.${twcEqAct.Fields.EA_SRF_ITEM} = new_ea.${twcEqAct.Fields.EA_SRF_ITEM}
                                               and old_ea.${twcEqAct.Fields.EA_TYPE} = ${twcUtils.EqActionType.SwapUnlicence}
                left join ${twcEquipment.Type} old_eq on old_eq.id = old_ea.${twcEqAct.Fields.EA_EQUIPMENT}
                where   new_ea.id = ${parseInt(eaId)}
            `);
            if (!swap?.old_tme || swap.eq_class != twcUtils.SrfStepType.TME || swap.old_tme == newTmeId) { return; }

            var tmeGroup = swap.new_tme_group || swap.old_tme_group || twcTmeg.fmt(swap.old_tme);

            var children = coreSQL.run(`
                select  eq.id
                from    ${twcEquipment.Type} eq
                where   eq.${twcEquipment.Fields.PARENT_TME_ID} = ${parseInt(swap.old_tme)}
                and     eq.${twcEquipment.Fields.EQUIPMENT_CLASS} in (${twcUtils.SrfStepType.ATME}, ${twcUtils.SrfStepType.FEEDER})
                and     NVL(eq.${twcEquipment.Fields.EQUIPMENT_INSTALL_STATUS}, 0) != ${twcUtils.EqInstallStatus.Removed}
                and     not exists (
                            select  1
                            from    ${twcEqAct.Type} rea
                            where   rea.${twcEqAct.Fields.EA_EQUIPMENT} = eq.id
                            and     rea.${twcEqAct.Fields.EA_TYPE} in (${twcUtils.EqActionType.Unlicence}, ${twcUtils.EqActionType.SwapUnlicence})
                            and     rea.${twcEqAct.Fields.EA_STATUS} in (${twcUtils.EqActionStatus.Pending}, ${twcUtils.EqActionStatus.AlreadyRemoved}, ${twcUtils.EqActionStatus.NeverInstalled})
                        )
            `);
            // @@NOTE: one submit per child (same governance as before): parent and TMEG together
            core.array.each(children, child => {
                recu.submit(twcEquipment.Type, child.id, [twcEquipment.Fields.PARENT_TME_ID, twcEquipment.Fields.TME_GROUP], [newTmeId, tmeGroup]);
            });
            core.logDebug('SWAP-MOVE-ATME', `old TME ${swap.old_tme} => new TME ${newTmeId} (${tmeGroup}): ${children.length} ATME(s) / Feeder(s) moved`);
        }

        function saveSafImage(options) {
            nsFileUtils.checkUploadSize(options.photo);

            var fileType = coreSQL.first(`select id from customrecord_twc_file_type where custrecord_twc_file_type_image = 'T' order by created`)?.id;

            var safInfo = coreSQL.first(`
                select  saf.name, site.${twcSite.Fields.SITE_ID} as site_id
                from    ${twcSaf.Type} saf
                join    ${twcSite.Type} site on site.id = ${twcSaf.Fields.SITE}
                where   saf.id = ${options.saf}
            `)
            var safFolder = nsFileUtils.createFolderIfNotExist(`${twcUtils.ROOT_FILE_FOLDER}/${safInfo.site_id}/SAF/${safInfo.name}`);

            var nsFile = nsFileUtils.writeFile({
                name: `${options.saf}_${options.photo.name}`,
                fileType: nsFileUtils.getFileType(options.photo.type),
                content: options.photo.content,
                folder: safFolder,
                size: parseInt(options.photo.size) || null,
            });

            var safImage = twcFile.get();
            safImage.name = options.photo.name;
            safImage.recordType = twcSaf.Type;
            safImage.recordID = options.saf;
            safImage.description = options.photo.notes || '';
            safImage.file = nsFile.fileId;
            safImage.fileSize = parseInt(options.photo.size) || null;     // @@NOTE: bytes, taken in the browser when the file is picked (readFile: File.size), accurate for large files too (custrecord_twc_file_size) (resized photo: the resized size)
            safImage.r_type = fileType;
            safImage.save();

            //recu.submit(twcSaf.Type, options.saf, [twcSaf.Fields.STATUS, twcSaf.Fields.COMPLETION_PHOTOS_RECEIVED], [twcSaf.Status.PhotosReceived, new Date()])

        }

        // @@NOTE: completion photos review process (TL only):
        //              1. an employee assigns a reviewer (setSafReviewer)
        //              2. the reviewer reviews the photos: comment + completed actions are only PROPOSED, the SAF is flagged 'review pending approval' (setSafReviewed)
        //              3. an approver (employee with 'Can Approve SAF Photo Reviews') amends the comment and approves (approveSafReview) or sends it back to the reviewer (sendBackSafReview)
        //                 only on approval the actions are completed, the status changes and the comment is issued to the submitter (PHOTOS log 'status changed' + 'Comment')
        //         all log entries go to the Completion Photos Log (PHOTOS category), only 'status changed' / 'Comment' are visible to external users
        function setSafReviewer(options, userInfo) {
            if (!userInfo.isEmployee) { throw new Error('You do not have permissions to assign a reviewer'); }
            if (twcSaf.get(options.saf).reviewPendingApproval === true) { throw new Error('The review is pending approval, the reviewer cannot be changed'); }
            recu.submit(twcSaf.Type, options.saf, twcSaf.Fields.COMPLETION_REVIEWER, options.reviewer.value);
            twcSafLog.logInfo(options.saf, twcSafLog.LogMessage.ReviewerAssigned, options.reviewer.text, null, twcSafLog.LogCategory.Photos);
        }

        // @@NOTE: true if the SAF has actions still to complete (Pending / Awaiting Photos), same filter as validateAndCompleteActions
        function hasPendingSafActions(safId) {
            return !!coreSQL.first(`
                select  sa.id
                from    customrecord_twc_saf_action sa
                where   sa.custrecord_twc_saf_a_saf = ${parseInt(safId) || 0}
                and     sa.custrecord_twc_saf_a_status in (${twcUtils.SafActionStatus.Pending}, ${twcUtils.SafActionStatus.AwaitingPhotos})
            `);
        }

        function setSafReviewed(options, userInfo) {
            var saf = twcSaf.get(options.saf);
            if (!userInfo.isEmployee || saf.completionReviewer != userInfo.profile) { throw new Error('Only the assigned reviewer can review the completion photos'); }
            if (saf.reviewPendingApproval) { throw new Error('The review is already pending approval'); }
            var comment = (options.comment || '').trim();
            if (!comment) { throw new Error('Please, specify a review comment'); }
            // @@NOTE: a SAF with no pending actions (Construction SAF raised by Towercom with no equipment, see saveNewSaf) is reviewed with no actions
            if ((!options.actions || options.actions.length == 0) && hasPendingSafActions(options.saf)) { throw new Error('Please, select at least one completed action'); }
            if (!options.actions) { options.actions = []; }

            recu.submit(twcSaf.Type, options.saf,
                [twcSaf.Fields.PROPOSED_REVIEW_COMMENT, twcSaf.Fields.PROPOSED_COMPLETED_ACTIONS, twcSaf.Fields.REVIEW_PENDING_APPROVAL],
                [comment, JSON.stringify(options.actions.map(a => { return parseInt(a); })), true]);
            twcSafLog.logInfo(options.saf, twcSafLog.LogMessage.PhotosReviewed, comment, null, twcSafLog.LogCategory.Photos);
        }

        function getPendingReview(safId, userInfo) {
            if (!userInfo.canApproveSafReview) { throw new Error('You do not have permissions to approve completion photos reviews'); }
            var saf = twcSaf.get(safId);
            if (!saf.reviewPendingApproval) { throw new Error('There is no review pending approval for this SAF'); }
            return saf;
        }

        // @@NOTE: data for the approver dialog (ui/js/oTWC_siteAccess.js: approveReview): proposed comment + the actions the reviewer marked as completed
        function getPendingSafReview(options, userInfo) {
            var saf = getPendingReview(options.saf, userInfo);
            var actionIds = [];
            try { actionIds = JSON.parse(saf.proposedCompletedActions || '[]').map(a => { return parseInt(a); }).filter(a => { return !isNaN(a); }); } catch (e) { actionIds = []; }
            var actions = (actionIds.length == 0) ? [] : coreSQL.run(`
                select  sa.id, ea.name as eq_action, BUILTIN.DF(ea.custrecord_twc_eq_action_type) as ea_type, BUILTIN.DF(ea.custrecord_twc_eq_action_eq) as equipment
                from    customrecord_twc_saf_action sa
                join    customrecord_twc_eq_action ea on ea.id = sa.custrecord_twc_saf_a_ea
                where   sa.id in (${actionIds.join(',')})
            `);
            return {
                comment: saf.proposedReviewComment || '',
                reviewer: saf.completionReviewerName || '',
                actions: actions
            }
        }

        function approveSafReview(options, userInfo) {
            var saf = getPendingReview(options.saf, userInfo);
            var comment = (options.comment || '').trim();
            if (!comment) { throw new Error('Please, specify a review comment'); }

            var proposedActions = [];
            try { proposedActions = JSON.parse(saf.proposedCompletedActions || '[]').map(a => { return parseInt(a); }).filter(a => { return !isNaN(a); }); } catch (e) { proposedActions = []; }

            // @@NOTE: Issue 320 (client request): the approver can change the actions ticked by the reviewer (ui/js/oTWC_siteAccess.js: approveReview sends options.actions)
            //         no options.actions => the reviewer's selection (as before). Only the pending actions of this SAF are kept (same filter as validateAndCompleteActions)
            var actions = Array.isArray(options.actions) ? options.actions.map(a => { return parseInt(a); }).filter(a => { return !isNaN(a); }) : proposedActions;
            if (actions.length > 0) {
                var pendingIds = coreSQL.run(`
                    select  sa.id
                    from    customrecord_twc_saf_action sa
                    where   sa.custrecord_twc_saf_a_saf = ${parseInt(options.saf) || 0}
                    and     sa.custrecord_twc_saf_a_status in (${twcUtils.SafActionStatus.Pending}, ${twcUtils.SafActionStatus.AwaitingPhotos})
                `).map(r => { return parseInt(r.id); });
                actions = actions.filter(a => { return pendingIds.indexOf(a) >= 0; });
            }
            // @@NOTE: no pending actions on the SAF (Construction SAF raised by Towercom with no equipment, see saveNewSaf): approved with no actions => Complete
            if (actions.length == 0 && hasPendingSafActions(options.saf)) { throw new Error('Please, select at least one completed action'); }
            var actionsAmended = actions.length != proposedActions.length || actions.some(a => { return proposedActions.indexOf(a) < 0; });

            var oldStatusName = saf.statusName;
            var completed = validateAndCompleteActions(options.saf, actions);
            var newStatus = completed ? twcSaf.Status.Complete : twcSaf.Status.PartiallyComplete;

            // @@NOTE: the proposal is cleared on approval: 'not pending + proposed comment' means the review was sent back (badge in ui/oTWC_siteAccess_sl.js)
            recu.submit(twcSaf.Type, options.saf,
                [twcSaf.Fields.STATUS, twcSaf.Fields.REVIEW_COMMENT, twcSaf.Fields.REVIEW_PENDING_APPROVAL, twcSaf.Fields.REVIEW_APPROVED_BY, twcSaf.Fields.REVIEW_APPROVED_DATE, twcSaf.Fields.PROPOSED_REVIEW_COMMENT, twcSaf.Fields.PROPOSED_COMPLETED_ACTIONS],
                [newStatus, comment, false, userInfo.profile || null, new Date(), null, null]);

            var photos = twcSafLog.LogCategory.Photos;
            // @@NOTE: staff only log (Photos category): what the approver changed (comment / completed actions)
            var amendedNotes = [];
            if (comment != (saf.proposedReviewComment || '').trim()) { amendedNotes.push('Comment amended by the approver'); }
            if (actionsAmended) { amendedNotes.push('Completed actions amended by the approver'); }
            twcSafLog.logInfo(options.saf, twcSafLog.LogMessage.ReviewApproved, amendedNotes.length > 0 ? amendedNotes.join(' - ') : null, null, photos);
            // @@NOTE: these two are visible to the submitter
            twcSafLog.logInfo(options.saf, twcSafLog.LogMessage.StatusChanged, `status changed to: ${twcSaf.getSafStatusName(newStatus)} - old status: ${oldStatusName}`, null, photos);
            twcSafLog.logInfo(options.saf, twcSafLog.LogMessage.Comment, comment, null, photos);
        }

        function sendBackSafReview(options, userInfo) {
            getPendingReview(options.saf, userInfo);
            var note = (options.note || '').trim();
            if (!note) { throw new Error('Please, specify a note for the reviewer'); }
            // @@NOTE: the proposed comment / actions are kept so the reviewer can amend them
            recu.submit(twcSaf.Type, options.saf, twcSaf.Fields.REVIEW_PENDING_APPROVAL, false);
            twcSafLog.logInfo(options.saf, twcSafLog.LogMessage.ReviewSentBack, note, null, twcSafLog.LogCategory.Photos);
        }

        function getSafTimeBlocks(id) {
            return coreSQL.run(`
                select  TO_CHAR(custrecord_twc_saf_tm_blk_date, 'dd/MM/yyyy') as date, BUILTIN.DF(custrecord_twc_saf_tm_blk_block) as block
                from   	customrecord_twc_saf_tm_blk
                where   custrecord_twc_saf_tm_blk_saf = ${id}
                order by custrecord_twc_saf_tm_blk_date, custrecord_twc_saf_tm_blk_block
            `)
        }

        function detachSafAction(payload) {
            //throw new Error(JSON.stringify(payload));

            var safAction = coreSQL.first(`
                select  sa.id, sa.custrecord_twc_saf_a_status as status, ea.custrecord_twc_eq_action_sts as ea_status, ea.name as ea_name
                from    customrecord_twc_saf_action sa
                join    customrecord_twc_eq_action ea on ea.id = sa.custrecord_twc_saf_a_ea
                where   sa.custrecord_twc_saf_a_saf = ${parseInt(payload.saf)}
                and     sa.custrecord_twc_saf_a_ea = ${parseInt(payload.id)}
            `);
            var safActionId = safAction?.id;

            if (!safActionId) { throw new Error(`No SAF Action found for saf [${payload.saf} and eq. act [${payload.id}]`) }
            // @@NOTE: only pending actions can be detached (a completed action must never be re-opened, see twcUtils.getSrfActions)
            if (safAction.status != twcUtils.SafActionStatus.Pending || safAction.ea_status != twcUtils.EqActionStatus.Pending) {
                throw new Error(`Eq. Action [${safAction.ea_name}] is not pending, it cannot be detached from its SAF`);
            }

            recu.submit(twcSafAction.Type, safActionId,
                [twcSafAction.Fields.SAF_ACTION_STATUS, twcSafAction.Fields.DETACH_REASON, twcSafAction.Fields.DETACH_COMMENT],
                [twcUtils.SafActionStatus.Detached, payload.reason, payload.comment]
            )

            recu.submit(twcEqAct.Type, payload.id, twcEqAct.Fields.EA_SAF, null);
        }

        // @@NOTE: TL detach from the SAF view page (oTWC_siteAccess.js: TWCSiteAccessPage.detachSafActionTL), whatever the SAF status
        //         no edit / re-submit: the SAF status does not change, only the action is detached (and the equipment action freed for another SAF)
        //         only pending actions (detachSafAction): completed work is never re-opened
        function detachSafActionTL(payload, userInfo) {
            // @@NOTE: employees with FULL permission (it was EDIT, client request: NEXUS role permissions), same as the detach column (data/oTWC_safUI.js)
            if (!userInfo.isEmployee || !twcConfig.hasPermissionLevel(userInfo.permission, twcConfig.PERMISSION_LEVEL.FULL)) { throw new Error('You do not have permission to detach equipment actions'); }
            if (!parseInt(payload.saf) || !parseInt(payload.id)) { throw new Error('invalid parameters passed'); }
            if (!payload.reason) { throw new Error('Please, specify the detach reason'); }
            var reason = twcUtils.getSafActionDetachReason().find(r => { return r.value == payload.reason; });
            if (!reason) { throw new Error('Invalid detach reason'); }
            if (reason.force_comm == 'T' && !(payload.comment || '').trim()) { throw new Error('Please, specify the detach comment'); }

            // @@NOTE: the related actions (ATME / Feeders of a TME) are read before the parent is detached
            var related = getRelatedSafActions(payload.saf, payload.id);

            detachSafAction(payload);

            var saf = twcSaf.get(payload.saf);
            var logInfo = `${reason.text}${payload.comment ? `: ${payload.comment}` : ''}`;
            var parentName = recu.lookUp(twcEqAct.Type, payload.id, 'name');
            saf.logInfo(`Eq. Action [${parentName}] detached by TL`, logInfo);

            // @@NOTE: detaching a TME detaches its related ATME / Feeders on the same SAF too (same reason / comment)
            //         only the pending ones (detachSafAction rule), the others stay and are reported back
            var skipped = [];
            core.array.each(related, r => {
                if (r.status != twcUtils.SafActionStatus.Pending || r.ea_status != twcUtils.EqActionStatus.Pending) {
                    if (r.status != twcUtils.SafActionStatus.Detached) { skipped.push(r.ea_name); }
                    return;
                }
                detachSafAction({ saf: payload.saf, id: r.ea_id, reason: payload.reason, comment: payload.comment });
                saf.logInfo(`Eq. Action [${r.ea_name}] detached by TL (related to [${parentName}])`, logInfo);
            });

            return { status: 'success', skipped: skipped };
        }

        // @@NOTE: SAF actions related to the given eq. action on the same SAF: the ATME / Feeders whose SRF item is a child of the eq. action SRF item (custrecord_twc_srf_itm_tme_srf)
        //         same parent / child link as the SAF equipment actions table (twcUtils.getSafActions: parent_srf_item)
        function getRelatedSafActions(safId, eqActionId) {
            return coreSQL.run(`
                select  sa.id, sa.custrecord_twc_saf_a_status as status, ea.id as ea_id, ea.name as ea_name, ea.custrecord_twc_eq_action_sts as ea_status
                from    customrecord_twc_saf_action sa
                join    customrecord_twc_eq_action ea on ea.id = sa.custrecord_twc_saf_a_ea
                join    customrecord_twc_srf_itm srfi on srfi.id = ea.custrecord_twc_eq_action_srf_item
                where   sa.custrecord_twc_saf_a_saf = ${parseInt(safId)}
                and     srfi.custrecord_twc_srf_itm_tme_srf = (select pea.custrecord_twc_eq_action_srf_item from customrecord_twc_eq_action pea where pea.id = ${parseInt(eqActionId)})
                order by ea.id
            `);
        }

        function deleteSaf(safId) {

            coreSQL.each(`select id from customrecord_twc_saf_log where custrecord_twc_saf_log_saf = ${safId}`, r => {
                recu.del('customrecord_twc_saf_log', r.id);
            })

            coreSQL.each(`select id from customrecord_twc_saf_crew where custrecord_twc_saf_crew_saf = ${safId}`, r => {
                recu.del('customrecord_twc_saf_crew', r.id);
            })

            coreSQL.each(`select id from customrecord_twc_saf_tm_blk where custrecord_twc_saf_tm_blk_saf = ${safId}`, r => {
                recu.del('customrecord_twc_saf_tm_blk', r.id);
            })

            coreSQL.each(`select id from customrecord_twc_saf_action where custrecord_twc_saf_a_saf = ${safId}`, r => {
                recu.del('customrecord_twc_saf_action', r.id);
            })

            coreSQL.each(`select id from customrecord_twc_eq_action where custrecord_twc_eq_action_saf = ${safId}`, r => {
                recu.submit('customrecord_twc_eq_action', r.id, ['custrecord_twc_eq_action_saf', 'custrecord_twc_eq_action_sts'], [null, twcUtils.EqActionStatus.Pending]);
            })


            recu.del('customrecord_twc_saf', safId)
        }



        return {
            getSAFInfoPanels: twcSafUI.getSAFInfoPanels,

            getSiteAccessInfo: (pageData, reUse) => {
                var saf = {};
                if (pageData.recId) {
                    // @@NOTE: this is an existing record we need to make sure we can see it
                    saf = twcSaf.select({ noAlias: true, returnFirst: true, where: { id: pageData.recId } })
                    if (!saf) { throw new Error(`No SAF found using id ${pageData.recId}`) }
                    saf.siteId = saf[twcSaf.Fields.SITE];

                    // @@NOTE: customer / primary contractor / agent pass rules (oTWC_config.js: getSafAccessFilter), also applies to 'Re Use'
                    //         (it used to follow the company ACL: agent pass users could open any SAF of the customer)
                    if (!twcConfig.isUserAllowedSaf(pageData.userInfo, pageData.recId)) {
                        throw new Error('You do not have access to see this SAF record');
                    }

                    if (reUse) {
                        // @@NOTE: Issue 123: customers / contractors can only re-use the SAFs raised by their own company (a customer cannot re-use a SAF raised by their primary contractor)
                        if (!twcConfig.isSafRaisedByUserCompany(pageData.userInfo, pageData.recId)) {
                            throw new Error('This SAF was raised by another company and cannot be re-used');
                        }
                        // @@NOTE: SAF Re-Use (client spec): rejected unless the customer and the primary contractor are Accredited / ACA to be Renewed
                        var notAccredited = getNotAccreditedCompanies([saf[twcSaf.Fields.CUSTOMER], saf[twcSaf.Fields.PRIMARY_CONTRACTOR]]);
                        if (notAccredited.length > 0) {
                            throw new Error(`This SAF cannot be re-used: ${notAccredited.map(c => { return `<b>${c.name}</b> accreditation status is <b>${c.status_name || 'not set'}</b>`; }).join(', ')}`);
                        }

                        saf.reUse = reUse;
                        saf[twcSaf.Fields.STATUS] = twcSaf.Status.Pending;
                        // @@NOTE: the PICW and the crew are re-used only if still accredited / valid (data/oTWC_safUI.js: getSafCrew, Step 4), time blocks are not re-used (getAllSafTimeBlocks)

                        // @@NOTE: Option B - the user picked a different site (re-use site dialog, ui/js/oTWC_siteAccess.js: openReUseDialog)
                        //         Electrical Works / Drone Use are kept, the site specific answers (mast / TL building / rooftop / crane, structure, accommodation) must be entered anew
                        if (pageData.siteId && pageData.siteId != saf[twcSaf.Fields.SITE]) {
                            saf[twcSaf.Fields.SITE] = pageData.siteId;
                            saf.siteId = pageData.siteId;
                            saf[twcSaf.Fields.MAST_ACCESS] = null;
                            saf[twcSaf.Fields.MAST_ACCESS_ABOVE_60M] = null;
                            saf[twcSaf.Fields.TL_BUILDING_ACCESS] = null;
                            saf[twcSaf.Fields.ROOFTOP_ACCESS] = null;
                            saf[twcSaf.Fields.CRANE__CHERRYPICKER] = null;
                            saf[twcSaf.Fields.STRUCTURE] = null;
                            saf[twcSaf.Fields.ACCOMMODATION] = null;
                        }
                    }

                } else {
                    // @@NOTE: this is a new record for the given site id
                    if (pageData.userInfo.isCustomer) { saf[twcSaf.Fields.CUSTOMER] = pageData.userInfo.companyProfile?.id; }
                    saf[twcSaf.Fields.SITE] = pageData.siteId;
                    saf.siteId = pageData.siteId;

                }
                return saf;
            },
            getAllSafTimeBlocks: getAllSafTimeBlocks,
            getAccessRequirements: getAccessRequirements,
            renderSiteAccessPanel: renderSiteAccessPanel,
            getSafCrewRecord: getSafCrewRecord,
            getSafActionRecord: getSafActionRecord,
            getSafActionList: getSafActionList,
            getVendorDocs: getVendorDocs,

            saveNewSaf: saveNewSaf,
            editSafStatus: editSafStatus,
            canExternalCancelSaf: canExternalCancelSaf,
            saveSafImage: saveSafImage,
            setSafReviewer: setSafReviewer,
            setSafReviewed: setSafReviewed,
            getPendingSafReview: getPendingSafReview,
            approveSafReview: approveSafReview,
            sendBackSafReview: sendBackSafReview,
            getSafTimeBlocks: getSafTimeBlocks,
            detachSafActionTL: detachSafActionTL,


            deleteSaf: deleteSaf


        }

    });