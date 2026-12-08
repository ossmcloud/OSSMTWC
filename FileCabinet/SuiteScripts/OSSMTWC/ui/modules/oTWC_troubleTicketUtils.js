/**
 * @NApiVersion 2.1
 * @NModuleScope public
 */
define(['SuiteBundles/Bundle 548734/O/core.js', 'SuiteBundles/Bundle 548734/O/core.sql.js', '../../data/oTWC_utils.js', '../../data/oTWC_troubleTickets.js', '../../data/oTWC_troubleTicketsUI.js', '../../O/controls/oTWC_ui_ctrl.js', '../../data/oTWC_config.js', '../../data/oTWC_site.js', '../../data/oTWC_siteUI.js', 'SuiteBundles/Bundle 548734/O/data/rec.utils.js', '../../O/oTWC_nsFileUtils.js', '../../data/oTWC_file.js', 'N/record'],
    (core, coreSQL, twcUtils, twcTrblTkts, twcTrblTktsUI, twcUI, twcConfig, twcSite, twcSiteUI, recu, nsFileUtils, twcFile, record) => {



        function getTroubleTickets(options, userInfo) {
            var ticketFields = twcUtils.getFields(twcTrblTkts.Type);
            var userFields = twcTrblTktsUI.getTicketsTableFields();

            var sqlFields = 's.id, s.id as record_id, s.name, s.custrecord_twc_trbl_tkt_case,  BUILTIN.DF(s.custrecord_twc_trbl_tkt_case) as custrecord_twc_trbl_tkt_case_text, s.custrecord_twc_trbl_tkt_site as site_id, BUILTIN.DF(s.custrecord_twc_trbl_tkt_site) as site_id_text';
            sqlFields += formatUserFields(ticketFields, userFields);

            var whereClause = 'where 1 = 1 ';
            var orderBy = `order by s.created desc`;

            // @@NOTE: TWC Employees can see everything (empty filter), customer / agent pass rules: oTWC_config.js: getTktAccessFilter
            whereClause += twcConfig.getTktAccessFilter(userInfo, 's');



            var tickets = coreSQL.run(`
                select  ${sqlFields}
                --site.${twcSite.Fields.ADDRESS_COUNTY}, site.${twcSite.Fields.SITE_TYPE}, site.${twcSite.Fields.SITE_PORTFOLIO}
                from    ${twcTrblTkts.Type} s
                join    ${twcSite.Type} site on site.id = s.${twcTrblTkts.Fields.SITE}
                ${whereClause} 
                ${orderBy}
            `)

            return {
                userFields: userFields,
                ticketFields: ticketFields,
                tickets: tickets,
                sites: getSites(options, userInfo).sites
            }
        }

        function getSites(options, userInfo) {

            var siteFields = twcUtils.getFields(twcSite.Type);
            var userFields = twcSiteUI.getSiteTableFields();

            var sqlFields = 's.id, s.id as record_id, s.name, s.custrecord_twc_site_longitude_access, s.custrecord_twc_site_latitude_access';
            sqlFields += formatUserFields(siteFields, userFields);

            var whereClause = 'where 1 = 1 ';
            var orderBy = `order by s.${twcSite.Fields.NAME}`;

            if (!userInfo.isEmployee) {
                whereClause = `where s.isinactive = 'F' and s.custrecord_twc_site_public in (${twcUtils.PUBLIC_FLAG.Yes})`
            }


            var sites = coreSQL.run(`
                select  ${sqlFields}, st.custrecord_twc_site_types_color as site_type_color, sp.custrecord_twc_site_portfolio_color as site_color,
                from    ${twcSite.Type} s
                left join    customrecord_twc_site_type st on st.id = s.${twcSite.Fields.SITE_TYPE}
                left join    customrecord_twc_site_level sl on sl.id = s.${twcSite.Fields.SITE_LEVEL}
                left join    customrecord_twc_site_portfolio sp on sp.id = s.${twcSite.Fields.SITE_PORTFOLIO}
                ${whereClause} 
                ${orderBy}
            `)

            return {
                siteFields: siteFields,
                userFields: userFields,
                sites: sites
            }
        }


        function formatUserFields(fields, userFields) {
            var sqlFields = '';
            core.array.each(userFields, uf => {
                if (uf.field == 'name' || uf.field == 'custrecord_twc_srf_site') { return; }
                var nsField = fields.find(nsf => { return nsf.field_id == uf.field });

                var sqlField = uf.field;
                uf.type = twcUI.nsTypeToTableColumnType(nsField.field_type);
                if (nsField.field_type == 'Date') {
                    sqlFields += `, TO_CHAR(s.${sqlField}, 'yyyy-MM-dd') as ${sqlField}`;

                } else if (nsField.field_type == 'DateTimeZ' || nsField.field_type == 'Date/Time') {
                    sqlFields += `, TO_CHAR(s.${sqlField}, 'yyyy-MM-dd HH24:mm') as ${sqlField}`;

                } else {
                    if (nsField.field_type == 'List/Record') {
                        uf.listRecord = true;
                        sqlField = `${sqlField} as ${sqlField}, BUILTIN.DF(${sqlField}) as ${sqlField}_text`;
                    }
                    sqlFields += `, s.${sqlField}`;

                }
                if (!uf.label) { uf.label = nsField.field_label; }
            })
            return sqlFields;
        }

        function renderTroubleTicketsPanel(userInfo, featureId) {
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
                            <h3 class="twc">Trouble Tickets</h3>
                            <div class="twc-div-table-r">
                                <div>
                                    {FILTER_SITE}
                                </div>
                                <div>
                                    {FILTER_STATUS}
                                    {FILTER_CATEGORY}
                                    {FILTER_PRIORITY}
                                </div>
                                <div>
                                    {FILTER_RAISED_BY}
                                    {FILTER_ASSIGNED_TO}
                                </div>
                                <div>
                                    {FILTER_COUNTIES}
                                </div>
                                
                                 <h3 class="twc">Limit by Location</h3>
                            <div class="twc-div-table-r">
                                <div>
                                    {FILTER_LAT} {FILTER_LNG} {FILTER_RADIUS}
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
                </div>
            </div>`;

            html = html.replace('{FILTER_SITE}', twcUI.render({ type: twcUI.CTRL_TYPE.DROPDOWN, label: 'Site', width: '50%', id: 'site_id', noEmpty: true, dataSource: twcUtils.getSiteNames(userInfo) }));
            html = html.replace('{FILTER_STATUS}', twcUI.render({ type: twcUI.CTRL_TYPE.DROPDOWN, label: 'Status', width: 'calc(16% - 2px)', multiSelect: true, id: twcTrblTkts.Fields.STATUS, noEmpty: true, dataSource: twcUtils.getTicketStatus() })); // 
            html = html.replace('{FILTER_CATEGORY}', twcUI.render({ type: twcUI.CTRL_TYPE.DROPDOWN, label: 'Category', width: 'calc(17% - 2px)', multiSelect: true, id: twcTrblTkts.Fields.CATEGORY, noEmpty: true, dataSource: twcUtils.getTicketCategory() }));
            html = html.replace('{FILTER_PRIORITY}', twcUI.render({ type: twcUI.CTRL_TYPE.DROPDOWN, label: 'Priority', width: 'calc(17% - 3px)', multiSelect: true, id: twcTrblTkts.Fields.PRIORITY, noEmpty: true, dataSource: twcUtils.getTicketPriority() }));

            html = html.replace('{FILTER_RAISED_BY}', twcUI.render({ type: twcUI.CTRL_TYPE.DROPDOWN, label: 'Raised By', width: 'calc(25% - 2px)', multiSelect: true, id: twcTrblTkts.Fields.AUTHOR, noEmpty: true, dataSource: twcUtils.getTicketAssignedTo() })); //@JESNA
            html = html.replace('{FILTER_ASSIGNED_TO}', twcUI.render({ type: twcUI.CTRL_TYPE.DROPDOWN, label: 'Assigned To', width: 'calc(25% - 2px)', multiSelect: true, id: twcTrblTkts.Fields.ASSIGNED_TO, noEmpty: true, dataSource: twcUtils.getTicketAssignedTo() }));
            
            
            html = html.replace('{FILTER_COUNTIES}', twcUI.render({ type: twcUI.CTRL_TYPE.DROPDOWN, label: 'Counties', width: '50%', multiSelect: true, id: twcSite.Fields.ADDRESS_COUNTY, noEmpty: true, dataSource: twcUtils.getCounties() }));
            html = html.replace('{FILTER_LAT}', twcUI.render({ type: twcUI.CTRL_TYPE.NUMBER, label: 'Latitude', id: 'twc-coord-latitude', width: '250px' }));
            html = html.replace('{FILTER_LNG}', twcUI.render({ type: twcUI.CTRL_TYPE.NUMBER, label: 'Longitude', id: 'twc-coord-longitude', width: '250px' }));
            html = html.replace('{FILTER_RADIUS}', twcUI.render({ type: twcUI.CTRL_TYPE.NUMBER, label: 'Radius (km)s', id: 'twc-coord-radius' }));
            html = html.replace('{ACTION_CLEAR_FILTERS}', twcUI.render({ type: twcUI.CTRL_TYPE.BUTTON, value: 'Clear Filters', id: 'twc-action-clear-filter' }));
            
            return html;
        }
        function fromJsToNs(nsDate) {
            if (!nsDate) { return nsDate; }
            var dateParts = nsDate.split('-');
            if (dateParts.length != 3) { return 'Invalid Date'; }
            var d = parseInt(dateParts[2], 10);
            var m = parseInt(dateParts[1], 10);
            return `${d}/${m}/${dateParts[0]}`;
        }
        function resolveTicket(tktInfo) {
            try {
                if (!tktInfo) { return; }
                var submitInfo = {}
                submitInfo[twcTrblTkts.Type] = { id: tktInfo.tkt, fields: [], values: [] };
                for (let k in tktInfo) {
                    if (k === 'tkt') continue;
                    if (k == twcTrblTkts.Fields.PLANNED_RESOLUTION_DATE || k == twcTrblTkts.Fields.RESOLUTION_COMPLETION_DATE) {
                        submitInfo[twcTrblTkts.Type].fields.push(k);
                        submitInfo[twcTrblTkts.Type].values.push(fromJsToNs(tktInfo[k]));
                    } else {
                        submitInfo[twcTrblTkts.Type].fields.push(k);
                        submitInfo[twcTrblTkts.Type].values.push(tktInfo[k]);
                    }

                }
                submitInfo[twcTrblTkts.Type].fields.push(twcTrblTkts.Fields.STATUS);
                submitInfo[twcTrblTkts.Type].values.push(twcUtils.tktStatus.Resolved);
                recu.submit(twcTrblTkts.Type, tktInfo.tkt, submitInfo[twcTrblTkts.Type].fields, submitInfo[twcTrblTkts.Type].values);

            } catch (error) {
                throw error;
            }
        }
        function cancelTicket(tktInfo) {
            try {
                if (!tktInfo) { return; }
                var submitInfo = {}
                submitInfo[twcTrblTkts.Type] = { id: tktInfo.tkt, fields: [], values: [] };
                for (let k in tktInfo) {
                    if (k === 'tkt') continue;
                    submitInfo[twcTrblTkts.Type].fields.push(k);
                    submitInfo[twcTrblTkts.Type].values.push(tktInfo[k]);
                }
                submitInfo[twcTrblTkts.Type].fields.push(twcTrblTkts.Fields.STATUS);
                submitInfo[twcTrblTkts.Type].values.push(twcUtils.tktStatus.Cancelled);
                recu.submit(twcTrblTkts.Type, tktInfo.tkt, submitInfo[twcTrblTkts.Type].fields, submitInfo[twcTrblTkts.Type].values);
            } catch (error) {
                throw error;
            }
        }

        function saveTktInfo(payload, userInfo) {
            // @@NOTE: @@REVIEW: this routine could be generalised to be used with different record types, not only twcSite
            var submitInfo = {};
            submitInfo[twcTrblTkts.Type] = { id: payload.id, fields: [], values: [] };

            for (var k in payload) {
                if (k == 'id') { continue; }
                if (k == 'siteId') { continue; }
                // @@NOTE: fields with '___' means they are linked record fields, we first update the site info, then the linked records
                var fieldPath = k.split('___');
                if (fieldPath.length == 1) {

                    var value = payload[k];


                    var fieldInfo = null;
                    for (var f in twcTrblTkts.FieldsInfo) {
                        if (twcTrblTkts.FieldsInfo[f].name == k) {
                            fieldInfo = twcTrblTkts.FieldsInfo[f];
                            break;
                        }
                    }
                    if (fieldInfo?.type == 'date') {
                        value = new Date(value);
                    }

                    submitInfo[twcTrblTkts.Type].fields.push(k);
                    submitInfo[twcTrblTkts.Type].values.push(value)
                }
            }

            var errors = [];

            if (payload.id) {

                let rec = twcTrblTkts.get(payload.id);
                let tktStatus = rec.status;

                //@@NOTE Checks if Status in page is changed and value is NEW, If status field not changed, check for value from Trbl Tkt Record is New or Not.
                let assignedToIndex = submitInfo[twcTrblTkts.Type].fields.indexOf(twcTrblTkts.Fields.ASSIGNED_TO);
                let statusIndex = submitInfo[twcTrblTkts.Type].fields.indexOf(twcTrblTkts.Fields.STATUS);

                if (assignedToIndex !== -1 && ((statusIndex !== -1 && submitInfo[twcTrblTkts.Type].values[statusIndex] == twcTrblTkts.Status.New) || tktStatus == 1)) {
                    statusIndex !== -1
                        ? submitInfo[twcTrblTkts.Type].values[statusIndex] = twcTrblTkts.Status.Assessed
                        : (submitInfo[twcTrblTkts.Type].fields.push('custrecord_twc_trbl_tkt_status'),
                            submitInfo[twcTrblTkts.Type].values.push(twcTrblTkts.Status.Assessed));
                }
                recu.submit(twcTrblTkts.Type, payload.id, submitInfo[twcTrblTkts.Type].fields, submitInfo[twcTrblTkts.Type].values);

               
            }
            else {
                if (!payload.siteId) { throw new Error('Site ID cannot be empty'); }

                var newTkt = twcTrblTkts.get();
                newTkt.tktStatus = twcTrblTkts.Status.New;
                newTkt.r.set('name', 'XYZ');


                let assignedToIndex = submitInfo[twcTrblTkts.Type].fields.indexOf(twcTrblTkts.Fields.ASSIGNED_TO);
                if (assignedToIndex !== -1) {
                    submitInfo[twcTrblTkts.Type].fields.push(twcTrblTkts.Fields.STATUS)
                    submitInfo[twcTrblTkts.Type].values.push(twcTrblTkts.Status.Assessed)
                } else {
                    submitInfo[twcTrblTkts.Type].fields.push(twcTrblTkts.Fields.STATUS)
                    submitInfo[twcTrblTkts.Type].values.push(twcTrblTkts.Status.New)

                }

                submitInfo[twcTrblTkts.Type].fields.push(twcTrblTkts.Fields.SITE)
                submitInfo[twcTrblTkts.Type].values.push(payload.siteId)

                submitInfo[twcTrblTkts.Type].fields.push(twcTrblTkts.Fields.SUBMITTED)
                submitInfo[twcTrblTkts.Type].values.push(new Date())


                submitInfo[twcTrblTkts.Type].fields.push(twcTrblTkts.Fields.AUTHOR)
                submitInfo[twcTrblTkts.Type].values.push(userInfo.profile)

                if (!payload[twcTrblTkts.Fields.AUTHOR_PHONE_NUMBER]) {
                    submitInfo[twcTrblTkts.Type].fields.push(twcTrblTkts.Fields.AUTHOR_PHONE_NUMBER)
                    submitInfo[twcTrblTkts.Type].values.push(userInfo.profileInfo.phone)
                }


                core.array.each(submitInfo[twcTrblTkts.Type].fields, (field, idx) => {
                    if (!newTkt.hasField(field)) { return; }
                    newTkt.set(field, submitInfo[twcTrblTkts.Type].values[idx]);
                })

                //throw new Error(newTkt.r.r.getValue('name'))

                payload.id = newTkt.save();
            }

            // @@TODO: better error message
            if (errors.length > 0) { throw new Error(JSON.stringify(errors)); }

            deleteTrblTktsFile(payload);
            saveResolutionFile(payload)
            // saveTktImage(payload)

            return payload.id;
        }


        function deleteTrblTktsFile(payload) {
            if (!payload.files_deleted) { return; }
            core.array.each(payload.files_deleted, file => {
                // @@TODO: delete actual file
                recu.submit(twcFile.Type, file.id, 'isinactive', true);
            })
        }
        function saveResolutionFile(payload) {
            if (!payload.files) { return; }

            var tktInfo = coreSQL.first(`
                select  tk.id, site.${twcSite.Fields.SITE_ID} as site_id
                from    ${twcTrblTkts.Type} tk
                join    ${twcSite.Type} site on site.id = tk.${twcTrblTkts.Fields.SITE}
                where   tk.id = ${payload.id}
            `)

            var tktFolder = nsFileUtils.createFolderIfNotExist(`${twcUtils.ROOT_FILE_FOLDER}/${tktInfo.site_id}/TTK/${tktInfo.id}`);
            
            core.array.each(payload.files, file => {
                if (!file.dirty) { return; }
                nsFileUtils.checkUploadSize(file.fileObject);
                var tktFile = twcFile.get(file.id);
                tktFile.recordType = twcTrblTkts.Type;
                tktFile.recordID = payload.id;
                for (var k in file) {
                    if (k == 'fileObject') { continue; }
                    if (!tktFile.hasField(k)) { continue; }
                    tktFile.set(k, file[k])
                }
                tktFile.save();

                if (file.fileObject) {
                    var nsFile = nsFileUtils.writeFile({
                        name: `${tktFile.id}_${file.fileObject.name}`,
                        fileType: nsFileUtils.getFileType(file.fileObject.type),
                        content: file.fileObject.content,
                        folder: tktFolder,
                        size: parseInt(file.fileObject.size) || null,
                    });
                    // @@NOTE: bytes, taken in the browser when the file is picked (readFile: File.size), accurate for large files too (custrecord_twc_file_size)
                    recu.submit(twcFile.Type, tktFile.id, [twcFile.Fields.FILE, twcFile.Fields.FILE_SIZE], [nsFile.fileId, parseInt(file.fileObject.size) || null]);
                }

            })
        }

        function saveTktImage(options) {
            // @@NOTE: this function can be called in two cases:
            //  1. A new ticket is saved with pictures, in this case we will have the following properties
            //                                                      options.newFiles   <= a collection of file objects
            //                                                      options.id         <= the ID of the newly saved ticket
            //                                                   
            //  2. A resolution image is uploaded,      in this case we will have the following properties
            //                                                      options.tkt        <= the ID of the ticket
            //                                                      options.photo      <= the file being uploaded
            //  3. Issue 209: a resolution image is uploaded from a support case NOT linked to a ticket (oTWC_attach_twcfiles_cs.js)
            //                                                      options.case       <= the ID of the support case (no options.tkt)
            //                                                      options.photo      <= the file being uploaded
            var isResolutionImage = (options._isRes);
            var fileType = coreSQL.first(`select id from customrecord_twc_file_type where custrecord_twc_file_type_image = 'T' and NVL(custrecord_twc_file_type_completion_img, 'F') = '${isResolutionImage ? 'T' : 'F'}'`)?.id;
            if (!(parseInt(options.tkt) || parseInt(options.id)) && parseInt(options.case)) {
                saveCaseImage(options, fileType);
                return;
            }
            var tktInfo = coreSQL.first(`
                select  tk.id, site.${twcSite.Fields.SITE_ID} as site_id, tk.${twcTrblTkts.Fields.CASE_REFERENCE} as case_id
                from    ${twcTrblTkts.Type} tk
                join    ${twcSite.Type} site on site.id = tk.${twcTrblTkts.Fields.SITE}
                where   tk.id = ${options.tkt || options.id}
            `)

            var tktFolder = nsFileUtils.createFolderIfNotExist(`${twcUtils.ROOT_FILE_FOLDER}/${tktInfo.site_id}/TTK/${tktInfo.id}`);
            var pictures = options.newFiles || [options.photo];
            core.array.each(pictures, file => { nsFileUtils.checkUploadSize(file); });
            core.array.each(pictures, file => {
                var nsFile = nsFileUtils.writeFile({
                    name: `${tktInfo.id}_${file.name}`,     // @@NOTE: was options.id (undefined for resolution photos)
                    fileType: nsFileUtils.getFileType(file.type),
                    content: file.content,
                    folder: tktFolder,
                    size: parseInt(file.size) || null,
                });

                var tktImage = twcFile.get();
                tktImage.name = file.name;
                tktImage.recordType = twcTrblTkts.Type;
                tktImage.recordID = tktInfo.id;
                tktImage.description = file.notes || '';
                tktImage.file = nsFile.fileId;
                tktImage.fileSize = parseInt(file.size) || null;     // @@NOTE: bytes, taken in the browser when the file is picked (readFile: File.size), accurate for large files too (custrecord_twc_file_size)
                tktImage.r_type = fileType
                tktImage.save();

                // @@NOTE: Issue 209: resolution photos are attached to the ticket support case too (the ticket is managed on the case)
                //         a failed attach does not fail the upload (the photo is on the ticket)
                if (isResolutionImage && tktInfo.case_id) {
                    try {
                        record.attach({ record: { type: 'file', id: nsFile.fileId }, to: { type: record.Type.SUPPORT_CASE, id: tktInfo.case_id } });
                    } catch (error) {
                        core.logError('TKT-RES-PHOTO-CASE', `ticket ${tktInfo.id}: file ${nsFile.fileId} not attached to case ${tktInfo.case_id}: ${error.message}`);
                    }
                }
            })
        }

        // @@NOTE: Issue 209: resolution photo of a support case with no trouble ticket (FSA case with no customer, case created in NetSuite)
        //         the file is saved in TL Files/CASE/<case id>, as a twc file of the case (shown on the case 'Twc Files' sublist: oTWC_attach_twcfiles_ue.js)
        //         and attached to the case (native files): the case is the only place the photo is, so a failed attach fails the upload
        function saveCaseImage(options, fileType) {
            var caseId = parseInt(options.case) || 0;
            if (!coreSQL.first(`select id from supportcase where id = ${caseId}`)) { throw new Error(`Support case ${caseId} not found`); }

            var caseFolder = nsFileUtils.createFolderIfNotExist(`${twcUtils.ROOT_FILE_FOLDER}/CASE/${caseId}`);
            var file = options.photo;
            nsFileUtils.checkUploadSize(file);
            var nsFile = nsFileUtils.writeFile({
                name: `${caseId}_${file.name}`,
                fileType: nsFileUtils.getFileType(file.type),
                content: file.content,
                folder: caseFolder,
                size: parseInt(file.size) || null,
            });

            var caseImage = twcFile.get();
            caseImage.name = file.name;
            caseImage.recordType = record.Type.SUPPORT_CASE;
            caseImage.recordID = caseId;
            caseImage.description = file.notes || '';
            caseImage.file = nsFile.fileId;
            caseImage.fileSize = parseInt(file.size) || null;
            caseImage.r_type = fileType;
            caseImage.save();

            record.attach({ record: { type: 'file', id: nsFile.fileId }, to: { type: record.Type.SUPPORT_CASE, id: caseId } });
        }




        return {
            getTroubleTickets: getTroubleTickets,
            resolveTicket: resolveTicket,
            cancelTicket: cancelTicket,
            saveTktInfo: saveTktInfo,
            saveTktImage: saveTktImage,
            getTKTInfoPanels: twcTrblTktsUI.getTKTInfoPanels,
            renderTroubleTicketsPanel: renderTroubleTicketsPanel,
            getTrblTktInfo: (pageData) => {
                var tkt = {};
                if (pageData.recId) {
                    //tkt = coreSQL.first(`select * from ${twcTrblTkts.Type} where id = ${pageData.recId}`);
                    tkt = twcTrblTkts.select({ useNames: true, returnFirst: true, where: `and id = ${pageData.recId}` });
                    // @@NOTE: we need field siteId to be populated for the UI to work
                    tkt.siteId = tkt[twcTrblTkts.Fields.SITE];

                    if (!twcConfig.isUserAllowedCustomers(pageData.userInfo, tkt[twcTrblTkts.Fields.CUSTOMER])) {
                        throw new Error('You do not have access to see this Trouble Ticket record');
                    }

                } else {
                    // this is a new SRF, if the logged in user is a customer then set the customer field
                    //if (!pageData.userInfo.isEmployee) {
                        tkt[twcTrblTkts.Fields.CUSTOMER] = pageData.userInfo.companyProfile?.id;
                    //}
                    tkt[twcTrblTkts.Fields.SITE] = pageData.siteId;
                    // @@NOTE: we need field siteId to be populated for the UI to work
                    tkt.siteId = pageData.siteId;
                }



                return tkt;
            },
            getEditFileRecord: (options, userInfo) => {
                var tkt = twcTrblTkts.get(options.tkt.id)
                tkt.copyFromObject(options.tkt);

                var fileRec = null;
                if (options.file) {
                    fileRec = twcFile.get(options.file.id)
                    fileRec.copyFromObject(options.file);

                } else {
                    throw new Error(`No Child Record Found in payload`)
                }

                return twcTrblTktsUI.getTktChildRecord(tkt, fileRec, userInfo);
            },
        }
    });
